# The simple path: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Someone who has never used a database can pick a template, fill in a grid (or a form on a phone), change
columns from their headings and insert the result into a note; everything else waits behind Show advanced features.

**Architecture:** The engine, registry and save pipeline stay as they are. A pure grid model (`src/core/grid-model.js`)
holds order, search, selection and unsaved cells; `src/ui/grid.js` draws it and hosts the existing field controls. The
database tab chooses between the grid, the existing list and cards views, and (advanced) an `SdbBlock`. Column changes go
through the existing schema operations; the other new pieces are small modals that write the formats that exist today.

**Tech Stack:** Plain JavaScript joined by `tools/build.mjs`; `node --test` with the stand-in in `test/load.mjs`.

**Spec:** `SPEC.md` §14, and the 1 January 2027 changes in §2, §4, §6, §8, §9, §10 and §12.

## Global Constraints

- Top-level names start with `sdb` / `Sdb`. New file = entry in `tools/files.json` (after what it uses at load time) + `node tools/map.mjs`.
- No `innerHTML` with data, no eval, no global `document`. Vault writes only in the files `tools/check.mjs` allows.
- Files target under 400 lines, cap 500. British English. R1: nothing desktop-only.
- R14: no "schema", "field", "autoindex", "ref", "float", "boolean" or "query" in simple-path text. Say database, column, row.
- Every change to a database goes through `plugin.save` / `sdbSaveOrAsk`. Keep command ids, except `browse-table`, which goes.
- Limits: 15 columns counting the id, 500 rows.
- After `src/` changes: `node tools/build.mjs && node tools/check.mjs`, and commit `sample vault/.obsidian/plugins/simple-db/`.
- Commits: author Kevin Mulholland, no Claude attribution lines. Each commit step below includes the build, `MAP.md` and any DESIGN.md section the task changes.
- "Run" steps name the task's own test files. Run the whole suite once at the end of each task.

## Review Focus

1. Typing quickly across cells (type, Tab, type) while a save is still running: no keystroke or value is lost, and a redraw never closes the editor in use. Test in Task 9.
2. A sync changes or deletes the row being edited in the grid: the user is told, and no other row is written to. Test in Task 9.
3. Values with quotes, colons, `#`, `%` or a leading `[[` in an Insert into note filter still make a block that parses and finds the row. Test in Task 12.
4. Column labels that are all symbols or non-Latin, that match a query word ("Order", "Group") or that repeat a name. Test in Task 5.
5. Closing the tab, or switching it to another file, with a half-filled new row: a valid row is saved, to the right database, once. Test in Task 9.

---

## M12: groundwork

### Task 1: Show advanced features

**Files:** Modify `src/settings.js`, `src/settings-tab.js`, `src/commands.js`, `src/quick-entry.js`, `src/ui/picker.js`, `src/plugin.js`, `src/save-pipeline.js`. Test: `test/settings.test.mjs`, `test/settings-tab.test.mjs`, `test/commands.test.mjs`, `test/quick-entry.test.mjs`, `test/save.test.mjs`.

**Interfaces:**
- Produces: setting `showAdvanced: false`; `sdbAdvanced(plugin) → boolean`; `sdbAdvancedCommand(plugin, { id, name, run })`, which registers a command through `checkCallback`, returning false while the setting is off. `SDB_DEFAULT_SETTINGS` loses `keepBackup` and `warnOnConflict`.

- [x] **Step 1: Write the failing tests:**
  - Defaults have `showAdvanced === false`; `sdbLoadSettings({ keepBackup: false, warnOnConflict: false })` has neither key, and a save with them in `data.json` still writes the `.bak` and still refuses a file changed on disk. Delete the two tests in `save.test.mjs` that turn them off.
  - The settings tab, off: setting names are exactly Database folder, Date display format, Block images from the web, Show advanced features. On: all of SPEC §10's table plus Add row commands. Toggling redraws the tab in place.
  - Commands, off: `edit-schema`, `insert-query-block`, `download-web-images`, `open-default-database` and every `add-row-*` are unavailable (`checkCallback(true) === false`). On: available, with no reload.
  - The database list, off: Enter opens the database's tab, and there are no row buttons and no shift or ctrl hints. On: Enter opens the entry form, Shift+Enter opens the tab, Mod+Enter Edit schema.
  - The sidebar button, off: opens the database list even when a default database is set. On: as today.
