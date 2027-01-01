# Simple DB for Obsidian: Implementation design

> Companion to [SPEC.md](SPEC.md). The spec says **what** the plugin does; this
> file says **how** it will be built. Nothing here changes a Decided item in the
> spec. Where the design has to pick something the spec leaves open, it says so
> and the choice is listed in section 16.

## 1. Guiding principles

1. **Mobile first in the code, not just the UI.** Only Obsidian's public API and
   browser APIs. No `fs`, `path`, `child_process` or Electron imports anywhere in
   `src/`. `isDesktopOnly: false` in the manifest. `tools/check.mjs` enforces this.
2. **A pure core.** Parsing, validation, the query engine, templates, CSV and
   schema-change analysis are plain JavaScript with no `obsidian` use, so they
   run in unit tests under Node and stay reusable if a SQLite version comes later.
3. **One way to write.** Every change (form, inline edit, delete, schema change,
   CSV import, image download) goes through one save pipeline that validates,
   writes the `.bak`, checks for conflicts and writes the file.
4. **Small data, simple algorithms.** 500 rows and 15 fields per table means the
   whole file lives in memory and queries can use straightforward loops. No
   indexes on disk, no caching layers beyond "parsed file per path".

## 2. Tech stack

The plugin follows the conventions of Kevin's other plugins (Threat Modelling,
Neon Work, Simple Glossary), as in `github.com/27escape/threat-model-obsidian`.

