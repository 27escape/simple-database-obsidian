import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain } from './load.mjs';

const { sdbLoadDatabase, sdbOpeningChoice, sdbOpeningSource, sdbQueryParams } = load(['sdbLoadDatabase', 'sdbOpeningChoice', 'sdbOpeningSource', 'sdbQueryParams']);
const golden = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');
const L = (t) => sdbLoadDatabase(t, 'library', 'Databases/library.sdb');
const noQueries = golden.slice(0, golden.indexOf('queries:'));
const choice = (t) => plain(sdbOpeningChoice(L(t)));
const warnings = (t) => plain(L(t).problems.filter((p) => p.kind === 'query').map((p) => p.message));

test('query parameters are listed', () => {
  assert.deepEqual(plain(sdbQueryParams('SELECT a FROM t WHERE a = :who AND b > :min')), ['who', 'min']);
  assert.deepEqual(plain(sdbQueryParams("SELECT a FROM t WHERE a = ':no'")), []);
  assert.deepEqual(plain(sdbQueryParams('SELECT "')), []);
});
test('default_query opens first', () => {
  assert.deepEqual(choice(golden + 'default_query: books_with_authors\n'), { query: 'books_with_authors' });
});
test('else the first saved query without parameters', () => {
  assert.deepEqual(choice(golden), { query: 'unread_books' });
  const paramsFirst = golden.replace('queries:\n', 'queries:\n  mine:\n    sql: SELECT title FROM books WHERE year > :y\n\n');
  assert.deepEqual(choice(paramsFirst), { query: 'unread_books' });
});
test('a broken default_query is a warning and falls through', () => {
  assert.deepEqual(choice(golden + 'default_query: nope\n'), { query: 'unread_books' });
  assert.deepEqual(warnings(golden + 'default_query: nope\n'), ["default_query names a missing query 'nope'"]);
  assert.deepEqual(choice(golden + 'default_query: by_author\n'), { query: 'unread_books' });
  assert.deepEqual(warnings(golden + 'default_query: by_author\n'), ["default_query 'by_author' needs parameters, so it can't open the database"]);
});
test('with no usable query, default_table, then the first table, then nothing', () => {
  assert.deepEqual(choice(noQueries + 'default_table: books\n'), { table: 'books' });
  assert.deepEqual(choice(noQueries), { table: 'authors' });
  assert.deepEqual(choice(noQueries + 'default_table: gone\n'), { table: 'authors' });
  assert.deepEqual(choice('version: 1\ntables: {}\n'), { empty: true });
});
test('the block source for a choice', () => {
  assert.equal(sdbOpeningSource('library', { query: 'unread_books' }), 'db: library\nquery: unread_books\n');
  assert.equal(sdbOpeningSource('my lib', { table: 'books' }), 'db: "my lib"\nsql: SELECT * FROM books\n');
});
