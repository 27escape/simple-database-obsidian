# Changing the schema

Every block has an **Edit schema** button (the table icon in its bar). It opens the schema editor for that
database: one tab per table, and the table's fields with their types.

- **Add field**, **Edit**, the arrows and **Remove** don't change anything yet: each one is *staged*, and listed
  under "Changes".
- Under the changes, the report says what they would do: rows that lose a value, values that can't be converted to a
  new type, saved queries and views that use a renamed or removed field, and notes whose blocks will stop working.
  A change that would break the file is refused, with the reason.
- Renaming a field or a table also updates `primary_key`, `display`, `table` and `default_table`, and (with the box
  ticked) the saved queries and views. Code blocks in notes are never rewritten: the report lists them instead.
- **Apply** saves every staged change at once. The old file is kept as `library.yaml.bak`.
- A table's key can't be removed or change type, and `authors` can't be removed while books refer to it.

To make a new database, run **New database** from the command palette: it creates `Databases/<name>.yaml` and
opens the editor on it, ready for a first table.

Try it on this block:

```sdb
db: library
sql: SELECT a.name AS author, b.title, b.year FROM books AS b JOIN authors AS a ON b.author_id = a.id ORDER BY a.name
view: table
```
