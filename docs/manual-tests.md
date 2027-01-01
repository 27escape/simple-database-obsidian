# Manual tests

Run these in the sample vault (`sample vault/`, after `node tools/build.mjs`). Tick each line; note anything odd in the
release notes.

# Before every release

Twelve checks (SPEC.md §14.9), on a computer and on one phone where they apply, with **Show advanced features** off until
the last.

- [ ] 1. New database → Recipes: create it with the example rows, and again under another name without them. Each opens
      in its tab.
- [ ] 2. New database → Blank. New database → Start from a CSV file → `Databases/import-me.csv`: sensible columns, eight
      rows.
- [ ] 3. In `books`, add three rows using only the keyboard (on a phone, with **+**).
- [ ] 4. Edit one cell of each kind: text, a number, yes or no, a date, pick one, tags, an image, a link to a note
      (add a column for any kind the database hasn't got).
- [ ] 5. Type 9 as a rating: it stays in the cell, marked, with the reason. Put it right and it saves.
- [ ] 6. Delete a row, then press Undo: it comes back in its place. Delete two more, wait for the notices to go, and use Undo
      delete in the ⋯ menu twice.
- [ ] 7. Add a column, rename it, change what it holds from Text to Number with a word in it (it says so first), and
      delete it.
- [ ] 8. Sort by a heading, both ways. Search. Switch to the list and the cards: the search stays.
- [ ] 9. Insert into note: a table, a list and cards.
- [ ] 10. Insert only the books whose status is *Reading*, then change a row from the note.
- [ ] 11. Open a row as a form, change the file in a text editor and save it, then save the form: it offers Reload and
      Overwrite.
- [ ] 12. Turn on Show advanced features and open `library`: it opens on `books_with_authors`, and **All rows** shows the
      grid.

Then `tools/release.sh 0.1.0 --dry-run` ends with `Done: Simple DB 0.1.0`, and the guide and release notes read right.

# Advanced features: run when their code changes

Turn on **Show advanced features** first.

## Views (M4)

Open [[Views]] and [[Templates]] in reading view and in live preview.

- [ ] Every block renders, with no red error box.
- [ ] The cards block shows two cards; the table block shows Terry Pratchett's book; the list shows four lines.
- [ ] Tapping a table header sorts by it: up (▲), then down (▼), then back to the query's order.
- [ ] With more than 50 rows (or `rowsPerPage` lowered in `data.json`), the pager shows `Page 1 of N` and moves.
- [ ] The view switcher changes the view at once and writes `view: <type>` into the block; the note's other lines
      are untouched. Undo (Ctrl/Cmd+Z) restores the line.
- [ ] Choosing Template on a block without a template shows the hint and keeps the view.
- [ ] A link cell (`note` in authors) opens the note when clicked.
- [ ] The template examples render as headings, as one Markdown table with `*4 books*` under it, and as a list from
      [[Book row]]. Editing [[Book row]] updates the third block.
- [ ] Edit `Databases/library.sdb` by hand (change a title) and save: the blocks update without reopening the note.
- [ ] Change `on_delete: restrict` to `on_delete: cascade` in `library.sdb`: the blocks still show their data under a
      banner naming the problem, and the switcher no longer writes `view:`. Change it back.
- [ ] Break the YAML (delete a `}`): blocks show `library.sdb can't be read: line …`. Fix it again.
- [ ] Write `db: nope` in a block: it shows `No database named nope`, and the rest of the note is fine.
- [ ] Light and dark themes both look right.

On a phone:

- [ ] A table with more than 5 shown columns (`SELECT * FROM books`) shows as cards, with "Shown as cards on a
      phone"; `mobile_fallback: false` keeps the table, which scrolls sideways.
- [ ] Switcher and pager buttons are easy to tap.

## Editing (M5)

Open [[Editing]].

- [ ] Add row: the form opens with `status: unread` and `owned` ticked; Save stays disabled until title
      and author are set; a bad year (`99`) shows "must be at least 1000" under the field.
- [ ] "Save and add another" saves and clears the form for the next row.
- [ ] A date field is one box: its calendar button picks a date, and typing a date in the device's format works.
- [ ] Typing only part of a date (`16/mm/yyyy`) shows "Finish the date, or clear it" and Save stays disabled, even
      for a date that isn't required; the same for a date and time missing its time; clearing the box is fine.
- [ ] In a new author, the `note` field is labelled "note (link to a note)"; typing suggests notes from the vault;
      picking one stores `[[Note]]`; a name with no note yet is accepted, shows as an unresolved link in views, and
      clicking it creates the note.
- [ ] In the author picker, type to filter; "New authors…" opens a second form; saving it selects the new author.
      Cancel the book: a notice says the new author was kept.
- [ ] Tap a title in the table: edit, Enter saves; Esc cancels; clicking away saves; an invalid value keeps the editor
      with the message.
- [ ] Tick "owned": it saves at once.
- [ ] Row menu `⋯`: Edit row opens the form; Delete row on a book deletes it at once, with Undo.
- [ ] Delete an author who has books: refused, with the books listed, and nothing written.
- [ ] Tap an author in the list: the form opens. The pencil in the template opens that book's form.
- [ ] Open a form, edit `library.sdb` by hand and save it, then Save the form: the prompt offers Reload and
      Overwrite. Reload keeps the form open saying the change wasn't saved; Overwrite saves.
- [ ] Set `on_delete: cascade` by hand: blocks show the banner with "Validate database", which lists the problem with
      its line; nothing can be edited, added or deleted. Change it back.
- [ ] `library.sdb.bak` holds the file as it was before the last save.

On a phone:

- [ ] Forms are full-screen; buttons, picker rows and the `⋯` menus are easy to tap.
- [ ] A full-screen form fits above the keyboard and the browser bars (no Save button hidden below the screen).
- [ ] A tag's `×`, the multichoice options and the "owned" cells are easy to tap; tapping anywhere in an "owned" cell
      ticks it.
- [ ] Typing a tag and a comma on the phone keyboard (Gboard on Android especially) adds the tag.
- [ ] With a Japanese or Chinese keyboard, Enter to confirm a word in a tag, title or author search doesn't add the tag
      or submit the form.
- [ ] A table at 500 rows: Add row is greyed out and the bar says why.

## Schema editor (M6)

Open [[Schema]] and use Edit schema in the block's `⋯` menu.

- [ ] The tabs show authors and books; the meter says "8 of 15 fields"; the key (`id`) has no Remove.
- [ ] Add field `shelf` (text, default `A1`), Apply: every book row gets `shelf: A1`; the block shows the column.
- [ ] Rename `authors.name` to `full_name` with "Also update saved queries and views" ticked: Apply, then check that
      `display:` and the saved queries in `library.sdb` say `full_name`. Rename it back with the box unticked: the
      report says which saved queries will break.
- [ ] Change `books.status` to boolean: the report lists the rows that can't convert; Undo (×) the change.
- [ ] Remove `authors.name`: the report says `books.author_id` will show keys. Undo it.
- [ ] Remove table `authors`: refused, because `books.author_id` refers to it.
- [ ] New table `shops` with a text key `code`; Apply; it appears with `primary_key: code`. Remove it again.
- [ ] Rename table `authors` to `writers`: the report lists [[Schema]] and other notes whose blocks will break
      (blocks are not rewritten). Undo.
- [ ] New database → Blank → `shops`: `Databases/shops.sdb` is created and opens; Edit schema in its `⋯` menu adds a
      second table. Delete the file again.
- [ ] Edit `library.sdb` by hand while the editor is open, then Apply: the Reload / Overwrite prompt appears.
- [ ] With `on_delete: cascade` set by hand, Edit schema is gone from the `⋯` menu, and the command says to fix the
      file first.

On a phone:

- [ ] The editor is full-screen; tabs, field buttons and Apply are easy to tap.

## Commands and settings (M7)

Open [[Commands]].

- [ ] Command palette, "Simple DB": New database, Insert into note (while editing a note), Edit schema, Validate
      database, Insert query block, Open database list, Open default database and one "Add row to" per database. None has a hotkey.
- [ ] Open database list: Enter on `library` opens the books form; Shift+Enter opens its tab;
      Ctrl/Cmd+Enter opens the schema editor.
- [ ] Ribbon button in [[Commands]] opens library in its tab (the `simpledb` property). Change the property to `nope`:
      "No database named nope", then the list.
- [ ] Insert query block with the cursor after text on a line: the block starts on a new line. With a selection: the
      selection is replaced.
- [ ] Settings → Database folder: type `Work` slowly. The count changes as you type; nothing is indexed and no "Add
      row to" commands appear until Enter or leaving the box. `../x` shows "The folder must be inside the vault".
      Put it back to `Databases`.
- [ ] Rows per page `0`: refused with the message. `10`: blocks re-render with 10 rows a page.
- [ ] Set Default database to library, then rename `library.sdb` to `books.sdb`: the setting says books. Rename it
      back. Delete a copy set as default: the setting goes back to None.
- [ ] Turn off library under Add row commands: "Add row to library" leaves the palette at once; turn it on again and
      it returns.
- [ ] A database with no tables (`scratch.sdb` holding `version: 1` and `tables: {}`), then Add row to scratch: "scratch has no tables yet; add
      one with Edit schema". Delete `scratch.sdb`; Add row to scratch says "No database named scratch".

On a phone:

- [ ] The ribbon button and the palette commands work; the database list's Open and Edit schema buttons are easy to tap.

## Images (M8)

Open [[Images]].

- [ ] The table shows three small covers and one placeholder (*Normal People*); hovering the placeholder says
      `File not found: …`. Cards show them large; the list at 80px.
- [ ] The template shows each cover with its link as text.
- [ ] Tap a cover in the table: the form opens (no inline editor). Choose… lists the svg covers; choosing one updates
      the preview. Type `[[gone.png]]`: the preview says `File not found: gone.png`.
- [ ] Set a cover to an https image URL: it shows live. Turn on Block images from the web: every block shows the
      placeholder ("Web images are blocked in settings"), and the form preview says so. Turn it off again.
- [ ] Turn on Download and store, save a book with an https cover: shortly after, the field is
      `[[…/library-books-<id>-cover.<type>]]` and the file is in the attachments folder. Save it again with a URL
      that 404s: the notice says `Couldn't store the image for books <id>: Download failed (status 404)` and the URL
      stays.
- [ ] A URL that serves a web page (HTML) as `image/png`: refused with `Not a png, jpg, gif, webp or svg image`;
      nothing is written.
- [ ] Download web images on a database with two URL covers: it asks first, then `Stored 2 images`.
- [ ] Rename a cover file in the vault: Obsidian updates links in notes but not in the YAML, so the cover shows the
      placeholder until the field is edited (expected in v1).
- [ ] Make a long table (100+ rows with covers): scrolling loads images as they appear.

On a phone:

- [ ] Covers show in all views; the Choose… button is easy to tap; the form preview fits the screen.

## CSV (M9)

Open [[CSV]].

- [ ] Export table to CSV → library → books: `Databases/library-books.csv` appears with the notice `Exported 4 rows to
      Databases/library-books.csv`. Export again: `library-books-2.csv`. Open one in a spreadsheet (Excel, Numbers,
      LibreOffice): one column per field, genres like `fantasy;comedy`, accents and the quoted title intact.
- [ ] In [[CSV]], sort the block by year (descending), then choose Export CSV in its `⋯` menu: `Advanced/CSV-library.csv`
      has title, author, year, newest first, every row.
- [ ] Save a CSV from a spreadsheet (it may add a BOM and CRLF line endings, and quote a cell with a line break) and
      import it: the header maps and the multi-line cell arrives whole.
- [ ] Guided import of `Databases/import-me.csv` into library → books: `6 rows ready, 2 fail`, the mapping with
      `notes` ignored, the id warning, rows 5 and 6 failing with reasons, rows 2 and 4 renumbered, resolved authors.
      Cancel: nothing changes. Import 6 rows: one save, `.bak` written, `new-fiction` in the genre options.
- [ ] Open the import preview again, add a book in another tab, then press Import: the modal says `The database
      changed while the preview was open; check the preview again` and the preview shows the new ids.
- [ ] Save a CSV with semicolons as separators (a European spreadsheet setting) and import it: the message says the
      file may use semicolons.
- [ ] Undo the guided import with File recovery or by restoring `library.sdb.bak`, so the sample stays as shipped.

On a phone:

- [ ] Both exports work and the files appear next to the database and the note. The import preview is full screen,
      its lists scroll, and the buttons are easy to tap.

## Sample content (M10)

Open [[Start here]].

- [ ] Every link in it opens a note, and every database named in its table is in `Databases/`.
- [ ] [[Contacts]]: a phone number like `12345` is refused with the field's own message; a new row's form starts
      with today's date in `added`.
- [ ] [[Projects]]: a new project's `started` is now; the many-to-many, LEFT JOIN and subtask blocks show rows; the
      checklist's edit buttons open each task.
- [ ] [[Recipes]]: the menu shows six cards with pictures, the Victoria sponge loaded from the web (and a placeholder
      with *Block images from the web* turned on); a slug with a capital letter is refused.
- [ ] [[Problems]]: the `broken` block shows the error with a line and column; the `problems` block shows the banner, and
      Validate database lists one error and three warnings with their lines.
- [ ] [[Store]]: the tracks table pages through 498 rows quickly, sorting by a header is quick, and changing the
      country parameter changes the invoices.
- [ ] Open database list shows every sample database, `broken` and `problems` included.

On a phone:

- [ ] [[Store]] scrolls and pages smoothly; the Recipes cards fit the screen.

## Keyboard, screen readers and phones (M11)

Before the first release, on desktop with the keyboard only (no mouse or trackpad):

- [ ] In [[Views]], Tab reaches each header of the table block; Enter sorts by it (▲, ▼, off) and a focus ring shows
      where you are.
- [ ] In [[Editing]], Tab to a title cell and press Enter: the inline editor opens; Enter saves, and focus doesn't
      reopen the editor. Tab to a list row or a card and press Space: the form opens.
- [ ] Add row: in the author picker, type `ter`, press Down, then Enter: Terry Pratchett is chosen and the form stays
      open. Enter with nothing highlighted saves the form (when it's valid).
- [ ] Press Up from the picker's search box: "New authors…" is highlighted; Enter opens the nested form.
- [ ] In a new author's `note` field, type `le`, press Down and Enter: the note is picked. Type again and press
      Escape: the suggestions close and the form stays; Escape again closes the form.
- [ ] Open database list: Up and Down move the highlight, Enter adds a row.

With a screen reader (VoiceOver on macOS, then VoiceOver on iOS and TalkBack on Android):

- [ ] In the books form, each field is read with its name ("title, edit text"; "status, pop-up button").
- [ ] Type `99` as the year: the field is read as invalid with "must be at least 1000".
- [ ] Try to save over a changed file (as in the M5 checks): the form's error line is announced.
- [ ] In the author picker, Down reads each author as an option, and the chosen one as selected.
- [ ] A sorted header is read as sorted ascending or descending; a missing cover is read as an image with its reason.

On iOS (iPhone) and on Android, run every "On a phone" item in the sections above, then:

- [ ] The bar's buttons and its `⋯` menu, the banner's Validate database, table headers, note suggestions
      and the buttons in the delete, conflict, Validate, CSV and New database dialogs are all easy to tap.
- [ ] Light and dark themes both look right on the phone too.

## Database files, the database tab and aggregates (3 Dec 2026)

- [ ] The file explorer lists `Databases/*.sdb`. Clicking `library.sdb` opens a tab titled
      "books_with_authors (library)" showing that query; sorting, inline edits and Add row work.
- [ ] Click `contacts.sdb`: it opens on the grid. Click it again: no second tab.
- [ ] Set Default database to library and click the sidebar database button twice: one tab, brought forward.
- [ ] In a note with `simpledb: contacts` in its properties, the sidebar button opens contacts instead.
- [ ] Copy `contacts.sdb` to the vault root and click it: "contacts.sdb is outside the database folder
      (Databases/), so Simple DB doesn't read it". Delete the copy.
- [ ] Click `broken.sdb`: the tab shows the "can't be read" error, not "no tables".
- [ ] Rename `recipes.sdb` to `dishes.sdb` while its tab is open: the tab title follows. Rename it back.
- [ ] [[Store]]: the "Totals with aggregates" block shows one row: 412 invoices, 2328.6 takings, the first and latest
      invoice dates in the date format.
