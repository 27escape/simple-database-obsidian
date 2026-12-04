# M6 Schema Editor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Change a database's schema from Obsidian (add, remove, rename, retype and reorder fields; add, rename and remove tables; create a new database), with every change staged, its effect reported before it is saved (SPEC §9), and applied in one save.

**Architecture:** The pure core gains four files:
- `core/convert.js` converts values for a type change;
- `query/refs.js` finds where saved SQL names a table or field, and rewrites only those tokens;
- `core/schema-ops.js` applies the staged operations;
- `core/schema-impact.js` produces the report.

The report comes from applying the operations to a copy and re-running validation, before and after. So it reuses every M1 rule, and a change that would make the file read-only is refused.

The UI is `ui/schema-editor.js`, a modal like the other M5 modals, with `ui/field-editor.js` for one field and `ui/schema-scan.js` for notes whose blocks would break. You reach it from a new "Edit schema" button on each block, and from a "New database" command (`src/commands.js`).

**Tech Stack:** Plain JavaScript, the Obsidian API (`Modal`, `Notice`, `addCommand`, `vault.create`), the M1–M5 code, `node --test` with the fake DOM.

**Spec:** `SPEC.md` (§3 names and limits, §4 field types and options, §5 refs and keys, §9 "Schema changes on tables with data" and "Changes to primary keys", §10 "New database"), `DESIGN.md` (§9.3, §15 M6). Executors read both.

## Global Constraints

- Every top-level name starts with `sdb`, `Sdb` or `SDB_`. `src/core/` and `src/query/` stay pure.
- Names match `/^[A-Za-z][A-Za-z0-9_]*$/`, and at most **15 fields** per table (SPEC §2).
- **Primary keys (SPEC §9):** a key field can't be removed or change type. An autoindex field exists only as a table's key, made with the table.
- Schema keys that name a field or table follow a rename, in the same save:
  - `primary_key`, every ref's `display` and `table`, and `default_table`;
  - saved queries and views, when "Also update saved queries and views" is ticked (the default).

  After any change, no schema key may name something missing. The report refuses any change that would make the file read-only.
- Code blocks in notes are never rewritten. The report lists the ones that will break.
- Database writes go through `plugin.save` (with `sdbSaveOrAsk`). Creating a new database file is the only other write, and it lives in `src/commands.js`, which `check.mjs` already allows.
- No HTML strings. Messages use British English, and mobile modals are full-screen with 44px targets.
- Files: target under 400 lines, cap 500. Placement in `tools/files.json`:
  - `core/convert.js`, `core/schema-ops.js` and `core/schema-impact.js` after `src/core/row-check.js`;
  - `query/refs.js` after `src/query/executor.js`;
  - the `ui/` files after `src/ui/validate-panel.js`;
  - `src/commands.js` before `src/block.js`.
- Each task ends green: `node tools/build.mjs && node --test test/*.test.mjs`, then `node tools/check.mjs` on its own, then `node tools/map.mjs`. Commit the rebuilt `sample vault/.obsidian/plugins/simple-db/` copy with each task (CLAUDE.md).
- Commits: author Kevin Mulholland, with **no** Claude attribution lines (CLAUDE.md).

## Review Focus

These will reach the schema editor in real use, though the spec doesn't spell them out. Each has a test in the task named.

1. **A rename whose name also appears inside saved SQL in other roles:**
   - a field named like a table, or the other way round;
   - an alias equal to the old name;
   - the old name inside a string literal (`WHERE note = 'title'`), and in a comment.

   Only real references change (Task 2).
2. **Several staged changes that interact:**
   - renaming a field, then removing it;
   - adding a field, then renaming it;
   - renaming a table, then adding a ref to it;
   - unstaging a middle change.

   The result must be the same as applying them one by one, or a clear refusal, never a half-applied schema (Tasks 3 and 5).
3. **Type changes over real, messy data:** numbers stored as text, `yes`/`no` text to boolean, a date-time to date, a comma list to tags, a value that can't convert. Converted values must be correct, and failures kept as they were and listed (Tasks 1 and 4).
4. **Changes that would leave the file read-only or inconsistent:**
   - a ref to a removed table;
   - a choice whose new options miss existing values (a warning only);
   - a `default` that no longer fits the type;
   - removing the field a ref uses as `display`.

   Refused with a reason, or reported. Never saved into a read-only state (Tasks 3 and 4).
5. **The editor and the file changing under each other:** a schema save while a block is shown re-renders the block, and an edit on disk while the editor is open hits the conflict prompt. A new database name that is already taken is refused (Tasks 5 and 8).

---

## File Structure

| File | Job |
|---|---|
| `src/core/convert.js` | `sdbConvertValue` |
| `src/query/refs.js` | `sdbQueryRefs`, `sdbRenameInSql` |
| `src/core/schema-ops.js` | `sdbApplySchemaOps`, `sdbDescribeOp`, `sdbNewField` |
| `src/core/schema-impact.js` | `sdbAnalyseSchemaOps` |
| `src/ui/schema-scan.js` | `sdbFindBlocksUsing` |
| `src/ui/field-editor.js` | `sdbRenderFieldEditor` |
| `src/ui/schema-editor.js` | `SdbSchemaModal` |
| `src/commands.js` | `sdbCreateDatabase`, `SdbNameModal`, `sdbRegisterCommands` |

Modified:
- `src/block.js`: the "Edit schema" button;
- `src/plugin.js`: `openSchema` and the commands;
- `src/styles.css`;
- `test/load.mjs`: `vault.create`, `addCommand`;
- `sample vault/`, `docs/manual-tests.md`, `docs/status.md`.

## Decisions this plan makes (the spec and design leave them open)

- **The schema editor is a modal** (`SdbSchemaModal`), not the `ItemView` tab of DESIGN §9.3. It matches the M5 modals, works the same on phones (full-screen), and needs no view registration. It shows one table at a time, chosen with tabs.
- **Where it opens:**
  - from an "Edit schema" button in each block's bar (shown when the database isn't read-only);
  - from `plugin.openSchema(dbName, table)`;
  - after "New database".

  The "Edit schema" command and the database picker are M7's. M6 registers only the "New database" command, because creating a database is in M6 (DESIGN §15).
