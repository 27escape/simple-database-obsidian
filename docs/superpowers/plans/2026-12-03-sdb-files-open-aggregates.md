# `.sdb` files, opening a database, and aggregates: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Databases become `.sdb` files that show in the file explorer and open in a Simple DB tab (also from the
sidebar button), and queries gain `SUM`, `AVG`, `MIN` and `MAX`.

**Architecture:** The registry recognises `.sdb`; the plugin registers the `sdb` extension with a new `FileView`
(`SdbDatabaseView`) that picks what to show and hosts an ordinary `SdbBlock`, as Browse table does. Aggregates replace
the parser's `count` special case with a list of aggregates, bound in a new `src/query/aggregate.js` and folded in the
executor.

**Tech Stack:** Plain JavaScript joined by `tools/build.mjs`; tests with `node --test` and the stand-in in
`test/load.mjs`.

**Spec:** `SPEC.md` §3, §6 (Aggregates, Result column names), §10 (Opening a database);
`docs/superpowers/specs/2026-12-03-sdb-files-open-aggregates-design.md`.

## Global Constraints

- Top-level names start with `sdb` / `Sdb`. New file = entry in `tools/files.json` + `node tools/map.mjs`.
- No `innerHTML` with data, no eval; vault writes only where `tools/check.mjs` allows.
- Files under 400 lines (soft cap 500). British English in UI text.
- Keep command ids and settings keys. The "Open default database" command keeps its id.
- Every bug fixed gets a test. Commits: author Kevin Mulholland, no Claude attribution lines.
- After `src/` changes, `node tools/build.mjs` and commit `sample vault/.obsidian/plugins/simple-db/`.

## Review Focus

1. A field named `sum`, `min`, `max` or `avg` (e.g. `SELECT max FROM t`) must still work as a plain field: the
   aggregate names are not keywords, only a name followed by `(`. Test in Task 1.
2. `MIN`/`MAX` of a date column must display in the date format and must not be editable in place. Test in Task 2.
3. Clicking the sidebar button twice must not open two tabs on the same database: reveal the open one. Test in Task 5.
4. Renaming a `.sdb` file while its tab is open: the tab follows to the new name. Test in Task 5.
5. A `.sdb` file outside the database folder, and a file named `x.sdb.bak`, are never databases. Test in Task 3.

---

### Task 1: Parse aggregates

**Files:**
- Modify: `src/query/parser.js` (`selectList`, ~lines 105-140)
- Test: `test/query-parser.test.mjs`

**Interfaces:**
- Produces: the AST replaces `q.count` with `q.aggregates`: an array (empty when none) of
  `{ fn: 'COUNT'|'SUM'|'AVG'|'MIN'|'MAX', ref: fieldRef|null, alias: string|null, offset: number }`. `ref` is null only
  for `COUNT(*)`. `fieldRef` is the parser's existing `{ table, field, offset }`.

- [ ] **Step 1: Write the failing tests** in `test/query-parser.test.mjs`:
  - `SELECT SUM(total) AS spent, COUNT(*), max(i.date) FROM invoices AS i` → `aggregates` has 3 items with fns
    `SUM`, `COUNT`, `MAX` (case-insensitive), aliases `spent`, null, null; the third ref has table `i`, field `date`.
  - `SELECT max, min FROM t` → two plain columns, `aggregates` empty.
  - `SELECT title, SUM(x) FROM t` and `SELECT SUM(x), title FROM t` → throw
    "Aggregates can't be mixed with plain fields; there is no GROUP BY".
  - `SELECT SUM(*) FROM t` → throws "Only COUNT can take *"; `SELECT COUNT(x) FROM t` → "Only COUNT(*) is supported".
  - `SELECT SUM(x) FROM t ORDER BY x` → throws "ORDER BY can't be used with aggregates".
  - Update existing tests that expect `q.count` or "COUNT(*) must be the only column".
