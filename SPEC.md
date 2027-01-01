# Simple DB for Obsidian: Specification

> The plugin is named **Simple DB** (id `simple-db`). This file is the spec
> agreed in the project spec doc (revision 61, 1 December 2026), converted to
> Markdown for the repository, plus Kevin's decisions of 1 December 2026 on the
> open questions (section 13). UI mockups: https://claude.ai/artifact/2RdaKYGGfi486uARmf1eQe
>
> **How to read it.** Items marked **Decided** are Kevin's fixed decisions. Every
> item that was marked Proposed was accepted on 1 December 2026, with the one
> exception noted in section 5 (`on_delete`), and is now marked Decided. This
> file replaces the doc as the source of truth, and changes go through pull
> requests.
>
> **Start with section 14.** On 1 January 2027 Kevin agreed a simpler way to use
> Simple DB, to be built before 0.1.0. Section 14 describes it, and wins where an
> earlier section differs. Sections 3 to 9 describe the full engine, most of whose
> controls are hidden until **Show advanced features** is on. In section 14,
> **Proposed** marks a detail Kevin hasn't confirmed yet.

## 1. Overview

The plugin stores a small relational database, schema and data together, in one
human-readable YAML file inside the vault. It works the same on desktop and
mobile, and lets people define tables, enter and edit rows, run simple SQL-like
queries and show results in notes.

**Goals**

- Someone who has never used a database can pick a template, fill it in and show it in a note, without reading a guide (section 14).
- Simple enough to read and fix by hand in any text editor.
- Usable on a phone screen, which drives the 15-field limit.
- Data lives in the vault, so it syncs and backs up like any note.

**Non-goals for version 1**

- Links between database files.
- Full SQL, large datasets, or concurrent multi-user editing.
- A SQLite backend. That may come later as a separate, less simple version.

## 2. Requirements and limits

| # | Requirement | Status |
|---|---|---|
| R1 | Runs on Obsidian desktop and mobile (no Node-only or desktop-only APIs) | Decided |
| R2 | One YAML file holds one database: its schema, data and saved queries | Decided |
| R3 | No references between database files | Decided |
| R4 | A file can hold several tables, and tables in the same file can reference each other with foreign keys | Decided |
| R5 | At most 15 fields per table, counting the autoindex field | Decided |
| R6 | At most 500 rows per table | Decided |
| R7 | Rows can be edited from rendered views, not only from the data entry form | Decided |
| R8 | Broken YAML is validated and reported, and the file is never overwritten while broken | Decided |
| R9 | Fields can be added or removed on tables that hold data, with a warning that it may break things | Decided |
| R10 | Deleted rows are gone for good (no soft delete or trash), except that Undo is offered until Obsidian closes (section 14.7) | Decided, changed 1 Jan 2027 |
| R11 | Settings include the folder where database files live | Decided |
| R12 | A `version` key at the top of each file for future migrations | Decided |
| R13 | One `.bak` copy of the file is written before every save, always | Decided, changed 1 Jan 2027 |
| R14 | The simple path (section 14) needs no SQL, no YAML and none of the words schema, field, autoindex, ref, float, boolean or query | Decided |

Limits are checked on every write. Adding a 501st row or a 16th field is refused
with a clear message. A hand-edited file that exceeds a limit still opens and
stays editable, but shows a warning and blocks adding more rows or fields until
it is back within the limit (**Decided**).

## 3. File format

Each database is one `.sdb` file in the database folder (Decided; changed 3 Dec 2026
from `.yaml` and `.yml`). The file is plain YAML; the `.sdb` extension lets Simple DB
claim it, so database files show in Obsidian's file explorer and open in Simple DB
when clicked (see Opening a database, section 10). Obsidian takes the extension after
the last dot, so `library.sdb.yaml` would not work. The file name, without
extension, is the database name used in code blocks: `library.sdb` is `library`.
Other editors can be told the file is YAML, for example in VS Code with
`"files.associations": { "*.sdb": "yaml" }`.

Database names must be unique across the folder and its subfolders (**Decided**).
If two files share a name, for example `Books/library.sdb` and
`Work/library.sdb`, both show a warning in the database list, and code blocks
naming that database show an error until one file is renamed.

### Top-level keys

| Key | Required | Holds |
|---|---|---|
| `version` | Yes | Format version, an integer, starting at 1 (Decided) |
| `tables` | Yes | A map of table name to `fields` (the schema) and `rows` (the data) |
| `queries` | No | A map of saved query name to query text and default view |
| `views` | No | A map of saved view name to view settings, see Views |
| `default_table` | No | The table that "Add row to *name*" opens; kept in the file so it survives a rename (Decided) |
| `default_query` | No | The saved query shown when the database is opened (Decided, 3 Dec 2026). A name that matches no saved query, or a query with `:parameters`, is a warning and is skipped |

### Rules for the file

- Table and field names use letters, digits and underscores, start with a letter, and are case-sensitive.
- Each table's schema sits next to its data, so a person editing by hand sees both together.
- Rows are a YAML list of maps. A key missing from a row means the value is empty (null).
- Keys in a row that are not fields in the schema are reported as warnings and kept untouched on save.
- The plugin writes fields in schema order and rows in primary key order, so diffs in sync or git stay small. Number and autoindex keys sort numerically; text keys sort by plain Unicode code point, never by locale, so every device writes the same order (Decided).
- Each row is written on one line as a YAML flow mapping, `- { id: 1, title: ... }`, so an edit changes one line (Decided).
- Comments in the file are not preserved when the plugin saves: the plugin rewrites the whole file in a fixed layout (Decided). The settings page says so.

### Table keys (Decided)

| Key | Required | Holds |
|---|---|---|
| `fields` | Yes | Map of field name to field definition, at most 15 including the autoindex field |
| `rows` | Yes | List of rows, at most 500; may be empty |
| `primary_key` | Only without an autoindex field | Name of a unique, required text or number field |
| `next_id` | Only with an autoindex field | Next id to hand out; written by the plugin |
| `label` | No | Name shown in pickers and forms |

Skeleton (the full example is in section 11):

```yaml
version: 1
tables:
  authors:
    fields: { ... }
    rows: [ ... ]
  books:
    fields: { ... }
    rows: [ ... ]
queries: { ... }
```

## 4. Field types

| Type | Stored in YAML as | Options | Status |
|---|---|---|---|
| `text` | string | `max_length`, `patterns`, `ignore_case`, `message`, `multiline` (Proposed, section 14.6) | Decided |
| `boolean` | `true` / `false` | none | Decided |
| `autoindex` | integer | none; one per table, read-only | Decided |
| `choice` (fixed list) | string | `options`: list of allowed values | Decided |
| `tags` (user-extendable list) | list of strings (Decided) | `options`: starting values; new entries are appended to `options` | Decided |
| `number` | integer | `min`, `max` | Decided |
| `float` | number | `min`, `max`, `decimals` | Decided |
| `ref` (foreign key) | the referenced row's primary key | `table`, `on_delete`, `display` | Decided (see section 5) |
| `date` | `YYYY-MM-DD` string | `min`, `max` | Decided |
| `datetime` | `YYYY-MM-DD HH:MM[:SS]` string, 24-hour | none | Decided |
| `link` | a `[[wikilink]]` string to a note | none | Decided |
| `multichoice` | list of strings | `options` | Decided |
| `image` | string: a vault link or an https URL | none; see Images | Decided |

**`number` and `float` stay separate types (Decided).** `number` holds whole
numbers and `float` holds decimals.

### Common options on every field (Decided)

- `label`: the name shown in forms and views; defaults to the field name.
- `required`: `true` means the field can't be left empty. Default `false`.
- `default`: the value a new row starts with. `today` and `now` are allowed for date types.
- `unique`: no two rows may share a value. Empty values never clash, so any number of rows may leave a unique field empty, as in SQL. Default `false`.