- [x] **Step 2: Run** `node --test test/settings.test.mjs test/settings-tab.test.mjs test/commands.test.mjs test/quick-entry.test.mjs test/save.test.mjs` → the new tests fail.
- [x] **Step 3: Implement.** The toggle's description is SPEC §14.1's sentence. `insert-query-block` is an editor command, so it uses `editorCheckCallback`. The pick list's `browse` action becomes `open`, labelled "Open". The ribbon's tooltip becomes "Simple DB".
- [x] **Step 4: Run** the same tests → pass.
- [x] **Step 5: Commit** "Settings: Show advanced features; .bak and conflict check always on".

### Task 2: Engine changes: hidden ids, `multiline`, `CONTAINS` on text

**Files:** Modify `src/query/binder.js`, `src/query/conditions.js`, `src/views/shape.js`, `src/core/field-types/text.js`. Test: `test/shape.test.mjs`, `test/query-where.test.mjs`, `test/types-text.test.mjs`, `test/block.test.mjs`, `test/csv-export.test.mjs`.

**Interfaces:**
- Produces: result columns from `SELECT *` whose field is an `autoindex` carry `hidden: true`; `sdbShapeView` leaves them out of `columns` unless `settings.fields` names them. `text` accepts the option `multiline` (true or false).

- [x] **Step 1: Write the failing tests:**
  - `SELECT * FROM books` shapes to columns without `id`; `SELECT id, title …` and `SELECT *` with `fields: [id, title]` keep it. A joined table's id from `*` is hidden too. If every column would be hidden, none is.
  - `{{id}}` still works in a template over `SELECT *`. Rows keep their `pk`. Export CSV of a block leaves the id out; Export table to CSV keeps it. The phone card fallback counts only shown columns.
  - `title CONTAINS '50%'` matches "Save 50% now" and not "Save 500"; `CONTAINS 'WAR'` matches "The War"; it works on a `link` field; an empty value doesn't match; `CONTAINS` on a number field still errors, now saying "CONTAINS works on text, tags and multichoice fields; …". Tags keep whole-item matching.
  - `multiline: true` loads with no problems and survives serialising; `multiline: 1` is the error "multiline must be true or false".
- [x] **Step 2: Run** `node --test test/shape.test.mjs test/query-where.test.mjs test/types-text.test.mjs test/block.test.mjs test/csv-export.test.mjs` → fail.
- [x] **Step 3: Implement.**
- [x] **Step 4: Run** the full suite → pass; update existing tests that expected an id column from `SELECT *`.
- [x] **Step 5: Commit** "Hide row ids, multiline text, and CONTAINS on text".

### Task 3: The form

**Files:** Modify `src/ui/row-form.js` (298 lines: move `save()` and its helpers to a new `src/ui/row-form-save.js` if it would pass 400), `src/ui/controls/basic.js`, `src/styles.css`, `src/styles-touch.css`. Test: `test/form.test.mjs`, `test/controls.test.mjs`, `test/a11y.test.mjs`.

**Interfaces:**
- Consumes: `multiline` (Task 2).
- Produces: `sdbTextControl` draws a `textarea.sdb-input.sdb-multiline` when `field.options.multiline`; the control API is unchanged. `sdbRowTitle(table, row) → string`: the first text column with a value, else `Row <key>`.

- [x] **Step 1: Write the failing tests:**
  - Each `.sdb-field` holds its label, then one `.sdb-field-main` with the control and the error. A multi-line field's box also has `sdb-field-wide`.
  - No box for an autoindex column. Titles: "New row in Books" and "The Moonstone". The "id was taken meanwhile" notice is gone.
  - In a multi-line box, Enter doesn't submit, Mod+Enter does and Escape cancels; a value with line breaks round-trips through a save and a reload.
- [x] **Step 2: Run** `node --test test/form.test.mjs test/controls.test.mjs test/a11y.test.mjs` → fail.
- [x] **Step 3: Implement.** Layout in CSS: `.sdb-field` is a grid of `minmax(7em, 32%) 1fr`, and `.sdb-field-wide` is one column. The box grows with its text through `scrollHeight` on input, from 3 lines up to 40vh.
- [x] **Step 4: Run** the same tests → pass.
- [x] **Step 5: Commit** "Form: names beside inputs, multi-line notes, no ids".