- [ ] **Step 2: Run** `node --test test/query-parser.test.mjs` → the new tests fail.
- [ ] **Step 3: Implement.** In `selectList`, an aggregate is a `COUNT` keyword or an identifier whose upper case is
  `SUM`/`AVG`/`MIN`/`MAX`, followed by `(`. Do not add `SUM`..`MAX` to the lexer's keywords. Read items in one loop,
  remembering whether any were plain fields and any were aggregates; on the first mix, fail at that item's offset. The
  ORDER BY check goes where the query finishes parsing.
- [ ] **Step 4: Run** `node --test test/query-parser.test.mjs` → pass.
- [ ] **Step 5: Commit** "Query: parse SUM, AVG, MIN and MAX".

### Task 2: Bind and run aggregates

**Files:**
- Create: `src/query/aggregate.js` (add to `tools/files.json` after `src/query/binder.js`)
- Modify: `src/query/binder.js` (`columns()`, the `count` flag at line 41), `src/query/executor.js` (`sdbExecute`)
- Test: `test/query-run.test.mjs`, `test/query-binder.test.mjs`, `test/views.test.mjs`

**Interfaces:**
- Consumes: `ast.aggregates` (Task 1), `binder.resolve(ref) → { index, field, kind }`.
- Produces:
  - `sdbAggregateColumn(binder, agg) → column` with `key` = alias, else `count` / `sum_<field>` / `avg_<field>` /
    `min_<field>` / `max_<field>`; `label` = key; `editable: false`; `kind` per the rules below; `agg: { fn, index,
    field }` for the executor (`index`/`field` null for COUNT). For MIN/MAX of a date or datetime, `source` is the
    field's source (so display formats it) with `editable: false`; otherwise `source: null`.
  - `sdbAggregateRow(columns, tuples) → cells array`. Pure.
  - `bound.aggregates: boolean` replaces `bound.count`.

- [ ] **Step 1: Write the failing tests** (on the existing fixture databases in those files):
  - `SUM` of a number field over 3 rows with values 1, 2, empty → `3` (a number); of a float → float; no matching
    rows → `0`.
  - `AVG` of 1, 2, empty → `1.5`; no values → `null`. `MIN`/`MAX` of dates → the earliest/latest `YYYY-MM-DD`
    string; no values → `null`.
  - `SUM(title)` (text) → error "SUM needs a number or float field; title is text"; `MIN(title)` → "MIN needs a
    number, float, date or datetime field; title is text". Both carry the ref's offset.
  - Column names: `SUM(b.year)` → `sum_year`; `SUM(year) AS y, SUM(year) AS y` → the existing two-columns clash error.
  - With a join and `WHERE`, `COUNT(*), SUM(i.total)` → one row; `LIMIT 0` still gives that one row.
  - `test/views.test.mjs`: a block running `SELECT MAX(born) FROM authors` shows the date in the date-format setting
    and has no editable cell.
- [ ] **Step 2: Run** `node --test test/query-run.test.mjs test/query-binder.test.mjs test/views.test.mjs` → fail.
- [ ] **Step 3: Implement.** Types: SUM/AVG take kind `number` or `float` field types; MIN/MAX also `date`,
  `datetime` (compare with `sdbSortCompare(kind, …)`). Result kind: SUM of `number` → `number`, else `float`; AVG →
  `float`; MIN/MAX → the field's kind. Empty = null/undefined, skipped; values that don't fit the kind
  (`sdbValueFits`) are skipped too. In `sdbExecute`, when `bound.aggregates`, collect the tuples that pass `WHERE`
  (keep the 10,000-row guard), then return one row `{ pk: null, keys: {}, cells: sdbAggregateRow(...) }`.
- [ ] **Step 4: Run** the full suite `node --test test/*.test.mjs` → pass (existing COUNT tests included).
- [ ] **Step 5: Commit** "Query: SUM, AVG, MIN and MAX".

### Task 3: `.sdb` database files

**Files:**
- Modify: `src/registry.js` (`isDatabasePath`, `sdbDatabaseName`), `src/commands.js` (New database path and prompt),
  `src/settings-tab.js` (count text), `tools/chinook/convert.mjs` and `tools/chinook/README.md`
- Rename: `sample vault/Databases/*.yaml` → `*.sdb` (`git mv`)
- Modify: every test path `Databases/<name>.yaml` → `.sdb` (fixture files in `test/fixtures/` keep their names)
- Test: `test/registry.test.mjs`, `test/commands.test.mjs`

