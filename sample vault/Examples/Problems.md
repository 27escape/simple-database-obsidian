# Problems

Two databases in this vault are broken on purpose, to show what Simple DB does with a file it can't trust. It never
changes such a file: you fix it by hand, and every block updates as soon as you save.

## A file that can't be read

`Databases/broken.sdb` has a row whose line is missing its closing `}`. The block shows the error, with the line and
column to look at, instead of a table.

```sdb
db: broken
sql: SELECT name FROM birds
```

Open `broken.sdb` in a text editor (Obsidian opens it in Simple DB, which can't read it), add the missing `}` at the end of the last line, and this block shows two birds.

## A file with problems

`Databases/problems.sdb` reads, but has one **error** and three **warnings**:

- **Error:** the field `owners.phone` has the type `telephone`, which doesn't exist. Errors make the whole database
  read-only: blocks still show the data, under a banner, but nothing can be edited, added or deleted.
- **Warning:** pet 2 points at owner 7, who doesn't exist.
- **Warning:** pet 3's age is `two`, not a whole number. It shows as typed, marked in red.
- **Warning:** pet 4 has no name, which is required.

```sdb
db: problems
sql: >
  SELECT p.name, p.age, o.name AS owner
  FROM pets AS p LEFT JOIN owners AS o ON p.owner_id = o.id
view: table
```

Press **Validate database** in the banner (or run the *Validate database* command) to see every problem with its line.
Change `telephone` to `text` and save the file: the banner goes and the table can be edited, while the warnings stay
until you fix those rows. Warnings never stop you editing.

## Putting them back

Both files are part of the sample, so undo your fixes when you're done, or use the File recovery core plugin.
