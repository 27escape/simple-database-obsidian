import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './load.mjs';

const { sdbFieldTypes } = load(['sdbFieldTypes']);
const def = (type, options = {}) => ({ name: 'f', type, options });
const run = (type, raw, options) => plain(sdbFieldTypes[type].check(raw, def(type, options), null));
const defs = (type, options) => plain(sdbFieldTypes[type].checkDef(def(type, options), null));

test('option lists', () => {
  for (const t of ['choice', 'tags', 'multichoice']) assert.deepEqual(plain(sdbFieldTypes[t].options), ['options']);
});

const ok = (value) => ({ ok: true, value });
const bad = (message) => ({ ok: false, message });
const O = { options: ['UK', 'US', 'Ireland', 'Other'] };
const NOT_LIST = 'must be a list, such as [a, b]';
const NOT_TEXT = 'must be a list of text values';
// [type, value, options, expected]
const rows = [
  ['choice', 'UK', O, ok('UK')],
  ['choice', 'uk', O, bad('must be one of: UK, US, Ireland, Other')],
  ['choice', 'France', O, bad('must be one of: UK, US, Ireland, Other')],
  ['choice', 3, O, bad('must be one of: UK, US, Ireland, Other')],
  ['tags', ['a', 'b'], {}, ok(['a', 'b'])],
  ['tags', ['new'], { options: ['fantasy'] }, ok(['new'])],
  ['tags', [], {}, ok([])],
  ['tags', 'a', {}, bad(NOT_LIST)],
  ['tags', { a: 1 }, {}, bad(NOT_LIST)],
  ['tags', [1], {}, bad(NOT_TEXT)],
  ['tags', ['a', null], {}, bad(NOT_TEXT)],
  ['tags', [''], {}, bad(NOT_TEXT)],
  ['tags', ['a', 'b', 'a'], {}, bad("lists 'a' twice")],
  ['multichoice', ['a', 'b'], { options: ['a', 'b', 'c'] }, ok(['a', 'b'])],
  ['multichoice', [], { options: ['a'] }, ok([])],
  ['multichoice', ['a', 'z'], { options: ['a', 'b'] }, bad("'z' isn't one of: a, b")],
  ['multichoice', 'a', { options: ['a'] }, bad(NOT_LIST)],
  ['multichoice', [2], { options: ['a'] }, bad(NOT_TEXT)],
  ['multichoice', ['a', 'a'], { options: ['a'] }, bad("lists 'a' twice")],
];
for (const [type, value, options, expected] of rows) {
  test(`${type} ${JSON.stringify(value)} ${JSON.stringify(options)}`, () => {
    assert.deepEqual(run(type, value, options), expected);
  });
}

test('list definitions', () => {
  const need = ['needs an options list, such as [a, b]'];
  for (const t of ['choice', 'multichoice']) {
    assert.deepEqual(defs(t, { options: ['a', 'b'] }), []);
    assert.deepEqual(defs(t, {}), need);
    assert.deepEqual(defs(t, { options: [] }), need);
    assert.deepEqual(defs(t, { options: 'a' }), need);
    assert.deepEqual(defs(t, { options: [1] }), need);
    assert.deepEqual(defs(t, { options: [''] }), need);
    assert.deepEqual(defs(t, { options: ['a', 'b', 'a'] }), ["options lists 'a' twice"]);
  }
  assert.deepEqual(defs('tags', {}), []);
  assert.deepEqual(defs('tags', { options: ['a'] }), []);
  assert.deepEqual(defs('tags', { options: [] }), need);
  assert.deepEqual(defs('tags', { options: ['a', 'a'] }), ["options lists 'a' twice"]);
});
