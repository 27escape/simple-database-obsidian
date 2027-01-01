import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain } from './load.mjs';

const { sdbRunQuery, sdbLoadDatabase } = load(['sdbRunQuery', 'sdbLoadDatabase']);
const lib = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');
const db = sdbLoadDatabase(lib, 'library', 'l.sdb');
const now = new Date(2026, 11, 1, 12, 0, 0);
const ids = (where, params = {}, d = db) => {
  const r = sdbRunQuery(d, `SELECT id FROM books WHERE ${where}`, params, { now });
  assert.equal(r.ok, true, r.message);
  return plain(r.result.rows.map((x) => x.cells[0]));
};
const err = (where, params = {}) => sdbRunQuery(db, `SELECT id FROM books WHERE ${where}`, params, { now }).message;
test('comparisons and logic', () => {
  assert.deepEqual(ids("status != 'read'"), [2, 5]);
  assert.deepEqual(ids('year >= 1974 AND year < 2000'), [2, 3]);
  assert.deepEqual(ids("status = 'read' OR owned = false"), [1, 3]);
  assert.deepEqual(ids("NOT (status = 'read')"), [2, 5]);
  assert.deepEqual(ids("status IN ('read', 'unread')"), [1, 3, 5]);
  assert.deepEqual(ids("status NOT IN ('read')"), [2, 5]);
  assert.deepEqual(ids('year BETWEEN 1968 AND 1974'), [1, 2]);
  assert.deepEqual(ids("status = 'READ'"), []);
});
test('three-valued logic: empty values are unknown', () => {
  assert.deepEqual(ids('rating > 4'), [1, 3]);
  assert.deepEqual(ids('NOT rating > 4'), []);
  assert.deepEqual(ids('rating IS NULL'), [2, 5]);
  assert.deepEqual(ids('rating IS NOT NULL OR year > 2000'), [1, 3, 5]);
});
test('a bad value is unknown, not empty', () => {
  const bad = sdbLoadDatabase(lib.replace('year: 1974', 'year: soon'), 'l', 'l.sdb');
  assert.deepEqual(ids('year > 1000', {}, bad), [1, 3, 5]);
  assert.deepEqual(ids('year IS NULL', {}, bad), []);
});
test('LIKE is case-insensitive, and only % and _ are wildcards', () => {
  assert.deepEqual(ids("title LIKE '%guards%'"), [3]);
  assert.deepEqual(ids("title LIKE 'a_wizard%'"), [1]);
  assert.deepEqual(ids("title NOT LIKE '%e%'"), [3]);
  const odd = sdbLoadDatabase(lib.replace('title: Normal People', "title: 'O''Brien (C++) [a.b] $^\\x'"), 'l', 'l.sdb');
  assert.deepEqual(ids("title LIKE 'o''brien (c++) [a.b] $^\\x'", {}, odd), [5]);
  assert.deepEqual(ids("title LIKE 'o''brien (c++) [a_b] %'", {}, odd), [5]);
  assert.deepEqual(ids("title LIKE 'o''brien (c+) %'", {}, odd), []);
});
test('CONTAINS on tags, case-insensitive', () => {
  assert.deepEqual(ids("genre CONTAINS 'Fantasy'"), [1, 2, 3]);
});
test('parameters', () => {
  assert.deepEqual(ids('year > :y', { y: 1980 }), [3, 5]);
  assert.deepEqual(ids('title LIKE :t', { t: '%people' }), [5]);
  assert.equal(err('year > :y'), 'No value for :y; add it under params, at column 35');
  assert.equal(err('year > :y', { y: 'soon' }), ':y must be a number here, at column 35');
});
test('dates, today and now', () => {
  const adb = (where) => plain(sdbRunQuery(db, `SELECT id FROM authors WHERE ${where}`, {}, { now }).result.rows.map((x) => x.cells[0]));
  assert.deepEqual(adb("born < '1950-01-01'"), [1, 2]);
  assert.deepEqual(adb('born < today'), [1, 2, 3]);
  assert.deepEqual(adb("born LIKE '19%-02-%'"), [3]);
});
test('kind errors', () => {
  assert.equal(err("year = 'x'"), 'year is a number field: compare it with a number such as 3, at column 35');
  assert.equal(err('title = 3'), "title is a text field: compare it with text in single quotes, such as 'abc', at column 36");
  assert.equal(err("genre = 'fantasy'"), "genre is a list field: use CONTAINS, such as genre CONTAINS 'fantasy', at column 28");
  assert.equal(err("year LIKE '19%'"), 'LIKE works on text; year is a number field, at column 28');
  assert.equal(err("year CONTAINS 'x'"), 'CONTAINS works on text, tags and multichoice fields; year is a number field, at column 28');
  assert.equal(err('year = title'), "year and title can't be compared: a number field and a text field, at column 28");
  assert.equal(err('1 = 1'), 'A comparison needs a field on one side, at column 28');
  assert.equal(err('rating = NULL'), 'Use IS NULL or IS NOT NULL to test for an empty value, at column 37');
  assert.equal(err('year > now'), 'year is a number field: compare it with a number such as 3, at column 35');
});

test('CONTAINS on text finds part of the value, with % and _ as themselves', () => {
  const d = sdbLoadDatabase(['version: 1', 'tables:', '  t:', '    fields:', '      id: { type: autoindex }', '      a: { type: text }', '      l: { type: link }', '    rows:',
    '      - { id: 1, a: Save 50% now, l: "[[War diary]]" }', '      - { id: 2, a: Save 500 }', '      - { id: 3, a: The War }', '      - { id: 4 }', ''].join('\n'), 't', 't.sdb');
  const at = (w) => plain(sdbRunQuery(d, `SELECT id FROM t WHERE ${w}`).result.rows.map((r) => r.cells[0]));
  assert.deepEqual(at("a CONTAINS '50%'"), [1]);
  assert.deepEqual(at("a CONTAINS 'WAR'"), [3]);
  assert.deepEqual(at("l CONTAINS 'war d'"), [1]);
  assert.deepEqual(at("NOT a CONTAINS 'save'"), [3]);
});
