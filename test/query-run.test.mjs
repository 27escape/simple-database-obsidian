import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain } from './load.mjs';

const { sdbRunQuery, sdbLoadDatabase } = load(['sdbRunQuery', 'sdbLoadDatabase']);
const lib = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');
const db = sdbLoadDatabase(lib, 'library', 'l.sdb');
const Q = (sql, params, d = db) => sdbRunQuery(d, sql, params);
const cells = (r) => { assert.equal(r.ok, true, r.message); return plain(r.result.rows.map((x) => x.cells)); };
test('plain select in key order', () => {
  assert.deepEqual(cells(Q('SELECT id, title FROM books')), [[1, 'A Wizard of Earthsea'], [2, 'The Dispossessed'], [3, 'Guards! Guards!'], [5, 'Normal People']]);
});
test('many-to-one join, ResultSet shape', () => {
  const r = Q('SELECT b.title, a.name AS author FROM books AS b JOIN authors AS a ON b.author_id = a.id ORDER BY author, b.title');
  assert.deepEqual(cells(r), [['Normal People', 'Sally Rooney'], ['Guards! Guards!', 'Terry Pratchett'], ['A Wizard of Earthsea', 'Ursula K. Le Guin'], ['The Dispossessed', 'Ursula K. Le Guin']]);
  assert.equal(r.result.mainTable, 'books');
  assert.deepEqual(plain(r.result.rows[0].keys), { b: 5, a: 3 });
  assert.equal(r.result.rows[0].pk, 5);
  assert.deepEqual(plain(r.result.columns[1]), { key: 'author', label: 'author', source: { index: 1, alias: 'a', table: 'authors', field: 'name' }, editable: false });
});
test('one-to-many and LEFT JOIN', () => {
  const extra = sdbLoadDatabase(lib.replace('      - { id: 3, name: Sally Rooney', '      - { id: 4, name: Nobody, country: UK }\n      - { id: 3, name: Sally Rooney').replace('next_id: 4', 'next_id: 5'), 'l', 'l.sdb');
  assert.deepEqual(cells(Q('SELECT a.name, b.title FROM authors AS a LEFT JOIN books AS b ON b.author_id = a.id', {}, extra)), [
    ['Ursula K. Le Guin', 'A Wizard of Earthsea'], ['Ursula K. Le Guin', 'The Dispossessed'], ['Terry Pratchett', 'Guards! Guards!'],
    ['Sally Rooney', 'Normal People'], ['Nobody', null]]);
  assert.equal(cells(Q('SELECT a.name, b.title FROM authors AS a JOIN books AS b ON b.author_id = a.id', {}, extra)).length, 4);
});
test('ORDER BY DESC keeps empty values last', () => {
  assert.deepEqual(cells(Q('SELECT id, rating FROM books ORDER BY rating DESC')), [[3, 5], [1, 4.5], [2, null], [5, null]]);
  assert.deepEqual(cells(Q('SELECT id, rating FROM books ORDER BY rating')), [[1, 4.5], [3, 5], [2, null], [5, null]]);
});
test('a bad value kept by M1 sorts after the good ones and never crashes', () => {
  const bad = sdbLoadDatabase(lib.replace('year: 1974', 'year: soon'), 'l', 'l.sdb');
  assert.deepEqual(cells(Q('SELECT id FROM books ORDER BY year DESC', {}, bad)), [[5], [3], [1], [2]]);
});
test('LIMIT and OFFSET', () => {
  assert.deepEqual(cells(Q('SELECT id FROM books ORDER BY id LIMIT 2 OFFSET 1')), [[2], [3]]);
});
test('COUNT(*)', () => {
  const r = Q('SELECT COUNT(*) AS n FROM books AS b JOIN authors AS a ON b.author_id = a.id');
  assert.deepEqual(plain(r.result.rows), [{ pk: null, keys: {}, cells: [4] }]);
});
test('SUM, AVG, MIN and MAX skip empty values', () => {
  assert.deepEqual(cells(Q('SELECT SUM(year), SUM(rating), AVG(rating), COUNT(*) FROM books')), [[7949, 9.5, 4.75, 4]]);
  assert.deepEqual(cells(Q('SELECT MIN(born), MAX(born) FROM authors')), [['1929-10-21', '1991-02-20']]);
  assert.deepEqual(cells(Q('SELECT MIN(year) AS lo, MAX(rating) AS hi FROM books')), [[1968, 5]]);
});
test('SUM and AVG drop floating-point noise', () => {
  const t = sdbLoadDatabase('version: 1\ntables:\n  t:\n    next_id: 4\n    fields:\n      id: { type: autoindex }\n      x: { type: float }\n    rows:\n      - { id: 1, x: 0.1 }\n      - { id: 2, x: 0.2 }\n      - { id: 3, x: 0.4 }\n', 't', 't.sdb');
  assert.deepEqual(cells(Q('SELECT SUM(x), AVG(x) FROM t WHERE id < 3', {}, t)), [[0.3, 0.15]]);
  assert.deepEqual(cells(Q('SELECT AVG(x) FROM t', {}, t)), [[0.233333333333]]);
});
test('aggregates over no values', () => {
  assert.deepEqual(cells(Q("SELECT SUM(year), AVG(year), MIN(born), MAX(year), COUNT(*) FROM books AS b JOIN authors AS a ON b.author_id = a.id WHERE b.status = 'nope'")), [[0, null, null, null, 0]]);
  assert.deepEqual(cells(Q("SELECT SUM(rating), AVG(rating) FROM books WHERE status = 'unread'")), [[0, null]]);
});
test('aggregates with a join and WHERE give one row', () => {
  const r = Q("SELECT COUNT(*) AS n, SUM(b.year) AS years, MAX(a.born) FROM books AS b JOIN authors AS a ON b.author_id = a.id WHERE a.country = 'US'");
  assert.deepEqual(plain(r.result.rows), [{ pk: null, keys: {}, cells: [2, 3942, '1929-10-21'] }]);
  assert.deepEqual(plain(r.result.columns.map((c) => [c.key, c.editable])), [['n', false], ['years', false], ['max_born', false]]);
});
test('aggregate type errors name the field', () => {
  const e = (sql) => { const r = Q(sql); assert.equal(r.ok, false); return r.message; };
  assert.equal(e('SELECT SUM(title) FROM books'), 'SUM needs a number or float field; title is text, at column 12');
  assert.equal(e('SELECT AVG(born) FROM authors'), 'AVG needs a number or float field; born is date, at column 12');
  assert.equal(e('SELECT MIN(title) FROM books'), 'MIN needs a number, float, date or datetime field; title is text, at column 12');
  assert.equal(e('SELECT SUM(year) AS y, SUM(rating) AS y FROM books'), "Two columns are named 'y' (SUM(year), SUM(rating)); add AS to one, at column 24");
});
test('the 10,000-row guard stops a fan-out quickly', () => {
  const rows = (n, f) => Array.from({ length: n }, (_, i) => `      - { id: ${i + 1}${f(i)} }`).join('\n');
  const big = `version: 1\ntables:\n  p:\n    next_id: 2\n    fields:\n      id: { type: autoindex }\n    rows:\n      - { id: 1 }\n  c:\n    next_id: 501\n    fields:\n      id: { type: autoindex }\n      p_id: { type: ref, table: p }\n    rows:\n${rows(500, () => ', p_id: 1')}\n  d:\n    next_id: 501\n    fields:\n      id: { type: autoindex }\n      p_id: { type: ref, table: p }\n    rows:\n${rows(500, () => ', p_id: 1')}\n`;
  const bigDb = sdbLoadDatabase(big, 'big', 'big.sdb');
  const t0 = Date.now();
  const r = Q('SELECT c.id, d.id AS d_id FROM p JOIN c ON c.p_id = p.id JOIN d ON d.p_id = p.id', {}, bigDb);
  assert.deepEqual(plain([r.ok, r.message]), [false, 'This query gives more than 10,000 rows; narrow it with WHERE or LIMIT, at column 1']);
  assert.ok(Date.now() - t0 < 2000);
  assert.equal(Q('SELECT c.id FROM p JOIN c ON c.p_id = p.id JOIN d ON d.p_id = p.id LIMIT 5', {}, bigDb).result.rows.length, 5);
  assert.deepEqual(cells(Q('SELECT COUNT(*) FROM p JOIN c ON c.p_id = p.id JOIN d ON d.p_id = p.id', {}, bigDb)), [[250000]]);
});
test('errors come back, never thrown', () => {
  assert.deepEqual(plain(Q('SELECT titel FROM books')), { ok: false, message: "Unknown field 'titel' (did you mean 'title'?), at column 8", line: 1, col: 8 });
});

