> [!info] Copied from `README.md` in the plugin's repository when the plugin is built. Edit that file, not this note.

# Simple DB

An Obsidian plugin that keeps a small relational database in one human-readable YAML file in your vault: its tables,
fields, rows and saved queries together. You enter and edit rows with forms, run SQL-like queries in `sdb` code
blocks, and show the results as a table, a list, cards or your own Markdown template. It works the same on desktop
and mobile, and it is local: nothing leaves your vault, apart from images you choose to show from the web.

> [!NOTE]
> **0.1.0:** first release. See [the release notes](https://github.com/27escape/simple-database-obsidian/blob/main/docs/release-notes/0.1.0.md).

## Install

Simple DB isn't in Obsidian's community plugin list yet. Until it is, you have two ways to install it:

- **With BRAT:** install the *BRAT* plugin, choose *Add beta plugin*, and give it `27escape/simple-database-obsidian`.
- **By hand:** download `main.js`, `manifest.json` and `styles.css` from the
  [latest release](https://github.com/27escape/simple-database-obsidian/releases/latest) into
  `<your vault>/.obsidian/plugins/simple-db/`, then turn on *Simple DB* in Settings → Community plugins.

It needs Obsidian 1.5.7 or later.

To try it first, clone the repository and open the `sample vault` folder as a vault. The plugin is already installed
and turned on there, and the *Welcome* note walks you through example databases, from a small library to the Chinook
music store.

## A database

A database is one `.sdb` file in the database folder (`Databases/` unless you change it). The quickest way to make
one is the **New database** command, which opens the schema editor so you can add tables and fields without writing
YAML. The file it writes reads like this:

```yaml
version: 1
tables:
  authors:
    next_id: 2
    fields:
      id: { type: autoindex }
      name: { type: text, required: true }
    rows:
      - { id: 1, name: Ursula K. Le Guin }
  books:
    next_id: 2
    fields:
      id: { type: autoindex }
      title: { type: text, required: true }
      author_id: { type: ref, table: authors, display: name }
      status: { type: choice, options: [unread, reading, read] }
    rows:
      - { id: 1, title: A Wizard of Earthsea, author_id: 1, status: read }
queries:
  unread_books:
    sql: SELECT title FROM books WHERE status = 'unread'
    view: list
```

The full file format is in [[Specification]].

A `.sdb` file is plain YAML text. The `.sdb` ending is only there so Obsidian lists database files in its file
explorer and opens them in Simple DB: click one and it opens on its `default_query`, else its first saved query, else
a table. To edit a file as text, use any text editor; for YAML colours in VS Code, add
`"files.associations": { "*.sdb": "yaml" }` to its settings.

- **Field types:** `text` (with optional patterns, such as an email address or a UK postcode), `number`, `float`,
  `boolean`, `choice`, `multichoice`, `tags` (a list that grows as you type new values), `date`, `datetime`,
  `link` (a `[[note]]`), `image` (a vault image or a web address), `ref` (a row in another table of the same file)
  and `autoindex`.
- **Limits:** up to 15 fields and 500 rows per table, so every form and table works on a phone.
- **References:** a `ref` field stores the other row's key and shows its `display` field. Deleting a row that other
  rows refer to is refused, with the rows listed.

## Queries in notes

An `sdb` code block runs a query and shows the result where the block is:

````markdown
```sdb
db: library
sql: >
  SELECT b.title, a.name AS author, b.status
  FROM books AS b JOIN authors AS a ON b.author_id = a.id
  ORDER BY b.title
view: table
```
````

- **Queries:** `SELECT` with `JOIN` and `LEFT JOIN`, `WHERE` (with `AND`, `OR`, `NOT`, `LIKE`, `CONTAINS`, `IN`,
  `BETWEEN`, `IS NULL`, and `today` and `now` for dates), `ORDER BY`, `LIMIT`, `OFFSET`, and the aggregates `COUNT(*)`, `SUM`, `AVG`, `MIN` and `MAX` (one result row, no
  `GROUP BY`). Name a saved
  query with `query:` instead of `sql:`, and give `:name` parameters values under `params:`.
- **Views:** `table`, `list`, `cards` and `template`, chosen with `view:` or the switcher above the block, which
  writes your choice back into the block. A template is Markdown with `{{field}}`, `{{#if field}}…{{/if}}` and an
  `{{edit}}` button, inline or from a note (`template_file:`).
- **Editing in place:** tap a cell to change it, tick a checkbox, open a row's form from the `⋯` menu, or use
  *Add row*. Set `editable: false` to show a block read-only.
- **On a phone,** a table with more than 5 columns shows as cards (turn that off with `mobile_fallback: false`), and
  long results come in pages.

## Forms and the schema editor

- **The row form** is built from the table's fields: a calendar for dates, a searchable list for references (with
  *New author…* to add one on the spot), suggestions from your notes for links, and *Save and add another* for
  entering several rows. It checks values as you type and won't save until they're valid.
- **The schema editor** (the *Edit schema* button on a block, or the command) adds, removes, renames, retypes and
  reorders fields and tables. Before anything is saved it shows what each change affects: rows that will lose data or
  fail a check, references that will break, and notes whose blocks name something you renamed. Renames can also
  update the file's saved queries and views.

## Commands

None has a hotkey: bind the ones you use in Settings → Hotkeys. On a phone they're in the command palette and can be
pinned to the toolbar.

| Command | What it does |
|---|---|
| Open database list | Pick a database: Enter adds a row, Shift+Enter browses a table, Ctrl/Cmd+Enter edits the schema |
| Add row to *name* | One per database: opens its form at once (its `default_table`, or asks which table) |
| Open default database | The default database in a tab, or the database a note names in a `simpledb` property. Also a sidebar button |
| New database, Edit schema | Make a database, or change one |
| Browse table | A whole table in a tab of its own |
| Validate database | Every problem in a file, with its line |
| Insert query block | An `sdb` block for a saved query or a table, at the cursor |
| Export table to CSV, Import CSV into table | CSV out, and in with a preview of what will happen first |
| Download web images | Store a database's web images in the vault |

## Settings

The database folder; rows per page (50); the column count above which tables show as cards on a phone (5); the date
format; keeping a `.bak` and warning when the file changed on disk (both on); the three image settings (download
and store web images, where to store them, and blocking web images altogether); the default database; and which
databases get an *Add row to* command.

## Keeping your data safe

- Every save checks the change, re-reads the file to make sure nothing else changed it (sync from another device,
  say), keeps the previous file as `<name>.sdb.bak`, and writes once through Obsidian. If the file changed, you
  choose *Reload* or *Overwrite*.
- A file with broken YAML or a broken schema is never written to: its blocks say what's wrong and where, and
  *Validate database* lists every problem. A bad value in one row is only a warning; the rest stays editable.
- The `.bak` is one copy, not a history: your vault backup or sync history is the real safety net.

## Keyboard, screen readers and touch

Everything you can tap, you can reach with Tab: sort headers, cells, list rows, cards and links. Enter or Space acts
as a tap. In a reference or link box, Up and Down move through the suggestions and Enter picks one. Form fields are
labelled for screen readers, and errors are read with their field. On phones and tablets every button is at least
44 pixels.

## Known limits

- Comments in a database file aren't kept: the file is rewritten in a fixed layout on every save.
- Renaming or moving an image file doesn't update links to it in database files (Obsidian only updates notes), so the
  image shows a placeholder until you choose it again in the form.
- Only the row form downloads web images when *Download and store* is on. After an inline edit or a CSV import, run
  *Download web images*.
- No references between database files, and no `GROUP BY` or arithmetic such as `price * qty`.

## Privacy

Simple DB makes no network requests of its own. Images given as web addresses are shown by Obsidian from the web
(turn on *Block images from the web* to stop that), and *Download and store* fetches them once to save them in your
vault. It writes only your database files (and their `.bak`), CSV files you export, images you store, and a note's
`sdb` block when you switch its view.

## For developers

Plain JavaScript with no dependencies to install and no bundler (Node 20 or later).

- `node tools/build.mjs` builds `dist/simple-db/` and copies the build into the sample vault.
- `node --test test/*.test.mjs` runs the tests; `node tools/check.mjs` checks the build's rules.
- `tools/setup-repo.sh` sets up git and GitHub once; `tools/release.sh X.Y.Z` makes a release.
- [[Specification]] says what it does, [DESIGN.md](https://github.com/27escape/simple-database-obsidian/blob/main/DESIGN.md) how it is built, and [CLAUDE.md](https://github.com/27escape/simple-database-obsidian/blob/main/CLAUDE.md) the
  layout and the rules.

## Licence

MIT, see [LICENSE](https://github.com/27escape/simple-database-obsidian/blob/main/LICENSE).
