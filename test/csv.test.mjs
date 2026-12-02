import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './load.mjs';

const { sdbParseCsv, sdbWriteCsv, sdbCsvValue } = load(['sdbParseCsv', 'sdbWriteCsv', 'sdbCsvValue']);
const P = (t) => plain(sdbParseCsv(t));

test('parses spreadsheet output', () => {
  assert.deepEqual(P('﻿a,b\r\n1,"x, ""y""\r\nz"\r\n\r\n2,\r\n'), { ok: true, rows: [['a', 'b'], ['1', 'x, "y"\r\nz'], ['2', '']] });
  assert.deepEqual(P('a,b\n1,"x, ""y""\nz"\n\n2,\n'), { ok: true, rows: [['a', 'b'], ['1', 'x, "y"\nz'], ['2', '']] });
  assert.deepEqual(P('a,b\r1,"x, ""y""\rz"\r\r2,\r'), { ok: true, rows: [['a', 'b'], ['1', 'x, "y"\rz'], ['2', '']] });
  assert.deepEqual(P('a,b\n1,2'), { ok: true, rows: [['a', 'b'], ['1', '2']] });
});

test('unclosed quote', () => {
  assert.deepEqual(P('a\n"oops\n'), { ok: false, message: 'Line 2: a quoted value is never closed' });
  assert.deepEqual(P('a\n"two\nlines",x\n"oops'), { ok: false, message: 'Line 4: a quoted value is never closed' });
});

test('quote inside an unquoted value is text', () => {
  assert.deepEqual(P('a\nsay "hi"\n'), { ok: true, rows: [['a'], ['say "hi"']] });
});

test('writes RFC 4180', () => {
  const rows = [['a', 'b'], ['x, y', 'say "hi"'], [' pad', 'line\nbreak']];
  const text = sdbWriteCsv(rows);
  assert.equal(text, 'a,b\r\n"x, y","say ""hi"""\r\n" pad","line\nbreak"\r\n');
  assert.deepEqual(P(text), { ok: true, rows });
});

test('values as stored', () => {
  const tags = { name: 'g', type: 'tags', options: {} };
  assert.deepEqual([sdbCsvValue(null, null), sdbCsvValue(tags, ['a', 'b']), sdbCsvValue(null, true), sdbCsvValue(null, 4.5), sdbCsvValue(null, '[[Attachments/x.png]]'), sdbCsvValue(null, undefined), sdbCsvValue(null, false), sdbCsvValue(null, 0)],
    ['', 'a;b', 'true', '4.5', '[[Attachments/x.png]]', '', 'false', '0']);
});
