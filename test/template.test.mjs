import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain } from './load.mjs';

const { sdbEscapeMarkdown, sdbCompileTemplate, sdbRenderTemplate } = load(['sdbEscapeMarkdown', 'sdbCompileTemplate', 'sdbRenderTemplate']);
const cols = ['title', 'year', 'rating', 'genre'];
const ctxOf = (row) => ({ text: (n) => sdbEscapeMarkdown(row[n] ?? ''), raw: (n) => sdbEscapeMarkdown(String(row[n] ?? '')), has: (n) => ![null, undefined, '', false].includes(row[n]) && !(Array.isArray(row[n]) && !row[n].length), edit: () => 'EDIT', count: 4, pageCount: 2 });
const R = (t, row, part = 'template') => sdbRenderTemplate(sdbCompileTemplate(t, part, cols), ctxOf(row));
const err = (t, part = 'template') => { try { sdbCompileTemplate(t, part, cols); } catch (e) { return e.message; } return null; };
test('values, .text and spaces in tags', () => {
  assert.equal(R('### {{title}} ({{ year }})', { title: 'Dune', year: 1965 }), '### Dune (1965)');
  assert.equal(R('{{title.text}}', { title: 'A.B' }), 'A\\.B');
});
test('#if: empty, false and [] are no value; 0 is a value; nesting', () => {
  const t = '{{#if rating}}R{{#if year}}Y{{/if}}{{/if}}';
  assert.equal(R(t, { rating: 0, year: 1 }), 'RY');
  for (const v of [null, '', false, []]) assert.equal(R(t, { rating: v, year: 1 }), '');
  assert.equal(R(t, { rating: 5, year: null }), 'R');
});
test('values cannot inject Markdown, HTML or Obsidian syntax', () => {
  assert.equal(sdbEscapeMarkdown('*bold* <b>x</b> [[n]] | ==m== %%c%% $x$ #tag\nnext'),
    '\\*bold\\* \\<b\\>x\\<\\/b\\> \\[\\[n\\]\\] \\| \\=\\=m\\=\\= \\%\\%c\\%\\% \\$x\\$ \\#tag next');
  assert.equal(R('| {{title}} |', { title: 'a | b' }), '| a \\| b |');
});
test('before and after use count and page_count', () => {
  assert.equal(R('*{{count}} books, {{page_count}} here*', {}, 'template_after'), '*4 books, 2 here*');
  assert.equal(R('{{#if count}}some{{/if}}', {}, 'template_before'), 'some');
});
test('edit', () => { assert.equal(R('{{title}} {{edit}}', { title: 'x' }), 'x EDIT'); });
test('errors', () => {
  assert.equal(err('{{titel}}'), "Unknown field 'titel' in template; the query gives title, year, rating, genre");
  assert.equal(err('{{title}}', 'template_before'), 'template_before can use only {{count}} and {{page_count}}');
  assert.equal(err('{{count}}'), '{{count}} works only in template_before, template_after and template_empty');
  assert.equal(err('{{#if rating}}x'), '{{#if rating}} has no {{/if}}');
  assert.equal(err('x{{/if}}'), '{{/if}} has no {{#if}} before it');
  assert.equal(err('{{#each genre}}'), 'Unknown template tag {{#each genre}}');
});

test('a lone carriage return can\'t break a table row either', () => {
  assert.equal(sdbEscapeMarkdown('cr\ronly\r\nand\nmore'), 'cr only and more');
});
test('leading spaces or tabs in a value are dropped, so a value at a line start never makes a code block', () => {
  assert.equal(sdbEscapeMarkdown('    indented'), 'indented');
  assert.equal(sdbEscapeMarkdown('\t\tx y'), 'x y');
  assert.equal(sdbEscapeMarkdown('\n    after a break'), 'after a break');
});
