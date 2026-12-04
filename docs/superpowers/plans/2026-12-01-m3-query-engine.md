# M3 Query Engine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Run the SQL-like queries of SPEC §6 over a loaded database and return a ResultSet, with every error naming its line and column. Saved queries are checked when a file loads.

**Architecture:** A pure pipeline in `src/query/` (DESIGN §7): lexer → parser (AST) → binder (checked against the schema) → executor → ResultSet. `WHERE` is compiled to a predicate with SQL's three-valued logic. Comparing and sorting go by a value's *kind* (number, text, bool, date, datetime, list), worked out from the field type. Nothing touches Obsidian. Nothing is visible in Obsidian yet: M4 renders the results.

**Tech Stack:** Plain JavaScript (ES2020), the M1 core (`sdbLoadDatabase`, `sdbClosest`, `sdbIsDate`, `sdbIsDateTime`, `sdbCompareCodePoints`), `node --test`.

**Spec:** `SPEC.md` (§5 "Joins in queries", §6 queries, §7 `params`, §11 example queries), `DESIGN.md` (§7 query engine, §13 testing, §15 M3). Executors read both.

## Global Constraints

- Every top-level name starts with `sdb`, `Sdb` or `SDB_`. The build joins all files into one scope.
- `src/query/` is pure: no `require`, `app`, DOM or Obsidian API. It runs under `node --test`.
- Grammar: exactly SPEC §6. That is `SELECT` columns, `*` or `COUNT(*)`, `FROM` with an optional `AS`, up to **2** `[LEFT] JOIN … ON`, `WHERE`, `ORDER BY … [ASC|DESC]`, and `LIMIT n [OFFSET m]`. Conditions use `=`, `!=`, `<`, `<=`, `>`, `>=`, `AND`, `OR`, `NOT`, parentheses, `LIKE` (with `%` and `_`, case-insensitive), `CONTAINS`, `IN (…)`, `BETWEEN a AND b`, `IS [NOT] NULL`. Literals are `'text'` (with `''` escaping a quote), numbers, `true`, `false`, `today` and `now`. Parameters are `:name`.
- A query that would give more than **10,000** result rows stops with an error (SPEC §6).
- Keywords are case-insensitive. Table names, field names and aliases are case-sensitive (DESIGN §7.1).
- Error text is `<message>, at column N` for one-line queries and `<message>, at line L, column N` otherwise. Columns are 1-based (SPEC §6: "Unknown field 'titel' in books, at column 8").
- Messages use British English in plain sentences.
- Files: target under 400 lines, cap 500. New files go into `tools/files.json` → `js` after `src/core/serialize.js` and before `src/settings.js`, in the order under File Structure.
- Tests use `node:test`, `node:assert/strict` and `load([...])` from `test/load.mjs`, and compare with `plain(x)`.
- Each task ends green: `node tools/build.mjs && node --test test/*.test.mjs && node tools/check.mjs` (run `check.mjs` on its own, not piped, so its exit code counts), then `node tools/map.mjs`.
- Commits: author Kevin Mulholland, with **no** Claude attribution lines (CLAUDE.md).

## Review Focus

These inputs will reach the engine in real use, though the spec doesn't spell them out. Each has a test in the task named.