### Task 4: Delete with Undo

**Files:** Modify `src/core/mutate.js`, `src/ui/delete-modal.js`, `src/ui/row-form.js`, `src/plugin.js`, `src/views/edit.js`, `test/load.mjs` (Notice). Test: `test/mutate.test.mjs`, `test/form.test.mjs`, `test/edit.test.mjs`.

**Interfaces:**
- Produces: `sdbDeleteRow(db, tableName, pk) → { row, index }` (today returns nothing); `sdbRestoreRow(db, tableName, removed)`, which throws if the key is in use, the table is full or gone, or `sdbCheckRowValues` has errors; `plugin.deleteRow(dbName, tableName, pk) → Promise<boolean>`, replacing `openDelete`. `SdbDeleteModal` stays, for refused deletes only. `SDB_UNDO_MS = 8000`.
- The stand-in's `Notice(message, duration)` gains `noticeEl` (a `FakeElement`) and `hide()`; `notices` still collects messages, and a new export `noticeObjects` collects the notices.

- [x] **Step 1: Write the failing tests:**
  - Delete then restore gives byte-identical serialised text, including `next_id`, tags options and the row's unknown keys.
  - Restore refuses: key in use; 500 rows; table removed; a unique value now used by another row.
  - `plugin.deleteRow` on a free row: deleted in one save, no modal, notice "Deleted The Moonstone" with an Undo button. Clicking Undo twice restores once. If the restore is refused, a notice says "Couldn't undo: <reason>".
  - An existing row's form has a Delete button that calls `plugin.deleteRow(dbName, tableName, pk)` and closes only when the row was deleted; a new row's form has none.
  - A row others refer to opens the modal with the list, and nothing is deleted. A read-only database or a missing row gives its message, and the promise gives false.
- [x] **Step 2: Run** `node --test test/mutate.test.mjs test/form.test.mjs test/edit.test.mjs` → fail.
- [x] **Step 3: Implement.** Add the button with `notice.noticeEl.createEl('button', …)`. The row's index counts rows in the file's order, clamped to the table's length on restore.
- [x] **Step 4: Run** the same tests → pass.
- [x] **Step 5: Commit** "Delete a row at once, with Undo".

### Task 5: Simple column types and names

**Files:** Create `src/core/simple-columns.js`. Test: `test/simple-columns.test.mjs`.

**Interfaces:**
- Produces:
  - `SDB_SIMPLE_TYPES`: `[{ id, label }]` with text Text, number Number, boolean Yes or no, date Date, choice Pick one, tags Tags, image Image, link Link to a note.
  - `sdbTypeLabel(field) → string`: `float` → "Number"; `datetime` → "Date and time"; `multichoice` → "Several from a list"; `ref` → "Link to another table".
  - `sdbColumnLabel(field) → string`: the label, else the name.
  - `sdbSlug(label, fallback) → string`: lower case, accents dropped (`normalize('NFD')`), runs of other characters → one `_`, ends trimmed, a leading digit prefixed with `n_`; `fallback` when nothing is left.
  - `sdbColumnName(label, taken) → string`: `sdbSlug(label, 'column')`, then `_2`, `_3`… while it is in `taken` (ignoring case) or its upper case is in `SDB_QUERY_KEYWORDS`.
  - `sdbLabelProblem(table, label, exceptField) → string | null`.
  - `sdbSimpleTypeOps(table, field, { type, decimals, multiline, choices }) → ops`: `changeType` or `changeField` operations for `sdbApplySchemaOps`.
  - `sdbDistinctValues(table, field) → string[]`, in row order.

