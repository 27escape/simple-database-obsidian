import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain } from './load.mjs';

const { sdbParseQuery, sdbBindQuery, sdbQueryErrorText, sdbLoadDatabase } = load(['sdbParseQuery', 'sdbBindQuery', 'sdbQueryErrorText', 'sdbLoadDatabase']);
const lib = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');
const db = sdbLoadDatabase(lib, 'library', 'l.yaml');
const B = (sql) => sdbBindQuery(db, sdbParseQuery(sql));
const err = (sql) => { try { B(sql); } catch (e) { return sdbQueryErrorText(sql, e); } return null; };
test('columns, labels and editability', () => {
  const b = B('SELECT b.id, b.title, a.name AS author FROM books AS b JOIN authors AS a ON b.author_id = a.id');
  assert.deepEqual(plain(b.columns.map((c) => [c.key, c.label, c.source.alias, c.editable])),
    [['id', 'id', 'b', false], ['title', 'title', 'b', true], ['author', 'author', 'a', false]]);
  assert.deepEqual(plain(b.joins.map((j) => [j.kind, j.left])), [['many', false]]);
});
test('one-to-many when the ref is on the joined table, either side of =', () => {
  for (const on of ['b.author_id = a.id', 'a.id = b.author_id'])
    assert.equal(B(`SELECT a.name FROM authors AS a LEFT JOIN books AS b ON ${on}`).joins[0].kind, 'one');
});
test('SELECT * with a join names joined columns alias_field', () => {
  const keys = B('SELECT * FROM books AS b JOIN authors AS a ON b.author_id = a.id').columns.map((c) => c.key);
  assert.deepEqual(plain(keys), ['id', 'title', 'author_id', 'year', 'genre', 'status', 'owned', 'rating', 'a_id', 'a_name', 'a_country', 'a_born', 'a_note']);
});
test('COUNT(*)', () => {
  assert.deepEqual(plain(B('SELECT COUNT(*) AS unread FROM books').columns), [{ key: 'unread', label: 'unread', source: null, kind: 'number', editable: false }]);
  assert.equal(B('SELECT COUNT(*) FROM books').columns[0].key, 'count');
  assert.deepEqual(plain(B('SELECT SUM(b.year), AVG(year), MIN(rating), MAX(year), COUNT(*) FROM books AS b').columns.map((c) => [c.key, c.kind])),
    [['sum_year', 'number'], ['avg_year', 'number'], ['min_rating', 'number'], ['max_year', 'number'], ['count', 'number']]);
  assert.equal(B('SELECT MIN(born) FROM authors').columns[0].kind, 'date');
  assert.deepEqual(plain(B('SELECT MAX(born) FROM authors').columns[0].source), { index: 0, alias: 'authors', table: 'authors', field: 'born' });
  assert.equal(B('SELECT SUM(year) FROM books').columns[0].source, null);
});
test('ORDER BY an AS name, or a field not selected', () => {
  assert.deepEqual(plain(B('SELECT a.name AS author FROM books AS b JOIN authors AS a ON b.author_id = a.id ORDER BY author, b.year DESC').order.map((o) => [o.index, o.field, o.desc])),
    [[1, 'name', false], [0, 'year', true]]);
});
test('errors name the place and give hints', () => {
  assert.equal(err('SELECT titel FROM books'), "Unknown field 'titel' (did you mean 'title'?), at column 8");
  assert.equal(err('SELECT b.titel FROM books AS b'), "Unknown field 'titel' in books (did you mean 'title'?), at column 10");
  assert.equal(err('SELECT Title FROM books'), "Unknown field 'Title' (did you mean 'title'?), at column 8");
  assert.equal(err('SELECT title FROM Books'), "Unknown table 'Books' (did you mean 'books'?), at column 19");
  assert.equal(err('SELECT books.title FROM books AS b'), "Unknown table or alias 'books', at column 8");
  assert.equal(err('SELECT id FROM books JOIN authors ON books.author_id = authors.id'), "'id' is in more than one table (books, authors); write books.id or authors.id, at column 8");
  assert.equal(err('SELECT a.name, p.name FROM books AS b JOIN authors AS a ON b.author_id = a.id JOIN authors AS p ON b.author_id = p.id'),
    "Two columns are named 'name' (a.name, p.name); add AS to one, at column 18");
  assert.equal(err('SELECT b.title FROM books AS b JOIN authors AS b ON b.author_id = b.id'), "Two tables are called 'b'; give one a different AS name, at column 48");
  assert.equal(err('SELECT b.title FROM books AS b JOIN authors AS a ON b.year = a.id'),
    'JOIN needs ON a ref field = the primary key it refers to, such as b.author_id = a.id, at column 53');
});

test('SELECT * that would give two columns one name is an error, never a silent clash', () => {
  const d = sdbLoadDatabase('version: 1\ntables:\n  a:\n    next_id: 2\n    fields:\n      id: { type: autoindex }\n      name: { type: text }\n      b_id: { type: ref, table: b }\n      b_name: { type: text }\n    rows:\n      - { id: 1, name: x, b_id: 1, b_name: SHADOW }\n  b:\n    next_id: 2\n    fields:\n      id: { type: autoindex }\n      name: { type: text }\n    rows:\n      - { id: 1, name: REAL }\n', 'd', 'd.yaml');
  const sql = 'SELECT * FROM a JOIN b ON a.b_id = b.id';
  let msg = null;
  try { sdbBindQuery(d, sdbParseQuery(sql)); } catch (e) { msg = sdbQueryErrorText(sql, e); }
  assert.equal(msg, "SELECT * gives two columns named 'b_id' (a.b_id, b.id); list the columns, with AS for one of them, at column 8");
});
