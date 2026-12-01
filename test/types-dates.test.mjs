import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './load.mjs';

const { sdbFieldTypes, sdbIsDate, sdbIsDateTime } = load(['sdbFieldTypes', 'sdbIsDate', 'sdbIsDateTime']);
const def = (type, options = {}) => ({ name: 'f', type, options });
const run = (type, raw, options) => plain(sdbFieldTypes[type].check(raw, def(type, options), null));
const defs = (type, options) => plain(sdbFieldTypes[type].checkDef(def(type, options), null));

test('option lists', () => {
  assert.deepEqual(plain(sdbFieldTypes.date.options), ['min', 'max']);
  assert.deepEqual(plain(sdbFieldTypes.datetime.options), []);
});

test('sdbIsDate', () => {
  for (const s of ['2024-02-29', '2000-02-29', '2026-12-01', '2026-01-31', '2026-04-30', '0001-01-01']) assert.equal(sdbIsDate(s), true, s);
  for (const s of ['2023-02-29', '1900-02-29', '2026-04-31', '2026-13-01', '2026-00-10', '2026-01-00',
    '2026-1-5', '2026-12-01T10:00', '', ' 2026-12-01', '2026-12-01 ', '26-12-01', 20261201, null, undefined]) {
    assert.equal(sdbIsDate(s), false, String(s));
  }
});

test('sdbIsDateTime', () => {
  for (const s of ['2026-12-01 10:00', '2026-12-01 00:00', '2026-12-01 23:59:59', '2024-02-29 12:30:15']) assert.equal(sdbIsDateTime(s), true, s);
  for (const s of ['2026-12-01 24:00', '2026-12-01 10:60', '2026-12-01 10:00:60', '2026-12-01T10:00', '2026-12-01',
    '2026-12-01 1:00', '2026-12-01 10:0', '2023-02-29 10:00', '2026-12-01  10:00', '2026-12-01 10:00:', '2026-12-01 10', 5, null]) {
    assert.equal(sdbIsDateTime(s), false, String(s));
  }
});

const ok = (value) => ({ ok: true, value });
const bad = (message) => ({ ok: false, message });
const DATE_MSG = 'must be a date, YYYY-MM-DD';
const DT_MSG = 'must be a date and time, YYYY-MM-DD HH:MM or YYYY-MM-DD HH:MM:SS';
const rows = [
  ['date', '2024-02-29', {}, ok('2024-02-29')],
  ['date', '2023-02-29', {}, bad(DATE_MSG)],
  ['date', '2026-1-5', {}, bad(DATE_MSG)],
  ['date', 20260101, {}, bad(DATE_MSG)],
  ['date', '1999-12-31', { min: '2000-01-01' }, bad('must be on or after 2000-01-01')],
  ['date', '2000-01-01', { min: '2000-01-01' }, ok('2000-01-01')],
  ['date', '2030-01-02', { max: '2030-01-01' }, bad('must be on or before 2030-01-01')],
  ['date', '2030-01-01', { max: '2030-01-01' }, ok('2030-01-01')],
  ['datetime', '2026-12-01 10:00', {}, ok('2026-12-01 10:00')],
  ['datetime', '2026-12-01 23:59:59', {}, ok('2026-12-01 23:59:59')],
  ['datetime', '2026-12-01 24:00', {}, bad(DT_MSG)],
  ['datetime', '2026-12-01T10:00', {}, bad(DT_MSG)],
  ['datetime', '2026-12-01', {}, bad(DT_MSG)],
];
for (const [type, value, options, expected] of rows) {
  test(`${type} ${JSON.stringify(value)} ${JSON.stringify(options)}`, () => {
    assert.deepEqual(run(type, value, options), expected);
  });
}

test('date definitions', () => {
  assert.deepEqual(defs('date', {}), []);
  assert.deepEqual(defs('date', { min: '2000-01-01', max: '2030-01-01' }), []);
  assert.deepEqual(defs('date', { min: 'soon' }), ['min must be a date, YYYY-MM-DD']);
  assert.deepEqual(defs('date', { max: 2030 }), ['max must be a date, YYYY-MM-DD']);
  assert.deepEqual(defs('date', { min: '2023-02-29' }), ['min must be a date, YYYY-MM-DD']);
  assert.deepEqual(defs('datetime', {}), []);
});
