# Manual tests

Run these in the sample vault (`sample vault/`, after `node tools/build.mjs`) on desktop and on one phone before each
release. Tick each line; note anything odd in the release notes.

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
- [ ] Edit `Databases/library.yaml` by hand (change a title) and save: the blocks update without reopening the note.
- [ ] Change `on_delete: restrict` to `on_delete: cascade` in `library.yaml`: the blocks still show their data under a
      banner naming the problem, and the switcher no longer writes `view:`. Change it back.
- [ ] Break the YAML (delete a `}`): blocks show `library.yaml can't be read: line …`. Fix it again.
- [ ] Write `db: nope` in a block: it shows `No database named nope`, and the rest of the note is fine.
- [ ] Light and dark themes both look right.

On a phone:

- [ ] A table with more than 5 shown columns (`SELECT * FROM books`) shows as cards, with "Shown as cards on a
      phone"; `mobile_fallback: false` keeps the table, which scrolls sideways.
- [ ] Switcher and pager buttons are easy to tap.