1. **Query text formatted the way people type it**: lower-case keywords, line breaks and tabs, a trailing `;`, `--` comments, and the `>` folded or `|` literal YAML of a code block. All of it must give the same result as tidy one-line SQL (Tasks 1, 2 and 7).
2. **Text full of special characters**: `'O''Brien'`, and in `LIKE`, characters such as `.`, `+`, `(`, `[`, `\`, `$` and `^` that are special in regular expressions. These must match literally; only `%` and `_` are wildcards (Task 6).
3. **Rows that hold a bad value kept by M1** (such as `year: soon` in a number field) or an empty value must never crash `WHERE` or `ORDER BY`. A bad value counts as unknown in a condition, and sorts after the good values and before the empty ones (Tasks 5 and 6).
4. **A name in the wrong case** (`Title` for `title`, `Books` for `books`) must give an "unknown" error with a hint, never a silent match (Task 4).
5. **A one-to-many join that fans out** past 10,000 rows must stop quickly with the guard message, not freeze a phone (Task 5).

---

## File Structure

| File | Job |
|---|---|
| `src/query/lexer.js` | `sdbLex`, `SdbQueryError`, `sdbQueryPos`, `sdbQueryErrorText` |
| `src/query/parser.js` | `sdbParseQuery`: tokens → AST |
| `src/query/values.js` | `sdbKindOf`, `sdbValueFits`, `sdbCompareKind`, `sdbSortCompare`, `sdbDateTimeKey`, `sdbTodayString`, `sdbNowString` |
| `src/query/binder.js` | `sdbBindQuery`: tables, aliases, joins, columns, `ORDER BY`, `LIMIT` |
| `src/query/conditions.js` | `sdbBindCondition`: `WHERE` → predicate |
| `src/query/executor.js` | `sdbRunQuery`, `sdbCheckQuery`, `sdbValidateQueries` |

Modified: `src/core/validate.js` (calls `sdbValidateQueries`), `test/samples.test.mjs`, `docs/status.md`.

Tests: `test/query-lexer.test.mjs`, `test/query-parser.test.mjs`, `test/query-values.test.mjs`, `test/query-binder.test.mjs`, `test/query-run.test.mjs`, `test/query-where.test.mjs`.

## Decisions this plan makes (the spec and design leave them open)

- **Comparing goes by kind, not by field type.** DESIGN §5 planned a `compare` method on each field type in M3. Instead, `sdbKindOf(field, db)` maps each type to one of six kinds, and one comparator serves each kind:
  - `number`: `number`, `float` and `autoindex`, and a `ref` to a table whose key is a number or autoindex.
  - `text`: `text`, `choice`, `link` and `image`, and a `ref` to a table with a text key.
  - `bool`: `boolean`.
  - `date`: `date`.
  - `datetime`: `datetime`.
  - `list`: `tags` and `multichoice`.
  - An unknown type, in a read-only file, counts as `text`.

  This is less code, and a type can still get its own comparator later.
- **Text sorts case-insensitively**, then by code point to break ties, so the order is total and the same on every device. It never depends on locale. `=` is exact and case-sensitive; `LIKE` and `CONTAINS` are case-insensitive (SPEC §6).
- **Three-valued logic, as in SQL.** A comparison with an empty or bad value is *unknown*. `NOT unknown` is unknown, and only *true* rows pass `WHERE`. So `status != 'read'` and `NOT status = 'read'` both leave out rows with an empty status.
- **Literals must match the field's kind.**
  - A number field takes a number; a text field takes `'text'`; a boolean takes `true` or `false`.
  - A date takes `'YYYY-MM-DD'` or `today`.
  - A datetime takes a datetime, a date (read as midnight), `today` (midnight) or `now`.
  - A list field takes only `CONTAINS 'x'` and `IS [NOT] NULL`.
  - A mismatch is an error at bind time for literals, and at run time for parameters.
  - `= NULL` is an error that points to `IS NULL`.
- **The 10,000-row guard counts rows that pass `WHERE`**, so a `WHERE` really does help. With `LIMIT` and no `ORDER BY`, the run stops at `OFFSET + LIMIT` rows, so `LIMIT` helps too. `COUNT(*)` has no guard: it returns one row.
- **Some friendly extras** that cost nothing: `INNER JOIN` and `LEFT OUTER JOIN`, `NOT LIKE`, `NOT IN`, `NOT BETWEEN`, a trailing `;`, and `ORDER BY` on a column's `AS` name.
- **`today`, `now`, `true`, `false` and `null` are values.** A field with one of those names must be written with its table, such as `t.now`. Other keywords (`count`, `order`, `left`, …) work as table, field and alias names wherever only a name fits (changed after the final review).
- **Saved queries are checked on load.** Each saved query is parsed and bound, without its parameters. A failure is a **warning** of kind `query` (`Saved query 'x': <error text>`) at the query's position. It never makes the file read-only, because a broken saved query breaks only the blocks that use it.
- **ResultSet rows carry every table's key.** Each row gets `keys: { alias: pk }` beside `pk`, so M4 and M5 can link a joined cell to its row. Each column's `source` gains `alias`. This adds to DESIGN §7.2 without changing anything already there.
- `COUNT(*)` with no `AS` is the column `count`.

## Shared shapes

```js
// Token: { type: 'kw'|'ident'|'string'|'number'|'param'|'op'|'punct'|'eof', value, offset }
//        kw values are upper-case; op: = != <> < <= > >=; punct: , . ( ) * ;  ('<>' is read as '!=')
// AST:   { count: null | { alias, offset }, star: offset|null,
//          columns: [{ ref: FieldRef, alias: string|null, offset }],
//          from: { table, alias, offset }, joins: [{ left: bool, table, alias, offset, on: { a: FieldRef, b: FieldRef, offset } }],
//          where: Expr|null, orderBy: [{ ref: FieldRef, desc: bool, offset }], limit: { n, offset }|null, offset: number|null }
// FieldRef: { table: string|null, field, offset }       (offset of the field name)
// Expr:  { op: 'or'|'and', left, right } | { op: 'not', expr } | { op: 'cmp', cmp: '='|'!='|'<'|'<='|'>'|'>=', left: Operand, right: Operand }
//      | { op: 'like', not, left: Operand, pattern: Operand } | { op: 'contains', left: Operand, value: Operand }
//      | { op: 'in', not, left: Operand, list: Operand[] } | { op: 'between', not, left, low, high } | { op: 'isnull', not, left }
//      every Expr also has offset
// Operand: { kind: 'field', ref: FieldRef } | { kind: 'literal', value, offset } | { kind: 'param', name, offset }
//        | { kind: 'today'|'now'|'null', offset }
// ResultSet: { mainTable, columns: [{ key, label, source?: { alias, table, field }, editable }],
//              rows: [{ pk, keys: { alias: pk|null }, cells: Value[] }] }
// Run result: { ok: true, result: ResultSet } | { ok: false, message, line, col }   (message includes "at column N")
```

---

### Task 1: Lexer and error positions

**Files:** Create `src/query/lexer.js`. Test: `test/query-lexer.test.mjs`.

**Interfaces:**
- Produces:
  - `class SdbQueryError extends Error`, with `constructor(message, offset)`.
  - `sdbLex(sql) → Token[]`, ending with an `eof` token at `sql.length`. Throws `SdbQueryError`.
  - `sdbQueryPos(sql, offset) → { line, col }`, both 1-based.
  - `sdbQueryErrorText(sql, err) → string`: `${err.message}, at column ${col}` when `sql` has no line break, else `${err.message}, at line ${line}, column ${col}`.
- Keywords (upper-cased in `value`): `SELECT FROM AS JOIN LEFT INNER OUTER ON WHERE AND OR NOT LIKE CONTAINS IN BETWEEN IS NULL TRUE FALSE TODAY NOW ORDER BY ASC DESC LIMIT OFFSET COUNT`. Also the refused words, so the parser can name them: `GROUP HAVING DISTINCT UNION RIGHT FULL CROSS INSERT UPDATE DELETE CREATE DROP WITH`.
- Identifiers match `[A-Za-z_][A-Za-z0-9_]*`. A number is digits with an optional `.digits` (the parser handles a leading minus).

- [ ] **Step 1: Write the failing tests**

```js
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
```

- [ ] **Step 2: Run it.** `node --test test/query-lexer.test.mjs` should FAIL (not defined).
- [ ] **Step 3: Implement** `src/query/lexer.js`. Add it to `tools/files.json` after `src/core/serialize.js`.
- [ ] **Step 4: Verify.** The full check passes.
- [ ] **Step 5: Commit** with the message `Query lexer with error positions`.

---

### Task 2: Parser

**Files:** Create `src/query/parser.js`. Test: `test/query-parser.test.mjs`.

**Interfaces:**
- Consumes: `sdbLex`, `SdbQueryError`.
- Produces: `sdbParseQuery(sql) → AST` (the shape above). It is recursive descent with the precedence `OR` < `AND` < `NOT` < predicate (DESIGN §7.1). A predicate is an operand followed by a comparison, `[NOT] LIKE`, `CONTAINS`, `[NOT] IN (…)`, `[NOT] BETWEEN … AND …` or `IS [NOT] NULL`, or a parenthesised condition. A `-` before a number literal makes it negative.

Errors, each thrown as `SdbQueryError` at the offending token:

| Input | Message |
|---|---|
| not starting with SELECT | `Simple DB queries start with SELECT` |
| `GROUP BY`, `HAVING`, `DISTINCT`, `UNION`, `RIGHT`, `FULL`, `CROSS`, `INSERT`, `UPDATE`, `DELETE`, `CREATE`, `DROP`, `WITH` | `GROUP BY is not supported in Simple DB queries` (the word as written in upper case, with ` BY` added for GROUP) |
| `name(` other than `COUNT(*)` | `SUM() is not supported in Simple DB queries` (the name as written, upper-cased) |
| `COUNT(x)` | `Only COUNT(*) is supported` |
| `COUNT(*)` beside other columns | `COUNT(*) must be the only column` |
| `COUNT(*)` with `ORDER BY` or `LIMIT` | `COUNT(*) can't be used with ORDER BY or LIMIT` |
| `*` beside other columns | `* can't be combined with other columns` |
| third join | `At most two joins are allowed` |
| `( SELECT` | `Subqueries are not supported in Simple DB queries` |
| `LIMIT x` / `OFFSET x` not a whole number | `LIMIT needs a whole number` / `OFFSET needs a whole number` |
| missing piece | `Expected FROM` (or `Expected ON`, `Expected a table name`, `Expected a field name`, `Expected a value`, `Expected )`, …) |
| leftover tokens | `Unexpected 'x' after the end of the query` |

- [ ] **Step 1: Write the failing tests**

```js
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
  assert.deepEqual(ast('SELECT COUNT(*) AS n FROM t').count.alias, 'n');
  assert.equal(ast('SELECT COUNT(*) FROM t').count.alias, null);
  assert.equal(typeof ast('SELECT * FROM t').star, 'number');
  assert.deepEqual(ast('SELECT x FROM t INNER JOIN u ON t.a = u.id LEFT OUTER JOIN v ON t.b = v.id').joins.map((j) => j.left), [false, true]);
});
test('errors', () => {
  assert.equal(err('SELECT title, status FROM books WHERE x = 1 GROUP BY status'), 'GROUP BY is not supported in Simple DB queries, at column 45');
  assert.equal(err('UPDATE books SET x = 1'), 'Simple DB queries start with SELECT, at column 1');
  assert.equal(err('SELECT SUM(year) FROM books'), 'SUM() is not supported in Simple DB queries, at column 8');
  assert.equal(err('SELECT COUNT(id) FROM books'), 'Only COUNT(*) is supported, at column 14');
  assert.equal(err('SELECT COUNT(*), title FROM books'), 'COUNT(*) must be the only column, at column 18');
  assert.equal(err('SELECT COUNT(*) FROM books LIMIT 1'), "COUNT(*) can't be used with ORDER BY or LIMIT, at column 28");
  assert.equal(err('SELECT *, title FROM books'), "* can't be combined with other columns, at column 11");
  assert.equal(err('SELECT a FROM t JOIN u ON t.x = u.id JOIN v ON t.y = v.id JOIN w ON t.z = w.id'), 'At most two joins are allowed, at column 59');
  assert.equal(err('SELECT a FROM t WHERE a IN (SELECT b FROM u)'), 'Subqueries are not supported in Simple DB queries, at column 29');
  assert.equal(err('SELECT a FROM t LIMIT many'), 'LIMIT needs a whole number, at column 23');
  assert.equal(err('SELECT a WHERE x = 1'), 'Expected FROM, at column 10');
  assert.equal(err('SELECT a FROM t ORDER BY a extra'), "Unexpected 'extra' after the end of the query, at column 28");
  assert.equal(err('SELECT DISTINCT a FROM t'), 'DISTINCT is not supported in Simple DB queries, at column 8');
});
```

- [ ] **Step 2: Run it.** It should FAIL.
- [ ] **Step 3: Implement** `src/query/parser.js`, and add it after `lexer.js`.
- [ ] **Step 4: Verify.** The full check passes.
- [ ] **Step 5: Commit** with the message `Query parser`.

---

### Task 3: Value kinds and comparison

**Files:** Create `src/query/values.js`. Test: `test/query-values.test.mjs`.

**Interfaces:**
- Consumes: `sdbRefKeyField` (in `field-types/links.js`), `sdbIsDate`, `sdbIsDateTime`, `sdbCompareCodePoints`.
- Produces:
  - `sdbKindOf(field, db) → 'number'|'text'|'bool'|'date'|'datetime'|'list'`, by the mapping in the Decisions section. A `ref` whose target is missing counts as `text`.
  - `sdbValueFits(kind, v) → boolean`:
    - `number`: a finite number.
    - `text`: a string.
    - `bool`: a boolean.
    - `date`: `sdbIsDate`.
    - `datetime`: `sdbIsDateTime`.
    - `list`: an array of strings.
  - `sdbDateTimeKey(s) → string`: a date or datetime as `YYYY-MM-DD HH:MM:SS` (a date becomes midnight; missing seconds become `:00`).
  - `sdbCompareKind(kind, a, b) → -1|0|1` for two values that fit. Each kind compares as follows:
    - `number`: numerically.
    - `text`: by lower case, then by code point.
    - `bool`: `false` first.
    - `date` and `datetime`: by `sdbDateTimeKey`.
    - `list`: element by element with the text rule, and a shorter list first when one is a prefix of the other.
  - `sdbSortCompare(kind, a, b) → -1|0|1`, for `ORDER BY` ascending. Values that fit come first, in `sdbCompareKind` order. Bad values come next, by code point of `String(v)`. Empty values (null) come last. The executor flips only the first group for `DESC`, so empty values stay last in both directions (DESIGN §7.1).
  - `sdbTodayString(now: Date) → 'YYYY-MM-DD'` and `sdbNowString(now: Date) → 'YYYY-MM-DD HH:MM:SS'`, both in local time.

- [ ] **Step 1: Write the failing tests**

```js
const names = ['sdbKindOf', 'sdbValueFits', 'sdbCompareKind', 'sdbSortCompare', 'sdbDateTimeKey', 'sdbTodayString', 'sdbNowString', 'sdbLoadDatabase'];
const V = load(names);
const db = V.sdbLoadDatabase(fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8'), 'library', 'l.yaml');
const kind = (t, f) => V.sdbKindOf(db.tables.get(t).fields.find((x) => x.name === f), db);
test('kinds from field types', () => {
  assert.deepEqual(['id', 'title', 'author_id', 'year', 'genre', 'status', 'owned', 'rating'].map((f) => kind('books', f)),
    ['number', 'text', 'number', 'number', 'list', 'text', 'bool', 'number']);
  assert.deepEqual([kind('authors', 'born'), kind('authors', 'note')], ['date', 'text']);
  assert.equal(V.sdbKindOf({ type: 'datetime', options: {} }, db), 'datetime');
  assert.equal(V.sdbKindOf({ type: 'ref', options: { table: 'nope' } }, db), 'text');
});
test('fits', () => {
  assert.deepEqual([V.sdbValueFits('number', 3), V.sdbValueFits('number', 'soon'), V.sdbValueFits('date', '2026-02-30'), V.sdbValueFits('list', ['a'])], [true, false, false, true]);
});
test('compare by kind', () => {
  assert.equal(V.sdbCompareKind('number', 9, 10), -1);
  assert.equal(V.sdbCompareKind('text', 'apple', 'Banana'), -1);
  assert.equal(V.sdbCompareKind('text', 'B', 'b'), -1); // tie broken by code point
  assert.equal(V.sdbCompareKind('datetime', '2026-01-01 10:00', '2026-01-01 09:59:59'), 1);
  assert.equal(V.sdbCompareKind('datetime', '2026-01-01', '2026-01-01 00:00:00'), 0);
  assert.equal(V.sdbCompareKind('list', ['a'], ['a', 'b']), -1);
  assert.equal(V.sdbCompareKind('bool', false, true), -1);
});
test('sort order: good values, then bad ones, then empty', () => {
  const vals = [null, 'soon', 5, 2, 'later'];
  assert.deepEqual(plain(vals.slice().sort((a, b) => V.sdbSortCompare('number', a, b))), [2, 5, 'later', 'soon', null]);
});
test('today and now, local time', () => {
  const d = new Date(2026, 11, 1, 9, 5, 7);
  assert.equal(V.sdbTodayString(d), '2026-12-01');
  assert.equal(V.sdbNowString(d), '2026-12-01 09:05:07');
  assert.equal(V.sdbDateTimeKey('2026-12-01 09:05'), '2026-12-01 09:05:00');
});
```

- [ ] **Step 2: Run it.** It should FAIL.
- [ ] **Step 3: Implement** `src/query/values.js` and add it after `parser.js`.
- [ ] **Step 4: Verify.** The full check passes.
- [ ] **Step 5: Commit** with the message `Query value kinds and comparison`.

---

### Task 4: Binder

**Files:** Create `src/query/binder.js`. Test: `test/query-binder.test.mjs`.

**Interfaces:**
- Consumes: `sdbParseQuery`, `SdbQueryError`, `sdbKindOf`, `sdbClosest`.
- Produces: `sdbBindQuery(db, ast) → Bound`. In this task `where` is always `null`: `WHERE` is ignored until Task 6 binds it.

```js
// Bound: { tables: [{ alias, table: Table, keyField: FieldDef|null }],   index 0 is FROM, then joins in order
//          joins: [{ index, left: bool, kind: 'many'|'one', refIndex, refField, keyIndex }],
//                 many: the ref is on an earlier table (refIndex < index); one: the ref is on the joined table
//          columns: [{ key, label, source: { index, alias, table, field } | null, kind, editable }],
//          count: boolean, order: [{ index, field, kind, desc }], limit: number|null, offset: number,
//          where: Expr|null }
```

Rules (SPEC §5, §6; DESIGN §7.1):
- A table's alias is its `AS` name, else its table name. Two tables in one query with the same alias are an error.
- A qualified reference `x.f` must name an alias; once a table has an `AS` name, that name is the only one that works (as in SQL). A bare `f` must belong to exactly one table in the query.
- `JOIN … ON a = b`: one side is a `ref` field whose `table` option is the other side's table, and the other side is that table's primary-key field. One side belongs to the joined table; the other belongs to a table earlier in the query. Either order of `a` and `b` is fine.
- Columns:
  - A column's key is its `AS` name, else its field name. Its label is the `AS` name, else the field's `label`, else the field name.
  - `editable` is true for columns from the FROM table (index 0) whose field isn't `autoindex`.
  - `*` gives the FROM table's fields, then each joined table's fields keyed `${alias}_${field}`. Every `*` column has `editable: false` except those from the FROM table.
  - `COUNT(*)` gives `[{ key: alias || 'count', label: same, source: null, kind: 'number', editable: false }]` and `count: true`.
- `ORDER BY name`: when `name` is unqualified and matches a column key that came from an `AS`, it sorts by that column's source. Otherwise it resolves as a field reference.

Errors, thrown as `SdbQueryError` at the name's offset:

| Case | Message |
|---|---|
| unknown table | `Unknown table 'boks' (did you mean 'books'?)`, with the hint left out when `sdbClosest` finds nothing |
| unknown alias in `x.f` | `Unknown table or alias 'x'` |
| unknown field | `Unknown field 'titel' in books (did you mean 'title'?)`. A bare field unknown in every table: `Unknown field 'titel' (did you mean 'title'?)` |
| ambiguous bare field | `'name' is in more than one table (a, p); write a.name or p.name` |
| two tables, same alias | `Two tables are called 'b'; give one a different AS name` |
| bad ON | `JOIN needs ON a ref field = the primary key it refers to, such as b.author_id = a.id` |
| column name clash | `Two columns are named 'name' (a.name, p.name); add AS to one` (at the second column's field name) |

- [ ] **Step 1: Write the failing tests**

```js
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
```

- [ ] **Step 2: Run it.** It should FAIL.
- [ ] **Step 3: Implement** `src/query/binder.js` and add it after `values.js`.
- [ ] **Step 4: Verify.** The full check passes.
- [ ] **Step 5: Commit** with the message `Query binder: tables, joins, columns and order`.

---

### Task 5: Executor (joins, sort, limit, count, the guard)

**Files:** Create `src/query/executor.js`. Test: `test/query-run.test.mjs`.

**Interfaces:**
- Consumes: `sdbParseQuery`, `sdbBindQuery`, `sdbSortCompare`, `sdbQueryErrorText`, `sdbQueryPos`.
- Produces: `sdbRunQuery(db, sql, params = {}, options = {}) → Run result`. `options.now` is the `Date` that `today` and `now` resolve from, defaulting to `new Date()` and read once per run. Every `SdbQueryError` becomes `{ ok: false, message: sdbQueryErrorText(…), line, col }`. Any other exception becomes `{ ok: false, message: 'The query failed: <message>', line: null, col: null }`. It never throws.
- Steps (DESIGN §7.1):
  1. The FROM rows, sorted by primary key (`sdbSortCompare` with the key's kind). This is the base order that keeps the output stable.
  2. Joins. **Many:** a `Map` from target key to row. **One:** a `Map` from ref value to the joined rows, each list in key order. An inner join drops a tuple with no match; `LEFT` keeps it once, with `null` for that table.
  3. The `WHERE` predicate, when `bound.where` is set (Task 6). Only tuples where it gives `true` go on.
  4. The guard: when more than 10,000 tuples pass (`COUNT(*)` excepted), it stops with `This query gives more than 10,000 rows; narrow it with WHERE or LIMIT`, at the `SELECT` keyword. With `LIMIT` and no `ORDER BY`, it stops collecting once `offset + limit` tuples have passed.
  5. `ORDER BY`: a stable sort with `sdbSortCompare`. For `DESC`, only the fitting values are reversed; bad values and empty values keep their places at the end.
  6. `OFFSET`, then `LIMIT`, then projection. The ResultSet is `{ mainTable, columns (without kind), rows: [{ pk, keys, cells }] }`. A missing cell is `null`.
  7. `COUNT(*)`: one row, `{ pk: null, keys: {}, cells: [n] }`.

- [ ] **Step 1: Write the failing tests**

```js
const { sdbRunQuery, sdbLoadDatabase } = load(['sdbRunQuery', 'sdbLoadDatabase']);
const lib = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');
const db = sdbLoadDatabase(lib, 'library', 'l.yaml');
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
  const extra = sdbLoadDatabase(lib.replace('      - { id: 3, name: Sally Rooney', '      - { id: 4, name: Nobody, country: UK }\n      - { id: 3, name: Sally Rooney').replace('next_id: 4', 'next_id: 5'), 'l', 'l.yaml');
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
  const bad = sdbLoadDatabase(lib.replace('year: 1974', 'year: soon'), 'l', 'l.yaml');
  assert.deepEqual(cells(Q('SELECT id FROM books ORDER BY year DESC', {}, bad)), [[5], [3], [1], [2]]);
});
test('LIMIT and OFFSET', () => {
  assert.deepEqual(cells(Q('SELECT id FROM books ORDER BY id LIMIT 2 OFFSET 1')), [[2], [3]]);
});
test('COUNT(*)', () => {
  const r = Q('SELECT COUNT(*) AS n FROM books AS b JOIN authors AS a ON b.author_id = a.id');
  assert.deepEqual(plain(r.result.rows), [{ pk: null, keys: {}, cells: [4] }]);
});
test('the 10,000-row guard stops a fan-out quickly', () => {
  const rows = (n, f) => Array.from({ length: n }, (_, i) => `      - { id: ${i + 1}${f(i)} }`).join('\n');
  const big = `version: 1\ntables:\n  p:\n    next_id: 2\n    fields:\n      id: { type: autoindex }\n    rows:\n      - { id: 1 }\n  c:\n    next_id: 501\n    fields:\n      id: { type: autoindex }\n      p_id: { type: ref, table: p }\n    rows:\n${rows(500, () => ', p_id: 1')}\n  d:\n    next_id: 501\n    fields:\n      id: { type: autoindex }\n      p_id: { type: ref, table: p }\n    rows:\n${rows(500, () => ', p_id: 1')}\n`;
  const bigDb = sdbLoadDatabase(big, 'big', 'big.yaml');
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
```

- [ ] **Step 2: Run it.** It should FAIL.
- [ ] **Step 3: Implement** `sdbRunQuery` in `src/query/executor.js`. Add the file after `conditions.js` in the list, so create an empty `src/query/conditions.js` with only its header comment now; Task 6 fills it.
- [ ] **Step 4: Verify.** The full check passes.
- [ ] **Step 5: Commit** with the message `Query executor: joins, sort, limit, count and the row guard`.

---

### Task 6: WHERE conditions

**Files:** Modify `src/query/conditions.js`, `src/query/binder.js` (call `sdbBindCondition`), `src/query/executor.js` (pass params and the time). Test: `test/query-where.test.mjs`.

**Interfaces:**
- Consumes: `sdbKindOf`, `sdbValueFits`, `sdbCompareKind`, `sdbDateTimeKey`, `sdbTodayString`, `sdbNowString`, `SdbQueryError`, and the binder's field resolution.
- Produces: `sdbBindCondition(expr, resolve, ctx) → (tuple) => true|false|null`.
  - `resolve(ref) → { index, field, kind }` is the binder's field lookup, which throws its usual errors.
  - `ctx = { params: object|null, today: string, now: string }`. With `params` null (a check without running), parameters only need to parse.
  - `sdbBindQuery(db, ast, ctx)` gains `ctx`, and sets `bound.where` to the predicate or `null`. When `ctx` is left out (as in Task 4's tests), it is `{ params: null }` with `today` and `now` taken from `new Date()`.
  - `sdbRunQuery` builds `ctx` once per run from `params` and `options.now`.
- Rules (SPEC §6 and the Decisions section):
  - `AND`, `OR` and `NOT` use three-valued logic.
  - A comparison needs a field on at least one side. Field against field needs the same kind.
  - A value that doesn't fit its kind, or `null`, makes the comparison unknown (`null`), and so do `LIKE`, `IN`, `BETWEEN` and `CONTAINS`. Only `IS [NOT] NULL` sees empty values, and a bad value is not empty.
  - `=` and `!=` compare exactly with `sdbCompareKind(...) === 0`, so text is case-sensitive. `IN` is an `OR` of `=`. `BETWEEN` includes both ends.
  - `LIKE` works on the `text`, `date` and `datetime` kinds. Its pattern is a `'text'` literal or a parameter. It compiles once to `^…$`, with the `i` and `s` flags: `%` becomes `.*`, `_` becomes `.`, and every other character is escaped.
  - `CONTAINS` works on the `list` kind with a text value, matching an item case-insensitively.
  - `today` and `now` are the `ctx` strings. A `date` field against `now` is an error. A datetime compared with a date uses `sdbDateTimeKey`.
  - Parameters are checked against the kind at bind time when `ctx.params` is given.

Errors (thrown as `SdbQueryError` at the operand):

| Case | Message |
|---|---|
| no value for a parameter | `No value for :country; add it under params` |
| literal or parameter of the wrong kind | `year is a number field: compare it with a number such as 3`. The other kinds end `with text in single quotes, such as 'abc'`, `with true or false`, `with a date such as '2026-12-01', or today`, or `with a date and time such as '2026-12-01 09:30', or now`. A parameter says `:x must be a number here` (or `text here`, `true or false here`, `a date here`, `a date and time here`). |
| list field with `=`, `<`, `IN`, `BETWEEN` or `LIKE` | `genre is a list field: use CONTAINS, such as genre CONTAINS 'fantasy'` |
| `LIKE` on another kind | `LIKE works on text; year is a number field` |
| `CONTAINS` on another kind | `CONTAINS works on tags and multichoice fields; title is a text field` |
| field against field, different kinds | `year and title can't be compared: a number field and a text field` |
| no field on either side | `A comparison needs a field on one side` |
| `= NULL` or `!= NULL` | `Use IS NULL or IS NOT NULL to test for an empty value` |

- [ ] **Step 1: Write the failing tests**

```js
const { sdbRunQuery, sdbLoadDatabase } = load(['sdbRunQuery', 'sdbLoadDatabase']);
const lib = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');
const db = sdbLoadDatabase(lib, 'library', 'l.yaml');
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
  const bad = sdbLoadDatabase(lib.replace('year: 1974', 'year: soon'), 'l', 'l.yaml');
  assert.deepEqual(ids('year > 1000', {}, bad), [1, 3, 5]);
  assert.deepEqual(ids('year IS NULL', {}, bad), []);
});
test('LIKE is case-insensitive, and only % and _ are wildcards', () => {
  assert.deepEqual(ids("title LIKE '%guards%'"), [3]);
  assert.deepEqual(ids("title LIKE 'a_wizard%'"), [1]);
  assert.deepEqual(ids("title NOT LIKE '%e%'"), [3]);
  const odd = sdbLoadDatabase(lib.replace('title: Normal People', "title: 'O''Brien (C++) [a.b] $^\\x'"), 'l', 'l.yaml');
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
  assert.equal(err("title CONTAINS 'x'"), 'CONTAINS works on tags and multichoice fields; title is a text field, at column 28');
  assert.equal(err('year = title'), "year and title can't be compared: a number field and a text field, at column 28");
  assert.equal(err('1 = 1'), 'A comparison needs a field on one side, at column 28');
  assert.equal(err('rating = NULL'), 'Use IS NULL or IS NOT NULL to test for an empty value, at column 37');
  assert.equal(err('year > now'), 'year is a number field: compare it with a number such as 3, at column 35');
});
```

- [ ] **Step 2: Run it.** It should FAIL.
- [ ] **Step 3: Implement** `sdbBindCondition` and wire it through the binder and executor.
- [ ] **Step 4: Verify.** The full check passes, including Task 4's and Task 5's tests.
- [ ] **Step 5: Commit** with the message `WHERE conditions with three-valued logic, LIKE, CONTAINS and parameters`.

---

### Task 7: Saved queries checked on load, and the SPEC §11 queries

**Files:** Modify `src/query/executor.js`, `src/core/validate.js`, `test/samples.test.mjs`, `test/validate.test.mjs`, `docs/status.md`. Test: `test/query-run.test.mjs`.

**Interfaces:**
- Produces:
  - `sdbCheckQuery(db, sql) → null | { message, line, col }`: parse and bind with `ctx.params = null`. It never throws.
  - `sdbValidateQueries(db)`: for each saved query whose `sql` is a non-empty string, when `sdbCheckQuery` fails, it adds `sdbProblem('warning', 'query', "Saved query '<name>': <message>", q.pos, ['queries', name])`.
  - `sdbValidate` calls `sdbValidateQueries(db)` after `sdbValidateLimits`, unless the parse failed.

- [ ] **Step 1: Write the failing tests**

In `test/validate.test.mjs`:

```js
test('a broken saved query is a warning, not read-only', () => {
  const db = sdbLoadDatabase(specText.replace('SELECT title, year, status FROM books', 'SELECT titel, year, status FROM books'), 'l', 'l.yaml');
  assert.deepEqual(plain(db.problems.map((p) => [p.severity, p.kind, p.message])),
    [['warning', 'query', "Saved query 'unread_books': Unknown field 'titel' (did you mean 'title'?), at column 8"]]);
  assert.equal(db.status, 'ok');
});
```

In `test/query-run.test.mjs`, the SPEC §11 example queries, run through their saved text (folded `>` YAML included):

```js
const saved = (name, params) => cells(sdbRunQuery(db, db.queries.get(name).sql, params));
test('the SPEC §11 saved queries', () => {
  assert.deepEqual(saved('unread_books'), [['Normal People', 2018, 'unread'], ['The Dispossessed', 1974, 'reading']]);
  assert.deepEqual(saved('books_with_authors').map((r) => [r[0], r[1]]), [['Normal People', 'Sally Rooney'], ['Guards! Guards!', 'Terry Pratchett'],
    ['A Wizard of Earthsea', 'Ursula K. Le Guin'], ['The Dispossessed', 'Ursula K. Le Guin']]);
  assert.deepEqual(saved('by_author', { author: '%Le Guin%' }), [['A Wizard of Earthsea', 1968, 4.5], ['The Dispossessed', 1974, null]]);
  assert.deepEqual(saved('authors_without_books'), []);
});
```

In `test/samples.test.mjs`, inside the per-file test: every saved query in each sample database passes `sdbCheckQuery` (add `sdbCheckQuery` to the `load` list):

```js
  for (const [name, q] of db.queries) assert.equal(sdbCheckQuery(db, q.sql), null, `${f}: ${name}`);
```

- [ ] **Step 2: Run it.** The new tests should FAIL.
- [ ] **Step 3: Implement** `sdbCheckQuery` and `sdbValidateQueries`, and call the latter from `sdbValidate`. Add `'query'` to the `kind` list in the comment at the top of `src/core/problems.js`, if the list is there.
- [ ] **Step 4: Update `docs/status.md`.** Under "Now", record that M3 (query engine) is done, with nothing visible yet. Set "Next" to M4 (read-only views), with these notes:
  - Blocks run queries with `sdbRunQuery(db, sql, params, { now })`. Saved query problems are warnings of kind `query`.
  - The ResultSet carries `keys` per row and `source.alias` per column, so a joined cell can link to its row.
- [ ] **Step 5: Verify.** Run `node tools/build.mjs && node --test test/*.test.mjs`, then `node tools/check.mjs` on its own, then `node tools/map.mjs`. Every test passes and the check output ends with `check passed`.
- [ ] **Step 6: Commit** with the message `Saved queries checked on load; SPEC example queries tested`.

---

## Not in M3 (so nobody builds it early)

- **Rendering results, `sdb` blocks, `fields:`, layouts and the error box:** M4.
- **Showing a ref's `display` field instead of its key:** a view concern (M4).
- **Editing through a ResultSet:** M5.
- **`GROUP BY`, other aggregates, `DISTINCT`, functions and subqueries:** out of v1 (SPEC §6).
