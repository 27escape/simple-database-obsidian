import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain } from './load.mjs';

const { sdbParseQuery, sdbQueryErrorText } = load(['sdbParseQuery', 'sdbQueryErrorText']);
const ast = (sql) => plain(sdbParseQuery(sql));
const err = (sql) => { try { sdbParseQuery(sql); } catch (e) { return sdbQueryErrorText(sql, e); } return null; };
test('a full query', () => {
  const a = ast("SELECT b.title, a.name AS author FROM books AS b LEFT JOIN authors AS a ON b.author_id = a.id WHERE b.year >= 1970 AND NOT a.country IN ('UK', 'US') ORDER BY b.year DESC, title LIMIT 10 OFFSET 5");
  assert.deepEqual(a.columns.map((c) => [c.ref.table, c.ref.field, c.alias]), [['b', 'title', null], ['a', 'name', 'author']]);
  assert.deepEqual([a.from.table, a.from.alias], ['books', 'b']);
  assert.deepEqual(a.joins.map((j) => [j.left, j.table, j.alias, j.on.a.field, j.on.b.field]), [[true, 'authors', 'a', 'author_id', 'id']]);
  assert.equal(a.where.op, 'and');
  assert.equal(a.where.right.op, 'not');
  assert.deepEqual(a.where.right.expr.list.map((x) => x.value), ['UK', 'US']);
  assert.deepEqual(a.orderBy.map((o) => [o.ref.table, o.ref.field, o.desc]), [['b', 'year', true], [null, 'title', false]]);
  assert.deepEqual([a.limit.n, a.offset], [10, 5]);
});
test('precedence: OR below AND below NOT', () => {
  const w = ast('SELECT x FROM t WHERE a = 1 OR b = 2 AND NOT c = 3').where;
  assert.deepEqual([w.op, w.right.op, w.right.right.op], ['or', 'and', 'not']);
  assert.equal(ast('SELECT x FROM t WHERE (a = 1 OR b = 2) AND c = 3').where.left.op, 'or');
});
test('the forms people type give the same tree', () => {
  const tidy = ast("SELECT title FROM books WHERE status != 'read' ORDER BY year DESC");
  const strip = (a) => JSON.stringify(a, (k, v) => (k === 'offset' ? undefined : v));
  for (const s of ["select title\n  from books\n  where status <> 'read'  -- not finished\n  order by year desc;",
    "SELECT\ttitle FROM books WHERE status != 'read' ORDER BY year DESC;\n"])
    assert.equal(strip(ast(s)), strip(tidy), s);
});
test('every predicate form', () => {
  const w = (cond) => ast(`SELECT x FROM t WHERE ${cond}`).where;
  assert.equal(w("a NOT LIKE 'x%'").not, true);
  assert.equal(w("g CONTAINS 'fantasy'").op, 'contains');
  assert.deepEqual([w('y NOT BETWEEN 1 AND 5').op, w('y NOT BETWEEN 1 AND 5').not], ['between', true]);
  assert.deepEqual([w('r IS NOT NULL').op, w('r IS NOT NULL').not], ['isnull', true]);
  assert.equal(w('d < today').right.kind, 'today');
  assert.equal(w('n > -2').right.value, -2);
  assert.equal(w('a = :who').right.name, 'who');
  assert.equal(w('a = true').right.value, true);
});
test('COUNT(*) and *', () => {
  assert.deepEqual(ast('SELECT COUNT(*) AS n FROM t').aggregates.map((g) => [g.fn, g.ref, g.alias]), [['COUNT', null, 'n']]);
  assert.equal(ast('SELECT COUNT(*) FROM t').aggregates[0].alias, null);
  assert.deepEqual(ast('SELECT x FROM t').aggregates, []);
  assert.equal(typeof ast('SELECT * FROM t').star, 'number');
  assert.deepEqual(ast('SELECT x FROM t INNER JOIN u ON t.a = u.id LEFT OUTER JOIN v ON t.b = v.id').joins.map((j) => j.left), [false, true]);
});
test('SUM, AVG, MIN and MAX', () => {
  const a = ast('SELECT SUM(total) AS spent, COUNT(*), max(i.date) FROM invoices AS i');
  assert.deepEqual(a.aggregates.map((g) => [g.fn, g.alias]), [['SUM', 'spent'], ['COUNT', null], ['MAX', null]]);
  assert.deepEqual([a.aggregates[2].ref.table, a.aggregates[2].ref.field], ['i', 'date']);
  assert.deepEqual([a.aggregates[0].ref.table, a.aggregates[0].ref.field], [null, 'total']);
  assert.equal(a.aggregates[1].ref, null);
  assert.deepEqual(a.columns, []);
  assert.deepEqual(ast('SELECT Avg(x), min(y) FROM t').aggregates.map((g) => g.fn), ['AVG', 'MIN']);
});
test('fields named like aggregates stay fields', () => {
  const a = ast('SELECT max, min AS lo, sum FROM t ORDER BY max');
  assert.deepEqual(a.columns.map((c) => c.ref.field), ['max', 'min', 'sum']);
  assert.deepEqual(a.aggregates, []);
});
test('errors', () => {
  assert.equal(err('SELECT title, status FROM books WHERE x = 1 GROUP BY status'), 'GROUP BY is not supported in Simple DB queries, at column 45');
  assert.equal(err('UPDATE books SET x = 1'), 'Simple DB queries start with SELECT, at column 1');
  assert.equal(err('SELECT LOWER(title) FROM books'), 'LOWER() is not supported in Simple DB queries, at column 8');
  assert.equal(err('SELECT COUNT(id) FROM books'), 'Only COUNT(*) is supported, at column 14');
  assert.equal(err('SELECT COUNT(*), title FROM books'), "Aggregates can't be mixed with plain fields; there is no GROUP BY, at column 18");
  assert.equal(err('SELECT title, SUM(year) FROM books'), "Aggregates can't be mixed with plain fields; there is no GROUP BY, at column 15");
  assert.equal(err('SELECT SUM(*) FROM books'), 'Only COUNT can take *, at column 12');
  assert.equal(err('SELECT COUNT(*) FROM books LIMIT 1'), "Aggregates can't be used with ORDER BY or LIMIT, at column 28");
  assert.equal(err('SELECT SUM(year) FROM books ORDER BY year'), "Aggregates can't be used with ORDER BY or LIMIT, at column 29");
  assert.equal(err('SELECT *, title FROM books'), "* can't be combined with other columns, at column 11");
  assert.equal(err('SELECT a FROM t JOIN u ON t.x = u.id JOIN v ON t.y = v.id JOIN w ON t.z = w.id'), 'At most two joins are allowed, at column 59');
  assert.equal(err('SELECT a FROM t WHERE a IN (SELECT b FROM u)'), 'Subqueries are not supported in Simple DB queries, at column 29');
  assert.equal(err('SELECT a FROM t LIMIT many'), 'LIMIT needs a whole number, at column 23');
  assert.equal(err('SELECT a WHERE x = 1'), 'Expected FROM, at column 10');
  assert.equal(err('SELECT a FROM t ORDER BY a extra'), "Unexpected 'extra' after the end of the query, at column 28");
  assert.equal(err('SELECT DISTINCT a FROM t'), 'DISTINCT is not supported in Simple DB queries, at column 8');
});