### Auto index rules

- At most one `autoindex` field per table. If a table has one, it is the primary key.
- New rows get the highest id ever used plus one. The table stores that counter as `next_id`, so ids of deleted rows are never reused, even after the last row is deleted.
- The id is given when the row is saved, as the next free one. Forms don't show it, so nothing is said about it (changed 1 Jan 2027, section 14.3).
- A table with no autoindex field must name a `primary_key` field of type `text` or `number`, marked `unique` and `required`. Tables that other tables reference must have a primary key.

### Hand-edited rows and primary keys (Decided)

Every row must be addressable by its primary key, because edits and deletes find rows that way. On load:

- A row with no autoindex value, for example one typed in by hand, is given the next id on the next save, and `next_id` moves on. Until then it shows a warning.
- If `next_id` is not higher than the largest id in the table, it is raised to that id plus one, so a new row never reuses a hand-entered id.
- Two rows with the same primary key, autoindex or not, are a schema problem: the file is read-only, and the message gives the line of each clashing row.
- A row with an empty `text` or `number` primary key is also a schema problem, because the plugin can't make one up.

**Validation on save.** Each value is checked against its type and options. A
value that fails is not saved, and the form or view shows which field failed and why.
In a form or an inline edit, text made only of spaces counts as empty, and a text
primary key is trimmed (Decided, 2 Dec 2026). Whole numbers (`number`, `autoindex`)
must lie within ±9,007,199,254,740,991, the largest that stay exact; `-0` is stored
as `0` (Decided, 2 Dec 2026).

### Date and time entry (Decided)

`date` and `datetime` fields can default to the current moment: `default: today`
for a date, `default: now` for a datetime. The value is filled in when the form
opens and can be changed before saving.

Each date or datetime field is **one input** (Decided, 1 Dec 2026): the platform's own
date (or date and time) control, which opens a calendar to pick from and also accepts
typing, in the device's date format (for example 21/10/1929 on a UK machine). Whatever
way it is entered, the value is stored as `YYYY-MM-DD` for dates and `YYYY-MM-DD HH:MM`
or `YYYY-MM-DD HH:MM:SS` for datetimes, always 24-hour (Decided); seconds are kept only
when the control gives them. A date is whole or empty: a partly entered one (such as
`16/mm/yyyy`, or a datetime without its time) is refused with "Finish the date, or clear
it", even when the field isn't required (Decided, 1 Dec 2026).

Datetimes are stored in local time without a time zone, which fits a personal vault (Decided).

### Text patterns (Decided)

A `text` field can list one or more regular expressions under `patterns`. Rules (Decided):

- A value is valid if it matches **any** pattern, so one field can accept, for example, both UK and international phone numbers.
- Each pattern must match the whole value; the plugin adds `^` and `$` itself.
- Each entry is either a named preset or a custom pattern with its own `message`, which is shown when no pattern matches.
- Empty values skip the check, unless the field is required.
- Patterns use JavaScript regex syntax and are checked when the schema is saved, so a broken pattern is caught in the schema editor, not at data entry.
- An `ignore_case: true` option makes all of a field's patterns case-insensitive.
- Presets (Decided): `email`, `url`, `phone_international` (E.164, such as `+447700900123`), `uk_postcode`, `us_zip`, `uk_phone`. Presets are just named patterns, so more can be added later without a format change.
- With several patterns, the field-level `message` is shown if set. Otherwise the messages of the custom patterns are listed together.

```yaml
phone:
  type: text
  max_length: 20
  patterns:
    - uk_phone
    - phone_international
  message: Enter a UK number or one starting with +
postcode:
  type: text
  ignore_case: true
  patterns:
    - uk_postcode
    - regex: '[A-Z]{2}[0-9]{4}'
      message: Or a 2-letter, 4-digit site code, such as AB1234
```

### Link fields (Decided, 1 Dec 2026)

A `link` field holds a link to a note in the vault, stored as `[[Note]]` or `[[Note|text]]`.

- In the form its label says so, for example "note (link to a note)", whatever the field is called.
- Its box suggests notes from the vault as you type, and picking one stores `[[Note]]`.
- A link to a note that doesn't exist yet is allowed. In a view it shows like Obsidian's own
  unresolved links, and clicking it creates and opens the note, as Obsidian does.
- Plain text typed without brackets is stored as a link to a note of that name (`Le Guin` becomes `[[Le Guin]]`).

### Images (Decided)

An `image` field stores one string, either a link to a file in the vault or an https URL.

```yaml
cover:
  type: image
  label: Cover
```

- **Vault files:** written as `[[cover.jpg]]` or a vault path, and chosen with Obsidian's file picker in the entry form. Only png, jpg, gif, webp and svg are allowed.
- **URLs:** by default the image is fetched and shown live, and nothing is written to the vault. A setting turns on "download and store". The image is then saved to an attachments folder, and the field is rewritten to the vault link, so it works offline and on mobile.
- **Downloaded file names:** a downloaded image is saved as `<attachments folder>/<db>-<table>-<pk>-<field>.<ext>`, for example `library-books-1-cover.jpg`. `<ext>` comes from the response's verified image type and must be one of png, jpg, gif, webp or svg; anything else is refused. No part of the URL is used in the file name or path. If the name is taken, a number is added (`library-books-1-cover-2.jpg`).
- **Display size:** the original file is never changed. Views scale it with CSS, and each view has a size setting, such as a thumbnail in tables and a larger image on cards.
- **Missing or broken images** show a placeholder, and the entry form shows why (file not found, URL failed, or file type not allowed).

Loading and privacy (Decided):

- Images load only as they scroll into view, so a 500-row table doesn't fetch 500 images at once.
- A setting "Block images from the web" shows a placeholder instead of fetching any URL, because each fetch tells that website when the note is opened.
- A command "Download web images" saves every URL image in a database to the attachments folder and rewrites the fields to vault links, for rows that existed before "download and store" was turned on.

Rows then hold values such as `cover: "[[covers/earthsea.jpg]]"` or `cover: https://example.com/earthsea.jpg`.

## 5. Foreign keys

A `ref` field points a row at one row in another table of the same file, by
storing that row's primary key. Foreign keys are **Decided**, and so is refusing
to delete a row that other rows refer to. The other detailed rules below are **Decided**.

### Declaring a reference

```yaml
author_id:
  type: ref
  table: authors        # target table, same file only
  display: name         # field shown instead of the raw id (optional)
  on_delete: restrict   # restrict | cascade | set_null (default restrict)
  required: true
```

### How references are stored

- The value is the target row's primary key as a plain scalar, for example `author_id: 3`. Nothing else is copied, so a name change in `authors` shows everywhere at once.
- The value's type must match the target's primary key type.
- An empty value means no reference, unless the field is required.
- A table may reference itself, for example `parent_id` on a `categories` table.
- One value per field. Many-to-many links use a join table with two ref fields, as in a real database.
- Primary keys are read-only once any row refers to them. Auto index ids never change anyway.

### Delete behaviour

When someone deletes a row that other rows refer to, the `on_delete` of each
referring field decides what happens. **Decided (30 Nov 2026):** the default is
`restrict`, which refuses the delete and lists the rows that refer to it.
Deletes are permanent, so this avoids silent data loss.