**Interfaces:**
- Produces: `registry.isDatabasePath(path)` true only for `<folder>/…/<name>.sdb`; `sdbDatabaseName(path)` strips `.sdb`.

- [ ] **Step 1: Write the failing tests:** `isDatabasePath` true for `Databases/a.sdb`, `Databases/sub/a.sdb`; false for
  `Databases/a.yaml`, `Databases/a.sdb.bak`, `Notes/a.sdb`. New database creates `Databases/recipes.sdb`; its prompt
  reads "(the file is <name>.sdb)". The `.bak` written by a save is `Databases/library.sdb.bak`.
- [ ] **Step 2: Run** `node --test test/registry.test.mjs test/commands.test.mjs` → fail.
- [ ] **Step 3: Implement**, then rename the sample databases, make the converter write `.sdb`, and replace
  `Databases/*.yaml` paths across `test/*.mjs` (a scripted replace limited to `Databases/[^'"]*\.ya?ml`; check
  `git diff` by eye). Settings tab text: "N .sdb files found".
- [ ] **Step 4: Run** `node --test test/*.test.mjs` and `node tools/check.mjs` → pass.
- [ ] **Step 5: Commit** "Databases are .sdb files".

### Task 4: `default_query` and what a database opens to

**Files:**
- Modify: `src/core/parse.js` (`SDB_TOP_KEYS`, read into `db.defaultQuery`), `src/core/serialize.js` (write after
  `default_table`), `src/query/executor.js` (`sdbValidateQueries`)
- Create: `src/views/database-view.js` (pure part only in this task; add to `tools/files.json` after
  `src/views/browse-view.js`)
- Test: `test/parse.test.mjs`, `test/serialize.test.mjs`, `test/database-view.test.mjs` (new)

**Interfaces:**
- Produces:
  - `sdbQueryParams(sql) → string[]` (in `src/query/lexer.js`): the `:name` parameters, via `sdbLex`; `[]` when the
    text doesn't lex.
  - `sdbOpeningChoice(db) → { query: name } | { table: name } | { empty: true }`, rules in SPEC §10 Opening a
    database. A query is usable if its `sql` is a non-empty string with no parameters.
  - `sdbOpeningSource(dbName, choice) → string`: `db: <sdbYamlName>\nquery: <name>\n` for a query, else
    `sdbBrowseSource(dbName, table)`.

- [ ] **Step 1: Write the failing tests:** `default_query` round-trips through parse and serialize; a non-string is an
  error "default_query must be the name of a saved query"; a missing name warns "default_query names a missing query
  'x'"; one with parameters warns "default_query 'x' needs parameters, so it can't open the database". Opening
  choice: default_query wins; else the first parameter-free saved query in file order; else `default_table`; else the
  first table; no tables → `{ empty: true }`; a broken default_query falls through to the next rule.
- [ ] **Step 2: Run** the three test files → fail.
- [ ] **Step 3: Implement.** The two missing/parameter warnings are kind `query` in `sdbValidateQueries`; the type
  error sits beside the `default_table` one in `src/core/validate-schema.js`.
- [ ] **Step 4: Run** `node --test test/*.test.mjs` → pass.
- [ ] **Step 5: Commit** "default_query, and what a database opens to".

### Task 5: The database tab, the sidebar button and clicking a file

**Files:**
- Modify: `src/views/database-view.js` (add the view), `src/plugin.js` (register view and extension, ribbon),
  `src/quick-entry.js` (`sdbOpenDatabase`, `sdbOpenDefault`), `src/styles.css` if needed
- Modify: `test/load.mjs` (stand-ins: `FileView`, `Plugin.registerExtensions`, `leaf.openFile`,
  `workspace.getLeavesOfType`, `workspace.revealLeaf`, export `FileView` to the loaded scope)
- Test: `test/database-view.test.mjs`, `test/quick-entry.test.mjs`, `test/plugin.test.mjs`

