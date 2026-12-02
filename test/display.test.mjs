import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain } from './load.mjs';

const N = ['sdbHasValue', 'sdbFormatDate', 'sdbColumnInfo', 'sdbCellText', 'sdbParseLink', 'sdbRunQuery', 'sdbLoadDatabase'];
const D = load(N);
const lib = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');
const db = D.sdbLoadDatabase(lib, 'library', 'l.yaml');
test('has value', () => {
  assert.deepEqual([null, '', false, [], 0, 'x', ['a'], true].map(D.sdbHasValue), [false, false, false, false, true, true, true, true]);
});
test('date formats', () => {
  assert.equal(D.sdbFormatDate('1929-10-21', 'DD/MM/YYYY'), '21/10/1929');
  assert.equal(D.sdbFormatDate('2026-12-01 09:05', 'YYYY-MM-DD HH:mm:ss'), '2026-12-01 09:05:00');
  assert.equal(D.sdbFormatDate('soon', 'DD/MM/YYYY'), 'soon');
});
test('cell text by type', () => {
  const rs = D.sdbRunQuery(db, 'SELECT b.title, b.author_id, b.genre, b.owned, b.rating, a.born, a.note FROM books AS b JOIN authors AS a ON b.author_id = a.id ORDER BY b.id').result;
  const info = D.sdbColumnInfo(db, rs);
  const row = (i) => rs.rows[i].cells.map((v, c) => D.sdbCellText(info[c], v, 'DD/MM/YYYY').text);
  assert.deepEqual(plain(row(0)), ['A Wizard of Earthsea', 'Ursula K. Le Guin', 'fantasy', '✓', '4.5', '21/10/1929', 'Le Guin']);
  assert.deepEqual(plain(row(1).slice(2, 5)), ['sci-fi, fantasy', '✓', '']);
});
test('bad values show as typed, marked bad', () => {
  const bad = D.sdbLoadDatabase(lib.replace('author_id: 2, year: 1989', 'author_id: 9, year: soon'), 'l', 'l.yaml');
  const rs = D.sdbRunQuery(bad, 'SELECT year, author_id FROM books WHERE id = 3').result;
  const info = D.sdbColumnInfo(bad, rs);
  assert.deepEqual(plain(rs.rows[0].cells.map((v, c) => D.sdbCellText(info[c], v, 'YYYY-MM-DD'))), [{ text: 'soon', bad: true }, { text: '9', bad: true }]);
});
test('links', () => {
  assert.deepEqual(plain(D.sdbParseLink('[[Le Guin|Ursula]]')), { target: 'Le Guin', alias: 'Ursula' });
  assert.equal(D.sdbParseLink('Le Guin'), null);
});
test('a ref shown by a date field uses the date format', () => {
  const d = D.sdbLoadDatabase(lib.replace(/display: name/, 'display: born'), 'l', 'l.yaml');
  const rs = D.sdbRunQuery(d, 'SELECT author_id FROM books WHERE id = 1').result;
  const info = D.sdbColumnInfo(d, rs, 'DD/MM/YYYY');
  assert.equal(D.sdbCellText(info[0], rs.rows[0].cells[0], 'DD/MM/YYYY').text, '21/10/1929');
});
