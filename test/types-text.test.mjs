import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './load.mjs';

const { sdbFieldTypes, sdbLoadDatabase, sdbSerialize } = load(['sdbFieldTypes', 'sdbLoadDatabase', 'sdbSerialize']);
const T = sdbFieldTypes.text;
const def = (options) => ({ name: 'f', type: 'text', options });
const ok = (raw, d) => plain(T.check(raw, d, null));

test('text values', () => {
  assert.deepEqual(ok('abc', def({})), { ok: true, value: 'abc' });
  assert.deepEqual(ok(1984, def({})), { ok: true, value: '1984' });
  assert.deepEqual(ok(true, def({})), { ok: false, message: 'must be text' });
  assert.equal(ok('😀😀😀', def({ max_length: 3 })).ok, true);
  assert.deepEqual(ok('abcd', def({ max_length: 3 })), { ok: false, message: 'must be at most 3 characters' });
});
test('patterns: any match, whole value, messages', () => {
  const phone = def({ patterns: ['uk_phone', 'phone_international'], message: 'Enter a UK number or one starting with +' });
  for (const v of ['07700 900123', '07700900123', '+44 7700 900123', '+447700900123']) assert.equal(ok(v, phone).ok, true, v);
  assert.deepEqual(ok('hello', phone), { ok: false, message: 'Enter a UK number or one starting with +' });
  const site = def({ ignore_case: true, patterns: ['uk_postcode', { regex: '[A-Z]{2}[0-9]{4}', message: 'Or a site code, such as AB1234' }] });
  for (const v of ['SW1A 1AA', 'sw1a 1aa', 'ab1234']) assert.equal(ok(v, site).ok, true, v);
  assert.deepEqual(ok('nope', site), { ok: false, message: 'Or a site code, such as AB1234' });
  assert.deepEqual(ok('x', def({ patterns: ['email', 'us_zip'] })).message,
    'Enter an email address, such as name@example.com; Enter a US ZIP code, such as 12345 or 12345-6789');
  assert.equal(ok('ab', def({ patterns: [{ regex: 'a' }] })).ok, false); // anchored
});
test('text definitions', () => {
  assert.deepEqual(plain(T.checkDef(def({ patterns: ['uk_post'] }), null)), ["Unknown pattern preset 'uk_post'; did you mean 'uk_postcode'?"]);
  assert.match(T.checkDef(def({ patterns: ['email', { regex: '(' }] }), null)[0], /^Pattern 2 isn't a valid regular expression: /);
  assert.deepEqual(plain(T.checkDef(def({ max_length: 0 }), null)), ['max_length must be a whole number above 0']);
  assert.deepEqual(plain(T.checkDef(def({ max_length: 80, patterns: ['email'] }), null)), []);
});

test('multiline is a yes or no option', () => {
  assert.deepEqual(plain(T.checkDef(def({ multiline: true }))), []);
  assert.deepEqual(plain(T.checkDef(def({ multiline: 1 }))), ['multiline must be true or false']);
  const text = 'version: 1\n\ntables:\n  t:\n    next_id: 2\n    fields:\n      id:\n        type: autoindex\n      n:\n        type: text\n        multiline: true\n    rows:\n      - { id: 1, n: "a\\nb: #c" }\n';
  const d = sdbLoadDatabase(text, 't', 't.sdb');
  assert.deepEqual(plain(d.problems), []);
  assert.equal(d.tables.get('t').rows[0].values.n, 'a\nb: #c');
  assert.match(sdbSerialize(d), /multiline: true/);
  assert.equal(sdbLoadDatabase(sdbSerialize(d), 't', 't.sdb').tables.get('t').rows[0].values.n, 'a\nb: #c');
});