**Version 1 supports only `restrict` (Decided).** A ref field with `on_delete:
cascade` or `on_delete: set_null` is a schema problem in v1 ("not supported
yet"), so the file is read-only until it is changed back. A later version can
let ref fields opt into the other two, with the confirmations below; either
way, the plugin always shows what will be affected before it acts.

| `on_delete` | What happens | Confirmation shown | In v1 |
|---|---|---|---|
| `restrict` (default) | The delete is refused | "3 books refer to this author. Delete or reassign them first." | Yes |
| `cascade` | Referring rows are deleted too, and their own cascades run in turn | "This also deletes 3 books and 5 loans. This can't be undone." | No, later |
| `set_null` | The reference is cleared in referring rows; not allowed on required fields | "3 books will lose their author." | No, later |

When `cascade` is added: if any row in a cascade chain is blocked by a
`restrict`, the whole delete is refused and nothing changes. All changes from
one delete are written in a single save.

### Integrity checks

- On save, a ref value must match an existing row. A form offers a picker of target rows, showing the display field, so typos are rare.
- The display field need not be unique. When two target rows show the same display value, the picker adds the primary key to each, for example "John Smith (#2)" and "John Smith (#7)", so they can be told apart.
- On load, dangling references from hand edits are reported as warnings with the table, row and field. The rows still show, with the bad value highlighted.
- Removing a table that other tables reference is refused until those ref fields are removed or pointed elsewhere.
- Changing the target table of an existing ref field clears or re-checks every value, with a warning.

**Joins in queries (Decided).** The query subset gets a simple `JOIN ... ON`,
limited to an equality between a ref field and the target's primary key. Both
`JOIN` (inner) and `LEFT JOIN` are allowed, at most two joins per query. There
is no dot shortcut such as `author_id.name`; joins are the one way to reach
another table.

The ref field may be on either side of the join (Decided):

- **Many-to-one:** the table already in the query holds the ref, as in `FROM books JOIN authors ON b.author_id = a.id`. Each row matches at most one target row.
- **One-to-many:** the joined table holds the ref, as in `FROM authors LEFT JOIN books ON b.author_id = a.id`. Each row appears once per matching row; with `LEFT JOIN`, a row with no match appears once, with empty values for the joined table. `COUNT(*)` counts these result rows.

## 6. Queries

Queries use a small, read-only subset of SQL. SQL-like queries are **Decided**;
the exact subset is **Decided**. Writes happen through forms and views, never
through query text.

### Supported grammar (Decided)

```sql
SELECT field, field AS alias, table.field | *
FROM table [AS t]
[ [LEFT] JOIN table [AS t] ON t1.ref_field = t2.primary_key ]   -- up to 2
[ WHERE condition ]
[ ORDER BY field [ASC|DESC], ... ]
[ LIMIT n [OFFSET m] ]
```

| Part | Supported in v1 |
|---|---|
| Comparisons | `=`, `!=`, `<`, `<=`, `>`, `>=` |
| Logic | `AND`, `OR`, `NOT`, parentheses |
| Text | `LIKE` with `%` and `_`, case-insensitive; `CONTAINS` for tags and multichoice, and for text as a part of the value, ignoring case, with `%` and `_` as ordinary characters (text is Proposed, 1 Jan 2027) |
| Sets and ranges | `IN (...)`, `BETWEEN a AND b` |
| Empty values | `IS NULL`, `IS NOT NULL` |
| Literals | `'text'`, numbers, `true`, `false`, `today`, `now` |
| Parameters | `:name`, filled from the code block's `params` |
| Aggregates | `COUNT(*)`, `SUM(f)`, `AVG(f)`, `MIN(f)`, `MAX(f)`, returning one row (Decided; `SUM` to `MAX` added 3 Dec 2026) |

Left out of v1: `GROUP BY`, `COUNT(field)`, arithmetic such as `price * qty`,
subqueries, `UNION`, `DISTINCT` and functions.

### Aggregates (Decided, 3 Dec 2026)

Aggregates are for dashboards such as "12 unread books" or "total spent: 342.50".
Each can be named with `AS`:

```sql
SELECT COUNT(*) AS invoices, SUM(i.total) AS spent, MAX(i.date) AS latest
FROM invoices AS i WHERE i.customer_id = :customer
```

- The `SELECT` list holds one or more aggregates and nothing else. Mixing one with
  a plain field is an error, "Aggregates can't be mixed with plain fields; there is
  no GROUP BY", because without `GROUP BY` there is no row to take the field from.
- Joins and `WHERE` work as usual, and the result is always one row. `ORDER BY`
  and `LIMIT` next to aggregates are errors, "Aggregates can't be used with ORDER
  BY or LIMIT", as they were for `COUNT(*)`.
- `SUM` and `AVG` take `number` and `float` fields. `MIN` and `MAX` also take
  `date` and `datetime`. Any other type is an error naming the field and its type,
  for example "SUM needs a number or float field; title is text, at column 12".
- Empty values are skipped. With no values at all, `SUM` is 0 and `AVG`, `MIN` and
  `MAX` are empty. `SUM` and `AVG` keep 12 significant digits, so floating-point
  noise such as 2328.600000000004 shows as 2328.6. `COUNT(*)` counts rows, empty or not.
- Result types: `SUM` of a `number` field is a number, otherwise a float; `AVG` is
  a float; `MIN` and `MAX` keep the field's type, so dates show in the date format.
- Aggregate results can't be edited in place.

### Result column names (Decided)

Templates (`{{name}}`), a block's `fields:` key and saved views refer to result
columns by name. A column is named by its `AS` alias if it has one, otherwise
by its bare field name, so `b.title` is `title`. An aggregate without `AS` is
named `count`, `sum_<field>`, `avg_<field>`, `min_<field>` or `max_<field>`, so
`SUM(i.total)` is `sum_total`.

- If two columns in the `SELECT` list would get the same name, the query fails
  with an error naming both, for example "Two columns are named 'name' (a.name,
  p.name); add AS to one, at column 18".
- `SELECT *` with joins names the `FROM` table's columns by field name and each
  joined table's columns as `alias_field`, for example `a_id` and `a_name`, so
  `*` never produces a clash.

### Saved queries

Queries live in the file under `queries:`. Each has the query text and,
optionally, a default view and a description.

```yaml
queries:
  unread_books:
    description: Books not read yet, newest first
    sql: SELECT title, year, status FROM books WHERE status != 'read' ORDER BY year DESC
    view: cards
```

### How a query runs

The whole file is parsed into memory, and the query runs over those rows. With
500 rows per table, a query whose joins are all many-to-one produces at most 500
result rows, which is instant on a phone. One-to-many joins can produce more, so
a query that would produce more than 10,000 result rows stops with an error
suggesting a `WHERE` or `LIMIT`. Errors name the line and column of the query text,
for example "Unknown field 'titel' in books, at column 8".

## 7. Code blocks in notes

A `sdb` code block in any note runs a query and renders the result (**Decided**:
named `sdb`, for simpledb, so the name still fits if a SQLite backend is added
later). The block body is YAML, so it reads like the database file.

| Key | Required | Meaning |
|---|---|---|
| `db` | Yes | Database name, the file name in the database folder without `.sdb` |
| `query` | One of `query` or `sql` | Name of a saved query in that file |
| `sql` | One of `query` or `sql` | An inline query |
| `params` | No | Values for `:name` parameters in the query |
| `view` | No | `table`, `list`, `cards` or `template`; overrides the saved query's view |
| `fields` | No | Which result fields to show, in order; defaults to the SELECT list |
| `template` | For template view | Inline template text, or `template_file` pointing at a note |
| `editable` | No | `false` makes the rendered view read-only; default `true` |
| `add_button` | No | Shows an "Add row" button for the query's main table; default `true` |
| `layout` | No | Name of a saved view under `views:` in the database file; its settings apply, and keys in the block override them |
| `image_size` | No | How large image fields show: `small`, `medium`, `large`, or a height in pixels from 16 to 1000. Default: small in table and list views, large on cards, medium in templates. Also allowed in saved views |

Run a saved query as cards:

````markdown
```sdb
db: library
query: unread_books
view: cards
```
````

Inline query with a join and a parameter:

