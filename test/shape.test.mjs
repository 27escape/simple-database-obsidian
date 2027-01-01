import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain } from './load.mjs';

const { sdbShapeView, sdbColumnInfo, sdbRunQuery, sdbLoadDatabase } = load(['sdbShapeView', 'sdbColumnInfo', 'sdbRunQuery', 'sdbLoadDatabase']);
const db = sdbLoadDatabase(fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8'), 'library', 'l.sdb');
const rs = sdbRunQuery(db, 'SELECT id, title, year, rating, status, owned FROM books').result;
const info = sdbColumnInfo(db, rs);
const env = { rowsPerPage: 3, cardFallbackColumns: 5, isPhone: false };
const S = (settings, state = { page: 1 }, e = env) => sdbShapeView(rs, info, { view: 'table', mobile_fallback: true, ...settings }, state, e);
const ids = (s) => plain(s.rows.map((r) => r.cells[0]));
test('fields pick and order columns', () => {
  assert.deepEqual(plain(S({ fields: ['year', 'title'] }).columns), [2, 1]);
});
test('sort: settings, then header state; empty values last', () => {
  assert.deepEqual(ids(S({ sort: [{ field: 'rating', order: 'desc' }] })), [3, 1, 2]);
  assert.deepEqual(ids(S({ sort: [{ field: 'rating', order: 'desc' }] }, { page: 1, sort: { key: 'year', desc: false } })), [1, 2, 3]);
});
test('pages', () => {
  const s = S({}, { page: 2 });
  assert.deepEqual(plain([s.page, s.pageCount, s.total, ids(s)]), [2, 2, 4, [5]]);
  assert.equal(S({}, { page: 9 }).page, 2);
});
test('mobile fallback only on a phone, only past the column limit, and can be turned off', () => {
  assert.deepEqual(plain([S({}, { page: 1 }, { ...env, isPhone: true }).view, S({}, { page: 1 }, { ...env, isPhone: true }).fellBack]), ['cards', true]);
  assert.equal(S({ fields: ['title', 'year'] }, { page: 1 }, { ...env, isPhone: true }).view, 'table');
  assert.equal(S({ mobile_fallback: false }, { page: 1 }, { ...env, isPhone: true }).view, 'table');
  assert.equal(S({}, { page: 1, view: 'list' }).view, 'list');
});
test('unknown fields and sort fields', () => {
  assert.throws(() => S({ fields: ['titel'] }), { message: 'Unknown field \'titel\' in fields; the query gives id, title, year, rating, status, owned' });
  assert.throws(() => S({ sort: [{ field: 'x', order: 'asc' }] }), { message: 'Unknown field \'x\' in sort; the query gives id, title, year, rating, status, owned' });
});

test('ids from SELECT * are hidden unless fields names them or the query does', () => {
  const shown = (sql, settings = {}, d = db) => {
    const r = sdbRunQuery(d, sql).result;
    return plain(sdbShapeView(r, sdbColumnInfo(d, r), { view: 'table', ...settings }, { page: 1 }, env).columns.map((c) => r.columns[c].key));
  };
  assert.ok(!shown('SELECT * FROM books').includes('id'));
  assert.deepEqual(shown('SELECT id, title FROM books'), ['id', 'title']);
  assert.deepEqual(shown('SELECT * FROM books', { fields: ['id', 'title'] }), ['id', 'title']);
  const joined = shown('SELECT * FROM books AS b JOIN authors AS a ON b.author_id = a.id');
  assert.ok(!joined.includes('id') && !joined.includes('a_id') && joined.includes('a_name'));
  const only = sdbLoadDatabase('version: 1\ntables:\n  t:\n    fields:\n      id: { type: autoindex }\n    rows:\n      - { id: 1 }\n', 't', 't.sdb');
  assert.deepEqual(shown('SELECT * FROM t', {}, only), ['id']);
  const star = sdbRunQuery(db, 'SELECT * FROM books').result;
  const s = sdbShapeView(star, sdbColumnInfo(db, star), { view: 'table' }, { page: 1 }, { ...env, isPhone: true, cardFallbackColumns: star.columns.length - 1 });
  assert.equal(s.fellBack, false, 'the phone fallback counts only the columns shown');
});
