# M9 CSV: design

Date: 2 December 2026. Milestone M9 of DESIGN.md §15. The behaviour is decided in SPEC §9 (CSV import and export)
and DESIGN §9.4; this note settles what they leave open and how it is built.

## Intent

Move data between a table and other tools (spreadsheets, other apps, another vault) without editing YAML by hand:
export a table or a block's result as CSV, and import rows from a CSV with a preview that shows exactly what will
happen before anything is written.

## Goals

- **Export table to CSV** (command): one table to `<db folder>/<db>-<table>.csv`.
- **Export CSV** (block bar button): the block's whole query result (every page, the block's columns and sort) to
  `<note folder>/<note name>-<db>.csv`.
- **Import CSV into table** (command): choose a `.csv` in the vault, a database and a table; a preview with the
  mapping, ref resolutions, renumbered rows and failing rows; import the valid rows in one save, or cancel.
- All of SPEC §9's import rules: types, required, patterns, options, ref keys before display values, ambiguous refs
  fail, `autoindex` ids kept when free, new tags grow options, the 500-row limit.

## Non-goals

- Updating existing rows from a CSV (import only adds rows), deleting rows, or creating tables from a CSV.
- Other delimiters, encodings or Excel files. A file that looks semicolon-separated gets a hint, not a guess.
- Downloading web images during import (Download web images does that afterwards).

## Anti-goals

- Anything written before the person confirms; anything written outside one save with its `.bak`.
- An import that silently picks one of several matching ref targets, or silently changes ids.
- A preview that differs from what is saved: if the database changes while the preview is open, the save refuses and
  the preview refreshes.

## Approaches

- **Block export, chosen (Kevin, 2 December 2026): an Export CSV button in the block's bar**, next to Edit schema
  (icon `download`, label `Export CSV`), writing next to the note. One tap, the same on phones.
- Not chosen: a `⋯` menu in the bar holding Export CSV. Tidier if the bar grows, but an extra tap for one item.

## Design

### CSV text (`src/core/csv.js`, pure)

- `sdbParseCsv(text) -> { ok: true, rows: string[][] } | { ok: false, message }`: RFC 4180. A leading BOM is
  dropped; CRLF, LF and CR line endings; quoted fields with `""` and line breaks inside; a trailing line break adds
  no row; blank lines are skipped. Unclosed quote: `Line <n>: a quoted value is never closed`. A quote inside an
  unquoted value is kept as text.
- `sdbWriteCsv(rows: string[][]) -> string`: fields with `,`, `"`, CR or LF (or leading/trailing spaces) are quoted;
  lines end with CRLF (RFC 4180); no BOM.
- `sdbCsvValue(field, v) -> string`: as stored (SPEC §9): `''` for no value; lists joined with `;`; booleans
  `true`/`false`; numbers with `String`; everything else as its stored text (a ref is its key).

### Export (`src/csv-files.js`, one of the files allowed to write)

- `sdbExportTable(plugin, dbName, tableName)`: header = field names in schema order, one line per row in key order.
- `sdbExportResult(plugin, block)`: header = the block's column labels (`fields` order if set), rows as the block
  sorts them, every page. Values of a joined or computed column are written as stored too (`COUNT(*)` as a number).
- File names: `<db>-<table>.csv` next to the database file; `<note basename>-<db>.csv` next to the note. Taken names
  get `-2`, `-3`, … . Written with `vault.create`. Then the notice `Exported <n> rows to <path>` (`1 row`).
- Reading a read-only database is fine: export works on it.
- Command **Export table to CSV** (`export-table-csv`): choose a database, then a table (`sdbWithTable`, no default).

### Import (`src/core/csv-import.js` pure preview; `src/ui/csv-import.js` the modal)

`sdbCsvPreview(db, tableName, rows: string[][]) -> preview`, pure, against the database as it is now:

- **Mapping.** Each header matches a field by exact name, else by name ignoring case, else by label ignoring case.
  A header used twice is refused: `Column '<h>' appears twice`. No match at all: `No columns match the fields of
  <table>`. Unmatched columns are listed as ignored. Fields with no column take their default, as in the form.