````markdown
```sdb
db: library
sql: >
  SELECT b.title, a.name AS author, b.year
  FROM books AS b JOIN authors AS a ON b.author_id = a.id
  WHERE a.country = :country
  ORDER BY b.year
params:
  country: UK
view: table
```
````

Template view, one section per row:

````markdown
```sdb
db: library
query: books_with_authors
view: template
template: |
  ### {{title}} ({{year}})
  By {{author}}. Status: **{{status}}**
  {{#if rating}}Rating: {{rating}}/5{{/if}}
```
````

An error in a block (unknown database, bad query, broken file) renders as a red
box with the message in place of the result, and never affects the rest of the note.

## 8. Views

The four views are **Decided**. They share one configuration: which fields to
show, their order, and a sort order (Decided).

| View | Shows | Editing in the view |
|---|---|---|
| Table | One row per record, one column per field, sortable by tapping a header | Tap a cell to edit it in place; a row menu has Edit, Delete |
| List | One line per record: a title field plus up to 2 secondary fields | Tap a line to open the row form |
| Cards | One card per record: title field, then label and value pairs | Tap a card to open the row form; a menu has Delete |
| Template | Markdown rendered from a `{{field}}` template, once per record | An `{{edit}}` token placed in the template shows an edit icon that opens the row form |

**Template syntax (Decided).** `{{field}}` inserts a value, and `{{alias}}` works
for aliased query fields. `{{#if field}}...{{/if}}` shows text only when the
field has a value: empty, `false` and an empty list count as no value, and `0`
counts as a value. Values are escaped, so a value can't inject markdown or HTML.

**How each type renders in a template (Decided).**

| Type | Rendered as |
|---|---|
| `link` | A clickable link to the note, placed by the plugin after rendering (like `{{edit}}`), never inserted as raw Markdown |
| `image` | The image, see below |
| `boolean` | ✓ or ✗ as text; not tickable in template view |
| `tags`, `multichoice` | The values joined with ", " |
| `ref` | The target's display field |
| `date`, `datetime` | The date display format setting |
| Others | The value as text |

`{{field.text}}` gives the stored value as plain text for every type, for
example the raw `[[wikilink]]`, the ref's key or the image's link or URL.

**Edit icon and images in templates (Decided).**

- The template view adds no edit icon of its own, because one would break layouts such as a markdown table. The template places `{{edit}}` where the icon should go, for example in a last table column. A template without `{{edit}}` is read-only.
- An image field renders as the image itself, using the view's image size, not as the escaped link text. `{{cover.text}}` gives the stored link or URL as plain text.
- In table, list and card views, image fields show as thumbnails or larger images according to each view's size setting.

**Before and after templates (Decided).** Besides the per-row template, a block or
saved view can set `template_before` and `template_after`. Each is rendered once,
before and after all the rows, so a template can build things like a markdown
table with its header lines. Rules:

- Rows are joined with a single newline, with no blank line between them, so table rows stay one table.
- `template_before` and `template_after` can't use row fields. They can use `{{count}}`, the total number of result rows after `LIMIT` and `OFFSET`, across all pages, and `{{page_count}}`, the number of rows on the current page (Decided).
- Template view is paginated like the other views, by the "Rows per page" setting. Each page renders `template_before`, that page's rows, then `template_after`. The page controls are drawn outside the rendered Markdown, below it, so they never break a table the template builds.
- Each can be inline text, or point at a note with `template_before_file` and `template_after_file`, like `template_file`.
- A template note is found like a link from the note holding the block (`[[Row]]`, `Row`, or a path); a `#heading` or `|alias` in the link is ignored and the whole note is used. It must be a Markdown note. The block re-renders when the note changes, is renamed or is deleted, and when a missing one appears (Decided, 2 Dec 2026).
- With no rows, `template_before` and `template_after` are skipped and `template_empty` is shown instead, defaulting to "No rows" (Decided).

````markdown
```sdb
db: library
query: books_with_authors
view: template
template_before: |
  | Title | Author | Year |
  | --- | --- | --- |
template: "| {{title}} | {{author}} | {{year}} |"
template_after: |

  *{{count}} books*
```
````

**View switcher (Decided).** Each rendered block has a bar with buttons for
table, list and cards, and for template when the block has one or advanced
features are on (changed 1 Jan 2027, section 14.8). Choosing one writes `view: <type>` into that
code block in the note, adding the key or replacing it, so the choice is kept.
A block with `editable: false`, or in a note that can't be written, switches
only until the note is reopened.

**How values display**

- `boolean` shows as a checkbox, which can be ticked in place in table, list and card views. Template view shows ✓ or ✗ (see above).
- `ref` shows the target's display field, not the raw id.
- `link` renders as a clickable wikilink. A `link` value must be exactly `[[target]]` or `[[target|alias]]`, checked on save like any other value; anything else is a data problem and shows as plain text. A link to a note that doesn't exist yet shows as unresolved, and clicking it creates the note (see Link fields).
- `tags` and `multichoice` show as chips.
- `image` shows the image, sized by the block's `image_size` (small 40px, medium 120px, large 240px high). A missing file, a blocked or failed web image, or a file type that isn't allowed shows a placeholder whose tooltip says why. Tapping an image in a table opens the row's form, which has a Choose… button and a preview.

**Mobile fallback (Decided).** On a phone screen, a table with more than 5
visible columns renders as cards instead. A block can turn this off with
`mobile_fallback: false`.

**Saved views (Decided).** A file can hold named views under `views:`, so
several notes can share one layout. A code block then says `layout: reading_list`
instead of repeating the settings. The `layout` key is **Decided**: `view` always
names a view type (table, list, cards or template), and `layout` names a saved
view, so the two can never be confused.

## 9. Editing, schema changes and file safety

**Data entry form.** Every table gets a form built from its schema: a text box,
checkbox, dropdown, number box, date picker or row picker per field type.
Required fields are marked, and the form won't save until every value is valid.
The form works full-screen on mobile.

**New target rows from the ref picker (Decided).** The row picker for a ref field
ends with "New *label*…" (for example "New author…"). It opens the target
table's form on top of the current one. Saving it adds the row straight away and
selects it in the picker. If the first form is then cancelled, the new target row
stays, and the form says so.

**Keyboard, screen readers and touch (Decided, 3 Dec 2026).** Everything a pointer
can do in a block or form can also be done from the keyboard:

- Tab reaches the sort headers, editable cells, the rows of lists and cards, and links in cells. Enter or Space acts as a tap.
- In a ref picker or a link box, Up and Down move through the options and Enter picks the highlighted one. With none highlighted, Enter saves the form, as before. Typing clears the highlight. In a link box, Escape closes the suggestions first and cancels the form the second time.
- Each field's label names its input for screen readers, an error is read with its field, the form's own error line is announced, and the sorted column says its direction.
- Touch targets are at least 44 px on phones and tablets, and anything reachable with Tab shows a focus ring.

**Editing from rendered views (Decided).** Every query result carries the primary
key of its `FROM` table, even if not selected, so an edit always knows which row
it changes. Rules (Decided):

- Only fields of the `FROM` table can be edited. Joined fields show as read-only, with a link to edit that row in its own table.
- After an edit, the block re-runs its query, so a row that no longer matches the `WHERE` disappears.
- Deleting from a view uses the same Undo and `on_delete` rules as everywhere else (section 14.7).

**Schema changes on tables with data (Decided).** Allowed, with a warning that it
may break things, as in a real database. The schema editor shows what each change
affects before it is saved.

