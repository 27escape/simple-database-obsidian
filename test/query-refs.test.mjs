import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain } from './load.mjs';

const { sdbQueryRefs, sdbRenameInSql, sdbLoadDatabase } = load(['sdbQueryRefs', 'sdbRenameInSql', 'sdbLoadDatabase']);
const db = sdbLoadDatabase(fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8'), 'library', 'l.yaml');
const sql = "SELECT b.title, a.name AS author FROM books AS b JOIN authors AS a ON b.author_id = a.id WHERE b.title != 'title' -- title\nORDER BY title";
test('refs: tables and fields with their real tables', () => {
  const refs = plain(sdbQueryRefs(db, sql));
  assert.deepEqual(refs.filter((r) => r.kind === 'table').map((r) => r.table), ['books', 'authors']);
  assert.deepEqual(refs.filter((r) => r.kind === 'field' && r.field === 'title').map((r) => sql.slice(r.start, r.end)), ['title', 'title', 'title']);
  assert.equal(sdbQueryRefs(db, 'SELECT nope FROM books'), null);
});
test('rename a field: only real references change', () => {
  assert.equal(sdbRenameInSql(db, sql, { table: 'books', field: 'title', to: 'name' }),
    "SELECT b.name, a.name AS author FROM books AS b JOIN authors AS a ON b.author_id = a.id WHERE b.name != 'title' -- title\nORDER BY name");
});
test('rename a table: FROM and JOIN names only, not aliases or qualifiers', () => {
  assert.equal(sdbRenameInSql(db, 'SELECT books.title FROM books JOIN authors AS books_a ON books.author_id = books_a.id', { table: 'books', to: 'titles' }),
    'SELECT titles.title FROM titles JOIN authors AS books_a ON titles.author_id = books_a.id');
  assert.equal(sdbRenameInSql(db, 'SELECT b.title FROM books AS b', { table: 'books', to: 'titles' }), 'SELECT b.title FROM titles AS b');
});
test('a field named like a table is renamed only as a field', () => {
  const d = sdbLoadDatabase('version: 1\ntables:\n  t:\n    next_id: 1\n    fields:\n      id: { type: autoindex }\n      t: { type: text }\n    rows: []\n', 'd', 'd.yaml');
  assert.equal(sdbRenameInSql(d, 'SELECT t FROM t WHERE t.t = \'t\'', { table: 't', field: 't', to: 'u' }), "SELECT u FROM t WHERE t.u = 't'");
});
