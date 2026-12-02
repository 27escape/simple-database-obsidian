import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain } from './load.mjs';

const { sdbCheckRowValues, sdbLoadDatabase } = load(['sdbCheckRowValues', 'sdbLoadDatabase']);
const db = sdbLoadDatabase(fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8'), 'library', 'l.yaml');
const C = (values, pk = null, table = 'books') => plain(sdbCheckRowValues(db, table, values, pk));
test('a good new row', () => {
  const r = C({ title: 'Mort', author_id: 2, year: 1987, genre: ['comedy'], status: 'read', owned: true, rating: 4.5, extra: 'x' });
  assert.deepEqual(r.errors, {});
  assert.equal('extra' in r.values, false);
  assert.equal(r.values.year, 1987);
});
test('messages per field', () => {
  assert.deepEqual(C({ title: '', author_id: 9, year: 99, status: 'maybe', rating: 4.55 }).errors, {
    title: 'is required', author_id: 'no row in authors has this key', year: 'must be at least 1000',
    status: 'must be one of: unread, reading, read', rating: 'must have at most 1 decimal place',
  });
});
test('empty values become null; optional fields may be empty', () => {
  const r = C({ title: 'X', author_id: 1, year: '', genre: [] });
  assert.deepEqual([r.errors, r.values.year, r.values.genre], [{}, null, null]);
});
test('unique and key clashes, except with the row itself', () => {
  const t = 'version: 1\ntables:\n  c:\n    primary_key: code\n    fields:\n      code: { type: text, required: true, unique: true }\n      name: { type: text, unique: true }\n    rows:\n      - { code: UK, name: Britain }\n      - { code: US, name: States }\n';
  const d = sdbLoadDatabase(t, 'c', 'c.yaml');
  assert.deepEqual(plain(sdbCheckRowValues(d, 'c', { code: 'US', name: 'Britain' }, null).errors), { code: 'already used by row US', name: 'already used by row UK' });
  assert.deepEqual(plain(sdbCheckRowValues(d, 'c', { code: 'UK', name: 'Britain' }, 'UK').errors), {});
});
test('text made only of spaces counts as empty', () => {
  const r = C({ title: '   ', author_id: 1 });
  assert.deepEqual([r.errors.title, r.values.title], ['is required', null]);
});
test('a text key is trimmed before it is checked and saved', () => {
  const t = 'version: 1\ntables:\n  c:\n    primary_key: code\n    fields:\n      code: { type: text, required: true }\n    rows:\n      - { code: UK }\n';
  const d = sdbLoadDatabase(t, 'c', 'c.yaml');
  assert.deepEqual(plain(sdbCheckRowValues(d, 'c', { code: ' FR ' }, null)), { values: { code: 'FR' }, errors: {} });
  assert.deepEqual(plain(sdbCheckRowValues(d, 'c', { code: 'UK ' }, null).errors), { code: 'already used by row UK' });
});
