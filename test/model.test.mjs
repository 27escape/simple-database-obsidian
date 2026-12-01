import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './load.mjs';
const m = load(['sdbIsEmpty', 'sdbCompareCodePoints', 'sdbHash', 'sdbProblem', 'sdbProblemText', 'sdbClosest', 'sdbUnknownKeyMessage', 'SDB_NAME_RE']);

test('empty values', () => {
  for (const v of [null, undefined, '', []]) assert.equal(m.sdbIsEmpty(v), true);
  for (const v of [0, false, ' ', ['a']]) assert.equal(m.sdbIsEmpty(v), false);
});
test('code point order, not UTF-16 order', () => {
  assert.equal(m.sdbCompareCodePoints('～', '😀'), -1); // U+FF5E < U+1F600
  assert.equal(m.sdbCompareCodePoints('B', 'a'), -1);
  assert.equal(m.sdbCompareCodePoints('ab', 'a'), 1);
  assert.equal(m.sdbCompareCodePoints('é', 'é'), 0);
});
test('hash is stable and sensitive', () => {
  assert.equal(m.sdbHash('abc'), m.sdbHash('abc'));
  assert.notEqual(m.sdbHash('abc'), m.sdbHash('abd'));
});
test('problems carry position and print it', () => {
  const p = m.sdbProblem('error', 'parse', 'bad indentation', { line: 42, col: 7 }, []);
  assert.deepEqual(plain(p), { severity: 'error', kind: 'parse', message: 'bad indentation', line: 42, col: 7, path: [] });
  assert.equal(m.sdbProblemText(p), 'line 42, column 7: bad indentation');
  assert.equal(m.sdbProblemText(m.sdbProblem('warning', 'data', 'x', null, [])), 'x');
});
test('did you mean', () => {
  assert.equal(m.sdbClosest('requird', ['required', 'unique']), 'required');
  assert.equal(m.sdbClosest('zzzzzz', ['required']), null);
  assert.equal(m.sdbUnknownKeyMessage('requird', ['required']), "Unknown key 'requird'; did you mean 'required'?");
  assert.equal(m.sdbUnknownKeyMessage('colour', ['required']), "Unknown key 'colour'");
});
test('names', () => {
  for (const n of ['books', 'a1', 'B_2']) assert.match(n, m.SDB_NAME_RE);
  for (const n of ['1a', '_a', 'a-b', 'a b', '']) assert.doesNotMatch(n, m.SDB_NAME_RE);
});
