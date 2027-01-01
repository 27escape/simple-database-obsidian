import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain } from './load.mjs';

const { sdbParseBlock, sdbResolveBlock, sdbLoadDatabase } = load(['sdbParseBlock', 'sdbResolveBlock', 'sdbLoadDatabase']);
const lib = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');
const db = sdbLoadDatabase(lib, 'library', 'Databases/library.sdb');
const msg = (src) => sdbParseBlock(src).message;
test('a good block', () => {
  const r = sdbParseBlock('db: library\nsql: >\n  SELECT title\n  -- note\n  FROM books\nparams:\n  country: UK\nview: cards\nfields: [title]\n');
  assert.equal(r.ok, true);
  assert.equal(r.block.sql, 'SELECT title\n-- note\nFROM books');
  assert.deepEqual(plain(r.block.params), { country: 'UK' });
});
test('block errors', () => {
  assert.match(msg('db: library\nquery: [\n'), /^The sdb block isn't valid YAML: line \d+, column \d+: /);
  assert.equal(msg('- a\n'), 'The sdb block must be YAML keys, such as db: library');
  assert.equal(msg('db: library\nqeury: x\n'), "Unknown key 'qeury' in the sdb block; did you mean 'query'?");
  assert.equal(msg('query: x\n'), 'The sdb block needs db: with the database name');
  assert.equal(msg('db: library\n'), 'The sdb block needs query: (a saved query) or sql: (a query)');
  assert.equal(msg('db: library\nquery: q\nsql: SELECT 1\n'), 'The sdb block has both query: and sql:; keep one');
  assert.equal(msg('db: library\nquery: q\nview: grid\n'), 'view must be table, list, cards or template');
  assert.equal(msg('db: library\nquery: q\nfields: title\n'), 'fields must be a list of field names, such as [title, year]');
  assert.equal(msg('db: library\nquery: q\nsort: year\n'), 'sort must be a list such as [{ field: year, order: desc }]');
  assert.equal(msg('db: library\nquery: q\nparams: [1]\n'), 'params must be keys and values, such as country: UK');
  assert.equal(msg('db: library\nquery: q\neditable: no thanks\n'), 'editable must be true or false');
  assert.equal(msg('db: library\nquery: [q]\n'), 'query must be text');
});
test('resolve: saved query, layout and merge order', () => {
  const b = (src) => sdbResolveBlock(sdbParseBlock(src).block, db);
  const r = b('db: library\nquery: unread_books\n');
  assert.deepEqual(plain([r.ok, r.settings.view, r.settings.editable]), [true, 'cards', true]);
  assert.equal(b('db: library\nquery: unread_books\nview: list\n').settings.view, 'list');
  const l = b('db: library\nsql: SELECT title FROM books\nlayout: reading_list\n');
  assert.deepEqual(plain([l.settings.view, l.settings.fields, l.settings.sort]), ['cards', ['title', 'author', 'status', 'rating'], [{ field: 'year', order: 'desc' }]]);
  assert.equal(b('db: library\nsql: SELECT title FROM books\n').settings.view, 'table');
  assert.equal(b('db: library\nquery: unred_books\n').message, "No saved query 'unred_books' in library; did you mean 'unread_books'?");
  assert.equal(b('db: library\nsql: SELECT 1\nlayout: nope\n').message, "No saved view 'nope' in library");
});
test('saved views are checked on load, as warnings', () => {
  const d = sdbLoadDatabase(lib.replace('    fields: [title, author, status, rating]', '    feilds: [title]'), 'library', 'l.sdb');
  assert.deepEqual(plain(d.problems.map((p) => [p.severity, p.kind, p.message])),
    [['warning', 'view', "Saved view 'reading_list': Unknown key 'feilds'; did you mean 'fields'?"]]);
});
test('image_size accepts sizes and pixel heights', () => {
  const m = 'image_size must be small, medium, large or a height in pixels from 16 to 1000';
  for (const v of ['small', 'medium', 'large', '16', '1000']) assert.equal(sdbParseBlock(`db: x\nquery: q\nimage_size: ${v}\n`).ok, true, v);
  for (const v of ['huge', '15', '1001', '2.5', '"120"']) assert.equal(msg(`db: x\nquery: q\nimage_size: ${v}\n`), m, v);
  const d = sdbLoadDatabase(lib.replace('    fields: [title, author, status, rating]', '    fields: [title, author, status, rating]\n    image_size: big'), 'library', 'l.sdb');
  assert.deepEqual(plain(d.problems.map((p) => [p.severity, p.kind, p.message])), [['warning', 'view', `Saved view 'reading_list': ${m}`]]);
});
test('image_size in a saved view reaches the block', () => {
  const d = sdbLoadDatabase(lib.replace('    fields: [title, author, status, rating]', '    fields: [title, author, status, rating]\n    image_size: 90'), 'library', 'l.sdb');
  assert.deepEqual(plain(d.problems), []);
  const r = sdbResolveBlock(sdbParseBlock('db: library\nsql: SELECT title FROM books\nlayout: reading_list\n').block, d);
  assert.equal(r.settings.image_size, 90);
});
test('a bad saved view used through layout: says which view and what is wrong', () => {
  const d = sdbLoadDatabase(lib.replace('    fields: [title, author, status, rating]', '    fields: title'), 'library', 'l.sdb');
  const r = sdbResolveBlock(sdbParseBlock('db: library\nsql: SELECT title FROM books\nlayout: reading_list\n').block, d);
  assert.deepEqual(plain(r), { ok: false, message: "Saved view 'reading_list' in library: fields must be a list of field names, such as [title, year]" });
});

const { sdbYamlName, sdbTableSource } = load(['sdbYamlName', 'sdbTableSource']);
test('sdbYamlName', () => {
  assert.equal(sdbYamlName('library'), 'library');
  assert.equal(sdbYamlName('my db'), '"my db"');
  assert.equal(sdbTableSource('library', 'books'), 'db: library\nsql: SELECT * FROM books\n');
  for (const name of ['my db', 'yes', '123', 'a: b', '#x', 'null']) {
    const r = sdbParseBlock(sdbTableSource(name, 'books'));
    assert.equal(r.ok && r.block.db, name, name);
  }
});