// The SPEC §11 example queries, run through their saved text (folded > YAML included).
const saved = (name, params) => cells(sdbRunQuery(db, db.queries.get(name).sql, params));
test('the SPEC §11 saved queries', () => {
  assert.deepEqual(saved('unread_books'), [['Normal People', 2018, 'unread'], ['The Dispossessed', 1974, 'reading']]);
  assert.deepEqual(saved('books_with_authors').map((r) => [r[0], r[1]]), [['Normal People', 'Sally Rooney'], ['Guards! Guards!', 'Terry Pratchett'],
    ['A Wizard of Earthsea', 'Ursula K. Le Guin'], ['The Dispossessed', 'Ursula K. Le Guin']]);
  assert.deepEqual(saved('by_author', { author: '%Le Guin%' }), [['A Wizard of Earthsea', 1968, 4.5], ['The Dispossessed', 1974, null]]);
  assert.deepEqual(saved('authors_without_books'), []);
});
test('the spec fixture with its folded > SQL runs the same', () => {
  const folded = sdbLoadDatabase(fs.readFileSync('test/fixtures/spec-example.yaml', 'utf8'), 'library', 'l.sdb');
  assert.deepEqual(cells(sdbRunQuery(folded, folded.queries.get('by_author').sql, { author: '%Le Guin%' })), [['A Wizard of Earthsea', 1968, 4.5], ['The Dispossessed', 1974, null]]);
});