- [x] **Step 1: Write the failing tests:**
  - `sdbSlug`: "My books" → `my_books`, "Café" → `cafe`, "Rating (1-5)" → `rating_1_5`, "2026 trips" → `n_2026_trips`, "日本" → the fallback.
  - `sdbColumnName`: ("Order", []) → `order_2`; ("Group", []) → `group_2`; ("Title", ["title"]) → `title_2`; ("★★", []) → `column`; ("★★", ["column"]) → `column_2`.
  - `sdbLabelProblem`: "title" when "Title" exists → "There is already a column called Title"; an empty label → "Give the column a name"; the column's own label → null.
  - Number with no decimals → type `number`; any → `float` with no `decimals` option. Turning decimals off for 1.5 is reported by `sdbAnalyseSchemaOps` as a value that couldn't be converted.
  - Text to Pick one with `choices` set to the distinct values converts every row. Removing a choice in use warns. Changing only the choices or `multiline` is a `changeField` that keeps the other options, such as `max_length`.
- [x] **Step 2: Run** `node --test test/simple-columns.test.mjs` → fail.
- [x] **Step 3: Implement.**
- [x] **Step 4: Run** the same test → pass.
- [x] **Step 5: Commit** "Simple column types and names".

### Task 6: Templates and New database

**Files:** Create `tools/make-templates.mjs`, `src/core/templates-data.js` (generated), `src/core/new-database.js`, `src/ui/new-database.js`. Modify `templates/*.sdb` (already in the repository, with `templates/index.json`), `src/commands.js`, `tools/files.json`, `CLAUDE.md` (the new tool). Test: `test/templates.test.mjs`, `test/commands.test.mjs`.

**Interfaces:**
- Consumes: `sdbSlug`, `sdbTypeLabel` (Task 5).
- Produces:
  - `SDB_TEMPLATES`: `[{ id, title, description, text }]`, in `index.json` order. `node tools/make-templates.mjs` writes it, one template per line as JSON strings.
  - `sdbTemplateText(template, { label, examples }) → string`: the file text, with the table's label set. `examples: false` removes the rows and sets `next_id: 1`.
  - `sdbBlankText(label) → string`: one table with an autoindex `id` and a text `name` labelled "Name", and `default_table`.
  - `sdbCreateDatabase(plugin, name, text)` gains `text`, and still refuses a name in use.
  - `SdbNewDatabaseModal(plugin)`; its `showPicker()` and `showDetails(choice)` are reused by Task 7.

- [x] **Step 1: Write the failing tests:**
  - `templates-data.js` matches what the tool would write. Every template loads with no problems, both with and without examples, every saved query in it runs, and each has at most 15 fields.
  - Every `notes` column in a template has `multiline: true` (Expenses and Recipes have none).
  - The command lists ten templates, Blank and Start from a CSV file. Choosing Books shows its columns under their §14.4 names (`genre` → Tags, `status` → Pick one), the name "Books", "Saved as books.sdb", and the examples box ticked.
  - Create makes `Databases/books.sdb` and opens its tab. A taken name shows "There is already a database called books" and keeps the dialog open. A name with no letters shows "Use at least one letter".
- [x] **Step 2: Run** `node --test test/templates.test.mjs test/commands.test.mjs` → fail.
- [x] **Step 3: Implement.** Change templates through `sdbLoadDatabase` and `sdbSerialize`, not by editing text. Only the table's label changes, not its name in the file. Add `multiline: true` to the Notes fields in `templates/*.sdb`.
- [x] **Step 4: Run** the same tests → pass.
- [x] **Step 5: Commit** "New database: ten templates, or blank".

### Task 7: A new database from a CSV file

**Files:** Modify `src/core/new-database.js`, `src/ui/new-database.js`, `src/ui/csv-import.js` (share the reading of a CSV file). Test: `test/templates.test.mjs`.

**Interfaces:**
- Consumes: `sdbParseCsv`, `sdbSlug`, `sdbCsvImportInto`, `sdbColumnName` (Task 5).
- Produces: `sdbGuessColumns(rows) → [{ label, type }]`; `sdbDatabaseFromCsv(label, rows, now) → { ok, text, columns, count } | { ok: false, message }`; `sdbReadCsvFile(plugin, path) → { ok, rows } | { ok: false, message }`, split out of `sdbImportCsvFrom`.

