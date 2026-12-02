import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './load.mjs';

const { sdbFieldTypes } = load(['sdbFieldTypes']);
const def = (type, options = {}) => ({ name: 'f', type, options });
const run = (type, raw, options) => plain(sdbFieldTypes[type].check(raw, def(type, options), null));
const defs = (type, options) => plain(sdbFieldTypes[type].checkDef(def(type, options), null));

test('option lists', () => {
  assert.deepEqual(plain(sdbFieldTypes.number.options), ['min', 'max']);
  assert.deepEqual(plain(sdbFieldTypes.float.options), ['min', 'max', 'decimals']);
  assert.deepEqual(plain(sdbFieldTypes.autoindex.options), []);
  assert.deepEqual(plain(sdbFieldTypes.boolean.options), []);
});

// [type, value, options, expected]
const ok = (value) => ({ ok: true, value });
const bad = (message) => ({ ok: false, message });
const rows = [
  ['number', 1968, {}, ok(1968)],
  ['number', 0, { min: 0 }, ok(0)],
  ['number', -3, {}, ok(-3)],
  ['number', 1.5, {}, bad('must be a whole number')],
  ['number', '1968', {}, bad('must be a whole number')],
  ['number', true, {}, bad('must be a whole number')],
  ['number', 1999, { min: 2000 }, bad('must be at least 2000')],
  ['number', 11, { max: 10 }, bad('must be at most 10')],
  ['float', 4.5, {}, ok(4.5)],
  ['float', 5, { decimals: 1 }, ok(5)],
  ['float', 4.55, { decimals: 1 }, bad('must have at most 1 decimal place')],
  ['float', 4.555, { decimals: 2 }, bad('must have at most 2 decimal places')],
  ['float', 4.55, { decimals: 2 }, ok(4.55)],
  ['float', '4.5', {}, bad('must be a number')],
  ['float', NaN, {}, bad('must be a number')],
  ['float', Infinity, {}, bad('must be a number')],
  ['float', 0, { min: 0 }, ok(0)],
  ['float', -0.5, { min: 0 }, bad('must be at least 0')],
  ['float', 2.5, { max: 2 }, bad('must be at most 2')],
  ['autoindex', 1, {}, ok(1)],
  ['autoindex', 42, {}, ok(42)],
  ['autoindex', 0, {}, bad('must be a whole number above 0')],
  ['autoindex', 1.5, {}, bad('must be a whole number above 0')],
  ['autoindex', '3', {}, bad('must be a whole number above 0')],
  ['boolean', true, {}, ok(true)],
  ['boolean', false, {}, ok(false)],
  ['boolean', 'true', {}, bad('must be true or false')],
  ['boolean', 1, {}, bad('must be true or false')],
];
for (const [type, value, options, expected] of rows) {
  test(`${type} ${JSON.stringify(value)} ${JSON.stringify(options)}`, () => {
    assert.deepEqual(run(type, value, options), expected);
  });
}

test('number and float definitions', () => {
  assert.deepEqual(defs('number', { min: 0, max: 10 }), []);
  assert.deepEqual(defs('number', { min: 1.5 }), ['min must be a whole number']);
  assert.deepEqual(defs('number', { max: 'x' }), ['max must be a whole number']);
  assert.deepEqual(defs('float', { min: 0.5, max: 2 }), []);
  assert.deepEqual(defs('float', { min: 'a' }), ['min must be a number']);
  assert.deepEqual(defs('float', { max: 'a' }), ['max must be a number']);
  assert.deepEqual(defs('number', { min: 5, max: 1 }), ['min is more than max']);
  assert.deepEqual(defs('float', { min: 5, max: 1 }), ['min is more than max']);
  assert.deepEqual(defs('float', { decimals: 2 }), []);
  assert.deepEqual(defs('float', { decimals: 11 }), ['decimals must be a whole number from 0 to 10']);
  assert.deepEqual(defs('float', { decimals: -1 }), ['decimals must be a whole number from 0 to 10']);
  assert.deepEqual(defs('float', { decimals: 1.5 }), ['decimals must be a whole number from 0 to 10']);
  assert.deepEqual(defs('autoindex', {}), []);
  assert.deepEqual(defs('boolean', {}), []);
});

test('-0 is stored as 0', () => {
  for (const type of ['number', 'float']) assert.ok(Object.is(sdbFieldTypes[type].check(-0, def(type), null).value, 0), type);
});
test('whole numbers past 2^53 are refused, so none is rounded unseen', () => {
  const message = 'must be a whole number from -9007199254740991 to 9007199254740991';
  assert.deepEqual(run('number', 2 ** 53, {}), bad(message));
  assert.deepEqual(run('number', -(2 ** 53), {}), bad(message));
  assert.deepEqual(run('number', 2 ** 53 - 1, {}), ok(2 ** 53 - 1));
  assert.deepEqual(run('autoindex', 2 ** 53), bad('must be a whole number above 0'));
});