| Concern | Choice | Why |
|---|---|---|
| Language | Plain JavaScript, with JSDoc types where they help | Same as Kevin's other plugins; nothing to compile |
| Build | No bundler. `tools/build.mjs` joins the files in `src/` in the order listed in `tools/files.json` into `dist/simple-db/main.js`, with a `/* @src path */` line before each file | Same build as Threat Modelling, no dependencies |
| YAML | The [`yaml`](https://eemeli.org/yaml/) library (ISC licence), **vendored** as one committed file, `src/vendor/yaml.js` | Gives line and column for every error and node, needed for R8 and "Validate database". Vendoring keeps the build dependency-free |
| UI | Plain DOM through Obsidian's `createEl` helpers, plus Obsidian components (`Modal`, `Setting`, `SuggestModal`, `ItemView`, `Menu`) | Looks native, follows the theme, no framework weight on mobile |
| CSV | Small hand-written RFC 4180 reader and writer in `src/core/csv.js` | About 100 lines; avoids a dependency |
| Tests | `node --test test/*.test.mjs`, with a small Obsidian stand-in in `test/load.mjs` | Built into Node, as in Threat Modelling |
| Rules check | `tools/check.mjs` on the built `main.js` and `src/` | Catches desktop-only APIs, network use and writes in the wrong place (§13) |

Because the build joins files into one scope rather than importing modules,
every top-level name is prefixed `sdb` (for example `sdbParse`, `SdbBlock`) so
nothing clashes. Type sketches in this document use TypeScript notation only
because it is short to read; the code is JavaScript.

### 2.1 Vendored YAML

`tools/vendor-yaml.mjs` runs once (and again only to update the library): it
installs a pinned `yaml` version with `npm install --no-save`, bundles it with
`npx esbuild` into one file that defines a global `YAML`, adds the licence and
version as a header comment, and writes `src/vendor/yaml.js`. The file is
committed and listed first in `tools/files.json`, so the normal build needs no
npm at all. `tools/check.mjs` skips the line-count limits for `src/vendor/` but
still runs its banned-API checks on it.

## 3. Architecture

```
            ┌───────────────────────── Obsidian ─────────────────────────┐
            │ Vault events · MarkdownPostProcessor · Commands · Settings │
            └───────────────┬──────────────────────────┬─────────────────┘
                            │                          │
                   ┌────────▼────────┐        ┌────────▼────────┐
                   │ DatabaseRegistry│◄──────►│   UI layer      │
                   │ (index + cache  │ events │ blocks, views,  │
                   │  + save pipe)   │        │ forms, editors  │
                   └────────┬────────┘        └────────┬────────┘
                            │ uses                     │ uses
            ┌───────────────▼──────────────────────────▼───────────────┐
            │ core (pure TS): model · parse · validate · serialize ·   │
            │ mutate · query engine · template · csv · schema-diff     │
            └──────────────────────────────────────────────────────────┘
```

- **core** knows nothing about Obsidian. It turns text into a `Database`,
  checks it, runs queries over it, applies changes to it, and turns it back
  into text.
- **DatabaseRegistry** is the only thing that reads or writes database files.
  It finds them, caches parsed results, watches for changes and runs the save
  pipeline.
- **UI layer** renders code blocks and opens forms and editors. It asks the
  registry for data and sends it changes. It never touches the vault directly.

## 4. Modules and repo layout

```
simple-database-obsidian/
├─ README.md, LICENSE, SPEC.md, DESIGN.md
├─ CLAUDE.md                      # notes for Claude: read-first list, where things are, rules
├─ MAP.md                         # every src file with its functions (node tools/map.mjs)
├─ manifest.json, versions.json   # root manifest is written by the build (Obsidian's plugin list reads it)
├─ .gitignore, .gitattributes
├─ .github/workflows/release.yml  # tag push → build, test, attest, draft release
├─ docs/
│  ├─ status.md                   # what is released, decided, under consideration; checks to run
│  ├─ architecture.md             # how the parts fit together (grows out of this file)
│  ├─ manual-tests.md             # desktop and phone checklist per release
│  └─ release-notes/X.Y.Z.md      # one per release; becomes the GitHub release text
├─ src/
│  ├─ _header.js                  # banner, const { Plugin, … } = require('obsidian')
│  ├─ manifest.json               # the source manifest (id simple-db)
│  ├─ vendor/yaml.js              # vendored YAML library (§2.1), never edited by hand
│  ├─ core/                       # pure: no Obsidian use, tested under Node
│  │  ├─ model.js                 # Database, Table, FieldDef, Row, Value shapes
│  │  ├─ problems.js              # Problem: severity, message, line, col, path
│  │  ├─ field-types/             # one file per type: parse, validate, format, compare, convert
│  │  ├─ patterns.js              # regex presets and compile/check helpers
│  │  ├─ dates.js                 # today/now, parsing, formatting (local time)
│  │  ├─ parse.js                 # YAML text → Database + problems (with positions)
│  │  ├─ validate.js              # runs the passes: version, limits, primary keys and repair
│  │  ├─ validate-schema.js       # names, field definitions, refs, saved queries and views
│  │  ├─ validate-rows.js         # values, required, unique, dangling refs, unknown keys
│  │  ├─ serialize.js             # Database → YAML text (deterministic)
│  │  ├─ mutate.js                # insert/update/delete rows, on_delete resolution
│  │  ├─ schema-diff.js           # staged schema changes → impact report → apply
│  │  ├─ csv.js                   # read/write CSV, import mapping and preview
│  │  ├─ simple-columns.js        # the simple path's words for columns, and the schema changes behind them
│  │  ├─ new-database.js          # the text of a new database; templates-data.js is made from templates/
│  │  ├─ grid-model.js            # the grid's order, search, moving, and cells typed but not saved
│  │  └─ insert-block.js          # the query and block Insert into note writes
│  ├─ query/
│  │  ├─ lexer.js, parser.js      # → AST with source positions
│  │  ├─ binder.js                # resolves tables, aliases, fields, params
│  │  ├─ aggregate.js             # COUNT(*), SUM, AVG, MIN, MAX: columns and folding
│  │  └─ executor.js              # runs bound query → ResultSet
│  ├─ template.js                 # {{field}}, {{#if}}, {{edit}}, {{count}}, escaping
│  ├─ registry.js                 # DatabaseRegistry: index, cache, vault events
│  ├─ save-pipeline.js            # conflict check, .bak, write (one of the few files that write)
│  ├─ note-write.js               # writes view: back into a code block (§8.3)
│  ├─ block-config.js             # parse + validate sdb block YAML, merge layout
│  ├─ block.js                    # SdbBlock, a MarkdownRenderChild per code block
│  ├─ views/                      # table.js, list.js, cards.js, template-view.js, cells.js, pager.js
│  ├─ ui/
│  │  ├─ controls/                # one input control per field type, shared by form + inline edit
│  │  ├─ row-form.js              # data entry form
│  │  ├─ delete-modal.js          # delete confirmation; restrict blockers listed
│  │  ├─ schema-editor.js         # modal with staged changes
│  │  ├─ validate-panel.js        # modal listing problems
│  │  ├─ picker.js                # SdbPickModal: the database, table and query lists
│  │  ├─ database-view.js         # the .sdb file tab: a FileView with the grid, a list, cards or the default query
│  │  ├─ database-bar.js          # the bar above it: tables, search, view buttons, Insert into note, ⋯
│  │  ├─ grid.js, grid-edit.js, grid-save.js  # the grid: drawing and keys, editing a cell, saving (§8.6)
│  │  ├─ column-menu.js           # the menu on a grid heading, and its dialogs
│  │  ├─ new-database.js          # New database: templates, blank, CSV
│  │  ├─ insert-note.js           # Insert into note: the dialog, and where the block goes
│  │  ├─ csv-import.js            # mapping + preview
│  │  └─ conflict-modal.js        # Reload / Overwrite
│  ├─ images/
│  │  ├─ resolve.js               # vault link or URL → src or a reason; draws the img or placeholder
│  │  └─ download.js              # requestUrl → type from bytes → createBinary → rewrite field
│  ├─ csv-files.js                # export writes a .csv next to the database
│  ├─ commands.js                 # static and per-database commands, Insert query block
│  ├─ quick-entry.js              # database list, entry, default database and simpledb
│  ├─ settings.js                 # settings, defaults, checking typed values
│  ├─ settings-tab.js             # the settings tab
│  ├─ plugin.js                   # SimpleDbPlugin: wires everything up
│  └─ styles.css                  # all plugin CSS, theme variables only
├─ test/
│  ├─ load.mjs                    # loads the real src files with an Obsidian stand-in
│  ├─ *.test.mjs                  # parse, serialize, query, template, mutate, csv, samples…
│  └─ fixtures/                   # small YAML files, good and broken, and golden outputs
├─ tools/
│  ├─ files.json                  # build order: header, manifest, js list, css list
│  ├─ build.mjs                   # → dist/simple-db/{main.js,styles.css,manifest.json} + sample vault copy
│  ├─ check.mjs                   # rules a test can't check (§13)
│  ├─ map.mjs                     # writes MAP.md
│  ├─ vault-docs.mjs              # copies README.md and docs/advanced.md into "sample vault/Guide/" as notes
│  ├─ vendor-yaml.mjs             # refreshes src/vendor/yaml.js (§2.1)
│  ├─ chinook/                    # convert.mjs, mapping.mjs, README.md (§14.2)
│  ├─ setup-repo.sh               # git and GitHub set-up, once (§14.3)
│  └─ release.sh                  # check, version, tag, push, publish (§14.3)
└─ sample vault/                  # note the space, as in Kevin's other plugins
   ├─ Welcome.md, Books.md, Tasks.md, Expenses.md  # the simple path
   ├─ Guide/                      # README and docs as notes, generated by the build: never edit
   ├─ Advanced/                   # Start here.md, then one note per feature (views, joins, params, templates…)
   ├─ Databases/
   │  ├─ books.sdb, tasks.sdb, expenses.sdb  # from templates/
   │  ├─ library.sdb, contacts.sdb, projects.sdb, recipes.sdb, broken.sdb
   │  ├─ store.sdb, music.sdb, LICENSE-chinook.md
   │  └─ import-me.csv
   ├─ Attachments/                # small freely licensed images
   └─ .obsidian/
      ├─ community-plugins.json   # ["simple-db"]
      └─ plugins/simple-db/        # the build's copy, committed; no data.json needed (defaults fit)
```

The plugin is named Simple DB, with id `simple-db` (Decided). Files have one job
each, with a target of 400 lines and a cap of 500, checked by `tools/check.mjs`.

## 5. Data model (src/core/model.js)

```ts
type FieldType = 'text' | 'boolean' | 'autoindex' | 'choice' | 'tags' | 'number'
  | 'float' | 'ref' | 'date' | 'datetime' | 'link' | 'multichoice' | 'image';

interface FieldDef {
  name: string; type: FieldType; label?: string;
  required: boolean; unique: boolean; default?: unknown;
  options: Record<string, unknown>;      // type-specific: max_length, patterns, table, on_delete…
  pos: SourcePos;                        // where it was declared, for messages
}

interface Table {
  name: string; label?: string;
  fields: FieldDef[];                    // schema order
  primaryKey: string;                    // autoindex field or primary_key
  nextId?: number;
  rows: Row[];
  pos: SourcePos;
}

type Row = {
  values: Record<string, Value>;         // checked values; a value that fails its
                                         // type is kept raw, with a data warning
  extra: Record<string, unknown>;        // unknown row keys, kept untouched
  pos: SourcePos; cellPos: Record<string, SourcePos>;
};
type Value = string | number | boolean | string[] | null;

interface Database {
  name: string; path: string; version: number;
  tables: Map<string, Table>;
  queries: Map<string, SavedQuery>;
  views: Map<string, SavedView>;
  defaultTable?: string;
  status: 'ok' | 'readonly';             // readonly after parse or schema errors
  problems: Problem[];
  sourceHash: string;                    // hash of the text it came from (conflict check)
}
```

**Field types are plug-ins inside core.** Each file in `core/field-types/`
registers one object in `sdbFieldTypes` (defined in `model.js`):

```ts
interface FieldTypeImpl {
  options: string[];                                    // its own option keys, in file order
  checkDef(def: FieldDef, db: Database): string[];      // option problems (schema errors)
  check(raw: unknown, def: FieldDef, db: Database)      // a non-empty YAML value → Value,
    : { ok: true; value: Value } | { ok: false; message: string }; // type and options
  // added by later milestones, when first needed:
  compare(a: Value, b: Value): number;                  // M3: ORDER BY, < > BETWEEN
  convertFrom(v: Value, from: FieldType): Value | Invalid; // M6: schema type change
  toCsv(v: Value): string; fromCsv(s: string): Value | Invalid; // M9
}
```

Empty values (null, `''`, `[]`) never reach `check`: `required` is checked once,
generically. Unknown keys in a field definition, a table or the top level are
schema errors with a "did you mean" hint, so only unknown **row** keys are
kept and written back.

The form controls (`ui/controls/`) and display cells (`views/cells.js`) are the
matching UI half, also one per type. Adding a type later means one core file,
one control and one cell.

## 6. YAML parsing, validation and saving

### 6.1 Load

1. `registry` reads the text with `vault.cachedRead`.
2. `parse.js` uses `YAML.parseDocument` (vendored library) with a `LineCounter`. Any YAML error
   becomes a `Problem` with line and column, and the database is marked
   `readonly` (spec: never write a file you can't parse).
3. The document is walked into the model. Every table, field and row keeps its
   source position, so later problems can name a line.
4. `validate.js` runs three passes, each producing problems with a severity:
   - **Schema (error → read-only):** unknown type, bad options, bad name, two
     autoindex fields, missing primary key, ref to a missing table or to a table
     without a primary key, a pattern that doesn't compile, an `on_delete` other
     than `restrict` ("not supported yet", SPEC §5), two rows with the same
     primary key (the message gives the line of each), and a row with an empty
     `text` or `number` primary key.
   - **Primary key repair (warning, fixed on next save):** a row with no
     autoindex value is given an id in memory at load, from `next_id`, so it can
     be edited and deleted like any other row; the id reaches the file on the
     next save. If `next_id` is not higher than the largest id in the table, it
     is raised to that id plus one. Both show a warning until saved.
   - **Limits (warning, blocks adds only):** more than 15 fields (the autoindex
     field counts) or 500 rows.
   - **Version:** a missing `version` is a warning and is read as 1; the plugin
     writes `version: 1` on the next save. A version higher than the plugin
     knows makes the file read-only, with a message to update the plugin.
   - **Data (warning):** value fails its type or options, duplicate unique
     value (empty values never clash), dangling ref, unknown row key, duplicate
     database name.
5. Result is cached by path together with `sourceHash`.

### 6.2 Serialize (deterministic output)

Output is generated, not patched, so it is the same for the same data:

- Top-level key order: `version`, `default_table`, `tables`, `queries`, `views`.
- Table key order: `label`, `primary_key` or `next_id`, `fields`, `rows`.
- Fields in schema order with keys in a fixed order: `type`, `label`, the
  type's own options in the order its field-type file lists them (for `ref`:
  `table`, `display`, `on_delete`), then `required`, `unique`, `default`.
  This is the order SPEC §11's example uses. `required` and `unique` are
  written only when true.
- **Rows as one flow mapping per line** (Decided), as in the spec example:
  `- { id: 1, title: A Wizard of Earthsea, ... }`. One row per line keeps git and
  sync diffs to one line per edited row. Keys in schema order, empty values
  omitted, unknown keys appended at the end unchanged.
- Rows sorted by primary key: numbers numerically, text by Unicode code point
  (`sdbCompareCodePoints`, which walks `codePointAt`; plain `a < b` compares
  UTF-16 code units and puts 😀 before ～), never `localeCompare` or
  `Intl.Collator`, so every device writes the same order (SPEC §3). This is the file order only; views
  sort with each type's `compare`.
- Strings are quoted only when YAML needs it, plus always for dates, datetimes
  and anything that looks like a number, boolean or null, so a value never
  changes type on a round trip (`"1929-10-21"`, `"007"`, `"yes"`).
- Saved query SQL is trimmed on load and written on one line; SQL that holds
  line breaks is written as a literal block (`sql: |-`). Long lines are not
  folded, so a saved query never changes on a round trip.
- Floats with `decimals` are written with exactly that many decimals
  (`rating: 5.0`); other numbers in their shortest form.
- The output is built with the vendored library's Document API (flow style
  set on rows and option lists, double quotes forced where listed above,
  `lineWidth: 0` so nothing is folded), not by hand-written string
  concatenation.