- [x] **Step 1: Write the failing tests:**
  - Types as SPEC §14.2: `1, 2, ''` → number; `1.5, 2` → float; `2026-01-31` → date; `yes, no` → boolean; `1, 0` → number; `007` → text; `12345678901234567890` → text; an empty column → text.
  - Blank headings become "Column 3"; a repeated heading gets " 2"; a heading "ID" keeps its own column, with the hidden id beside it.
  - 15 headings → "This file has 15 columns; a database can have 14". 501 rows → "This file has 501 rows; a database can have 500". An unclosed quote gives the importer's message. A file with headings and no rows works.
  - The result loads with status `ok`, and its cells equal the CSV's.
- [x] **Step 2: Run** `node --test test/templates.test.mjs` → fail.
- [x] **Step 3: Implement.** A column has a type only if every non-empty cell fits it. Fill the rows through `sdbCsvImportInto`, so cells are read by the import's rules.
- [x] **Step 4: Run** the same tests → pass.
- [x] **Step 5: Commit** "New database from a CSV file".

## M13: the grid and notes

### Task 8: The grid model

**Files:** Create `src/core/grid-model.js`. Test: `test/grid-model.test.mjs`. Pure: no DOM, no Obsidian.

**Interfaces:**
- Consumes: `sdbCheckRowValues`, `sdbDefaultValues`, `sdbSortCompare`, `sdbColumnInfo`'s kinds, and `sdbCellText` for the text a search looks in.
- Produces `class SdbGridModel`:
  - `constructor(tableName, { dateFormat })`, `load(db)`: call on every change to the database. Keeps the order, selection, draft and pending cells; drops those of rows that have gone, returning `{ lost: [{ pk, field }] }`.
  - `columns → field[]` (no autoindex); `rows → pk[]` in shown order; `canAdd`, `full`.
  - `setSort(field, desc)`, `clearSort()`, `setSearch(text)`: the only calls that reorder or refilter. New rows go at the end.
  - `cell → { pk, field }`, where `pk === SDB_DRAFT` is the empty last row; `select(pk, field)`; `move(key) → cell | null` for `left`, `right`, `up`, `down`, `next`, `previous`, with null when leaving the grid.
  - `edit(pk, field, raw) → { ok: true, value } | { ok: false, message }`: checks it. A refused value is kept in `pending`, read by `pendingAt(pk, field) → { raw, message } | null`; `discard(pk, field)`.
  - `draftValues()`; `draftReady() → { state: 'empty' | 'ready' | 'blocked', values?, field?, message? }`; `clearDraft()`.

- [x] **Step 1: Write the failing tests:**
  - `next` from a row's last column goes to the next row's first; from the draft's last column, returns the draft's first. `previous` from the first cell returns null. `down` from the last row goes to the draft in the same column, and from the draft stays.
  - Search "war" keeps rows with it in any column, including tags, a choice and a date as displayed, and hides the rest. Sort by a number with empty values puts them last both ways, as `sdbShapeView` does.
  - After `setSort('title')`, changing a title through a new `load` doesn't move the row; calling `setSort` again does. A row edited so it no longer matches the search stays until the search changes.
  - Rating 7 (maximum 5) → `ok: false`; `pendingAt` gives the raw 7 and the message; the row's value is unchanged. After `load` with that row deleted, `lost` names the cell.
  - Draft: untouched → `empty`; author only, with title required → `blocked`, field `title`, message "Title must be filled in"; with a title → `ready`, with the default status included and no id. At 500 rows `canAdd` is false and `full` true.
  - 500 rows by 14 columns: `load` and `setSearch` each finish in under 100 ms.
- [x] **Step 2: Run** `node --test test/grid-model.test.mjs` → fail.
- [x] **Step 3: Implement.** Messages name the column by its label: "<Label> must be filled in" for a required one; otherwise "<Label>: <message>. That cell isn't saved yet."
- [x] **Step 4: Run** the same test → pass.
- [x] **Step 5: Commit** "Grid model: order, search, moving and unsaved cells".

### Task 9: The grid on screen

**Files:** Create `src/ui/grid.js` (drawing and keys) and `src/ui/grid-save.js` (saving cells and the new row). Modify `src/styles.css`, or add `src/styles-grid.css` to `tools/files.json`. Test: `test/grid.test.mjs`.

