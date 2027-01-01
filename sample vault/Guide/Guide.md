> [!info] Copied from `README.md` in the plugin's repository when the plugin is built. Edit that file, not this note.

# Simple DB

An Obsidian plugin for keeping lists of things: books, tasks, expenses, contacts, recipes. Each list is a small
database you edit like a spreadsheet, and you can show any part of it in your notes. It works on computers, phones
and tablets, and everything stays in your vault.

> [!NOTE]
> **0.1.0:** first release. See [the release notes](https://github.com/27escape/simple-database-obsidian/blob/main/docs/release-notes/0.1.0.md).

## Install

Simple DB isn't in Obsidian's community plugin list yet. Until it is, there are two ways to install it:

- **With BRAT:** install the *BRAT* plugin, choose *Add beta plugin*, and give it `27escape/simple-database-obsidian`.
- **By hand:** download `main.js`, `manifest.json` and `styles.css` from the
  [latest release](https://github.com/27escape/simple-database-obsidian/releases/latest) into
  `<your vault>/.obsidian/plugins/simple-db/`, then turn on *Simple DB* in Settings → Community plugins.

It needs Obsidian 1.5.7 or later. To try it first, clone the repository and open its `sample vault` folder as a vault:
the plugin is already there, and the *Welcome* note says where to start.

## 1. Make a database

Run **New database** from the command palette and pick one of ten templates: contacts, tasks, books, films and TV,
recipes, home inventory, expenses, collections, events and trips, or a vehicle log. Keep the example rows to see how
it works, or leave them out. You can also start with a blank one, or from a CSV file saved out of a spreadsheet.

## 2. Add and change rows

A database opens as a grid. To open it again later, click it in the file explorer (it is in the `Databases` folder),
or use the database button in the sidebar.

- **Type in the empty last row** to add a row. **Click a cell** to change it.
- Tab, Enter and the arrow keys move around as in a spreadsheet, and each cell saves when you leave it.
- A value that doesn't fit, such as a word in a number column, stays in its cell with the reason under it until you
  put it right.
- The **⋯** at the end of a row opens the row as a form, or deletes it. After a delete, press
  **Undo**, or choose **Undo delete** in the **⋯** menu above the grid at any time until you close Obsidian.
- The search box finds rows by any text in them, and the buttons beside it show the rows as a list or cards.

On a phone a database opens as a list. Tap a row to open it as a form, or **+** to add one.

## 3. Change the columns

Click a column's heading to rename it, sort by it, delete it, or change **what it holds**: text, a number, yes or no,
a date, one choice from a list, tags, an image, or a link to a note. The **+** after the last heading adds a column.

If a change would lose or not suit something already there, you are told how many rows before it happens.

## 4. Show it in a note

Press **Insert into note** above the grid, or run it from the command palette while writing. Choose a table, a list or
cards, which rows you want (such as only the books whose status is *Reading*), and their order. You see the rows as you
choose.

What goes in the note stays up to date, and you can change the rows from there too. Its **⋯** menu opens the database,
or saves the rows shown as a CSV file.

## Where your data is, and how it is kept safe

- Each database is one plain text file, `Databases/<name>.sdb`, that any text editor can open. You can choose another
  folder in the settings.
- Each save first checks that nothing else has changed the file, such as sync from another device. If something has,
  you choose which version to keep. The version before is kept beside it, as `<name>.sdb.bak`.
- That is one copy, not a history: your vault's backup or sync is the real safety net.
- A file that has been damaged is never written to. **Validate database** says what is wrong, and on which line.
- **Export table to CSV** and **Import CSV into table** take rows to and from a spreadsheet.

A database can have up to 500 rows and 15 columns (counting a hidden id), so that it works well on a phone. Comments
typed into a database file by hand aren't kept. If you rename an image file, choose it again in its row.

## More power, if you want it

Turn on **Show advanced features** in the settings for several linked tables in one database, SQL, your own Markdown
layouts, rules for what a value may look like, and quick commands for adding rows. These are experimental in 0.1.0, and
are described in [[Advanced features|Advanced features]].

## Privacy

Simple DB makes no network requests of its own. Images given as web addresses are shown by Obsidian from the web; a
setting can block that. It writes only your database files and their `.bak`, CSV files
you export, images you ask it to save, and the blocks it puts in your notes.

## For developers

Plain JavaScript with no dependencies to install and no bundler (Node 20 or later).

- `node tools/build.mjs` builds `dist/simple-db/` and copies the build into the sample vault.
- `node --test test/*.test.mjs` runs the tests; `node tools/check.mjs` checks the build's rules.
- `tools/setup-repo.sh` sets up git and GitHub once; `tools/release.sh X.Y.Z` makes a release.
- [SPEC.md](https://github.com/27escape/simple-database-obsidian/blob/main/SPEC.md) says what it does, [DESIGN.md](https://github.com/27escape/simple-database-obsidian/blob/main/DESIGN.md) how it is built, and [CLAUDE.md](https://github.com/27escape/simple-database-obsidian/blob/main/CLAUDE.md) the
  layout and the rules.

## Licence

MIT, see [LICENSE](https://github.com/27escape/simple-database-obsidian/blob/main/LICENSE).