| Change | What happens to existing rows | Warning names |
|---|---|---|
| Add a field | Rows get the default, or stay empty | Rows that now fail `required` |
| Remove a field | The values are deleted from every row. A ref field in any table that used it as `display` loses its `display` and shows the key instead | Row count losing data, saved queries and views that use the field, ref fields losing their `display` |
| Rename a field | Values move to the new key. In the same save, `primary_key:` and every ref field's `display:` that name it are updated (Decided) | Saved queries and views that use the old name; the schema editor offers to update them in the same save (Decided) |
| Change a field's type | Each value is converted where possible, otherwise left as is and flagged | Rows that failed to convert |
| Shrink options or `max_length` | Values are kept | Rows that are now invalid |
| Add or remove a ref | As add or remove a field, plus integrity checks | Dangling references |
| Rename a table | Rows are unchanged. In the same save, every ref field's `table:` that names it, `default_table`, and saved queries and views that use the old name are updated to the new name (Decided) | Code blocks in notes that name the old table, which will break |

Changes to primary keys are refused (Decided): removing a table's `primary_key`
field or changing its type, and changing the type of any primary key that rows
in other tables refer to. The schema editor says why. Other schema keys that
name a field or table never point at something that no longer exists after a
save.

Code blocks in notes are not rewritten. A block that breaks after a schema change
shows its error in place.

**Broken YAML (Decided).** On load, the file is parsed and then checked against its own schema.

- A parse error makes the database read-only. Every view of it shows "library.sdb can't be read: line 42, column 7: bad indentation". The plugin never writes to a file it can't parse.
- Schema problems (unknown type, a ref to a missing table, a duplicate or empty primary key, an `on_delete` other than `restrict`) also make the file read-only, but its data still shows (Decided). Blocks run their queries as usual, under a banner naming the first problem and pointing to "Validate database". Editing, deleting, "Add row" and the view switcher's write to the note are turned off until the file is fixed. Going over the field or row limit does not make the file read-only; see section 2.
- The red error box in place of the result is kept for parse errors, unknown database names and duplicate database names.
- Data problems (a bad value in one row, a dangling reference) are warnings. The file stays editable, and the bad cells are highlighted.
- A command "Validate database" lists every problem in a panel, with the line number of each.

**Safe saving (Decided).**

1. Just before writing, re-read the file from disk and compare it with the version loaded. If it changed, for example from sync on another device, stop and offer "Reload" or "Overwrite".
2. Copy the current file to `library.sdb.bak`, replacing any older `.bak`.
3. Write the new file in one call through Obsidian's vault API, so it works on mobile.

A file renamed or moved while a save reads it is not written: the save is refused with "renamed or moved while
saving; try again" (Decided, 2 Dec 2026).

The `.bak` is a single copy, not a history. The vault's own backup or sync
history is the real safety net, and the settings page says so.

### CSV import and export (Decided)

Two commands move data in and out of a table as CSV. The detailed rules below are Decided.

**Export**