**Interfaces:**
- Consumes: `SdbGridModel` (Task 8), `sdbCreateControl`, `sdbRenderCell`, `sdbRenderCheckbox`, `plugin.deleteRow` (Task 4), `plugin.openRowForm`, `sdbSaveOrAsk`, `sdbInsertRow`, `sdbUpdateRow`.
- Produces: `class SdbGrid extends Component`, `constructor(plugin, el, { dbName, tableName, onHeading(field, event), onAddColumn(event) })`; `draw(db)`, `setSearch(text)`, `setSort(field, desc)`, `clearSort()`, `selectColumn(field)`, `flush() → Promise` (finishes saves, and saves a valid new row), `onLeave` (a callback for Escape on a selected cell).

- [x] **Step 1: Write the failing tests** (use `fakeApp(…, { late: true })` for the timing ones):
  - Draws `role="grid"` with one row per record plus the empty one, headings by label, and no id. Exactly one cell has `tabindex="0"`.
  - Every key in SPEC §14.3's table, selected and editing. Typing "D" on a cell holding "Old" edits with "D"; Enter keeps "Old". Keys while an input method is composing do nothing.
  - **Review Focus 1:** type in one cell, Tab, type in the next, with the first save still running → both values are in the file, the second editor was never replaced, and there were two saves.
  - **Review Focus 2:** the file changes while a cell is edited. Another row changed → the editor stays, and the grid redraws when it closes. The same row deleted → notice "That row was deleted elsewhere, so the change wasn't saved", and no write. The same cell changed → the existing Reload / Overwrite prompt.
  - A bad value: Tab stays, the cell has `aria-invalid="true"` and the message under it, and nothing is written; clicking another cell leaves it marked with the typed text; fixing it saves it.
  - New row: typing a title then Enter adds one row, with defaults, in one save, and selects the new empty row; a missing required cell shows its message and keeps the row.
  - **Review Focus 5:** `flush()` with a ready new row saves it once, to the database it was typed in; with a blocked one, writes nothing.
  - A read-only database: no empty row, no editors. 500 rows: the limit message in place of the empty row.
  - A Yes or no cell ticks with Space and with a click. An image cell opens the form.
- [x] **Step 2: Run** `node --test test/grid.test.mjs` → fail.
- [x] **Step 3: Implement.** Leaving a cell checks the value at once through the model, shows it, moves, and queues the save, so moving never waits. While an editor is open, a registry change only marks the grid stale; it redraws when the editor closes, keeping scroll and selection. Each queued save re-finds its row by key inside the mutation. The heading row and the first column are sticky.
- [x] **Step 4: Run** the same test → pass.
- [ ] **Step 5: Look at it.** Build, open the sample vault in Obsidian, and check typing, moving and scrolling with 498 rows (`music.sdb`, tracks). Without Obsidian to hand, say so in the commit message's body and leave this box unticked.
- [x] **Step 6: Commit** "The grid".

### Task 10: The database tab

**Files:** Modify `src/ui/database-view.js`, `src/plugin.js`, `src/quick-entry.js`, `src/commands.js`, `src/views/list.js`. Delete `src/ui/browse-view.js` and `test/browse.test.mjs`, moving `sdbYamlName` and `sdbBrowseSource` (renamed `sdbTableSource`) with their tests to `src/block-config.js` and `test/block-config.test.mjs`. Create `src/ui/database-bar.js`. Test: `test/database-view.test.mjs`, `test/quick-entry.test.mjs`.

**Interfaces:**
- Consumes: `SdbGrid` (Task 9), `sdbRenderList`, `sdbRenderCards`, `sdbAdvanced`, `SdbBlock`.
- Produces: `sdbOpeningChoice(db, advanced) → { query } | { table } | { empty: true }`; `SdbDatabaseView.show(mode)` with `grid`, `list`, `cards`; the bar with its ⋯ menu. Task 12 adds the Insert into note button to it.

