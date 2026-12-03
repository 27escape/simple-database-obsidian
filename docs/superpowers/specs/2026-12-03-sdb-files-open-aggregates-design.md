# `.sdb` files, opening a database, and aggregates: design

Agreed with Kevin on 3 December 2026, after the first manual testing on Windows.

## Why

- Clicking the sidebar button opens an entry form. When testing, Kevin wanted to *see* the database first: its
  default or first saved query, or the table, ready to view and edit.
- Database files don't show in Obsidian's file explorer (`.yaml` is not a file type Obsidian knows). Kevin wants to
  see them there and click one to open it the same way.
- The query language has only `COUNT(*)`. Dashboards want totals, averages and extremes.

## Goals

1. Databases are `<name>.sdb` files (YAML inside), listed in the file explorer, opening in Simple DB.
2. One way to "open a database" (sidebar button, the Open default database command, clicking a `.sdb` file): a full
   tab showing its default query, first saved query, or a table.
3. `SUM`, `AVG`, `MIN`, `MAX` alongside `COUNT(*)`, returning one row.

## Non-goals

- `GROUP BY`, `COUNT(field)`, `DISTINCT`, arithmetic, functions.
- Reading `.yaml` / `.yml` databases (nothing is released, so no migration or fallback).
- Editing the raw YAML inside Obsidian.

## Approaches considered (file association)

| Option | Trade-off | Picked |
|---|---|---|
| A. `<name>.sdb`, register the `sdb` extension | Shows in the explorer and opens on click; other editors need telling it is YAML | **Yes** |
| B. Keep `.yaml`, register `yaml`/`yml` | Grabs every YAML file in the vault; fails if another plugin registered `yaml` | No |
| C. Keep `.yaml`, add a Simple DB side panel | No rename, but files still missing from the explorer | No |

`<name>.sdb.yaml` was Kevin's first idea, but Obsidian takes the extension after the last dot, so that file is
`yaml` to Obsidian and can't be claimed on its own.

## Design

### 1. `.sdb` files

- A database is a `.sdb` file in the database folder or below it. The name without `.sdb` is the database name.
  `.yaml` and `.yml` are no longer databases.
- The plugin registers the `sdb` extension with a view type (`sdb-database`), so the explorer lists the files and
  opening one (click, link, quick switcher) opens that view in the tab.
- A `.sdb` file outside the database folder opens to a message: "library.sdb is outside the database folder
  (Databases/), so Simple DB doesn't read it." No data shown. (Claude's call.)
- Backup: `library.sdb.bak`. New database writes `<name>.sdb`. Duplicate-name rule: two `.sdb` files with the same name
  anywhere under the folder.
- The settings count, the registry filter, New database, error messages, the Chinook converter, the sample vault
  files, tests and docs all move to `.sdb`.
- Welcome note and README: the files are plain YAML; to get highlighting in VS Code, add
  `"files.associations": { "*.sdb": "yaml" }`.

### 2. Opening a database

What shows, first match wins (Claude's call):

1. `default_query`, a new optional top-level key naming a saved query.
2. The first saved query in file order that needs no `:parameters`.
3. Browse of `default_table`.
4. Browse of the first table.
5. No tables: a message with an Edit schema button.

- A `default_query` naming a missing query, or one with parameters, is a load warning (kind `query`) and is skipped.
  Renaming or removing a saved query isn't in the schema editor, so nothing else follows it.
- The tab hosts an ordinary `SdbBlock` (as Browse table does): editing, sorting, pages, Add row, view switcher (not
  written anywhere). The tab title is the query or table name and the database name.
- The sidebar button and "Open default database" (same command id) open the default database this way, honouring
  the note's `simpledb` property, else the database list. Picking from the database list still opens the entry form
  (Enter), Browse (Shift+Enter) or Edit schema (Ctrl/Cmd+Enter). "Add row to *name*" is unchanged.
- The `.sdb` file view and the sidebar view are the same view, so its state is the file path.

### 3. Aggregates

- `SELECT` may list one or more of `COUNT(*)`, `SUM(f)`, `AVG(f)`, `MIN(f)`, `MAX(f)`, each with optional `AS`.
  `f` may be `alias.field` after a join. Joins and `WHERE` work as usual; the result is one row.
- Mixing an aggregate with plain fields is an error ("Aggregates can't be mixed with plain fields; v1 has no GROUP
  BY"). `ORDER BY` next to aggregates is an error. `LIMIT`/`OFFSET` are allowed and act on the one result row, as for
  `COUNT(*)` today.
- Types: `SUM` and `AVG` take `number` and `float`; `MIN` and `MAX` also take `date` and `datetime`. Anything else is
  an error naming the field and its type.
- Empty values are skipped. With no values, `SUM` is 0 and `AVG`, `MIN`, `MAX` are empty.
- Result column names: the alias, else `sum_<field>`, `avg_<field>`, `min_<field>`, `max_<field>` (and `count` as
  today). Two columns with the same name is the existing clash error.
- Result types: `SUM` of `number` is a number, otherwise a float; `AVG` is a float; `MIN`/`MAX` keep the field's type,
  so dates display in the date format. Aggregate results are read-only cells.

## Left to the builder

- Exact message wording in the style of the existing errors.
- Whether the database view subclasses or replaces `SdbBrowseView`; Browse table stays available as a command.
- Where the aggregate code lives (new file if `query/` files would pass 400 lines).
