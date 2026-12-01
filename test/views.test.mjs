import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain, fakeApp, fakeDocument, find, findAll, textOf, click } from './load.mjs';

const N = ['sdbRenderTable', 'sdbRenderPager', 'sdbShapeView', 'sdbColumnInfo', 'sdbRunQuery', 'sdbLoadDatabase'];
const V = load(N);
const lib = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');
const db = V.sdbLoadDatabase(lib.replace('year: 1974', 'year: soon'), 'library', 'l.yaml');
const { app } = fakeApp({});
const env = { app, sourcePath: 'Notes/n.md', settings: { dateFormat: 'YYYY-MM-DD' }, isPhone: false };
const run = (sql) => { const rs = V.sdbRunQuery(db, sql).result; return { rs, info: V.sdbColumnInfo(db, rs) }; };
const table = (sql, settings = {}, state = { page: 1 }, rowsPerPage = 50) => {
  const { rs, info } = run(sql);
  const shaped = V.sdbShapeView(rs, info, { view: 'table', mobile_fallback: true, ...settings }, state, { rowsPerPage, cardFallbackColumns: 5, isPhone: false });
  const el = fakeDocument.createElement('div');
  const sorted = [];
  V.sdbRenderTable(el, rs, info, shaped, env, (k) => sorted.push(k));
  return { el, sorted };
};
test('table: headers, cells by type, bad values', () => {
  const { el } = table('SELECT b.title, b.year, b.genre, b.owned, a.note FROM books AS b JOIN authors AS a ON b.author_id = a.id ORDER BY b.id');
  assert.deepEqual(findAll(el, 'th').map(textOf), ['title', 'year', 'genre', 'owned', 'note']);
  const first = findAll(el, 'tr')[1];
  assert.deepEqual(findAll(first, 'span.sdb-chip').map(textOf), ['fantasy']);
  const box = find(first, 'input');
  assert.deepEqual([box.getAttr('type'), box.checked, box.disabled], ['checkbox', true, true]);
  const a = find(first, 'a.internal-link');
  assert.deepEqual([a.getAttr('data-href'), textOf(a)], ['Le Guin', 'Le Guin']);
  click(a);
  assert.deepEqual(plain(app.opened), [['Le Guin', 'Notes/n.md']]);
  const bad = findAll(el, '.sdb-bad');
  assert.deepEqual([bad.length, textOf(bad[0])], [1, 'soon']);
});
test('header click asks to sort; sorted header shows its arrow', () => {
  const { el, sorted } = table('SELECT title, year FROM books', {}, { page: 1, sort: { key: 'year', desc: true } });
  click(findAll(el, 'th')[0]);
  assert.deepEqual(plain(sorted), ['title']);
  assert.equal(textOf(findAll(el, 'th')[1]), 'year ▼');
});
test('pager only with more than one page', () => {
  assert.equal(findAll(table('SELECT title FROM books').el, '.sdb-pager').length, 0);
  const { el } = table('SELECT title FROM books', {}, { page: 1 }, 3);
  assert.equal(textOf(find(el, '.sdb-pager')).includes('Page 1 of 2'), true);
});
test('a value with HTML in it stays text', () => {
  const d = V.sdbLoadDatabase(lib.replace('title: Normal People', 'title: "<b>Normal</b>"'), 'l', 'l.yaml');
  const rs = V.sdbRunQuery(d, 'SELECT title FROM books WHERE id = 5').result;
  const info = V.sdbColumnInfo(d, rs);
  const el = fakeDocument.createElement('div');
  V.sdbRenderTable(el, rs, info, V.sdbShapeView(rs, info, { view: 'table' }, { page: 1 }, { rowsPerPage: 50, cardFallbackColumns: 5, isPhone: false }), env, () => {});
  assert.equal(findAll(el, 'b').length, 0);
  assert.equal(textOf(findAll(el, 'td')[0]), '<b>Normal</b>');
});
