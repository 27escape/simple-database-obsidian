import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain } from './load.mjs';

const { sdbAnalyseSchemaOps, sdbLoadDatabase } = load(['sdbAnalyseSchemaOps', 'sdbLoadDatabase']);
const lib = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');
const db = sdbLoadDatabase(lib, 'library', 'l.yaml');
const ctx = { now: new Date(2026, 11, 1), updateQueries: true };
const items = (ops, c = ctx) => plain(sdbAnalyseSchemaOps(db, ops, c).items.map((i) => [i.level, i.message]));
test('remove a field: rows losing values, queries and views that break', () => {
  assert.deepEqual(items([{ op: 'removeField', table: 'books', field: 'rating' }]), [
    ['info', 'books.rating: 2 rows lose their value'],
    ['warn', "Saved query 'books_with_authors' uses books.rating and will break"],
    ['warn', "Saved query 'by_author' uses books.rating and will break"],
    ['warn', "Saved view 'reading_list' uses rating and will need changing"],
    ['warn', "Saved query 'books_with_authors': Unknown field 'rating' in books, at column 55"],
    ['warn', "Saved query 'by_author': Unknown field 'rating' in books, at column 27"],
  ]);
});
test('rename with queries updated: told, nothing breaks', () => {
  assert.deepEqual(items([{ op: 'renameField', table: 'books', field: 'rating', to: 'stars' }]), [
    ['info', "Saved query 'books_with_authors' will be updated"], ['info', "Saved query 'by_author' will be updated"],
    ['info', "Saved view 'reading_list' will be updated"]]);
});
test('type change failures, required fields and shrunk options are reported, not refused', () => {
  const r = sdbAnalyseSchemaOps(db, [{ op: 'changeType', table: 'books', field: 'year', type: 'boolean', options: {} },
    { op: 'addField', table: 'books', field: { name: 'isbn', type: 'text', required: true } }], ctx);
  assert.equal(r.ok, true);
  const m = r.items.map((i) => i.message);
  assert.ok(m.includes("books.year: 4 rows couldn't be converted and are kept as they were (rows 1, 2, 3, 5)"));
  assert.ok(m.includes('books row 1, isbn: is required'));
});
test('refused: an op refusal, or a change that would make the file read-only', () => {
  assert.deepEqual(items([{ op: 'removeTable', table: 'authors' }]), [['refuse', "authors can't be removed: books.author_id refers to it"]]);
  const r = sdbAnalyseSchemaOps(db, [{ op: 'changeField', table: 'books', field: 'status', set: { options: { options: [] } } }], ctx);
  assert.equal(r.ok, false);
  assert.match(r.items[0].message, /^This would make the file read-only: line \d+, column \d+: books\.status: needs an options list/);
});