// Final review fixes.
test('a -- comment in a > folded saved query ends at its line, as written', () => {
  for (const chomp of ['>', '>-']) {
    const text = lib.replace("    sql: SELECT title, year, status FROM books WHERE status != 'read' ORDER BY year DESC",
      `    sql: ${chomp}\n      select title, year\n      from books\n      -- comment\n      where status != 'read'\n      order by year desc;`);
    const d = sdbLoadDatabase(text, 'library', 'l.sdb');
    assert.deepEqual(plain(d.problems), []);
    assert.deepEqual(cells(sdbRunQuery(d, d.queries.get('unread_books').sql)), [['Normal People', 2018], ['The Dispossessed', 1974]], chomp);
  }
});
const kwDb = sdbLoadDatabase('version: 1\ntables:\n  order:\n    next_id: 2\n    fields:\n      id: { type: autoindex }\n      count: { type: number }\n      left: { type: text }\n      full: { type: text }\n      desc: { type: number }\n    rows:\n      - { id: 1, count: 3, left: x, full: y, desc: 2 }\n', 'k', 'k.sdb');
test('tables and fields named like keywords can be queried', () => {
  assert.deepEqual(plain(kwDb.problems), []);
  assert.deepEqual(cells(Q('SELECT count, left, full FROM order WHERE count > 1 AND left = \'x\' ORDER BY desc DESC', {}, kwDb)), [[3, 'x', 'y']]);
  assert.deepEqual(cells(Q('SELECT o.count AS desc FROM order AS o ORDER BY desc', {}, kwDb)), [[3]]);
  assert.deepEqual(cells(Q('SELECT COUNT(*) FROM order', {}, kwDb)), [[1]]);
  assert.equal(Q('SELECT DISTINCT count FROM order', {}, kwDb).message, 'DISTINCT is not supported in Simple DB queries, at column 8');
});