- [x] **Step 1: Write the failing tests:**
  - `sdbOpeningChoice`: `default_query` only with `advanced`; otherwise `default_table`, then the first table; the first saved query is never chosen. A query opening has an "All rows" button to the grid.
  - A computer opens on the grid, `Platform.isPhone` on the list with a + button. All three modes are reachable on both, and the search text carries over. Search in list and cards uses the model's matching.
  - Two tables → a chooser above the grid with the setting off and on; one table → none. Changing table or file calls `flush()` first.
  - The ⋯ menu has Import CSV and Export CSV, plus Edit schema only when advanced. The title is the table's label.
  - No tables: "This database has no columns yet" and "Add a column", which makes a table named after the file with a hidden id and that column.
  - A saved workspace with an old `sdb-browse` tab, and the removed command, leave no error in the plugin's own code.
  - The existing tests for a file outside the folder, an unreadable file, a duplicate name and a rename still pass.
- [x] **Step 2: Run** `node --test test/database-view.test.mjs test/quick-entry.test.mjs test/block-config.test.mjs` → fail.
- [x] **Step 3: Implement.** List and cards get a result set from `sdbRunQuery` over `sdbTableSource`, with the rows cut to the model's `rows`. Import CSV from the tab goes straight to this table.
- [x] **Step 4: Run** the full suite → pass.
- [x] **Step 5: Commit** "A database opens on the grid; Browse table removed".

### Task 11: The column menu

**Files:** Create `src/ui/column-menu.js`. Modify `src/ui/database-view.js` (pass `onHeading` and `onAddColumn`). Test: `test/column-menu.test.mjs`.

**Interfaces:**
- Consumes: Task 5's functions, `sdbAnalyseSchemaOps`, `sdbApplySchemaOps`, `sdbFindBlocksUsing`, `SdbNameModal` (with the action's label as a new argument, default "Create"), `SdbConfirmModal`.
- Produces: `sdbOpenColumnMenu(plugin, event, { dbName, tableName, field, grid })`; `SdbColumnModal(plugin, { dbName, tableName, field })`, where `field: null` adds a column.

- [x] **Step 1: Write the failing tests:**
  - Items: Rename, What it holds, Sort A to Z, Sort Z to A, Delete column. For the table's key, only Rename and the sorts. With a sort on, also Clear sort.
  - Rename changes `label` only: a note's block using the column still runs.
  - What it holds shows §14.4's choices. A `ref` column shows "Link to another table" and says it can be changed with advanced features on.
  - Text to Number with two values that don't fit: the modal says "2 values don't fit Number and will be kept as they are, marked as wrong", and applies only after Change. With none, it applies at once.
  - Delete: "Delete Genre? 3 rows have something in it, and it will be gone for good." plus the notes that use it by name, then deletes. The existing refusal shows when another table uses the column as `display`'s target key.
  - Add: "Order" makes the field `order_2` labelled "Order" at the end, and selects it. At 15 columns + is disabled with "A database can have 15 columns, counting one hidden id".
  - The database changing while the modal is open: the analysis runs again inside the save, and a different outcome is shown, not applied.
- [x] **Step 2: Run** `node --test test/column-menu.test.mjs` → fail.
- [x] **Step 3: Implement.** Call `grid.flush()` before any column change. Translate the report's items to labels and §14.4's words; don't show raw report text.
- [x] **Step 4: Run** the same test → pass.
- [x] **Step 5: Commit** "Change columns from their headings".

### Task 12: Insert into note

**Files:** Create `src/core/insert-block.js`, `src/ui/insert-note.js`. Modify `src/commands.js`, `src/plugin.js` (remember the last Markdown editor), `src/ui/database-bar.js`. Test: `test/insert-note.test.mjs`.

**Interfaces:**
- Consumes: `CONTAINS` on text (Task 2), `sdbParseBlock`, `sdbRunQuery`, `sdbInsertQueryBlock`, the existing renderers for the preview.
- Produces: `sdbFilterChoices(field) → [{ id, label, needsValue }]`, as SPEC §14.5's table; `sdbBuildInsertBlock({ dbName, tableName, view, filter, order }) → string` (fenced text), with `filter: { field, op, value } | null` and `order: { field, desc } | null`; command `insert-into-note`.

