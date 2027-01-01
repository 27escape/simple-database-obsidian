# Editing

Every block here can change the data in `Databases/library.sdb`. Each change is checked first, a copy of the old
file is kept as `library.sdb.bak`, and the file is written in one go.

## Edit in place

Tap a title or a year to change it: Enter saves, Esc cancels. Tick "owned" to save it at once. The `⋯` at the end
of a row has Edit row and Delete row, and after a delete the block's own `⋯`
menu has Undo delete, until you close Obsidian. "Add row" opens the form for a new book; its author picker ends with
"New authors…", which adds an author without leaving the form.

```sdb
db: library
sql: SELECT id, title, year, owned FROM books ORDER BY id
view: table
```

## Open the form from a list

Tap an author to edit them. Deleting an author who still has books is refused, and the books are listed: try it on
Terry Pratchett with the `⋯` menu of the authors table below.

```sdb
db: library
sql: SELECT name, country, born FROM authors ORDER BY name
view: list
```

```sdb
db: library
sql: SELECT id, name, country FROM authors ORDER BY id
view: table
```

## An edit button in a template

`{{edit}}` puts a pencil where the template says, here in the last column of a table.

```sdb
db: library
query: books_with_authors
view: template
template_before: |
  | Title | Author | |
  | --- | --- | --- |
template: "| {{title}} | {{author}} | {{edit}} |"
```