Because the file is regenerated, comments in it are lost on save (Decided).
Golden-file tests pin this format.

### 6.3 Save pipeline (src/save-pipeline.js)

Every write calls `save(db, mutateFn)`:

1. Refuse if the database is `readonly`.
2. Apply `mutateFn` to a **copy** of the model (core `mutate.js`), then run full
   validation on the copy. Errors stop the save and are returned to the caller
   (the form or cell shows them). The cached model is untouched.
3. Serialize the copy.
4. Read the file from disk (`vault.read`, not the cache). If its hash differs
   from `sourceHash`, stop and show the Reload / Overwrite prompt.
5. If `.bak` is on, write the current disk text to `name.sdb.bak`
   (`vault.adapter.write`, replacing the previous one).
6. Write the new text with `vault.modify`, in one call.
7. Update the cache and `sourceHash`, then emit `changed(dbName)`.

Saves to the same file are queued, so two quick edits never race each other.
The registry ignores the `modify` vault event caused by its own write (matched
by hash) so blocks don't re-render twice.

### 6.4 Watching the folder

The registry listens to vault `create`, `modify`, `rename` and `delete` for
`.sdb` files under the database folder (changed from `.yaml` and `.yml` on 3 Dec 2026, so Obsidian lists them and
opens them in Simple DB). On any change it drops the cache entry,
re-indexes names (for the duplicate-name rule and per-database commands) and
emits `changed`. Files are parsed lazily, on first use.

## 7. Query engine (src/query)

### 7.1 Pipeline

`sql text → lexer → parser (AST) → binder (checked against schema) → executor → ResultSet`

- **Lexer:** keywords are case-insensitive; identifiers are case-sensitive
  (matching field names); strings in single quotes with `''` escape; numbers;
  `:param`; `--` comments. Every token keeps its offset so errors give line and
  column.
