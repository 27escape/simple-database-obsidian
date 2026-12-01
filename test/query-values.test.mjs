import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain } from './load.mjs';

const names = ['sdbKindOf', 'sdbValueFits', 'sdbCompareKind', 'sdbSortCompare', 'sdbDateTimeKey', 'sdbTodayString', 'sdbNowString', 'sdbLoadDatabase'];
const V = load(names);
const db = V.sdbLoadDatabase(fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8'), 'library', 'l.yaml');
const kind = (t, f) => V.sdbKindOf(db.tables.get(t).fields.find((x) => x.name === f), db);
test('kinds from field types', () => {
  assert.deepEqual(['id', 'title', 'author_id', 'year', 'genre', 'status', 'owned', 'rating'].map((f) => kind('books', f)),
    ['number', 'text', 'number', 'number', 'list', 'text', 'bool', 'number']);
  assert.deepEqual([kind('authors', 'born'), kind('authors', 'note')], ['date', 'text']);
  assert.equal(V.sdbKindOf({ type: 'datetime', options: {} }, db), 'datetime');
  assert.equal(V.sdbKindOf({ type: 'ref', options: { table: 'nope' } }, db), 'text');
});
test('fits', () => {
  assert.deepEqual([V.sdbValueFits('number', 3), V.sdbValueFits('number', 'soon'), V.sdbValueFits('date', '2026-02-30'), V.sdbValueFits('list', ['a'])], [true, false, false, true]);
});
test('compare by kind', () => {
  assert.equal(V.sdbCompareKind('number', 9, 10), -1);
  assert.equal(V.sdbCompareKind('text', 'apple', 'Banana'), -1);
  assert.equal(V.sdbCompareKind('text', 'B', 'b'), -1); // tie broken by code point
  assert.equal(V.sdbCompareKind('datetime', '2026-01-01 10:00', '2026-01-01 09:59:59'), 1);
  assert.equal(V.sdbCompareKind('datetime', '2026-01-01', '2026-01-01 00:00:00'), 0);
  assert.equal(V.sdbCompareKind('list', ['a'], ['a', 'b']), -1);
  assert.equal(V.sdbCompareKind('bool', false, true), -1);
});
test('sort order: good values, then bad ones, then empty', () => {
  const vals = [null, 'soon', 5, 2, 'later'];
  assert.deepEqual(plain(vals.slice().sort((a, b) => V.sdbSortCompare('number', a, b))), [2, 5, 'later', 'soon', null]);
});
test('today and now, local time', () => {
  const d = new Date(2026, 11, 1, 9, 5, 7);
  assert.equal(V.sdbTodayString(d), '2026-12-01');
  assert.equal(V.sdbNowString(d), '2026-12-01 09:05:07');
  assert.equal(V.sdbDateTimeKey('2026-12-01 09:05'), '2026-12-01 09:05:00');
});