- **A read-only database can't be edited here.** The editor says `<file> has problems, so its schema can't be changed here; fix them in the file first (see Validate database)`. Its problems come from the YAML, so they're fixed there.
- **The impact report** applies the staged operations to a copy, writes it out, loads it again, and compares the problems before and after:
  - an error that wasn't there before refuses the change (`This would make the file read-only: …`);
  - each new warning is listed, the first 10 then `…and N more`;
  - operation-specific lines are added: rows losing values, rows deleted, values that couldn't convert, `display` cleared, saved queries and views affected, notes whose blocks will break.
- **Type conversion rules** (`sdbConvertValue`). A value that can't convert is kept as it was and listed. Validation then flags it, as SPEC §9 says.
  - text, link and image take strings; numbers and booleans become strings; lists are joined with `, `; text without `[[ ]]` gains them for link;
  - number takes integer values from numbers or numeric text;
  - float takes numbers or numeric text;
  - boolean takes `true`/`false` and `yes`/`no`/`y`/`n`/`1`/`0` (any case, as text or numbers);
  - choice keeps a value that is in its options;
  - tags and multichoice turn a list into a list, and text into a list split on `,` (multichoice keeps only values in its options);
  - date takes a date, or the date part of a datetime;
  - datetime takes a datetime, or a date with ` 00:00` added;
  - ref takes values that fit the target's key type.
- **Defaults on a type change:** a `default` that doesn't fit the new type is dropped and reported.
- **Adding a field:**
  - existing rows get the field's `default` (with `today` and `now` resolved at that moment), or stay empty;
  - a required field with no default lists the rows that now fail `required` (a warning; they still save);
  - an autoindex field can't be added: it comes only with a new table.
- **A new table's key** is either an `id` autoindex, or a `text` or `number` key field (required and unique) with the name you choose.
- **Saved views** don't name tables. A field rename updates their `fields` and `sort` entries equal to the old name (when the box is ticked), and a field removal lists them.
- **Text patterns** (`patterns`, `ignore_case`, `message`) are kept as they are and shown read-only in the field editor. Editing them stays in the YAML for v1.
- **Unstaging** any staged change re-applies the rest from the start. If the rest no longer applies, the report shows the refusal and Apply stays disabled.

## Shared shapes

```js
// Op: { op: 'addTable', table, key: { name, type: 'autoindex'|'text'|'number' }, label? }
//   | { op: 'removeTable', table } | { op: 'renameTable', table, to }
//   | { op: 'addField', table, field: FieldSpec } | { op: 'removeField', table, field }
//   | { op: 'renameField', table, field, to } | { op: 'changeType', table, field, type, options }
//   | { op: 'changeField', table, field, set: { label?, required?, unique?, default?, options? } }
//   | { op: 'reorder', table, order: [fieldName…] }
// FieldSpec: { name, type, label?, required?, unique?, default?, options? }
// Report (sdbAnalyseSchemaOps): { ok, items: [{ level: 'refuse'|'warn'|'info', message }], db: Database|null }
//   db: the copy after the ops (null when refused); the editor draws from it
// QueryRef (sdbQueryRefs): { kind: 'table'|'field', table, field?, start, end }   (offsets into the SQL)
```

---

### Task 1: Converting values for a type change

**Files:** Create `src/core/convert.js`. Test: `test/convert.test.mjs`.

**Interfaces:**
- Produces: `sdbConvertValue(value, toField, db) → { ok: true, value } | { ok: false }`. It follows the Decisions section, then confirms the result with `sdbFieldTypes[toField.type].check`. `null` converts to `null`.

- [ ] **Step 1: Write the failing tests**

```js
const { sdbConvertValue, sdbLoadDatabase } = load(['sdbConvertValue', 'sdbLoadDatabase']);
const db = sdbLoadDatabase(fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8'), 'library', 'l.yaml');
const F = (type, options = {}) => ({ name: 'x', type, options, required: false, unique: false });
const C = (v, type, options) => plain(sdbConvertValue(v, F(type, options), db));
test('to numbers', () => {
  assert.deepEqual([C('42', 'number'), C(' 7 ', 'number'), C(4.0, 'number'), C(4.5, 'number'), C('soon', 'number')],
    [{ ok: true, value: 42 }, { ok: true, value: 7 }, { ok: true, value: 4 }, { ok: false }, { ok: false }]);
  assert.deepEqual(C('4.5', 'float'), { ok: true, value: 4.5 });
});
test('to text, link and boolean', () => {
  assert.deepEqual([C(1968, 'text'), C(['a', 'b'], 'text'), C(true, 'text')], [{ ok: true, value: '1968' }, { ok: true, value: 'a, b' }, { ok: true, value: 'true' }]);
  assert.deepEqual(C('Le Guin', 'link'), { ok: true, value: '[[Le Guin]]' });
  assert.deepEqual(['Yes', 'n', 1, 0, 'maybe'].map((v) => C(v, 'boolean')), [{ ok: true, value: true }, { ok: true, value: false }, { ok: true, value: true }, { ok: true, value: false }, { ok: false }]);
});
test('to lists, choice, dates and refs', () => {
  assert.deepEqual(C('fantasy, comedy', 'tags'), { ok: true, value: ['fantasy', 'comedy'] });
  assert.deepEqual(C('a, z', 'multichoice', { options: ['a', 'b'] }), { ok: false });
  assert.deepEqual([C('read', 'choice', { options: ['read'] }), C('gone', 'choice', { options: ['read'] })], [{ ok: true, value: 'read' }, { ok: false }]);
  assert.deepEqual([C('2026-12-01 09:30', 'date'), C('2026-12-01', 'datetime'), C('soon', 'date')], [{ ok: true, value: '2026-12-01' }, { ok: true, value: '2026-12-01 00:00' }, { ok: false }]);
  assert.deepEqual([C('2', 'ref', { table: 'authors' }), C(null, 'ref', { table: 'authors' })], [{ ok: true, value: 2 }, { ok: true, value: null }]);
});
```

- [ ] **Step 2: Run it.** It should FAIL.
- [ ] **Step 3: Implement** `src/core/convert.js` and add it after `row-check.js`.
- [ ] **Step 4: Verify.** The full check passes.
- [ ] **Step 5: Commit** with the message `Value conversion for type changes`.

---

### Task 2: Finding and renaming names in saved SQL

**Files:** Create `src/query/refs.js`. Modify `src/query/binder.js` (an optional `onResolve` hook). Test: `test/query-refs.test.mjs`.

**Interfaces:**
- Consumes: `sdbParseQuery`, `SdbBinder`.
- Produces:
  - `sdbQueryRefs(db, sql) → QueryRef[] | null`: every token that names a table (in `FROM`/`JOIN`) or a field (anywhere the binder resolves one), with its real table. A qualifier (`b.` in `b.title`) is not a table reference. It returns null when the query doesn't parse or bind.
  - `sdbRenameInSql(db, sql, { table, field?, to }) → string | null`. It renames the table `table`, or, with `field`, that table's field, by replacing exactly those tokens from the end backwards, so all other text stays as typed. It returns null when the SQL can't be bound, and returns `sql` unchanged when nothing matches.
- The binder gains an optional `onResolve(kind, tableName, fieldName, offset, length)` in its `ctx`. `addTable` reports each table name, and `resolve` reports each field reference. Nothing else about binding changes.

- [ ] **Step 1: Write the failing tests**

```js
const { sdbQueryRefs, sdbRenameInSql, sdbLoadDatabase } = load(['sdbQueryRefs', 'sdbRenameInSql', 'sdbLoadDatabase']);
const db = sdbLoadDatabase(fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8'), 'library', 'l.yaml');
const sql = "SELECT b.title, a.name AS author FROM books AS b JOIN authors AS a ON b.author_id = a.id WHERE b.title != 'title' -- title\nORDER BY title";
test('refs: tables and fields with their real tables', () => {
  const refs = plain(sdbQueryRefs(db, sql));
  assert.deepEqual(refs.filter((r) => r.kind === 'table').map((r) => r.table), ['books', 'authors']);
  assert.deepEqual(refs.filter((r) => r.kind === 'field' && r.field === 'title').map((r) => sql.slice(r.start, r.end)), ['title', 'title', 'title']);
  assert.equal(sdbQueryRefs(db, 'SELECT nope FROM books'), null);
});
test('rename a field: only real references change', () => {
  assert.equal(sdbRenameInSql(db, sql, { table: 'books', field: 'title', to: 'name' }),
    "SELECT b.name, a.name AS author FROM books AS b JOIN authors AS a ON b.author_id = a.id WHERE b.name != 'title' -- title\nORDER BY name");
});
test('rename a table: FROM and JOIN names only, not aliases or qualifiers', () => {
  assert.equal(sdbRenameInSql(db, 'SELECT books.title FROM books JOIN authors AS books_a ON books.author_id = books_a.id', { table: 'books', to: 'titles' }),
    'SELECT titles.title FROM titles JOIN authors AS books_a ON titles.author_id = books_a.id');
  assert.equal(sdbRenameInSql(db, 'SELECT b.title FROM books AS b', { table: 'books', to: 'titles' }), 'SELECT b.title FROM titles AS b');
});
test('a field named like a table is renamed only as a field', () => {
  const d = sdbLoadDatabase('version: 1\ntables:\n  t:\n    next_id: 1\n    fields:\n      id: { type: autoindex }\n      t: { type: text }\n    rows: []\n', 'd', 'd.yaml');
  assert.equal(sdbRenameInSql(d, 'SELECT t FROM t WHERE t.t = \'t\'', { table: 't', field: 't', to: 'u' }), "SELECT u FROM t WHERE t.u = 't'");
});
```

(In the "rename a table" test, a qualifier that is the table's own name, `books.title` with no alias, *is* a table reference: it changes with the table. The binder reports it through `onResolve('table', …)` when the qualifier is the table name itself, not an `AS` alias. That is the one exception to "a qualifier isn't a table reference".)

- [ ] **Step 2: Run it.** It should FAIL.
- [ ] **Step 3: Implement** the hook and `src/query/refs.js` (add it after `executor.js`).
- [ ] **Step 4: Verify.** The full check passes, M3's tests included.
- [ ] **Step 5: Commit** with the message `Find and rename table and field names in saved SQL`.

---

### Task 3: Applying schema operations

**Files:** Create `src/core/schema-ops.js`. Test: `test/schema-ops.test.mjs`.

**Interfaces:**
- Consumes: `sdbConvertValue`, `sdbRenameInSql`, `sdbFindRow`, `SDB_NAME_RE`, `SDB_MAX_FIELDS`, `sdbTodayString`, `sdbNowString`, `sdbFieldTypes`.
- Produces:
  - `sdbNewField(spec) → FieldDef`, in the M1 shape: `required` and `unique` default to `false`, `options` to `{}`, `pos` is null and `keyPos` is `{}`.
  - `sdbApplySchemaOps(db, ops, ctx) → { failed: [{ table, field, keys: [pk…] }] }`, with `ctx = { now: Date, updateQueries: boolean }`. It works on `db` in place, in order, and throws `Error(message)` at the first refused op.

    | Refused | Message |
    |---|---|
    | bad name | `'1x' isn't a valid name: use letters, digits and _, starting with a letter` |
    | table name taken | `There is already a table called books` |
    | field name taken | `books already has a field called title` |
    | unknown table, unknown field | `No table called x`, `books has no field called x` |
    | 16th field | `books can't have more than 15 fields` |
    | remove a referenced table | `authors can't be removed: books.author_id refers to it` (every referring field, joined with `, `) |
    | remove or retype a key field | `books.id can't be removed: it is the table's key`, `books.id can't change type: it is the table's key` |
    | add or retype to autoindex | `An autoindex field comes only with a new table` |
    | unknown type | `Unknown field type 'x'` |
    | `reorder` not a permutation | `The new order must list every field of books once` |

  - Effects, beyond the obvious:
    - `renameField` moves row values, `primary_key`, and every ref `display` naming it. With `updateQueries`, it also renames in saved queries (`sdbRenameInSql`) and in views' `fields`/`sort`.
    - `renameTable` re-keys `db.tables` keeping its order, and updates refs' `table`, `default_table` and, with `updateQueries`, saved queries.
    - `removeField` deletes row values and clears any ref `display` naming it.
    - `removeTable` clears a `default_table` naming it.
    - `changeType` converts every value, lists failures in `failed`, and drops a `default` that doesn't convert.
    - `addField` fills `default` into rows missing a value.
  - `sdbDescribeOp(op) → string`, for the staged list:
    - `Add table books`, `Remove table books`, `Rename table books to titles`;
    - `Add field books.isbn (text)`, `Remove field books.isbn`, `Rename field books.title to name`;
    - `Change books.year to float`, `Change books.year`, `Reorder fields of books`.

- [ ] **Step 1: Write the failing tests**

```js
const S = load(['sdbApplySchemaOps', 'sdbDescribeOp', 'sdbLoadDatabase', 'sdbSerialize']);
const lib = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');
const L = () => S.sdbLoadDatabase(lib, 'library', 'l.yaml');
const now = new Date(2026, 11, 1, 9, 0, 0);
const A = (ops, updateQueries = true, db = L()) => { const r = S.sdbApplySchemaOps(db, ops, { now, updateQueries }); return { db, r, text: S.sdbSerialize(db) }; };
test('rename a field: values, display, queries and views follow', () => {
  const { text } = A([{ op: 'renameField', table: 'authors', field: 'name', to: 'full_name' }]);
  assert.match(text, /- \{ id: 1, full_name: Ursula K\. Le Guin/);
  assert.match(text, /display: full_name/);
  assert.match(text, /SELECT b\.title, a\.full_name AS author/);
  assert.doesNotMatch(text, /a\.name/);
});
test('rename without updating queries leaves them', () => {
  assert.match(A([{ op: 'renameField', table: 'authors', field: 'name', to: 'full_name' }], false).text, /SELECT b\.title, a\.name AS author/);
});
test('rename a table: refs, default_table and queries follow; order kept', () => {
  const db = L();
  db.defaultTable = 'authors';
  const { text } = A([{ op: 'renameTable', table: 'authors', to: 'writers' }], true, db);
  assert.match(text, /default_table: writers/);
  assert.match(text, /tables:\n  writers:/);
  assert.match(text, /table: writers/);
  assert.match(text, /JOIN writers AS a/);
});
test('add, remove and retype fields; failures kept and listed', () => {
  const { text, r } = A([
    { op: 'addField', table: 'books', field: { name: 'shelf', type: 'text', default: 'A1' } },
    { op: 'removeField', table: 'books', field: 'rating' },
    { op: 'changeType', table: 'books', field: 'year', type: 'text', options: {} },
    { op: 'changeType', table: 'books', field: 'status', type: 'boolean', options: {} },
  ]);
  assert.match(text, /- \{ id: 1, title: A Wizard of Earthsea, author_id: 1, year: "1968", genre: \[fantasy\], status: read, owned: true, shelf: A1 \}/);
  assert.deepEqual(plain(r.failed), [{ table: 'books', field: 'status', keys: [1, 2, 3, 5] }]);
  assert.doesNotMatch(text, /rating/);
  assert.doesNotMatch(text, /default: unread/);
});
test('removing a display field clears display', () => {
  assert.doesNotMatch(A([{ op: 'removeField', table: 'authors', field: 'name' }]).text, /display: name/);
});
test('refusals', () => {
  const R = (ops) => { try { A(ops); } catch (e) { return e.message; } return null; };
  assert.equal(R([{ op: 'removeTable', table: 'authors' }]), 'authors can\'t be removed: books.author_id refers to it');
  assert.equal(R([{ op: 'removeField', table: 'books', field: 'id' }]), "books.id can't be removed: it is the table's key");
  assert.equal(R([{ op: 'changeType', table: 'books', field: 'id', type: 'number', options: {} }]), "books.id can't change type: it is the table's key");
  assert.equal(R([{ op: 'addField', table: 'books', field: { name: 'title', type: 'text' } }]), 'books already has a field called title');
  assert.equal(R([{ op: 'addField', table: 'books', field: { name: '1x', type: 'text' } }]), "'1x' isn't a valid name: use letters, digits and _, starting with a letter");
  assert.equal(R([{ op: 'addField', table: 'books', field: { name: 'n', type: 'autoindex' } }]), 'An autoindex field comes only with a new table');
  assert.equal(R([{ op: 'addTable', table: 'books', key: { name: 'id', type: 'autoindex' } }]), 'There is already a table called books');
  assert.equal(R(Array.from({ length: 8 }, (_, i) => ({ op: 'addField', table: 'books', field: { name: `f${i}`, type: 'text' } }))), "books can't have more than 15 fields");
});
test('staged changes interact in order', () => {
  const { text } = A([{ op: 'addField', table: 'books', field: { name: 'isbn', type: 'text' } }, { op: 'renameField', table: 'books', field: 'isbn', to: 'code' },
    { op: 'addTable', table: 'loans', key: { name: 'id', type: 'autoindex' } }, { op: 'addField', table: 'loans', field: { name: 'book', type: 'ref', options: { table: 'books' } } }]);
  assert.match(text, /      code:\n        type: text\n/);
  assert.match(text, /  loans:\n    next_id: 1\n    fields:\n      id:\n        type: autoindex\n      book:\n        type: ref\n        table: books\n    rows: \[\]/);
});
test('describe', () => {
  assert.deepEqual(plain([{ op: 'renameField', table: 'books', field: 'title', to: 'name' }, { op: 'addField', table: 'books', field: { name: 'isbn', type: 'text' } }, { op: 'changeType', table: 'books', field: 'year', type: 'float' }].map(S.sdbDescribeOp)),
    ['Rename field books.title to name', 'Add field books.isbn (text)', 'Change books.year to float']);
});
```

- [ ] **Step 2: Run it.** It should FAIL.
- [ ] **Step 3: Implement** `src/core/schema-ops.js` (add it after `convert.js`).
- [ ] **Step 4: Verify.** The full check passes.
- [ ] **Step 5: Commit** with the message `Schema operations: apply staged changes`.

---

### Task 4: The impact report

**Files:** Create `src/core/schema-impact.js`. Test: `test/schema-impact.test.mjs`.

**Interfaces:**
- Consumes: `sdbApplySchemaOps`, `sdbLoadDatabase`, `sdbSerialize`, `sdbQueryRefs`, `sdbProblemText`.
- Produces: `sdbAnalyseSchemaOps(db, ops, ctx) → Report`.
  - **Copies:** `before = sdbLoadDatabase(sdbSerialize(db), …)`. The ops are applied to another copy loaded the same way. A refusal gives `{ ok: false, items: [{ level: 'refuse', message }], db: null }`. Then `after = sdbLoadDatabase(sdbSerialize(copy), …)`.
  - **Comparing problems:** each error in `after` whose message isn't among `before`'s gives `refuse`: `This would make the file read-only: <sdbProblemText>`. Each new warning gives `warn` with its message, the first 10 then `…and N more warnings`.
  - **Lines for each op**, added in op order:
    - `removeField`: `info` `books.rating: 2 rows lose their value` (rows that held a value).
    - `removeTable`: `info` `authors: 3 rows are deleted`.
    - `changeType` failures: `warn` `books.status: 4 rows couldn't be converted and are kept as they were (rows 1, 2, 3, 5)`.
    - A `display` cleared: `info` `books.author_id will show keys, because its display field name is removed`.
    - Saved queries naming a removed or renamed field or table: `info` `Saved query 'q' will be updated` when the op is a rename and `updateQueries` is on; otherwise `warn` `Saved query 'q' uses books.rating and will break`.
    - Saved views listing a removed or renamed field in `fields` or `sort`: `info` `Saved view 'v' will be updated` for a rename with `updateQueries` on; otherwise `warn` `Saved view 'v' uses rating and will need changing`.
  - **Result:** `ok` is true when no item is `refuse`, and `db` is the `after` copy (used by the editor to draw the draft).

- [ ] **Step 1: Write the failing tests**

```js
const { sdbAnalyseSchemaOps, sdbLoadDatabase } = load(['sdbAnalyseSchemaOps', 'sdbLoadDatabase']);
const lib = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');
const db = sdbLoadDatabase(lib, 'library', 'l.yaml');
const ctx = { now: new Date(2026, 11, 1), updateQueries: true };
const items = (ops, c = ctx) => plain(sdbAnalyseSchemaOps(db, ops, c).items.map((i) => [i.level, i.message]));
test('remove a field: rows losing values, queries and views that break', () => {
  assert.deepEqual(items([{ op: 'removeField', table: 'books', field: 'rating' }]), [
    ['info', 'books.rating: 2 rows lose their value'],
    ['warn', "Saved query 'books_with_authors' uses books.rating and will break"],
    ['warn', "Saved query 'by_author' uses books.rating and will break"],
    ['warn', "Saved view 'reading_list' uses rating and will need changing"],
    ['warn', "Saved query 'books_with_authors': Unknown field 'rating' in books (did you mean 'title'?), at column 61"],
    ['warn', "Saved query 'by_author': Unknown field 'rating' in books (did you mean 'title'?), at column 29"],
  ]);
});
test('rename with queries updated: told, nothing breaks', () => {
  assert.deepEqual(items([{ op: 'renameField', table: 'books', field: 'rating', to: 'stars' }]), [
    ['info', "Saved query 'books_with_authors' will be updated"], ['info', "Saved query 'by_author' will be updated"],
    ['info', "Saved view 'reading_list' will be updated"]]);
});
test('type change failures, required fields and shrunk options are reported, not refused', () => {
  const r = sdbAnalyseSchemaOps(db, [{ op: 'changeType', table: 'books', field: 'year', type: 'boolean', options: {} },
    { op: 'addField', table: 'books', field: { name: 'isbn', type: 'text', required: true } }], ctx);
  assert.equal(r.ok, true);
  const m = r.items.map((i) => i.message);
  assert.ok(m.includes("books.year: 4 rows couldn't be converted and are kept as they were (rows 1, 2, 3, 5)"));
  assert.ok(m.includes('books row 1, isbn: is required'));
});
test('refused: an op refusal, or a change that would make the file read-only', () => {
  assert.deepEqual(items([{ op: 'removeTable', table: 'authors' }]), [['refuse', "authors can't be removed: books.author_id refers to it"]]);
  const r = sdbAnalyseSchemaOps(db, [{ op: 'changeField', table: 'books', field: 'status', set: { options: { options: [] } } }], ctx);
  assert.equal(r.ok, false);
  assert.match(r.items[0].message, /^This would make the file read-only: line \d+, column \d+: books\.status: needs an options list/);
});
```

(The first test's expected list is in the order the report produces: the op lines first, then the new warnings from validation. The two "Unknown field" warnings come from M3's binder; take their exact text, including any hint and column, from the real output.)

- [ ] **Step 2: Run it.** It should FAIL.
- [ ] **Step 3: Implement** `src/core/schema-impact.js` (add it after `schema-ops.js`). Check the exact column numbers in the two "Unknown field" warnings against the real output before changing code: those come from M3 and are correct as produced.
- [ ] **Step 4: Verify.** The full check passes.
- [ ] **Step 5: Commit** with the message `Impact report for staged schema changes`.

---

### Task 5: The schema editor: tables, fields, staging and Apply

**Files:** Create `src/ui/schema-editor.js`. Modify `src/plugin.js` (`openSchema`). Test: `test/schema-editor.test.mjs`.

**Interfaces:**
- **`class SdbSchemaModal extends Modal`**, with `constructor(plugin, dbName, tableName?)`. Like the M5 modals, it has `ready` and `saving`, and `plugin.openSchema(dbName, tableName)` opens it.
- The title is `Schema of <file>`. A read-only database shows only the message from the Decisions section.
- **Layout**, inside `div.sdb-schema`:
  - **Tabs:** `div.sdb-schema-tabs`, with one `button.sdb-schema-tab` per table of the draft (`is-active` on the current one), plus `button.sdb-schema-new-table` ("New table", Task 7).
  - **Table head:** `div.sdb-field-meter` reading `N of 15 fields`, then "Rename table" and "Remove table" buttons (Task 7).
  - **Fields:** one `div.sdb-schema-field` per field (`data-field`), each with:
    - `span.sdb-schema-name` (the name, and the label in brackets when it has one);
    - `span.sdb-schema-type` (the type, plus ` · key` for the key);
    - buttons `Edit`, `↑` (`aria-label` "Move up"), `↓` ("Move down") and `Remove`. `Remove` and type changes are absent on the key field.
  - **"Add field"** opens the field editor (Task 6).
  - **Staged changes:** `div.sdb-staged`, with one `div.sdb-staged-op` per op (the `sdbDescribeOp` text plus `button.sdb-unstage` "×"), or `No changes yet`.
  - **Report:** `div.sdb-impact`, with one `div.sdb-impact-item.sdb-impact-<level>` per item.
  - **`label.sdb-update-queries`:** a checkbox, ticked by default, labelled "Also update saved queries and views". It shows only when a rename is staged.
  - **Buttons:** Cancel, and Apply (`mod-cta`). Apply is disabled with no ops or when the report isn't `ok`.
- **Behaviour:**
  - Every stage or unstage runs `sdbAnalyseSchemaOps(this.db, this.ops, …)` and redraws from `report.db`, the draft, or from the original database when the first op is refused.
  - Move up and down stage a `reorder`. `Remove` stages `removeField`.
  - Apply saves with `sdbSaveOrAsk(plugin, db, (d) => { sdbApplySchemaOps(d, ops, ctx); })`. Success closes the modal with `new Notice('Schema saved')`, and failure shows the message in `div.sdb-form-error`.

- [ ] **Step 1: Write the failing tests**

```js
const { SimpleDbPlugin } = load(['SimpleDbPlugin']);
const lib = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');
const P = 'Databases/library.yaml';
const start = async () => { const { app } = fakeApp({ [P]: lib }); app.modals = []; const p = new SimpleDbPlugin(app, { id: 'simple-db' }); await p.onload(); return { app, p }; };
const open = async (p, table = 'books') => { const m = p.openSchema('library', table); await m.ready; return m; };
const field = (m, name) => findAll(m.contentEl, '.sdb-schema-field').find((f) => f.getAttr('data-field') === name);
const btn = (el, text) => findAll(el, 'button').find((b) => textOf(b) === text || b.getAttr('aria-label') === text);
test('shows tables and fields, with the meter and the key', async () => {
  const { p } = await start();
  const m = await open(p);
  assert.equal(textOf(m.titleEl), 'Schema of library.yaml');
  assert.deepEqual(findAll(m.contentEl, '.sdb-schema-tab').map(textOf), ['authors', 'books']);
  assert.equal(textOf(find(m.contentEl, '.sdb-field-meter')), '8 of 15 fields');
  assert.equal(textOf(find(field(m, 'id'), '.sdb-schema-type')), 'autoindex · key');
  assert.equal(btn(field(m, 'id'), 'Remove'), undefined);
  assert.equal(btn(m.contentEl, 'Apply').disabled, true);
});
test('stage a removal and a move; the report shows; unstage; apply', async () => {
  const { app, p } = await start();
  const m = await open(p);
  click(btn(field(m, 'rating'), 'Remove'));
  click(btn(field(m, 'genre'), 'Move up'));
  assert.deepEqual(findAll(m.contentEl, '.sdb-staged-op').map((o) => textOf(o).replace(/×$/, '').trim()), ['Remove field books.rating', 'Reorder fields of books']);
  assert.ok(findAll(m.contentEl, '.sdb-impact-item').map(textOf).includes('books.rating: 2 rows lose their value'));
  assert.equal(field(m, 'rating'), undefined);
  click(find(findAll(m.contentEl, '.sdb-staged-op')[1], 'button.sdb-unstage'));
  assert.equal(findAll(m.contentEl, '.sdb-staged-op').length, 1);
  click(btn(m.contentEl, 'Apply'));
  await m.saving;
  assert.doesNotMatch(app.vault.text(P), /rating:/);
  assert.equal(app.modals.includes(m), false);
  assert.ok(notices.includes('Schema saved'));
});
test('a read-only database is not edited here', async () => {
  const { app } = fakeApp({ [P]: lib.replace('on_delete: restrict', 'on_delete: cascade') });
  app.modals = [];
  const p = new SimpleDbPlugin(app, { id: 'simple-db' });
  await p.onload();
  const m = await open(p);
  assert.match(textOf(m.contentEl), /library\.yaml has problems, so its schema can't be changed here/);
});
test('a schema save re-renders a block showing the database', async () => {
  const { app, p } = await start();
  const el = fakeDocument.createElement('div');
  let block;
  p.processors.sdb('db: library\nsql: SELECT * FROM books\n', el, { sourcePath: 'n.md', getSectionInfo: () => null, addChild: (c) => { block = c; c.load(); } });
  await block.rendering;
  const m = await open(p);
  click(btn(field(m, 'rating'), 'Remove'));
  click(btn(m.contentEl, 'Apply'));
  await m.saving;
  await block.rendering;
  assert.equal(findAll(el, 'th').map(textOf).includes('rating'), false);
});
```

- [ ] **Step 2: Run it.** It should FAIL.
- [ ] **Step 3: Implement** `src/ui/schema-editor.js` (after `validate-panel.js`) and `plugin.openSchema`, plus CSS for `.sdb-schema*`, `.sdb-staged*` and `.sdb-impact-*` (refuse in `--text-error`, warn in `--text-warning`).
- [ ] **Step 4: Verify.** The full check passes.
- [ ] **Step 5: Commit** with the message `Schema editor: tables, fields, staging and apply`.

---

### Task 6: The field editor

**Files:** Create `src/ui/field-editor.js`. Modify `src/ui/schema-editor.js`. Test: `test/schema-editor.test.mjs`.

**Interfaces:**
- **`sdbRenderFieldEditor(parent, field, db, table, onStage, onCancel)`** renders `div.sdb-field-editor`. `field` is the FieldDef to edit, or null for a new one. Its inputs each carry `data-key`:
  - `name` (text) and `type` (a select of every type except autoindex; disabled for the key field);
  - `label` (text), `required` and `unique` (checkboxes), and `default` (text, read as the type would read it);
  - by type:
    - `options` (comma-separated text) for choice, tags and multichoice;
    - `max_length` for text;
    - `min` and `max` for number, float and date;
    - `decimals` for float;
    - `table` (a select of tables) and `display` (a select of that table's fields, plus none) for ref;
    - text `patterns` shown read-only when present.

  Changing `type` redraws the type's option inputs.
- **"Stage change"** works out the ops:
  - for a new field, `addField`;
  - for an existing one, in this order:
    - `renameField` if the name changed;
    - `changeType` (with the options read) if the type changed;
    - otherwise `changeField` with the changed `label`, `required`, `unique`, `default` and `options`.

  It calls `onStage(ops)`. A name that fails `SDB_NAME_RE` shows the bad-name message under the name and stages nothing. "Cancel" calls `onCancel`.
- **The schema editor:** "Add field" and `Edit` open the field editor in place of the field list. Staging closes it and redraws.

- [ ] **Step 1: Write the failing tests** (append)

```js
const fe = (m) => find(m.contentEl, '.sdb-field-editor');
const setKey = (el, key, value) => { const i = findAll(el, 'input').concat(findAll(el, 'select')).find((x) => x.getAttr('data-key') === key); if (i.getAttr('type') === 'checkbox') i.checked = value; else i.value = value; dispatch(i, 'change'); dispatch(i, 'input'); };
test('add a choice field', async () => {
  const { app, p } = await start();
  const m = await open(p);
  click(btn(m.contentEl, 'Add field'));
  setKey(fe(m), 'name', 'format');
  setKey(fe(m), 'type', 'choice');
  setKey(fe(m), 'options', 'paperback, hardback ,ebook');
  setKey(fe(m), 'default', 'paperback');
  click(btn(fe(m), 'Stage change'));
  assert.deepEqual(findAll(m.contentEl, '.sdb-staged-op').map((o) => textOf(o).replace(/×$/, '').trim()), ['Add field books.format (choice)']);
  click(btn(m.contentEl, 'Apply'));
  await m.saving;
  assert.match(app.vault.text(P), /      format:\n        type: choice\n        options: \[paperback, hardback, ebook\]\n        default: paperback\n/);
  assert.match(app.vault.text(P), /owned: true, rating: 4\.5, format: paperback \}/);
});
test('rename and retype in one edit; a bad name stages nothing', async () => {
  const { p } = await start();
  const m = await open(p);
  click(btn(field(m, 'year'), 'Edit'));
  setKey(fe(m), 'name', '9year');
  click(btn(fe(m), 'Stage change'));
  assert.match(textOf(fe(m)), /'9year' isn't a valid name/);
  setKey(fe(m), 'name', 'published');
  setKey(fe(m), 'type', 'text');
  click(btn(fe(m), 'Stage change'));
  assert.deepEqual(findAll(m.contentEl, '.sdb-staged-op').map((o) => textOf(o).replace(/×$/, '').trim()), ['Rename field books.year to published', 'Change books.published to text']);
  assert.ok(find(m.contentEl, 'label.sdb-update-queries'));
});
test('a ref field: table and display', async () => {
  const { app, p } = await start();
  const m = await open(p, 'authors');
  click(btn(m.contentEl, 'Add field'));
  setKey(fe(m), 'name', 'favourite');
  setKey(fe(m), 'type', 'ref');
  setKey(fe(m), 'table', 'books');
  setKey(fe(m), 'display', 'title');
  click(btn(fe(m), 'Stage change'));
  click(btn(m.contentEl, 'Apply'));
  await m.saving;
  assert.match(app.vault.text(P), /      favourite:\n        type: ref\n        table: books\n        display: title\n/);
});
```

- [ ] **Step 2: Run it.** It should FAIL.
- [ ] **Step 3: Implement** `src/ui/field-editor.js` (after `validate-panel.js`, before `schema-editor.js`).
- [ ] **Step 4: Verify.** The full check passes.
- [ ] **Step 5: Commit** with the message `Field editor: add and change fields, with type options`.

---

### Task 7: Tables: new, rename, remove, and the blocks that will break

**Files:** Create `src/ui/schema-scan.js`. Modify `src/ui/schema-editor.js`. Test: `test/schema-editor.test.mjs`.

**Interfaces:**
- **`async sdbFindBlocksUsing(app, dbName, db, names) → [{ path, table, field? }]`**. `names` is `[{ table, field? }]`. It reads every Markdown note (`vault.getMarkdownFiles()` and `cachedRead`) and finds its `sdb` blocks (the ```` ```sdb ```` … ```` ``` ```` fences) whose `db` is `dbName`. For each block it gets the SQL (inline, or the saved query's), and lists the note when `sdbQueryRefs` finds one of the names. A block whose SQL doesn't bind is skipped.
- **The editor:**
  - **"New table"** opens `div.sdb-table-editor`, with `name`, `key_type` (autoindex, text or number) and `key_name` (`id` by default). It stages `addTable` and switches to the new table's tab.
  - **"Rename table"** opens an inline name box and stages `renameTable`.
  - **"Remove table"** stages `removeTable`.
  - **Notes that break:** after each stage, the editor runs `sdbFindBlocksUsing` for the removed or renamed tables and fields, and adds `warn` items `<path> has an sdb block that uses books.rating, which won't work after this change`. Code blocks are never rewritten.

- [ ] **Step 1: Write the failing tests** (append)

```js
test('new table with a text key; rename a table; remove a table', async () => {
  const { app, p } = await start();
  const m = await open(p);
  click(btn(m.contentEl, 'New table'));
  const te = find(m.contentEl, '.sdb-table-editor');
  setKey(te, 'name', 'shops');
  setKey(te, 'key_type', 'text');
  setKey(te, 'key_name', 'code');
  click(btn(te, 'Stage change'));
  assert.equal(textOf(find(m.contentEl, '.sdb-schema-tab.is-active')), 'shops');
  click(btn(m.contentEl, 'Apply'));
  await m.saving;
  assert.match(app.vault.text(P), /  shops:\n    primary_key: code\n    fields:\n      code:\n        type: text\n        required: true\n        unique: true\n    rows: \[\]/);
  const m2 = await open(p, 'shops');
  click(btn(m2.contentEl, 'Remove table'));
  click(btn(m2.contentEl, 'Apply'));
  await m2.saving;
  assert.doesNotMatch(app.vault.text(P), /shops/);
});
test('renaming a table lists notes whose blocks will break', async () => {
  const { app } = fakeApp({ [P]: lib, 'Notes/a.md': '```sdb\ndb: library\nsql: SELECT name FROM authors\n```\n', 'Notes/b.md': '```sdb\ndb: library\nsql: SELECT title FROM books\n```\n' });
  app.modals = [];
  const p = new SimpleDbPlugin(app, { id: 'simple-db' });
  await p.onload();
  const m = await open(p, 'authors');
  click(btn(m.contentEl, 'Rename table'));
  const box = find(m.contentEl, 'input.sdb-rename-table');
  box.value = 'writers';
  click(btn(m.contentEl, 'Stage rename'));
  await m.scanning;
  const texts = findAll(m.contentEl, '.sdb-impact-item').map(textOf);
  assert.ok(texts.includes("Notes/a.md has an sdb block that uses authors, which won't work after this change"));
  assert.equal(texts.some((t) => t.startsWith('Notes/b.md')), false);
});
```

`m.scanning` is the promise of the latest note scan.

- [ ] **Step 2: Run it.** It should FAIL.
- [ ] **Step 3: Implement** `src/ui/schema-scan.js` (before `field-editor.js`) and the table controls.
- [ ] **Step 4: Verify.** The full check passes.
- [ ] **Step 5: Commit** with the message `Schema editor: new, renamed and removed tables; notes that will break`.

---

### Task 8: Entry points: "Edit schema" on blocks, and "New database"

**Files:** Create `src/commands.js`. Modify `src/block.js`, `src/plugin.js` and `test/load.mjs` (`vault.create(path, text)`, which fails when the file exists, and `vault.createFolder`). Test: `test/schema-editor.test.mjs`.

**Interfaces:**
- **Blocks:** the bar gains `button.sdb-edit-schema` (`aria-label` "Edit schema", icon `table-properties`) when the database isn't read-only. It opens `plugin.openSchema(db, rs.mainTable)`.
- **`async sdbCreateDatabase(plugin, name) → { ok, path?, message? }`:**
  - The name must match `SDB_NAME_RE`, or it gets the bad-name message. A taken name gives `There is already a database called <name>`.
  - It creates the folder if it is missing, and writes `<folder>/<name>.yaml` with `version: 1\n\ntables: {}\n` (SPEC §10) through `vault.create`.
  - It then re-indexes the registry.
- **`SdbNameModal`:** a small modal with one name input and Create/Cancel, calling back with the name.
- **`sdbRegisterCommands(plugin)`** adds the command `new-database` ("New database"). It opens `SdbNameModal`, then `sdbCreateDatabase`, then `plugin.openSchema(name)`, which opens on the "New table" editor when there are no tables. The plugin calls it in `onload`.

- [ ] **Step 1: Write the failing tests** (append)

```js
test('Edit schema from a block', async () => {
  const { app, p } = await start();
  const el = fakeDocument.createElement('div');
  let block;
  p.processors.sdb('db: library\nsql: SELECT title FROM books\n', el, { sourcePath: 'n.md', getSectionInfo: () => null, addChild: (c) => { block = c; c.load(); } });
  await block.rendering;
  click(find(el, 'button.sdb-edit-schema'));
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(textOf(app.modals[app.modals.length - 1].titleEl), 'Schema of library.yaml');
});
test('New database creates the file and refuses a taken or bad name', async () => {
  const { app, p } = await start();
  const C = load(['sdbCreateDatabase']).sdbCreateDatabase;
  assert.deepEqual(plain(await C(p, 'recipes')), { ok: true, path: 'Databases/recipes.yaml' });
  assert.equal(app.vault.text('Databases/recipes.yaml'), 'version: 1\n\ntables: {}\n');
  assert.deepEqual(plain(p.registry.list().map((d) => d.name)), ['library', 'recipes']);
  assert.equal((await C(p, 'library')).message, 'There is already a database called library');
  assert.equal((await C(p, 'my db')).message, "'my db' isn't a valid name: use letters, digits and _, starting with a letter");
  assert.ok(p.commands.some((c) => c.id === 'new-database' && c.name === 'New database'));
});
```

(`sdbCreateDatabase` is loaded in a second sandbox here, but it takes the plugin from the first as a parameter, so it works on the same fake app. If cross-sandbox use trips an `instanceof` check, load it in the same `load([...])` call as `SimpleDbPlugin` instead.)

- [ ] **Step 2: Run it.** It should FAIL.
- [ ] **Step 3: Implement** `src/commands.js` (before `src/block.js`), the block button and the registration.
- [ ] **Step 4: Verify.** The full check passes. `check.mjs` must allow `vault.create` in `src/commands.js` and nowhere else new.
- [ ] **Step 5: Commit** with the message `Edit schema from blocks; New database command`.

---

### Task 9: Samples, manual checklist and status

**Files:** Create `sample vault/Examples/Schema.md`. Modify `sample vault/Welcome.md`, `docs/manual-tests.md` and `docs/status.md`.

- [ ] **Step 1:** Write `Examples/Schema.md`. It explains the "Edit schema" button, staging, the impact report, renames that follow into saved queries, and "New database". It has one block (authors and books) to open the editor from.
- [ ] **Step 2:** Add a line to `Welcome.md` pointing at it.
- [ ] **Step 3:** Add an M6 section to `docs/manual-tests.md`:
  - add a field with a default, and see it in rows;
  - rename a field used by a saved query, with the box ticked and then unticked;
  - change a type with failures listed;
  - remove a field a ref displays;
  - try to remove `authors` (refused);
  - new table with a text key;
  - rename a table and see the notes that will break;
  - "New database" from the command palette;
  - the 15-field meter;
  - mobile full-screen.
- [ ] **Step 4:** Update `docs/status.md`.
  - Under "Now", record that M6 is done.
  - Set "Next" to M7 (commands and settings), keeping its notes.
  - Add: "The schema editor is a modal opened from blocks (Edit schema) and after New database; the Edit schema command and the database picker are M7's; text patterns are edited in the YAML".
- [ ] **Step 5: Verify.** Build, test, `check.mjs` on its own, then `map.mjs`. Re-render every sample block, then go through the M6 checklist in Obsidian.
- [ ] **Step 6: Commit** with the message `Schema sample note, manual checklist and status`.

---

## Not in M6 (so nobody builds it early)

- **The other commands** (Edit schema, Browse table, Validate database, Add row to *name*, Open database list, Open default database), the database picker and the settings tab: M7.
- **Editing text `patterns`** in the UI: later (YAML for v1).
- **`cascade` and `set_null`:** a later version.
