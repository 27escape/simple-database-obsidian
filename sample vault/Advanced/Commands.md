---
simpledb: library
---

# Commands and settings

These need **Show advanced features** to be on: Edit schema, Insert query block, Open default database, and Add row
to.

Everything Simple DB does can be reached from the command palette (Ctrl/Cmd+P). Type "Simple DB" to see the list:

- **New database**: creates a database from a template, a blank one, or one from a CSV file, and opens it.
- **Edit schema**: choose a database; the schema editor opens on its default table.
- **Insert into note**: choose a database, a table, list or cards, which rows and their order. The block goes in at the
  cursor.
- **Validate database**: choose a database; its problems are listed with their lines.
- **Insert query block**: choose a database, then one of its saved queries or "All rows of" a table. The block goes
  in at the cursor, on a line of its own, like the one at the end of this note.
- **Open database list**: every database in the folder. Choose one to add a row to it.
- **Open default database**: opens the default database in a tab (see below).
- **Add row to library**: one command per database, which goes straight to its entry form.
- **Export table to CSV** and **Import CSV into table**: see [[CSV]].

## The database list

- **Enter** opens the entry form for the database's `default_table`, or asks which table.
- **Shift+Enter** opens the database in its tab instead.
- **Ctrl/Cmd+Enter** opens the schema editor.
- On a phone, which has no Shift key, each row has small **Open** and **Edit schema** buttons.

## The default database

The database icon in the left ribbon runs **Open default database**. It uses, in order:

1. the `simpledb` property of the note you are in. This note says `simpledb: library`, so from here it opens
   library, whatever the setting says;
2. the **Default database** setting;
3. otherwise the database list.

A property that names no database says so, then opens the list.

## Hotkeys

Simple DB ships no hotkeys. Bind your own in Settings → Hotkeys: search for "Simple DB". Ctrl/Cmd+Shift+D is a good
choice for **Open database list**. On a phone, pin the commands to the mobile toolbar instead.

## Settings

Settings → Simple DB has the database folder (with a count of the files found as you type; it is used when you
press Enter or leave the box), the date format, blocking web images, rows per page, the phone card fallback, storing
web images and the default database. Under **Add row commands**, turn a database off to hide its "Add row to" command
from the palette.

```sdb
db: library
query: unread_books
```