- **Cells.** Trimmed. Empty means no value. Then per type, like typing into the form: `number`/`float` through
  `sdbReadNumber`; `boolean` accepts `true`, `false`, `yes`, `no`, `1`, `0` (any case); `tags`/`multichoice` split on
  `;`, each trimmed, empties dropped; `date`/`datetime`/`text`/`choice`/`link`/`image` as text (the field type's own
  check decides). Then `sdbCheckRowValues` gives the same messages as the form.
- **Refs.** A cell matches the target's primary keys first (as a number when the key is numeric); only if no key
  matches, the display values. Several display matches fail the row: `<field>: matches <n> <target table>: ids 2, 7`.
  None: `<field>: no <target table> row has key or name '<cell>'`. Each resolved ref is recorded for the preview
  (`author_id 3 → Sally Rooney`). When the target key is `autoindex`, the preview warns once per ref column:
  `Numbers in <column> are matched as ids of rows already in <target>`.
- **Keys.** `autoindex`: an id no existing or earlier CSV row has is kept; a taken, missing or invalid one gets the
  next free id, listed as renumbered (`Row 4: id 2 is taken, so it gets 9`). `next_id` ends above the largest. Text
  or number keys that already exist (or repeat in the file) fail the row: `<key>: <value> is already used`.
- **Limit.** If existing rows plus valid rows exceed 500: `<table> has <n> rows; only <m> more fit, and the file has
  <k> valid rows`, and nothing can be imported.
- Result: `{ ok, message?, mapping: [{ column, field|null }], warnings: [], rows: [{ line, values, resolved: [],
  renumbered?: text, errors: [] }], valid: n, failed: n, limit?: message }`. `line` counts data rows from 1.

`sdbApplyCsvImport(db, tableName, preview)` inserts the valid rows (kept ids written directly, `next_id` raised, new
tags grown) inside a save's mutate. The save re-runs `sdbCsvPreview` on the latest data first; if the set of valid
rows or their ids differs, it throws `The database changed while the preview was open; check the preview again`, and
the modal shows that and refreshes.

**Modal** (`SdbCsvImportModal`): title `Import <file> into <table>`; a summary (`<v> rows ready, <f> fail`); the
mapping (`title ← Title`, then `Ignored: notes`); warnings; the rows that fail with their line and reasons; the
renumbered rows; ref resolutions per row (shown under each ready row, compactly). Buttons: Cancel, and
`Import <v> rows` (disabled when 0 or over the limit). After saving: notice `Imported <v> rows into <table>` and
close. Full-screen on phones like the other modals.

**Command Import CSV into table** (`import-csv`): a pick list of the vault's `.csv` files (newest first), then a
database, then a table. A read-only database gives its usual message. A file that can't be parsed gives its message
as a notice. A file over 5 MB is refused: `<file> is over 5 MB`. When the header line has no comma but has `;`, the
mapping error adds: `; the file may use semicolons, which Simple DB doesn't read`.

### Block bar

`SdbBlock.renderBar` gains the Export CSV button (after Edit schema; shown for any block whose query runs, read-only
or not). It calls `sdbExportResult` with the block's current rows (all pages) and columns.

### Files

- New: `src/core/csv.js`, `src/core/csv-import.js`, `src/csv-files.js`, `src/ui/csv-import.js`.
- Changed: `src/block.js` (button), `src/commands.js` (two commands), `tools/files.json`, `src/styles.css`.
- `tools/check.mjs` already allows writes in `src/csv-files.js`.

### Sample vault

`Databases/import-me.csv` (DESIGN §14.1): about eight books for `library.books`, including one whose author is a
name (`Sally Rooney`), one whose author is ambiguous or unknown, one with a bad year, a taken id, and a new tag; and
`Examples/CSV.md` explaining export, the block button and a guided import of that file.

## Calls left to the builder (marked as mine)

- CRLF line endings and no BOM on export; BOM, CRLF, LF and CR accepted on import.
- Header matching by name, then name ignoring case, then label; trimmed cells; booleans `yes`/`no`/`1`/`0` too.
- Fields with no column take their defaults; import adds rows only.
- The block export file next to the note, named `<note>-<db>.csv`, with every page of the result.
- The 5 MB file cap and the semicolon hint.
- Re-checking the preview inside the save and refusing if it changed.
