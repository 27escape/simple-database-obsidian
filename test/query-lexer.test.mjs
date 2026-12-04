import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain } from './load.mjs';

const { sdbLex, sdbQueryErrorText, SdbQueryError } = load(['sdbLex', 'sdbQueryErrorText', 'SdbQueryError']);
const T = (sql) => plain(sdbLex(sql).map((t) => [t.type, t.value]));
test('tokens, case and comments', () => {
  assert.deepEqual(T("select Title, b.year FROM books AS b -- note\nWHERE x = 'O''Brien' AND n >= 2.5 AND d <> :when;"), [
    ['kw', 'SELECT'], ['ident', 'Title'], ['punct', ','], ['ident', 'b'], ['punct', '.'], ['ident', 'year'], ['kw', 'FROM'],
    ['ident', 'books'], ['kw', 'AS'], ['ident', 'b'], ['kw', 'WHERE'], ['ident', 'x'], ['op', '='], ['string', "O'Brien"],
    ['kw', 'AND'], ['ident', 'n'], ['op', '>='], ['number', 2.5], ['kw', 'AND'], ['ident', 'd'], ['op', '!='], ['param', 'when'],
    ['punct', ';'], ['eof', null]]);
});
test('offsets', () => {
  assert.deepEqual(plain(sdbLex('SELECT  a').map((t) => t.offset)), [0, 8, 9]);
});
const errText = (sql) => { try { sdbLex(sql); } catch (e) { assert.ok(e instanceof SdbQueryError); return sdbQueryErrorText(sql, e); } return null; };
test('lexer errors with positions', () => {
  assert.equal(errText("SELECT a FROM t WHERE a = 'open"), 'This text has no closing quote, at column 27');
  assert.equal(errText('SELECT a FROM t WHERE a = "x"'), "Use single quotes for text, such as 'Le Guin', at column 27");
  assert.equal(errText('SELECT a\nFROM t # x'), "Unexpected character '#', at line 2, column 8");
});