- [x] **Step 1: Write the failing tests:**
  - Books, list, Status is Reading, by Title gives exactly:
    ````
    ```sdb
    db: books
    sql: |-
      SELECT * FROM books WHERE books.status = 'Reading' ORDER BY books.title
    view: list
    ```
    ````
  - **Review Focus 3:** for the values `O'Brien`, `a: b # c`, `50%`, `a_b`, `[[Note]]`, `"x"`, and a value of three backticks, each with "is" and "contains": the block parses, and running it finds exactly the row holding that value. A value with a line break throws "Choose a value on one line", which the dialog shows.
  - A field named `order` (hand-made file) works, because names are written `table.field`.
  - "is no" → `(t.done = FALSE OR t.done IS NULL)`; "is not" → `(t.status != 'Read' OR t.status IS NULL)`. Datetime, several-from-a-list and another-table columns aren't offered as filters. An incomplete filter disables Insert.
  - From the command it goes to the editor; from the tab, to the last Markdown view still open; with none, to the clipboard, with the notice "Copied. Paste it into a note". If the clipboard is refused, the text shows in a box to copy.
  - The preview shows the first 5 rows and "12 rows", or "No rows match".
- [x] **Step 2: Run** `node --test test/insert-note.test.mjs` → fail.
- [x] **Step 3: Implement.** Escape a quote by doubling it. Use `navigator.clipboard.writeText`; add a stand-in for it in `test/load.mjs`.
- [x] **Step 4: Run** the same test → pass.
- [x] **Step 5: Commit** "Insert into note".

### Task 13: One menu on each block

**Files:** Modify `src/block.js`. Test: `test/block.test.mjs`, `test/csv-export.test.mjs`.

**Interfaces:** Consumes `sdbAdvanced`, `sdbOpenDatabase`, `sdbExportBlock`. Produces nothing new.

- [x] **Step 1: Write the failing tests:** the bar has no Edit schema or Export button; its last button opens a menu with Open database and Export CSV, plus Edit schema when advanced and the database isn't read-only. The Template button shows only when the block has a template or advanced is on. A block that uses a template, joins or parameters renders the same with the setting off. Changing the setting redraws open blocks.
- [x] **Step 2: Run** `node --test test/block.test.mjs test/csv-export.test.mjs` → fail.
- [x] **Step 3: Implement.** Add `showAdvanced` to the settings that re-render blocks and tabs in `updateSettings`.
- [x] **Step 4: Run** the same tests → pass.
- [x] **Step 5: Commit** "Blocks: one menu".

## M14: samples and release

### Task 14: Sample vault, guide and release notes

**Files:** Move `sample vault/Examples/` → `sample vault/Advanced/` (`git mv`), and `README.md`'s reference sections → `docs/advanced.md`. Create `sample vault/Databases/{books,tasks,expenses}.sdb` from the templates, `sample vault/{Books,Tasks,Expenses}.md`, `sample vault/Advanced/Start here.md`. Rewrite `README.md`, `sample vault/Welcome.md`, `docs/release-notes/0.1.0.md`. Modify `tools/files.json` (`vaultDocs`: `README.md` → Guide, `docs/advanced.md` → Advanced features; `SPEC.md` removed, and its old Guide note deleted), `docs/manual-tests.md`, `docs/status.md`. Test: `test/samples.test.mjs`, `test/build.test.mjs`.

- [x] **Step 1: Write the failing tests:** Welcome links to exactly Books, Tasks, Expenses, the Guide and `Advanced/Start here`; `Start here` links to every other note in `Advanced/`; every block in the three simple notes is one `sdbBuildInsertBlock` could write; `Guide/` has exactly the two listed notes; README is under 120 lines and has none of R14's words outside its link to the advanced reference.
- [x] **Step 2: Run** `node --test test/samples.test.mjs test/build.test.mjs` → fail.
- [x] **Step 3: Write.** README is the one-page guide: install, the four steps of SPEC §14, where the files are and how they are kept safe, privacy, licence. `docs/manual-tests.md` starts with §14.9's twelve checks under "Before every release"; the existing 108 follow under "Advanced features: run when their code changes", corrected where Tasks 1 to 13 changed what they describe. The release notes describe the simple path first, and call advanced features experimental.
- [x] **Step 4: Run** `node tools/build.mjs && node --test test/*.test.mjs && node tools/check.mjs` → all pass.
- [x] **Step 5: Commit** "Sample vault and guide for the simple path".

Then Kevin runs the twelve checks on a computer and a phone, and releases with `tools/release.sh 0.1.0`.
