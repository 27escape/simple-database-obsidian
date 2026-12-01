import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain } from './load.mjs';

const { sdbConvertValue, sdbLoadDatabase } = load(['sdbConvertValue', 'sdbLoadDatabase']);
const db = sdbLoadDatabase(fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8'), 'library', 'l.yaml');
const F = (type, options = {}) => ({ name: 'x', type, options, required: false, unique: false });
const C = (v, type, options) => plain(sdbConvertValue(v, F(type, options), db));
test('to numbers', () => {
  assert.deepEqual([C('42', 'number'), C(' 7 ', 'number'), C(4.0, 'number'), C(4.5, 'number'), C('soon', 'number')],
    [{ ok: true, value: 42 }, { ok: true, value: 7 }, { ok: true, value: 4 }, { ok: false }, { ok: false }]);
  assert.deepEqual(C('4.5', 'float'), { ok: true, value: 4.5 });
});
test('to text, link and boolean', () => {
  assert.deepEqual([C(1968, 'text'), C(['a', 'b'], 'text'), C(true, 'text')], [{ ok: true, value: '1968' }, { ok: true, value: 'a, b' }, { ok: true, value: 'true' }]);
  assert.deepEqual(C('Le Guin', 'link'), { ok: true, value: '[[Le Guin]]' });
  assert.deepEqual(['Yes', 'n', 1, 0, 'maybe'].map((v) => C(v, 'boolean')), [{ ok: true, value: true }, { ok: true, value: false }, { ok: true, value: true }, { ok: true, value: false }, { ok: false }]);
});
test('to lists, choice, dates and refs', () => {
  assert.deepEqual(C('fantasy, comedy', 'tags'), { ok: true, value: ['fantasy', 'comedy'] });
  assert.deepEqual(C('a, z', 'multichoice', { options: ['a', 'b'] }), { ok: false });
  assert.deepEqual([C('read', 'choice', { options: ['read'] }), C('gone', 'choice', { options: ['read'] })], [{ ok: true, value: 'read' }, { ok: false }]);
  assert.deepEqual([C('2026-12-01 09:30', 'date'), C('2026-12-01', 'datetime'), C('soon', 'date')], [{ ok: true, value: '2026-12-01' }, { ok: true, value: '2026-12-01 00:00' }, { ok: false }]);
  assert.deepEqual([C('2', 'ref', { table: 'authors' }), C(null, 'ref', { table: 'authors' })], [{ ok: true, value: 2 }, { ok: true, value: null }]);
});
