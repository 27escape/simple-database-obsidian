# Welcome to the Simple DB sample vault

Simple DB keeps a small database, schema and data together, in one YAML file per database, and shows it in your notes
with `sdb` code blocks. This vault has everything set up: open a note below and try it. Nothing here is precious, so
add, edit and delete freely.

## The databases

All of them live in `Databases/`.

| File | What it holds | What it shows |
|---|---|---|
| `library.sdb` | authors and books | links between tables, tags, choices, ratings, book covers, links to notes |
| `contacts.sdb` | people | text checked against patterns (phone, postcode, email), today's date filled in, tick boxes |
| `projects.sdb` | projects, tasks, tags | dates with times, multichoice, a many-to-many join, subtasks |
| `recipes.sdb` | recipes | a text key, numbers with limits, cards with pictures (one from the web) |
| `store.sdb` | employees, customers, invoices | Chinook, a sample shop: more rows and a chain of links |
| `music.sdb` | genres, artists, albums, tracks | Chinook's music: 498 tracks, a page at a time |
| `broken.sdb` | birds | broken on purpose: a file that can't be read |
| `problems.sdb` | owners, pets | broken on purpose: a read-only file, with warnings |

`import-me.csv` is a CSV file to try *Import CSV into table* on.

### They are just YAML files

A `.sdb` file is plain YAML text, the same as a `.yaml` file. The `.sdb` ending is only there so Obsidian lists the
files in its file explorer and opens them in Simple DB: click one to see its data. The sidebar button (the database
icon) opens your default database the same way. To read or edit a file as text, open it in any text editor; to get
YAML colours in VS Code, add `"files.associations": { "*.sdb": "yaml" }` to its settings.

## Start here

Read these in order, or jump to what you need. Each stands on its own.

1. [[Views]]: the same data as a table, a list and cards, and switching between them.
2. [[Editing]]: edit in place, the row form, adding and deleting rows.
3. [[Templates]]: build Markdown from the data, such as sections or a table.
4. [[Contacts]]: patterns, default values and tick boxes.
5. [[Projects]]: joins, including a LEFT JOIN, a table linked to itself, and many-to-many.
6. [[Recipes]]: a text key, limits, and cards with pictures.
7. [[Images]]: image fields, sizes, and pictures from the web.
8. [[Store]]: Chinook, with hundreds of rows.
9. [[Schema]]: change tables and fields, and make a new database.
10. [[CSV]]: export to and import from spreadsheets.
11. [[Commands]]: the commands, the database list and the settings.
12. [[Problems]]: what happens when a database file has mistakes.

## Hotkeys worth setting

In **Settings → Hotkeys**, search for "Simple DB" and give a key to the commands you'll use most:

- **Open database list**: every database, with Enter to add a row, Shift+Enter to browse a table, and Ctrl/Cmd+Enter
  to edit the schema.
- **Add row to …**: one command per database (such as *Add row to library*), for quick entry from anywhere.
- **Browse table**: a whole table in its own tab.
- **Export table to CSV**: for taking data into a spreadsheet.

## More

The [[README]] and the full [[Specification]] are in the `Guide` folder, copied there when the plugin is built.
