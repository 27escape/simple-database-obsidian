# CSV

Simple DB moves rows in and out of a table as CSV, so you can open a table in a spreadsheet or bring rows in from
another app.

## Export

- **Export table to CSV** (command palette): choose `library`, then `books`. It writes
  `Databases/library-books.csv` next to the database: a header of field names, then one line per row. Values are
  written as stored: tags joined with `;`, booleans as `true`/`false`, an author as its id. Export again and you get
  `library-books-2.csv`; nothing is overwritten.
- **Export CSV** (the download button in a block's bar): writes the block's whole result, every page, with the
  block's columns and sort, to `Examples/CSV-library.csv` next to this note. Try it here: click the year header to sort
  first, and the file follows.

```sdb
db: library
sql: SELECT b.title, a.name AS author, b.year FROM books AS b JOIN authors AS a ON b.author_id = a.id
```

## Import

`Databases/import-me.csv` has eight books for `library.books`. Run **Import CSV into table**, choose
`Databases/import-me.csv`, then `library`, then `books`. The preview shows:

- **6 rows ready, 2 fail**, and the mapping (`title ← title` and so on), with the `notes` column ignored.
- A warning that numbers in `author_id` are matched as ids of authors already there.
- The rows that fail: row 5's author `Nobody` matches no author, and row 6's year 850 is below 1000.
- The renumbered rows: row 2 asks for id 2, which *The Dispossessed* has, so it gets a new id; row 4 has no id.
- Each ready row with its resolved author, such as `author_id 3 → Sally Rooney` (matched by name).

**Cancel** writes nothing. **Import 6 rows** adds them in one save, with a `.bak` as usual. Row 4 adds the new tag
`new-fiction` to the genre options and takes the default status `unread`.

If the database changes while the preview is open (say you add a book in another tab), Import refuses with "The
database changed while the preview was open; check the preview again" and shows the new preview.

Import only adds rows. It doesn't download web images: run **Download web images** afterwards for that.