- **Parser:** recursive descent for exactly the grammar in SPEC §6. Precedence:
  `OR` < `AND` < `NOT` < comparison / `LIKE` / `IN` / `BETWEEN` / `IS`. Anything
  outside the subset gets a friendly error ("GROUP BY is not supported in Simple
  DB queries, at column 41").
- **Binder:** resolves `FROM` and `JOIN` tables and aliases, expands `*`,
  resolves every field reference (bare names must be unambiguous), checks each
  `JOIN ... ON` is a ref field equal to the target's primary key, with the ref
  on either side (SPEC §5), names result columns (below), checks
  parameters are supplied, and types literals against the field they meet
  (`date` fields compare with date strings, `today` and `now` are resolved once
  per run). Unknown names get a "did you mean" hint by edit distance.
- **Result column names (SPEC §6):** a column is named by its `AS` alias, else
  its bare field name (`b.title` is `title`). Two columns with the same name
  are a bind error naming both and the column position ("Two columns are named
  'name' (a.name, p.name); add AS to one, at column 18"). `SELECT *` with joins
  names the `FROM` table's columns by field name and each joined table's
  columns `alias_field` (`a_id`, `a_name`), so `*` never clashes.
- **Executor:** works on the in-memory rows.
  1. Start from the `FROM` table's rows.
  2. Each join is one of two kinds, decided by the binder from which side
     holds the ref field:
     - **Many-to-one** (the ref is on a table already in the query): look up
       the target row through a `Map` from primary key to row, built once per
       run. At most one match per row.
     - **One-to-many** (the ref is on the joined table): a multimap from ref
       value to the list of joined rows, built once per run. Each row is
       repeated once per match.
     Inner join drops rows with no match; `LEFT JOIN` keeps them once, with
     nulls for the joined table. The executor counts result rows as it goes and
     stops with an error suggesting `WHERE` or `LIMIT` once they pass 10,000
     (SPEC §6), so a bad one-to-many query can't freeze a phone. `COUNT(*)`
     counts these result rows.
  3. Filter with `WHERE`. Comparisons with null are false; only `IS NULL` /
     `IS NOT NULL` see nulls. `LIKE` compiles to a case-insensitive regex.
     `CONTAINS` checks list membership (case-insensitive).
  4. Sort with each field type's `compare`; nulls sort last in both directions;
     ties keep primary key order so output is stable.
  5. Apply `LIMIT` / `OFFSET`, then project.

### 7.2 ResultSet

```ts
interface ResultSet {
  columns: { key: string; label: string; source?: { table: string; field: string };
             editable: boolean }[];
  rows: { pk: Value; cells: Value[] }[];   // pk of the FROM table, always present
  mainTable: string;                       // FROM table, for Add row and edits
}
```

`editable` is true only for plain columns from the `FROM` table that are not the
autoindex field (spec §9). With a one-to-many join the same `FROM` row appears
on several result rows with the same `pk`; an edit changes that one row, and the
re-run shows the change on all of them. Joined columns carry their source so the view can
link to that row's form.

Aggregates (Decided; `SUM` to `MAX` added 3 Dec 2026): the parser reads a `SELECT` list of
`COUNT(*)`, `SUM(f)`, `AVG(f)`, `MIN(f)`, `MAX(f)` into `ast.aggregates` and refuses plain fields
beside them, and `ORDER BY` or `LIMIT` with them. `SUM`..`MAX` are not keywords: only a name
followed by `(` is an aggregate, so a field called `max` still works. `query/aggregate.js` makes
their columns (type checks, `sum_<field>` names; `MIN`/`MAX` keep the field as source so dates
use the date format) and the executor folds each tuple that passes `WHERE` into running totals,
then returns one row with no pk and nothing editable. `SUM` and `AVG` keep 12 significant digits.

## 8. Code blocks and views

### 8.1 Block lifecycle

`registerMarkdownCodeBlockProcessor('sdb', …)` creates an `SdbBlock`
(`MarkdownRenderChild`) for each block:

1. Parse the block body as YAML and check its keys (`block-config.js`). Unknown
   keys are an error with a hint.
2. Merge settings: saved view (`layout`) ← saved query's default view ← block keys.
3. Ask the registry for the database. An unknown name, a duplicate name or a
   file that fails to parse renders the red error box (spec §7) and stops.
4. Bind and run the query, render the chosen view. If the database is
   `readonly` because of schema problems (SPEC §9), the result still renders,
   under a banner naming the first problem with a button for "Validate
   database". The `EditContext` is then forced read-only: no inline edit, no
   checkbox ticks, no row menu Delete, no "Add row", no `{{edit}}` icons, and
   the view switcher changes the view only for now, without writing the note.
5. Subscribe to `changed(db)`; on change, re-run and re-render, keeping scroll
   position and the current page. Unsubscribe on unload.

Errors are always caught inside the block, so one bad block never breaks the note.

### 8.2 Views

All four views take the same input: `ResultSet`, merged view settings and an
`EditContext` (database, main table, editable flag).

- **Table:** an HTML `<table>`. Header tap sorts in memory for this session.
  Editable cells open the inline editor (8.4). A row `⋯` menu (Obsidian `Menu`)
  has Edit row and Delete row. Pagination at the "rows per page" setting.
- **List:** title field plus up to two secondary fields; tap opens the form.
- **Cards:** CSS grid of cards; tap opens the form; menu has Delete.
- **Template:** see 8.5.
- **Mobile fallback:** when `Platform.isMobile` and the table has more than N
  visible columns (setting, default 5), render Cards instead unless
  `mobile_fallback: false`.

Display cells come from `views/cells.js`: checkbox for boolean (tickable in
place), display field for ref (with a link to the target row), chips for tags,
wikilink for link, image element for image, formatted date. A link cell is an
`<a class="internal-link">` built with `createEl` from the validated target and
alias, never by rendering the value as Markdown; a value that fails the link
grammar shows as plain text with the data-problem highlight.

### 8.3 View switcher (writes back to the note)

The block's header bar has table, list, cards and template buttons (mockup C).
Choosing one re-renders at once and then writes `view: <type>` into the code
block itself (Decided):

1. `ctx.getSectionInfo(el)` from the code block processor gives the note's
   path and the block's first and last lines.
2. `app.vault.process(note, fn)` reads the note and, inside `fn`, checks the
   lines still hold the same block text that was rendered. If the note changed
   meanwhile, the write is skipped and the view only changes for now.
3. `fn` replaces an existing top-level `view:` line in the block or adds one
   after `db:`, leaving every other line as typed.

Obsidian re-renders the block after the note changes, with the new view. If
`getSectionInfo` returns nothing (for example in an embedded note) or the block
has `editable: false`, the switch is temporary. Choosing template on a block
with no template shows a hint instead.

### 8.4 Inline editing

Clicking an editable cell swaps it for the same control the form uses
(`ui/controls/`). Enter or blur saves, Esc cancels. Saving calls
`registry.save(db, d => updateRow(d, table, pk, { field: value }))`. A
validation error keeps the editor open with the message under it. On success,
the `changed` event re-runs the query, so a row that no longer matches the
`WHERE` disappears (spec §9). Boolean checkboxes save on tick without an editor.

### 8.5 Template view

`template.js` is a small purpose-built engine, not Handlebars:

- Tokens: `{{field}}`, `{{alias}}`, `{{field.text}}`, `{{#if field}}…{{/if}}`
  (nesting allowed), `{{edit}}`, and in before and after only `{{count}}` (all
  result rows after `LIMIT` and `OFFSET`, across every page) and
  `{{page_count}}` (rows on the current page).
- Template view is paginated by the "Rows per page" setting like the other
  views. Each page renders before, that page's rows, then after; the pager
  (`views/pager.js`) is a DOM element below the rendered Markdown, never part
  of it, so it can't break a table the template builds.
- Values are escaped for Markdown and HTML before insertion, so a value can't
  inject formatting.
- Each type renders as SPEC §8's table says: `boolean` as ✓ / ✗ text (not
  tickable here), `tags` and `multichoice` joined with ", ", `ref` as the
  target's display value, dates in the display format, everything else as
  escaped text. `{{field.text}}` gives the stored value as escaped text for
  every type.
- `{{#if field}}` is false for null, empty string, `false` and an empty list;
  `0` is true. One helper (`sdbHasValue`) decides this, shared with the views.
- `{{edit}}`, image values and link values can't be expressed in Markdown
  safely, so the engine emits a unique placeholder token for each one (a short
  random marker per render). After the generated Markdown is rendered with
  `MarkdownRenderer.render`, a post-pass finds the markers in the DOM and
  replaces them with an edit button (bound to that row's pk), an `<img>`
  element sized for the view, or an internal link built with `createEl` from
  the validated `[[target]]` / `[[target|alias]]` (a value that fails the
  grammar is inserted as escaped text instead).
- Rows are joined with a single newline; `template_before` and
  `template_after` wrap them; `template_empty` replaces all three when there are
  no rows. `*_file` variants are read through the vault and cached until that
  note changes.
- The whole output is rendered as one Markdown string, so a Markdown table
  built from before, rows and after stays one table.

### 8.6 The grid

One table, every row, in the database's tab (SPEC §14.3). Three parts:

- `SdbGridModel` (`core/grid-model.js`, pure) holds the shown order, the search, the selected cell, and what has been
  typed but isn't in the file. Order and search are worked out only when they change, so a row stays put while it is
  edited. Each unsaved cell is either on its way to the file or refused with a reason; a reload of the database keeps
  both, and says which were lost because their row or column has gone. The new row's key is the symbol `SDB_DRAFT`.
- `SdbGridSaver` (`ui/grid-save.js`) saves one cell or one new row at a time, in the order they were made, through the
  usual pipeline, so moving on never waits for the disk. `flush()` finishes what is being typed and waits for them all:
  the tab calls it before changing table, exporting, importing or inserting, and when Obsidian quits. Closing the grid
  waits for the saves before saying what wasn't saved.
- `SdbGrid` (`ui/grid.js`, with `grid-edit.js` mixed in) draws the table and handles the keys. Only the rows that
  changed are drawn again. A cell's editor is the same control the form uses. One `focusout` on the rows decides when
  a cell, or the new row, has been left.

The tab keeps one `SdbGrid` while its table stays the same: the bar and banner are drawn again around it, and it is
hidden, not closed, behind the list and cards. Those use the same model for their order and search, and the ordinary view renderers.

## 9. Editing flows

### 9.1 Row form (RowFormModal)

- Built from the table's fields in schema order, one control per type.
  Autoindex isn't shown (changed 1 Jan 2027). Defaults (`today`, `now`, fixed values)
  are filled when the form opens.
- Validation runs on each change using the same core `validate` as the save,
  with messages under the field. Save is disabled until the row is valid.
- Buttons: Cancel, Save and add another, Save.
- Ref fields use a searchable picker over the target's display field. When two
  target rows share a display value, both entries add the primary key, for
  example "John Smith (#2)" and "John Smith (#7)" (SPEC §5). Its last
  entry is "New *label*…" (Decided), which opens a second `RowFormModal` for the
  target table on top. Saving that form runs its own save at once, because the
  new row must exist before anything can point to it, and the picker then
  selects the new key. If the first form is cancelled afterwards, the new
  target row stays, and a notice says so. Nesting stops at one level: the
  picker inside the second form has no "New…" entry.
- Tags fields accept new values; on save, new values are appended to the
  field's `options` in the same write.
- On mobile the modal is full-screen (CSS on `.is-mobile`).

### 9.2 Delete (delete-modal.js + core/mutate.js)

`planDelete(db, table, pk)` walks every ref field pointing at the table and
returns a plan: the row to delete and any `restrict` blockers (the referring
rows). If any blocker exists the delete is refused and the modal lists the
blocking rows with links ("3 books refer to this author. Delete or reassign
them first."). Otherwise the row is deleted at once, in one save, and a notice
offers Undo for `SDB_UNDO_MS` (changed 1 Jan 2027, SPEC §14.7): `sdbRestoreRow`
puts the row back at its index with its id, through the same save. `src/undo-delete.js`
keeps the deleted rows in memory, by file path, for Undo delete in the ⋯ menus;
`sdbDeleteRow` also returns the columns as they were, so that a row can go back
after they have changed.

v1 supports only `restrict` (SPEC §5): `cascade` and `set_null` never reach
the planner, because validation makes such a file read-only. The plan's shape
(rows to delete, rows to clear, blockers) leaves room for them, but the
cascade walk, cycle guard and their confirmations are built only when a later
version accepts them, not now.

### 9.3 Schema editor (SchemaEditorView)

An `ItemView` tab per database, with a sub-tab per table (mockup A).

- Changes are **staged** as a list of operations (`addField`, `removeField`,
  `renameField`, `changeType`, `changeOptions`, `reorder`, `addTable`,
  `removeTable`, `renameTable`).
- `schemaDiff.analyse(db, ops)` (pure) returns the impact report: rows losing
  data, rows that fail `required`, failed type conversions, now-invalid values,
  dangling refs, saved queries and views that mention a removed or renamed
  field (found by parsing their SQL with the query parser, not by text search).
- **Schema keys that name a field follow it (SPEC §9).** `renameField` also
  rewrites the table's `primary_key:` and every ref field's `display:` (in any
  table) that names it, in the same save. `removeField` on a field some ref
  uses as `display` clears that `display` and lists the ref in the impact
  report. `analyse` refuses, with a reason, any op that would remove or change
  the type of a table's `primary_key` field, or change the type of a primary
  key that rows in other tables refer to. After `apply`, validation must find
  no schema key naming a missing field or table; a test runs every op against
  the sample databases and checks this.
- For a rename, the editor offers to update those saved queries and views in
  the same save (Decided). The query text is rewritten only at the identifier
  tokens the lexer found, so spacing and the rest of the SQL stay as typed.
  Code blocks in notes are never rewritten.
- `renameTable` (Decided, SPEC §9) rewrites, in the same save: every ref
  field's `table:` that names it, `default_table`, and saved queries and views
  that use the old name (SQL rewritten at identifier tokens, as for a field
  rename). Rows are unchanged. The impact report lists code blocks in notes
  that name the old table (found by scanning `sdb` blocks for that `db:`),
  which will break; they are not rewritten.
- The warning box shows the report; Apply calls `save` with
  `schemaDiff.apply`. The 15-field meter and limit come from the same core limits.
- Removing a table referenced by others is refused, as the spec says.

### 9.4 CSV

- **Text:** `src/core/csv.js` (`sdbParseCsv`, `sdbWriteCsv`, `sdbCsvValue`),
  pure: RFC 4180 out (CRLF, no BOM); BOM, CRLF, LF and CR in.
- **Export:** `src/csv-files.js`, the only CSV file that writes:
  `sdbExportTable` → `vault.create` next to the database file (name
  `library-books.csv`, then `-2`, `-3`, … if taken). The block's Export CSV
  button (`sdbExportBlock`) writes the block's whole result, shaped as the
  block shows it on one page, to `<note>-<db>.csv` next to the note.
- **Import:** `src/core/csv-import.js` (pure) and `src/ui/csv-import.js` (the
  modal and the command). Pick a CSV in the vault, a database, a table.
  `sdbCsvImportInto(db, table, rows, now)` maps headers to fields, converts
  and checks every row with `sdbCheckRowValues`, and inserts the valid ones in
  order, so later rows see earlier ones; when they don't all fit under 500 it
  inserts nothing. `sdbCsvPreview` runs it on a copy. The modal shows mapping,
  warnings, failing rows and reasons, renumbered rows and resolved refs;
  confirm runs `sdbCsvImportInto` again inside the save's mutate and throws if
  `sdbCsvSameOutcome` says it differs from the preview (one function, so the
  preview and the save can't disagree).
- **Ref cells (SPEC §9):** each cell is matched against the target's primary
  keys first; only if it matches no key is it matched against display values.
  A display value matching several target rows fails that row, naming them
  ("matches 2 authors: ids 2, 7"); the import never picks one.
- The preview shows each ref cell's resolved target ("author_id 3 → Sally
  Rooney"). When the target table's key is `autoindex`, a warning above the
  preview says the column's numbers are matched as ids of rows already there.
- `autoindex` values in the CSV are kept when free: an id no existing row (or
  earlier CSV row) uses is kept, and `next_id` is raised past the largest; a
  taken or missing id gets the next free id, and the preview lists the rows
  renumbered. Ref cells in the same CSV that point at a renumbered row of the
  same table (self-references) are not remapped; the renumbered list shows the
  problem. A text or number primary key that already exists fails that row.
  New `tags` values are added to the field's options in the same save.

### 9.5 Columns from the grid

The heading's menu (`ui/column-menu.js`) is the schema editor's engine with a smaller face: each choice becomes the same
operations (`core/schema-ops.js`), made by `sdbSimpleTypeOps` and `sdbColumnName` in `core/simple-columns.js`. Rename
sets only `label`. Before a change, `sdbColumnImpact` counts the values that won't fit, the saved queries and the notes
that will break; the same count is made again inside the save, and if it differs nothing is written and the new
count is shown.

## 10. Images

- `images/resolve.js` turns a stored value into a display source: a vault link or path goes through
  `metadataCache.getFirstLinkpathDest`, then `vault.getResourcePath`; an https URL is used directly unless "Block
  images from the web" is on. A value the field type refuses isn't drawn as an image. Reasons it can't show:
  `File not found: <target>`, `File type not allowed`, `Web images are blocked in settings`, and (from the img's
  `error` event) `Couldn't load the image`.
- `<img loading="lazy" decoding="async" alt="<field label>">` gives lazy loading on all platforms; pages of 50 rows
  limit how many exist at once. The placeholder is a `span.sdb-img-missing` with the `image-off` icon and the reason
  as its tooltip and label.
- **Sizes:** the block (or saved view) key `image_size` is `small`, `medium`, `large` (CSS classes
  `sdb-img-small|medium|large`: 40, 120 and 240px high) or a height in pixels (16–1000, set inline). Unset: table
  and list `small`, cards `large`, template `medium`. It reaches the views through the shaped view
  (`shaped.imageSize`, for the view actually drawn, after the phone fallback). The file is never changed.
- Templates: `{{cover}}` is a marker the post-pass replaces with the image; `{{cover.text}}` is the stored text.
- Table image cells aren't edited in place: a tap opens the row form, whose image control has a Choose… button (a
  pick list of the vault's image files, newest first) and a live preview that names the problem.
- **Download and store** (`images/download.js`, the only file with network access) uses `requestUrl` (works on
  mobile, avoids CORS), refuses responses over 10 MB, checks the image type from the leading bytes (png, jpg, gif,
  webp; svg after any BOM, whitespace, XML declaration, comments and doctype), writes with `vault.createBinary` into
  the attachments folder (the setting, or the folder Obsidian would use for an attachment of the database file), then
  rewrites the field through `save`.
- **When:** after a row is saved through the form with "Download and store images from URLs" on. A new row's key, which
  the file name needs, only exists once it is saved, so the row is saved with the URL first and a second save rewrites
  the field. A failed download keeps the URL and shows `Couldn't store the image for <table> <pk>: <reason>`.
- **Downloaded file names (SPEC §4)** are built only from local data:
  `<attachments folder>/<db>-<table>-<pk>-<field>.<ext>`, for example
  `library-books-1-cover.jpg`. No part of the URL is used. `<ext>` comes from
  the verified image type; anything else is refused. A taken name gets a number (`-2`, `-3`…). Each part is made
  safe for a file name (characters outside letters, digits, `-` and `_` become `_`), since text primary keys can hold
  anything.
- The "Download web images" command does the same for every URL value in a database, one download at a time, in one
  save at the end, after a confirmation. A field changed while its image downloaded is left alone (the file is kept).
  It runs even with "Block images from the web" on, because it is an explicit request.

## 11. Settings, commands and hotkeys

- `settings.js` holds the settings table from SPEC §10, with `hiddenQuickEntry` (the databases whose "Add row to"
  command is hidden) and `defaultDatabase`, and checks typed values (`sdbCheckSetting`). The tab
  (`settings-tab.js`) shows a found-file count under the folder setting (mockup H) and states that comments are not
  kept and that `.bak` is a single copy. Typed values save on change (blur or Enter), not per keystroke, so a
  half-typed folder is never indexed; only the count follows the typing. The image settings follow the display ones.
- `plugin.updateSettings(patch)` saves and applies what changed against the settings last applied: a new folder
  clears the cache, re-indexes and re-renders the databases that came or went; rows per page, the date format and
  the card fallback, blocking web images and Show advanced features re-render every block and tab; the hidden list re-registers commands.
- Static commands: New database, Insert into note, Edit schema, Validate database, Insert query block, Open database
  list, Open default database, Download web images, Export table to CSV and Import CSV into table. The advanced ones
  use `checkCallback`, so the setting hides them at once (`sdbAdvancedCommand`).
- One "Add row to *name*" command per database (Decided), registered from the registry index and opening
  `default_table` or asking for a table. Obsidian has no public way to remove a command on every supported version,
  so each uses `checkCallback`: a hidden database's command leaves the palette at once, and after a rename or delete
  the old command stays until reload but only shows "No database named *name*"; new databases are added
  immediately (Decided: accepted).
- The pick list (`SdbPickModal`, `ui/picker.js`) serves the database, table and query lists. It is a plain `Modal`,
  not a `SuggestModal`, because Shift+Enter and Mod+Enter need the highlighted item, which `SuggestModal` doesn't
  expose publicly. In the database list, Enter opens the entry form, Shift+Enter opens the tab and Mod+Enter
  opens Edit schema (Decided); each row also has Open and Edit schema buttons for phones, which have no Shift key.
  The keys are listed in the footer.
- The database tab (`ui/database-view.js`) is a `FileView` registered for the `sdb` extension, so clicking a `.sdb`
  file, a link to one, the sidebar button and Open default database all land there. `sdbOpeningChoice(db,
  advanced)` picks `default_query` (advanced features only, in an ordinary `SdbBlock`), `default_table`, then the first
  table, shown in the grid, or as a list on a phone. A file outside the database folder shows a message and nothing else.
- Insert into note (`ui/insert-note.js`) writes a block (`core/insert-block.js`) into the editor the command was given,
  else the last Markdown view worked in (`sdbFollowNotes`) if it is still open for editing, else the clipboard.
- Insert query block offers the database's saved queries, then "All rows of" each table, and inserts through
  `editor.replaceSelection`, on a new line when the cursor's line has text before it.
- No default hotkeys are shipped. The sample vault's `Advanced/Commands.md` explains how to bind them.
- **Open default database** (Decided): a command plus a ribbon button (the ribbon is also how phones reach it).
  `sdbTargetDatabase()` picks the database:
  1. the active note's frontmatter, read with `app.metadataCache.getFileCache(file)?.frontmatter?.simpledb`; a
     string that, trimmed, matches a database name in the registry index is used;
  2. otherwise the "Default database" setting;
  3. otherwise the database list.
  A property (or a default) that matches no database shows "No database named *value*" and opens the database list.
  A duplicate database name shows the usual duplicate-name error. The chosen database then opens in its tab
  (`ui/database-view.js`, changed 3 Dec 2026 from its entry form), or the tab already showing it comes forward. The property name is the fixed string `simpledb`, matching the `sdb`
  naming.
- The settings tab's "Default database" is a dropdown of the databases in the registry index, plus "None". If the
  chosen file is renamed, the setting follows the rename (the hidden list too); if it is deleted or moved out of the
  folder, the setting falls back to None.

## 12. Mobile considerations

- No Node or Electron APIs (checked by `tools/check.mjs`); `requestUrl` instead of `fetch` for
  downloads; vault API for every file operation.
- One native `<input type="date">` or `<input type="datetime-local">` per date
  field: it opens a calendar and takes typing in the device's format; its value
  (`YYYY-MM-DD`, or with `T` and the time) is stored with the `T` as a space.
- A link field's box suggests vault notes (`metadataCache` file names) as you
  type and stores `[[Note]]`; unresolved links are allowed and open (creating
  the note) through `workspace.openLinkText`.
- Touch targets at least 44 px; forms full-screen; dialogs styled as bottom
  sheets on `.is-mobile` (mockup J).
- Card fallback for wide tables; horizontal scroll inside the block otherwise.
- Pagination and lazy images keep 500-row tables light. Parsing a 500-row file
  is a few milliseconds; the registry caches it so typing in a note doesn't
  re-parse.
- Manual test pass on iOS and Android before each release (§13).
- Keyboard and screen readers (SPEC §9, added in M11): `src/ui/a11y.js` holds
  `sdbActivatable` (tabindex 0, Enter or Space on the element itself acts as a
  click; `role="button"` only where the element has no meaning of its own) and
  `sdbNextId`. The ref picker and link suggestions are listboxes driven from
  their text box (`aria-activedescendant`), so focus stays in the box. The row
  form ties labels to inputs and errors to fields (`for`, `aria-describedby`,
  `aria-invalid`); error lines are `role="alert"`.
- Focus survives a redraw: focusable parts carry `data-sdb-focus` (`th:<key>`,
  `cell:<pk>:<col>`, `row:<pk>`, `page:next`…); the block notes the focused key
  before swapping in a new render and focuses the same key after
  (`sdbFocusKey`, `sdbRestoreFocus`). An inline editor hands focus back to its cell.
- Open link suggestions push a keymap `Scope` that takes Escape, so Obsidian's
  modal Escape closes the list, not the form; controls have `dispose()`, which
  the row form and inline editor call to pop it.
- Touch sizes and focus rings live in `src/styles-touch.css`.
- `minAppVersion` is 1.5.7, for `fileManager.getAvailablePathForAttachment`;
  `test/build.test.mjs` lists the newer APIs used and their versions.

## 13. Testing approach

| Layer | How | Examples |
|---|---|---|
| Field types | Unit tests per type | coerce, validate, compare, CSV round trip, type conversion table |
| Parse and validate | Fixture files in `test/fixtures/` with expected problem lists (severity, line, col) | bad indentation, unknown type, dangling ref, over-limit file |
| Serializer | Golden files; round trip `parse → serialize → parse` must equal; serialize twice must be byte-identical | quoting of `"007"`, dates, unknown keys kept |
| Query engine | Table-driven tests: SQL + fixture db → expected rows; error tests check message and column | many-to-one and one-to-many joins, LEFT JOIN nulls, the 10,000-row guard, column naming and clashes, LIKE escapes, null ordering, params, COUNT(*) |
| Template engine | Input/output pairs | escaping, nested `#if` with `false`/`0`/`[]`, per-type rendering, link grammar and markers, before/after/empty, `{{edit}}` markers |
| Mutations | Unit tests on `planDelete`, `next_id`, unique, schema diff impact | restrict blockers, self-references, id repair, field and table rename updates |
| CSV | Quotes, commas, newlines in cells, BOM, `;` lists, preview counts | export then import into empty tables keeps ids and refs; taken ids renumbered; resolved-ref preview |
| Save pipeline and note writes | Vault stand-in in `test/load.mjs` | conflict detection, `.bak` written first, queued saves, read-only refusal, view switcher refusing a changed note |
| Sample vault | `test/samples.test.mjs` loads every database in `sample vault/Databases/`, expects no problems (except `broken.yaml`, which must give its expected list), runs every saved query and every `sdb` block in the example notes, and checks every field type appears at least once | runs with the unit tests |
| Generated notes | A test checks `sample vault/Guide/` matches what `tools/vault-docs.mjs` would write | as in Threat Modelling |
| UI | Manual checklist in `docs/manual-tests.md`, run on desktop and one phone per release, using the sample vault | inline edit, form, schema apply, mobile fallback |

`tools/check.mjs` (run after the build) checks what a test can't, following
Threat Modelling's:

- the built `main.js` has no `eval`, `new Function`, shell or file-system
  access, system notifications or HTML strings (`innerHTML` and friends);
- network use (`requestUrl`) appears only in `src/images/download.js`;
- vault writes (`vault.modify`, `create`, `createBinary`, `process`,
  `adapter.write`, `fileManager`) appear only in `save-pipeline.js`,
  `note-write.js`, `csv-files.js`, `images/download.js` and the New database
  command;
- every `src` file is listed in `tools/files.json`, and file sizes are within
  the target and cap (except `src/vendor/`).

The release workflow runs the build, `node --test` and `tools/check.mjs`.

## 14. Sample vault, Chinook, setup and release

### 14.1 Sample vault (following Threat Modelling)

- The folder is `sample vault/` (with a space). Open it in Obsidian as a vault
  and the plugin is already there and enabled.
- `node tools/build.mjs` copies `main.js`, `styles.css` and `manifest.json` into
  `sample vault/.obsidian/plugins/simple-db/`. Those three files are
  **committed** (changed 1 December 2026), so anyone who clones the repo can open
  the sample vault and use the plugin without Node or a build. Every commit that
  changes `src/` also commits the rebuilt copy (`git status` shows it after a
  build). No `data.json` is committed: the default settings, with the database
  folder `Databases/`, are what the sample vault needs.
- `.gitignore` also leaves out Obsidian's own per-user files in the vault
  (`workspace*.json`, `app.json`, `appearance.json`, `core-plugins*.json`,
  `graph.json`, `.trash/`), plus files made while trying the plugin: `*.bak`
  next to the sample databases and CSV exports.
- The build also runs `tools/vault-docs.mjs`, which copies `README.md` and the
  user docs into `sample vault/Guide/` as notes, with links fixed for
  Obsidian. They are generated: never edit them there.
- `Welcome.md` leads to three simple notes and the guide; `Advanced/Start here.md`
  says what each other database and note shows, and which hotkeys to bind.
- Hand-made databases from SPEC §12 cover every field type; `Advanced/` has
  one note per feature so each can be read on its own.

### 14.2 Chinook conversion (tools/chinook)

- **Source:** `ChinookData.json` from release `v1.4.5` of the
  `lerocha/chinook-database` GitHub repository, checked by SHA-256. It is
  downloaded into `tools/chinook/source/` (git-ignored); the converted YAML is
  committed.
- **Reader:** `JSON.parse` (changed 2 December 2026 from `sql.js` over the SQLite
  file: the release ships every table as JSON, so nothing is installed). The
  YAML is written with the plugin's own serializer.
- **Trimming:** artists ordered by id, skipping artists with no tracks; keep an
  artist while the running track count stays under 500, up to 25 artists. Albums and tracks follow those
  artists. Genres keep all 25. Invoices keep all 412. The script prints the final
  counts and fails if they differ from SPEC §12.
- **Mapping:** declared in `mapping.mjs`, one entry per output field (source
  column, target name in snake_case, type, options). Notable rules:
  - Employees: 15 columns minus Fax = 14 fields; `title` becomes a `choice` from
    the distinct values; `reports_to` is a self `ref`; dates trimmed to
    `YYYY-MM-DD`.
  - Customers: `support_rep_id` is a `ref` to employees; `country` is `tags`
    with the distinct countries as starting options (holding one value);
    email, phone and postcode get patterns. Chinook phone numbers are in many
    national formats, so the phone pattern is a permissive custom one; the
    script validates every value against the patterns and fails on any miss.
  - Invoices: `customer_id` ref, `invoice_date` as `date`, `total` as `float`
    with 2 decimals. Billing address columns kept.
  - Tracks: `album_id` and `genre_id` refs; `media_type` as `choice` from the
    MediaType names; `milliseconds` and `bytes` as `number`; `unit_price` as
    `float`; `playlists` as `tags` built from PlaylistTrack.
- **Output:** written through the plugin's own `src/core/serialize.js` (loaded
  the same way as the tests load it), then parsed and validated with
  `src/core/validate.js`, so the sample files are exactly what the plugin would
  write and are guaranteed valid. `LICENSE-chinook.md` is copied from the
  source repository.

### 14.3 Setup and release tools

Adapted from Threat Modelling's `tools/`, reading the plugin's name, id and
manifest path from `tools/files.json` and the manifest, so they aren't tied to
one repo. Threat Modelling's web-app, Pele and diagram tools
(`build-web.mjs`, `web-check.mjs`, `doc-images.mjs`, `dom-check.mjs`,
`render-check.mjs`) have no counterpart here and are left out.

- **`tools/setup-repo.sh [--dry-run] [--yes] [--name] [--owner] [--private] [--topic]`**,
  run once and safe to rerun: `git init -b main` and a first commit (or adopt
  an existing GitHub repo's history without overwriting local files), set
  `origin` and create the public GitHub repo with `gh` if it's missing, set
  the description from the manifest and the topics `obsidian`,
  `obsidian-plugin` plus extras (`yaml`, `database`), and check the release
  workflow is there.
- **`tools/release.sh [X.Y.Z] [--dry-run] [--yes] [--no-push]`**: needs
  `docs/release-notes/X.Y.Z.md` and a clean tree; runs the unit tests, build and
  `tools/check.mjs`; sets the version in `src/manifest.json` and `versions.json`
  and commits "Release X.Y.Z"; regenerates `MAP.md`; fast-forwards `main`,
  tags `X.Y.Z` (no "v"), pushes, waits for GitHub Actions to draft the release,
  then publishes it with `gh` (or says where to click). Safe to rerun after a
  stop. It also commits the sample vault's rebuilt plugin, so the vault matches
  the release.
- **`.github/workflows/release.yml`**: on a tag push, checks the tag matches the
  manifest version, builds, runs `node --test` and `tools/check.mjs`, attests
  `main.js`, `manifest.json` and `styles.css`, and drafts the release with
  them and the release notes. A ready-to-open sample vault could be added
  later as a fourth release file, `sample-vault.zip`, if wanted.
- **`CLAUDE.md`**, **`MAP.md`** and **`docs/status.md`**, kept up to date the same
  way as in Threat Modelling. Commits carry no Claude attribution lines.

## 15. Build milestones

Each milestone ends with tests passing and something usable in the sample vault.

| # | Milestone | Delivers |
|---|---|---|
| M0 | Scaffold and tools | `tools/` (files.json, build, check, map, vault-docs, vendor-yaml, setup-repo, release), release workflow, CLAUDE.md, docs/status.md, `.gitignore`, empty sample vault with the plugin enabled; run `setup-repo.sh` |
| M1 | Core model | Field types, parse with positions, validate, deterministic serialize, golden tests; `library.yaml` in the sample vault |
| M2 | Registry and saving | Folder index, cache, vault events, save pipeline with `.bak` and conflict check, duplicate-name rule |
| M3 | Query engine | Lexer, parser, binder, executor, `COUNT(*)`, error messages with columns |
| M4 | Read-only views | `sdb` block, table/list/cards/template views, before/after, layouts, error box, pagination, mobile fallback, view switcher writing back to the note |
| M5 | Editing | Field controls, row form, "New…" from the ref picker, inline edit, tags growth, delete with restrict, Validate panel |
| M6 | Schema editor | Staged ops, impact report, apply, rename with saved-query update, new database and new table |
| M7 | Commands and settings | Settings tab, all commands, database picker, per-database quick entry, default database command and ribbon button with `simpledb` override, Insert query block |
| M8 | Images | Resolve, lazy load, placeholders, sizes, download and store, Download web images, Block web images |
| M9 | CSV | Export table and block result, import with preview |
| M10 | Sample content | All hand-made databases and example notes, `Welcome.md`, Chinook conversion script and output, sample tests |
| M11 | Mobile and release | Accessibility pass, README, release notes (code done; the release itself moved to M14) |
| M12 | Simple path: groundwork | Show advanced features, ids hidden, the new form, Undo, templates and New database (SPEC §14.1, 14.2, 14.6, 14.7) |
| M13 | Simple path: grid and notes | The grid, the database tab, the column menu, Insert into note, the ⋯ menu on blocks (SPEC §14.3 to 14.5, 14.8) |
| M14 | Simple path: samples and release | Sample vault and guide, the twelve checks on desktop and phone, first release 0.1.0 |

M12 to M14 follow `docs/superpowers/plans/2027-01-01-simple-path.md`. Where they change something described in
sections 8 to 14 of this file, the plan wins until the code lands, and the task that lands it updates the section.

M10's hand-made databases grow alongside M1 to M9 (each milestone adds the
sample that shows its feature); M10 is where they are finished and Chinook is
added.

## 16. Design decisions

Kevin settled these on 1 December 2026. They are already reflected above.

| # | Question | Decision |
|---|---|---|
| 1 | Keep YAML comments when saving? | No. The file is regenerated in a fixed layout, so comments are lost (§6.2) |
| 2 | Row layout in the file | One row per line as a flow mapping (§6.2) |
| 3 | Built plugin in the sample vault | The build copies it in, and it is committed so the vault works without a build (§14.1; changed 1 Dec 2026 from git-ignored) |
| 4 | Per-database commands that can't be removed until reload | Accepted (§11) |
| 5 | Name and id | Simple DB, `simple-db` (check for a clash in the community list before release) |
| 6 | Second key in the database list | Shift+Enter opens the tab (changed 1 Jan 2027, SPEC §10) |
| 7 | Quick entry commands | One per database, using `default_table` (§11) |
| 8 | "New author…" in the ref picker | Yes, one level deep (§9.1) |
| 9 | View switcher | Writes `view:` back into the code block (§8.3) |
| 10 | Remaining spec questions | number and float stay separate; `version` key required; `COUNT(*)` in v1; `.yml` accepted; autoindex counts toward 15; `link` and `multichoice` accepted; two joins, no dot shortcut; renames offer to update saved queries |
| 11 | Default database | A setting, a command and a ribbon button; the note's `simpledb` property overrides it (§11) |
| 12 | Setup and release tools | Adapted from Threat Modelling's `tools/` (§14.3) |
| 13 | Code stack | Plain JavaScript, no bundler, with the `yaml` library vendored as `src/vendor/yaml.js` (§2) |
| 14 | Simple path (1 Jan 2027) | Grid, phone form, templates and hidden advanced features, before 0.1.0 (SPEC §14) |