**Interfaces:**
- Consumes: `sdbOpeningChoice`, `sdbOpeningSource` (Task 4); `registry.isDatabasePath`, `sdbDatabaseName` (Task 3).
- Produces:
  - `SDB_DATABASE_VIEW = 'sdb-database'`; `class SdbDatabaseView extends FileView` with `getViewType()`, `getIcon()`
    → `'database'`, `canAcceptExtension(ext)` → `ext === 'sdb'`, `onLoadFile(file)`, `onUnloadFile()`,
    `onRename(file)` (redraw), `getDisplayText()` → `"<query or table> (<db>)"`, or the file's basename before load.
  - `sdbOpenDatabase(plugin, name) → Promise<view>`: if a `sdb-database` leaf already shows that file, reveal it;
    else `getLeaf('tab').openFile(file)`.
  - `sdbOpenDefault(plugin)` calls `sdbOpenDatabase` instead of `sdbOpenEntry`; otherwise unchanged.
- In `onload`: `registerView(SDB_DATABASE_VIEW, …)` and `registerExtensions(['sdb'], SDB_DATABASE_VIEW)`.

- [ ] **Step 1: Write the failing tests:**
  - Opening `Databases/library.sdb` with `default_query: unread_books` renders that query's rows; title
    `unread_books (library)`.
  - A file outside the folder shows "library.sdb is outside the database folder (Databases/), so Simple DB doesn't
    read it" and no table.
  - A database with no tables shows "library has no tables yet" and an Edit schema button that calls
    `plugin.openSchema('library')`.
  - The ribbon callback with `defaultDatabase: 'library'` opens one `sdb-database` leaf; calling it again leaves
    one leaf and reveals it. With a note's `simpledb: contacts`, contacts opens. With none set, the database list opens.
  - Rename the open file to `Databases/books.sdb` (fire the view's `onRename`) → the block's source names `books`.
  - `onUnloadFile` removes the block child (no leaked components).
- [ ] **Step 2: Run** `node --test test/database-view.test.mjs test/quick-entry.test.mjs test/plugin.test.mjs` → fail.
- [ ] **Step 3: Implement.** The view draws like `SdbBrowseView.draw` (`ctx = { sourcePath: '', getSectionInfo: () =>
  null }`) and waits for `plugin.whenReady` before reading the registry. It reads the database through
  `plugin.registry.get(name)` to choose; a parse error just hosts the block, which shows its usual error box.
- [ ] **Step 4: Run** `node --test test/*.test.mjs`, `node tools/check.mjs`, `node tools/build.mjs`,
  `node tools/map.mjs` → pass.
- [ ] **Step 5: Commit** (with the built sample vault plugin) "Open a database in a tab: sidebar button and .sdb files".

### Task 6: Docs, samples and status

**Files:**
- Modify: `sample vault/Welcome.md`, `README.md` (a short "Database files" section: plain YAML, `.sdb` so Obsidian
  lists them, VS Code `"files.associations": { "*.sdb": "yaml" }`), every `sample vault/Examples/*.md` and
  `docs/manual-tests.md` that names `.yaml` files, `DESIGN.md` (registry, views, query sections), `docs/status.md`
- Modify: `sample vault/Databases/store.sdb` (add `default_query` to one sample) and add an aggregate example block
  to `sample vault/Examples/Store.md`, e.g. `SELECT COUNT(*) AS invoices, SUM(total) AS spent, MAX(date) AS latest
  FROM invoices`
- Test: `test/samples.test.mjs` (every sample block still runs; the new one gives one row)

- [ ] **Step 1: Write the failing test** for the Store aggregate block in `test/samples.test.mjs`.
- [ ] **Step 2: Run** it → fail.
- [ ] **Step 3: Edit** the docs and samples above. Never edit `sample vault/Guide/` (the build copies it).
- [ ] **Step 4: Run** `node tools/build.mjs`, `node --test test/*.test.mjs`, `node tools/check.mjs`,
  `grep -rn '\.yaml' "sample vault" --include=*.md | grep -v Guide/` (only intended mentions left).
- [ ] **Step 5: Commit** "Docs and samples for .sdb files and aggregates"; add manual checks to
  `docs/manual-tests.md`: click a `.sdb` in the explorer, sidebar button twice, a `.sdb` outside the folder.
