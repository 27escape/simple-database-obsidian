> [!info] Copied from `docs/advanced.md` in the plugin's repository when the plugin is built. Edit that file, not this note.

# Advanced features

The features behind **Show advanced features** in Simple DB's settings, and the details of the database file. You don't
need any of this to keep a database: see [[Guide|the guide]] for that. Advanced features are experimental in 0.1.0.

Turning the setting on or off changes only what is offered. Files and notes that already use these features work either
way. The setting adds:

- *Edit schema*: several tables in one database, links between them, every field type and every rule;
- the *Template* view button on blocks that have no template yet;
- commands: *Edit schema*, *Insert query block*, *Open default database*, *Add row to …* and *Download web images*;
- more settings, and more keys in the database list.

## A database

A database is one `.sdb` file in the database folder (`Databases/` unless you change it). Here is one with
two tables, the second referring to the first:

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

The full file format is in [SPEC.md](https://github.com/27escape/simple-database-obsidian/blob/main/SPEC.md).

A `.sdb` file is plain YAML text. The `.sdb` ending is only there so Obsidian lists database files in its file
explorer and opens them in Simple DB: click one and it opens on the grid, showing its `default_table`, else its first
table. With advanced features on, a file with a `default_query` opens on that instead, with an *All rows* button. To edit a file as text, use any text editor; for YAML colours in VS Code, add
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
  `BETWEEN`, `IS NULL`, and `today` and `now` for dates), `ORDER BY`, `LIMIT`, `OFFSET`, and the aggregates
  `COUNT(*)`, `SUM`, `AVG`, `MIN` and `MAX` (one result row, no `GROUP BY`). Name a saved query with
  `query:` instead of `sql:`, and give `:name` parameters values under `params:`.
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
- **The schema editor** (*Edit schema* in the `⋯` menu of a block or a database's tab, or the command) adds, removes, renames, retypes and
  reorders fields and tables. Before anything is saved it shows what each change affects: rows that will lose data or
  fail a check, references that will break, and notes whose blocks name something you renamed. Renames can also
  update the file's saved queries and views.

## Commands

None has a hotkey: bind the ones you use in Settings → Hotkeys. On a phone they're in the command palette and can be
pinned to the toolbar. Those marked * need advanced features on.

| Command | What it does |
|---|---|
| New database | Make a database from a template, blank, or from a CSV file |
| Insert into note | A table, list or cards at the cursor, with a filter and an order |
| Open database list | Pick a database: Enter opens it. With advanced features on, Enter adds a row, Shift+Enter opens it, and Ctrl/Cmd+Enter edits the schema |
| Validate database | Every problem in a file, with its line |
| Export table to CSV, Import CSV into table | CSV out, and in with a preview of what will happen first |
| Edit schema * | Change a database's tables and fields |
| Insert query block * | An `sdb` block for a saved query or a table, at the cursor |
| Add row to *name* * | One per database: opens its form at once (its `default_table`, or asks which table) |
| Open default database * | The default database in a tab, or the database a note names in a `simpledb` property. The sidebar button does this too |
| Download web images * | Store a database's web images in the vault |

## Settings

Always shown: the database folder, the date format, blocking web images, and *Show advanced features* itself. With it
on: rows per page (50); the column count above which tables show as cards on a phone (5); storing web images, and
where; the default database; and which databases get an *Add row to* command.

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