- "Export table to CSV" writes one table to `<database>-<table>.csv` in the vault, next to the database file, so it works on mobile too. It works on a read-only database as well.
- Each `sdb` block's ⋯ menu has **Export CSV** (changed 1 Jan 2027 from a button in the bar). It writes the block's whole result (every page, the block's columns in its `fields` order, sorted as the block shows it) to `<note name>-<database>.csv` next to the note; a database tab writes next to the database instead. Column headers are the block's column labels.
- A name already taken gets `-2`, `-3`, …; nothing is overwritten. A notice says "Exported 4 rows to Databases/library-books.csv".
- UTF-8 without a byte-order mark, comma-separated, lines ending CRLF (RFC 4180), with a header row of field names. Values with a comma, quote, line break or edge spaces are quoted.
- Values are written as stored: dates and datetimes in their fixed form, booleans as `true`/`false`, `ref` as the target's primary key, `image` as its link or URL.
- `tags` and `multichoice` lists are joined with `;` in one cell.

**Import**

- "Import CSV into table" adds rows from a `.csv` file in the vault to an existing table: choose the file (newest first), the database, then the table. Columns are matched to fields by header name, then by name ignoring case, then by label ignoring case, and a preview shows the mapping, with unmatched columns ignored. A column matched twice ("Column 'title' appears twice") or no matching column at all stops the import; when the header has semicolons but no commas, the message adds that the file may use semicolons, which Simple DB doesn't read. Fields with no column, and empty cells, take their default, as in the form. Import only adds rows.
- The file may start with a byte-order mark and use CRLF, LF or CR line endings; quoted values may hold commas, doubled quotes and line breaks; blank lines are skipped; a short row reads its missing cells as empty and extra cells are ignored. A quoted value never closed is refused ("Line 4: a quoted value is never closed"), and so is a file over 5 MB.
- Cells are trimmed. Numbers are read as the form reads them (`1 987`, `4,5`); booleans accept `true`, `false`, `yes`, `no`, `1` and `0` in any case; `tags` and `multichoice` cells are split on `;`.
- Every row is validated like a form entry: types, required, patterns, options, and ref targets. A ref column may hold either the primary key or the target's display value. Each cell is matched against primary keys first; only if it matches no key is it matched against display values. A display value that matches more than one target row fails that row in the preview, naming the matches (for example "matches 2 authors: ids 2, 7"); the import never picks one.
- The preview shows what every ref cell resolved to, for example "author_id 3 → Sally Rooney", so a reference to the wrong row can be seen before anything is written. When the target table has an `autoindex` key, the preview warns that the column's numbers are matched as ids of rows already in that table (Decided).
- `autoindex` values in the file are kept when no existing row has that id, and `next_id` is raised past them, so exporting tables and importing them into empty tables keeps every id and every reference. An id that is already taken, or a missing one, gets a new id, and the preview says which rows were renumbered (Decided). A table with a text or number primary key refuses rows whose key already exists.
- New `tags` values are added to the field's options, as in the form.
- The preview lists every row that fails, with the reason. The person can import only the valid rows or cancel. Nothing is written until they confirm, and the write is one save with a `.bak`, like any other. The save checks the import again against the file as it is then; if the database changed while the preview was open so that the outcome differs, nothing is written, the modal says "The database changed while the preview was open; check the preview again", and the preview redraws.
- An import that would take the table past 500 rows is refused, and the preview says how many rows fit ("books has 498 rows; only 2 more fit, and the file has 3 valid rows").
- Import doesn't download web images; Download web images does that afterwards.

## 10. Settings and commands

### Settings

| Setting | Default | Status |
|---|---|---|
| Database folder | `Databases/` | Decided |
| Date display format | `YYYY-MM-DD` | Decided |
| Block images from the web | Off | Decided |
| Show advanced features | Off | Decided, 1 Jan 2027 |
| Mobile card fallback above N columns (advanced) | 5 | Decided |
| Rows per page in rendered views (advanced) | 50 | Decided |
| Download and store images from URLs (advanced) | Off | Decided |
| Attachments folder for stored images (advanced) | Obsidian's attachment folder | Decided |
| Default database (advanced) | None | Decided |
| Add row commands (advanced) | All on | Decided |

Settings marked advanced are listed only when **Show advanced features** is on, and
keep their values when it is turned off (section 14.1). The switches for the `.bak` and for the
changed-on-disk warning were removed on 1 January 2027: both are always on.

Only `.sdb` files in the database folder (and its subfolders) are treated as
databases. A `.sdb` file elsewhere in the vault still opens in Simple DB's tab, but
shows only "library.sdb is outside the database folder (Databases/), so Simple DB
doesn't read it" (Decided, 3 Dec 2026).

### Commands (Decided)

- **New database:** opens the template picker (section 14.2).
- **Insert into note:** section 14.5.
- **Edit schema** (advanced): opens the schema editor for a chosen database and table.
- **Validate database:** runs the checks and lists problems.
- **Insert query block** (advanced): inserts a `sdb` block for a chosen saved query, or for all rows of a chosen table, into the current note at the cursor.

Browse table was removed on 1 January 2027; the grid (section 14.3) replaces it. With
advanced features off, the commands are New database, Open database list, Insert
into note, Import CSV into table, Export table to CSV and Validate database.

### Hotkeys for quick entry (Decided)

Open default database, the `simpledb` property and the Add row commands are
advanced features (section 14.1). What follows is how they work when those are on.

Three commands exist so a hotkey can open data entry from anywhere in Obsidian.
Obsidian's guidelines say plugins shouldn't ship default hotkeys, so the person
binds them in Settings, Hotkeys.

| Command | What it does | Suggested hotkey |
|---|---|---|
| Open database list | A searchable list of every database in the folder. Pick one, then a table if it has several, and the entry form opens | Ctrl/Cmd+Shift+D |
| Add row to *name* | One command per database (for example "Add row to library"), opening its entry form directly | Person's choice per database |
| Open default database | Opens the default database, or the database named by the current note's `simpledb` property, in a tab (see Opening a database). Also on a sidebar (ribbon) button | Person's choice |

Rules for these:

- From the database list, Enter opens the entry form. Shift+Enter opens the database's tab instead (changed 1 Jan 2027 from Browse table), and Ctrl/Cmd+Enter opens Edit schema. Each row also has Open and Edit schema buttons, for phones. With advanced features off, Enter opens the tab and there are no other keys or buttons.
- There is one "Add row to *name*" command per database, not per table (Decided). Each database can name a `default_table` key at the top of its file. The command opens that table's form, or asks which table if none is set.
- Per-database commands are registered when the plugin loads, and a command for a new database is added straight away. Obsidian can't remove a command until it reloads, so after a database is renamed or deleted its old command stays until the next restart and just shows "No database named *name*" (Decided). Settings has a switch per database to hide its command, so the command list stays short (Decided).
- **Default database (Decided, 1 Dec 2026; changed 3 Dec 2026).** Settings names one default database. The "Open default database" command and its sidebar button open that database in a tab (see Opening a database), not its entry form.
- **Per-note override (Decided).** If the note open in the editor has a `simpledb` property in its frontmatter whose value matches a database name, that database opens instead of the default, for example `simpledb: library`. Details (Decided): the value is the bare database name, as in a code block's `db:`; a value that matches no database shows "No database named X" and opens the database list; with no default set and no property, the database list opens.
- The entry form has "Save" and "Save and add another", so several rows can go in without reopening it.
- On mobile, these commands work from the command palette and can be pinned to the mobile toolbar, since phones usually have no hotkeys.

### Opening a database (Decided, 3 Dec 2026)

Clicking a `.sdb` file in the file explorer (or opening it from a link or the quick
switcher), the sidebar button, and the "Open default database" command all open the
database the same way: a full tab, titled with what it shows and the database name.
**Changed 1 January 2027.** It shows the grid with every row of one table
(section 14.3), so a new row is never hidden by a query's filter. The table is
`default_table`, or the first table. With advanced features on and a
`default_query` that needs no `:parameters`, the tab shows that query in a block
instead, with a button to the grid. A database with no tables shows a message and an
**Add a column** button (Edit schema when advanced features are on).

## 11. Example database file

`Databases/library.sdb` holds two related tables: each book points at one
author. Book 4 was deleted, so `next_id` is 6 and id 4 is never reused. The file
also shows a `link` field and the `views:` key.

```yaml
version: 1

tables:
  authors:
    next_id: 4
    fields:
      id:
        type: autoindex
      name:
        type: text
        max_length: 80
        required: true
      country:
        type: choice
        options: [UK, US, Ireland, Other]
      born:
        type: date
      note:
        type: link
    rows:
      - { id: 1, name: Ursula K. Le Guin, country: US, born: "1929-10-21", note: "[[Le Guin]]" }
      - { id: 2, name: Terry Pratchett, country: UK, born: "1948-04-28" }
      - { id: 3, name: Sally Rooney, country: Ireland, born: "1991-02-20" }

  books:
    next_id: 6
    fields:
      id:
        type: autoindex
      title:
        type: text
        max_length: 120
        required: true
      author_id:
        type: ref
        table: authors
        display: name
        on_delete: restrict
        required: true
      year:
        type: number
        min: 1000
        max: 2100
      genre:
        type: tags
        options: [fantasy, sci-fi, literary, comedy]
      status:
        type: choice
        options: [unread, reading, read]
        default: unread
      owned:
        type: boolean
        default: true
      rating:
        type: float
        min: 0
        max: 5
        decimals: 1
    rows:
      - { id: 1, title: A Wizard of Earthsea, author_id: 1, year: 1968, genre: [fantasy], status: read, owned: true, rating: 4.5 }
      - { id: 2, title: The Dispossessed, author_id: 1, year: 1974, genre: [sci-fi, fantasy], status: reading, owned: true }
      - { id: 3, title: Guards! Guards!, author_id: 2, year: 1989, genre: [fantasy, comedy], status: read, owned: false, rating: 5.0 }
      - { id: 5, title: Normal People, author_id: 3, year: 2018, genre: [literary], status: unread, owned: true }

queries:
  unread_books:
    description: Books not read yet, newest first
    sql: SELECT title, year, status FROM books WHERE status != 'read' ORDER BY year DESC
    view: cards

  books_with_authors:
    description: Every book with its author's name
    sql: >
      SELECT b.title, a.name AS author, b.year, b.status, b.rating
      FROM books AS b
      JOIN authors AS a ON b.author_id = a.id
      ORDER BY a.name, b.year
    view: table

  by_author:
    description: Books by one author, passed in as a parameter
    sql: >
      SELECT b.title, b.year, b.rating
      FROM books AS b
      JOIN authors AS a ON b.author_id = a.id
      WHERE a.name LIKE :author
      ORDER BY b.year
    view: list

  authors_without_books:
    description: Authors with no books yet
    sql: >
      SELECT a.name, a.country
      FROM authors AS a
      LEFT JOIN books AS b ON b.author_id = a.id
      WHERE b.id IS NULL

views:
  reading_list:
    type: cards
    fields: [title, author, status, rating]
    sort: [{ field: year, order: desc }]
```

What the foreign key does in this file:

- Deleting Terry Pratchett is refused, because book 3 refers to him and `on_delete` is `restrict`.
- Version 1 supports only `restrict`; `on_delete: cascade` in this file would be a schema problem (see section 5).
- Saving a book with `author_id: 9` is refused, because no author has id 9.

Using it in a note:

````markdown
```sdb
db: library
query: by_author
params:
  author: "%Le Guin%"
```
````

This renders a list of A Wizard of Earthsea (1968) and The Dispossessed (1974).
Tapping a line opens the book's form, where `author_id` shows as a picker of author names.

## 12. Deliverables

The plugin repository ships with a sample vault people can open in Obsidian to
try every feature without setting anything up (**Decided**).

### Sample vault (Decided)

- Lives in the repository as `sample vault/`, following the pattern of Kevin's Threat Modelling plugin (Decided, 1 Dec 2026). The plugin is enabled there and its database folder is set to `Databases/`. Building the plugin copies it into the vault, and the built files are committed, so the vault works straight after cloning, without a build (changed 1 Dec 2026).
- Covers every field type at least once, spread over several database files where that reads more naturally.
- Includes notes with `sdb` blocks showing every view (table, list, cards, template with before and after), saved and inline queries, parameters, joins, a LEFT JOIN, and a saved layout.
- `Welcome.md` (the "Start here" note) introduces three simple databases made from templates: books, tasks and expenses. Everything else, with its example notes, is in an `Advanced/` folder that Welcome links to once (changed 1 Jan 2027).
- A `Guide/` folder holds the one-page guide and the advanced reference as notes, copied in by the build. This specification stays in the repository only (changed 1 Jan 2027).

### Large sample: Chinook (Decided)

The vault includes a trimmed copy of the Chinook music store database to show
size and links between tables. It is MIT licensed, so its licence text ships
beside the files as `LICENSE-chinook.md`. A conversion script in the repository
builds both files from the original, so they can be rebuilt.

| File | Table | Rows | Fields and links shown |
|---|---|---|---|
| `store.sdb` | employees | 8 | Dates, title as a fixed list, `reports_to` linking to another employee. Fax dropped to stay at 14 fields. |
| `store.sdb` | customers | 59 | Email, phone and postcode with regex patterns, country as an extendable list, link to the support rep. |
| `store.sdb` | invoices | 412 | Link to the customer, date, float total. Chain: invoice to customer to employee. |
| `music.sdb` | genres | 25 | Name. |
| `music.sdb` | artists | 25 | Name. |
| `music.sdb` | albums | 40 | Title, link to the artist. |
| `music.sdb` | tracks | 498 | Link to album and genre, media type as a fixed list, length and bytes as numbers, price as a float, playlists as tags. |

Tracks are trimmed from 3,503 by keeping the first 25 artists (by Chinook id, skipping
artists with no tracks) whose tracks fit under 500 (Decided, 2 Dec 2026: 498 tracks). Invoice lines (2,240) and the playlist tables are
left out. Chinook has no yes/no or image fields, so the smaller hand-made
databases cover those types.

### Hand-made contents (Decided)

| File | Tables | Shows off |
|---|---|---|
| `library.sdb` | authors, books | ref with restrict, tags, choice, float, image, link, a join and a template table |
| `contacts.sdb` | people | text with patterns (phone, postcode, email), date with `default: today`, boolean |
| `projects.sdb` | projects, tasks, tags, task_tags | datetime with `default: now`, multichoice, a join table for many-to-many (tasks and tags), a self-referencing `parent_id` on tasks |
| `recipes.sdb` | recipes | text primary key instead of autoindex, number with min/max, cards with images |
| `broken.sdb` | (deliberately unreadable) | How a YAML syntax error is reported, with its line |
| `problems.sdb` | owners, pets (deliberately invalid) | A schema error making the file read-only, plus a dangling reference and bad values as warnings (Decided, 2 Dec 2026: two files, since a syntax error stops everything else being reported) |
| `import-me.csv` | none | A CSV file to try Import CSV on, including two rows that fail validation |

Images in the sample vault are small, freely licensed files kept in the vault,
plus one https URL to show live loading.

## 13. Decisions and open questions

Decided by Kevin on 1 December 2026, and already reflected above:

| Question | Decision |
|---|---|
| Merge `number` and `float`? | No, they stay separate |
| `version` key | Yes, required |
| Two joins per query, or one? | Two |
| Dot shortcut such as `author_id.name`? | No, joins only |
| `COUNT(*)` in v1? | Yes |
| Keep YAML comments on save? | No, the file is rewritten and comments are lost |
| Row layout in the file | One row per line, as a flow mapping |
| Update saved queries when a field is renamed? | Yes, offered in the schema editor |
| `.yml` as well as `.yaml`? | Yes (replaced on 3 Dec 2026: databases are `.sdb` files) |
| Does autoindex count toward 15 fields? | Yes |
| `link` and `multichoice` types | Accepted |
| Plugin name | Simple DB, id `simple-db` |
| Sample vault | `sample vault/`, as in Kevin's Threat Modelling plugin |
| Setup and release | Scripts in `tools/` like Threat Modelling's (see DESIGN.md §14.3) |
| Code stack | Plain JavaScript with no bundler, like Kevin's other plugins; the YAML library is vendored as one file (see DESIGN.md §2) |
| Second key in the database list | Shift+Enter opens the tab (changed 1 Jan 2027; was Browse table) |
| Quick entry commands | One per database, using `default_table` |
| Stale commands after a rename or delete | Accepted until Obsidian reloads |
| "New author…" in the ref picker | Yes |
| View switcher | Writes `view:` back into the code block |
| Items marked Proposed | All accepted, except `on_delete`: v1 supports `restrict` only |
| Renaming a table | Allowed; refs, `default_table`, saved queries and views are updated in the same save |
| Hand-added rows | Missing autoindex ids are filled in and `next_id` is corrected; duplicate or empty primary keys make the file read-only |
| Joins from the referenced side (one-to-many) | Allowed; capped at 10,000 result rows |
| Duplicate display values | Picker adds the key; CSV import matches keys first and refuses ambiguous display values |
| Result column names | Alias, else bare field name; clashes are an error; `SELECT *` prefixes joined columns |
| Downloaded image file names | `<db>-<table>-<pk>-<field>.<ext>`, nothing taken from the URL |
| Empty values and `unique` | Empty values never clash |
| `{{count}}` and paging in template view | `{{count}}` is the total; template view pages; `{{page_count}}` added |
| Renaming or removing a field other schema keys name | `primary_key:` and ref `display:` follow a rename; a removed `display` field is cleared; primary key removals and type changes are refused |
| CSV import of ref columns and autoindex ids | Preview shows what each ref resolved to and warns on id matching; free autoindex ids are kept |
| Field types in template view | A rendering per type; `link` values must be `[[target]]` or `[[target\|alias]]`; `{{#if}}` treats `false` and empty lists as empty |
| Databases with schema problems | Read-only, data still shown under a banner; the red box is for parse errors and bad names |
| Row order for text primary keys | Unicode code point order, the same on every device |
| Database file extension (3 Dec 2026) | `.sdb`, plain YAML inside, so the files show in the file explorer and open in Simple DB |
| Sidebar button and Open default database (3 Dec 2026) | Open the database in a tab: `default_query`, else the first saved query, else a table |
| More aggregates (3 Dec 2026) | `SUM`, `AVG`, `MIN`, `MAX` beside `COUNT(*)`; no `GROUP BY` |
| What a database opens to (1 Jan 2027) | The grid with every row, not a saved query; `default_query` applies only with advanced features on. Replaces the row above from 3 Dec |
| Deleting a row (1 Jan 2027) | Undo until Obsidian closes, then permanent |
| Number types on screen (1 Jan 2027) | One, Number, with a decimal places choice; the file keeps `number` and `float` |
| When to build section 14 (1 Jan 2027) | Before 0.1.0 |
| Advanced features in 0.1.0 (1 Jan 2027) | Hidden by default and labelled experimental |

The details marked Proposed in section 14 are open until Kevin accepts them.

## 14. The simple path (Decided, 1 January 2027)

What most people see: pick a template, fill in the grid (or the form on a phone),
change a column from its heading, and insert the result into a note. The reasons
are in the write-up https://claude.ai/artifact/UJCQfQZusThvuPavHyidUk and the
screens in the mockups https://claude.ai/artifact/TUU83ZongpDapY8soAFMnw.

On screen the words are database, column and row. Errors and menus on the simple
path use a column's label, never its name in the file.

### 14.1 Show advanced features

A setting, off by default, described as "Show the schema editor, several tables,
saved queries, templates and more. These are experimental." It controls only which
buttons, commands and settings are shown. Files and notes that use a hidden feature
work the same either way.

| Hidden while it is off | Shown instead |
|---|---|
| Edit schema (command, button, menu item), adding tables and links between tables | The column menu |
| Insert query block, and writing SQL or saved queries | Insert into note |
| The template view button on a block that has no template | Nothing |
| Unique, limits, patterns and defaults on a column | Nothing; those in the file still apply |
| Download web images and its two settings | Nothing |
| Default database, its command, and the Add row commands | The sidebar button opens the database list (Proposed) |
| Rows per page and card fallback settings | Their defaults or saved values |

Changing the setting takes effect at once, without a reload. A file with several
tables still shows a table chooser above the grid while the setting is off, so no
data is out of reach (Proposed).

### 14.2 Creating a database

New database opens a picker with ten templates (Contacts, Tasks, Books, Films and
TV, Recipes, Home inventory, Expenses, Collection, Events and trips, Vehicle log),
**Blank**, and **Start from a CSV file**.

- Choosing a template shows its columns, a name, and **Include the example rows**, ticked at first. Without the rows, ids start at 1.
- The name can be anything with a letter in it. It becomes the table's label, and the file name is made from it: "My books" is saved as `my_books.sdb`. The dialog shows the file name, and refuses one already taken (Proposed).
- **Blank** makes one table with a hidden id and one text column, Name.
- **A CSV file** in the vault becomes a new table with a column per heading. A column where every value is a whole number becomes Number, decimals become Number with decimal places, `YYYY-MM-DD` becomes Date, `true`, `false`, `yes` and `no` become Yes or no, and anything else Text. Values such as `007` stay text. Over 14 columns or 500 rows is refused, saying the limit (Proposed).
- The new database opens in its tab straight away.

### 14.3 The grid

A database's tab shows every row of one table in a grid, with no pages. Above it are
a search box, buttons for grid, list and cards, **Insert into note**, and a ⋯ menu
(Import CSV, Export CSV, Undo delete after a delete, and Edit schema when advanced features are on).

**Moving and editing**

| Key | On a selected cell | While editing it |
|---|---|---|
| Typing | Starts editing, replacing the value | Types |
| Enter | Starts editing, keeping the value | Saves and moves down |
| Tab, Shift+Tab | Moves right or left, and on to the next or previous row | Saves and moves the same way |
| Arrow keys | Move | Move in the text |
| Space | Ticks a yes or no cell | Types |
| Escape | Leaves the grid for the search box | Puts the old value back |

A click selects and edits a cell. An image cell opens the row's form. Enter in a
multi-line cell saves as elsewhere, and Shift+Enter starts a new line (Proposed).

**Saving.** Each cell saves when it is left, and moving on never waits for the disk.
A value that isn't valid stays in its cell, marked, with the reason under it ("Rating
should be a number from 1 to 5. That cell isn't saved yet."). Enter and Tab stay on
that cell until it is fixed or Escape is pressed; clicking elsewhere leaves it marked
and unsaved.

**The empty last row** adds a row. Its values are saved together when the row is left,
with defaults filling the cells not typed in. If a required cell is empty, the row
stays, unsaved, and says which cell must be filled in. Closing the tab saves a row
that is valid (Proposed). If a row can't be saved after all and another has been started,
it waits and comes back once that one is done, so the two never mix. At 500 rows the empty row is replaced by a message.

**Order and search.** Rows start in id order. Search keeps the rows with the text in any column, ignoring case.
Rows are sorted and filtered when the sort or search changes, not after each edit, so
a row doesn't jump away while it is being typed in (Proposed).

**Switching to the list or cards and back** keeps the order, the search and anything in the grid
that isn't saved yet; a notice says when something is waiting there.

**Row ids** are stored but not shown: not in the grid, in forms, or in a block that
says `SELECT *`. A query that names the id, or a block whose `fields:` lists it, still
shows it, and templates can still use `{{id}}`.

Each row has a ⋯ menu with Open as form and Delete row. A read-only database shows
the grid without editing, under its usual banner.

### 14.4 The column menu

Clicking a column heading opens a menu: **Rename**, **What it holds**, **Sort A to Z**,
**Sort Z to A** and **Delete column**. A **+** after the last heading adds a column.

- **Rename** changes only the column's `label`. Its name in the file stays, so notes never break and no warning is needed. Two columns can't have the same label (Proposed).
- **What it holds** offers Text, Number, Yes or no, Date, Pick one, Tags, Image and Link to a note. Text can be marked "Several lines". Number has a decimal places choice: none is stored as `number`, any as `float`. Pick one lists its choices, one per line, starting from the values already in the column. Other types in a file (date and time, several from a list, a link to another table) are named but offered only in the schema editor.
- A change that would leave values that don't fit says how many before it is applied, by the rules in section 9.
- **Delete column** says how many values will be lost and which notes use the column, then asks.
- A new column's name in the file is made from its label: lower case, accents dropped, other characters as `_`, never a word the query language uses, and a number added if taken. A label with no usable letters gives `column`.
- The menu doesn't offer What it holds or Delete for the table's key. At 15 columns (counting the hidden id) **+** is disabled and says so.

### 14.5 Insert into note

From the command, in the note being edited, or from a database's tab, in the note
last edited. With no note open, the block is copied to the clipboard and a notice says
so (Proposed). From a tab the block goes after the line the cursor was on, replacing nothing, and never
inside the note's properties or another block. The dialog asks for:

1. The database, if it isn't already known, and the table if there are several.
2. Table, list or cards.
3. Optionally **Only some rows**: one column, a comparison and a value.
4. Optionally an order: one column, up or down.

| Column holds | Comparisons (Proposed) |
|---|---|
| Text, link | is, contains |
| Number | is, is at least, is at most |
| Date | is, is on or after, is on or before |
| Yes or no | is yes, is no |
| Pick one | is, is not |
| Tags | includes |

It shows a preview of the rows and writes an ordinary `sdb` block with `sql:` and
`view:`, so it can be edited by hand later. "Is no" includes rows never ticked, and "is
not" includes rows with no value.

### 14.6 Phones and forms

- On a phone a database opens as a list with the search box above it and a **+** button. Tapping a row opens its form. The grid and cards are a tap away.
- The form is one line per column: the name on the left and the input on the right, with any error under the input.
- A text field with `multiline: true` has a taller box that grows with its text, full width under its name. In it, Enter starts a new line and Ctrl/Cmd+Enter saves. The templates set it on Notes (Proposed: the key is new in the file format).
- An existing row's form has a Delete button. Its title is the row's own name, such as "The Moonstone", not its id.

### 14.7 Deleting a row

Deleting a row happens at once, and a notice offers **Undo** for 8 seconds. After that
the row can still be put back for as long as Obsidian stays open (Decided, 1 Jan 2027):
the ⋯ menu of the database's tab and of its blocks has **Undo delete** with the row's
name, for the row deleted last, then the one before it, and so on. Deleted rows are kept
in memory only, never in the file, so closing or reloading Obsidian makes the delete
permanent, and another device can't undo it.

Undo puts the row back in its place with its id. It goes through the usual save, so it
can be refused, with the reason, if the file has changed so that the row no longer fits.
A refused row goes behind the others, so they can still be put back. If the columns have
changed since, its values are converted as section 14.4 converts them, a new column gets
its default, and a value whose column has gone is left out, and a notice names the
column. A row that other rows refer to is
still refused, with the list of those rows, as in section 5.

### 14.8 Blocks in notes

A block's bar has Add row, the view buttons, and one ⋯ menu with Open database, Export
CSV, Undo delete after a delete, and Edit schema when advanced features are on. Everything else about blocks is as
in sections 7 and 8.

### 14.9 Checks before a release

Besides the automated tests, twelve checks, on a computer and on one phone where they apply:

1. Create a database from a template, with and without example rows.
2. Create a blank one, and one from a CSV file.
3. Add three rows, using only the keyboard on a computer.
4. Edit one cell of each column type.
5. Enter a wrong value and see why it isn't saved.
6. Delete a row, then undo it.
7. Add, rename, retype and delete a column.
8. Sort and search.
9. Insert a table, a list and cards into a note.
10. Insert a filtered view, then edit a row from the note.
11. Change the file elsewhere while a form is open, and see the warning.
12. Turn on advanced features and open the sample library.

The longer list in `docs/manual-tests.md` is for the advanced features, and is run when
their code changes. The user guide is one page covering the four steps.
