# Status

Where Simple DB stands, what is decided, and what comes next. Read this before starting work in a new chat; update
it when something here changes.

## Now

- SPEC.md and DESIGN.md agreed (1 December 2026), reviewed with the paad skills. DESIGN.md brought in line with the
  SPEC pushback decisions (1 December 2026).
- M0 (scaffold and tools) done: `tools/`, the release workflow and a placeholder plugin that loads.
- M1 (core model) done (1 December 2026), on branch `m1-core-model`: the vendored YAML library, field types,
  parsing with positions, schema and row validation with primary-key repair, limits and status, and the
  deterministic serializer with its golden file. The sample vault has `Databases/library.yaml` (SPEC §11).
- M2 (registry and saving) done (1 December 2026), on branch `m2-registry-saving` (built on `m1-core-model`):
  settings with defaults (keys fixed), the registry (index of the database folder, duplicate-name refusal, cached
  load, vault events), and the save pipeline (checks the change, limits on growth, conflict check, `.bak`, one
  write, saves queued per file). Nothing is visible in Obsidian yet.
- M3 (query engine) done (1 December 2026), on branch `m3-query-engine` (built on `m2-registry-saving`): lexer,
  parser, binder and executor for the SPEC §6 subset (joins both ways, `WHERE` with three-valued logic, `LIKE`,
  `CONTAINS`, `IN`, `BETWEEN`, parameters, `today`/`now`, `ORDER BY`, `LIMIT`/`OFFSET`, `COUNT(*)`, the 10,000-row
  guard). Saved queries are checked on load (warnings of kind `query`). Nothing is visible in Obsidian yet.
- M4 (read-only views) done (1 December 2026), on branch `m4-read-only-views` (built on `m3-query-engine`): the `sdb`
  code block with table, list, cards and template views, saved layouts, pages, header sorting, the phone fallback,
  the error box, the read-only banner, and the view switcher writing `view:` into the block. Visible in the sample
  vault: [[Views]] and [[Templates]] in `Examples/`. Manual checklist: `docs/manual-tests.md`.
- M5 (editing) done (1 December 2026), on branch `m5-editing` (built on `m4-read-only-views`): the row form (live
  checks, defaults, ref picker with "New …", tags that grow), inline cell editing, tickable checkboxes, row menus,
  `{{edit}}` buttons, "Add row", delete with `restrict`, the Reload / Overwrite prompt, and the Validate panel (a
  modal, opened from the read-only banner). Sample: `Examples/Editing.md`.
- Changed after trying M5 in Obsidian (1 December 2026, SPEC §4): a date or datetime is one native input (calendar
  plus typing), not a picker beside a typed box; link fields say "(link to a note)", suggest vault notes as you
  type, store `[[Note]]`, and allow notes that don't exist yet (shown unresolved; clicking creates them).
- M6 (schema editor) done (1 December 2026), on branch `m6-schema-editor` (built on `m5-editing`): staged schema
  changes (add, remove, rename, retype and reorder fields; add, rename and remove tables) with an impact report
  before saving, renames that follow into keys, refs and (optionally) saved queries and views, type conversion, notes
  whose blocks will break, and the "New database" command. The editor is a modal, opened from each block's Edit
  schema button and after New database. Sample: `Examples/Schema.md`.
- M7 (commands and settings) done (2 December 2026), on branch `m7-commands-settings` (built on
  `m6-schema-editor`): the settings tab (typed values checked and saved on change; a live found-file count), settings
  applied as they change (a new folder re-indexes; display settings re-render blocks), the commands (Edit schema,
  Browse table, Validate database, Insert query block, Open database list, Open default database, one "Add row to"
  per database, hideable), the pick list (Enter, Shift+Enter browse, Ctrl/Cmd+Enter schema, row buttons on phones),
  the Browse table tab, the ribbon button and the `simpledb` property. The default database and the hidden list
  follow renames. `check.mjs` now refuses a top-level name declared in two files. Sample: `Examples/Commands.md`.
- M8 (images) done (2 December 2026), on `m6-schema-editor` (one branch while starting out): image fields show as
  images in every view and template, lazily loaded, at the block's `image_size` (small, medium, large or pixels),
  with a placeholder that says why one can't show; the form's image control (Choose… and a preview); the three image
  settings; download and store after a form save (type checked from the bytes, names from local data only); and the
  Download web images command. Sample: `Examples/Images.md`, with SVG covers in `Attachments/covers/`.
- M9 (CSV) done (2 December 2026), on `m6-schema-editor`: Export table to CSV (`<db>-<table>.csv` next to the
  database, read-only databases too), the Export CSV button in every block's bar (the whole result as shown, to
  `<note>-<db>.csv` next to the note), and Import CSV into table with a preview (mapping, warnings, failing rows,
  renumbered ids, resolved refs; one save that re-checks the outcome and refuses if the database changed). Design:
  `docs/superpowers/specs/2026-12-02-m9-csv-design.md`. Sample: `Examples/CSV.md` and `Databases/import-me.csv`.
- Small gaps fixed (2 December 2026), on `m6-schema-editor`: text of only spaces counts as empty and text keys are
  trimmed; whole numbers past ±2^53 are refused and `-0` is stored as `0`; one nested "New …" form at a time; the
  delete modal shows one error; a notice when a new row's shown id was taken meanwhile; tags without options start
  from the tags in use; commas typed on Android add tags and Enter is left to input methods; joined boolean cells
  open their row; an inline edit reloaded after a conflict says why; no global `document` (popout windows, now a
  check); the row limit is said in the bar; whole table cells tick; 44 px chips and options; `100dvh` forms; template
  notes followed through renames, deletes and creates, `#heading` ignored, non-Markdown refused; leading spaces in
  template values dropped; ref display dates use the date format; a bad saved view names itself; quick view switches
  leave the note on the last view; a save during a rename is refused.
- M10 (sample content) done (2 December 2026), on `m6-schema-editor`: `contacts.yaml`, `projects.yaml` (four
  tables, many-to-many through `task_tags`, subtasks), `recipes.yaml` (text key, SVG pictures and one Wikimedia
  photo), `broken.yaml` (unreadable) and `problems.yaml` (read-only, with warnings); Chinook as `store.yaml` and
  `music.yaml` from `tools/chinook/convert.mjs` (release v1.4.5's JSON, pinned by SHA-256; 498 tracks); example notes
  Contacts, Projects, Recipes, Problems and Store; `Welcome.md` rewritten; sample tests for every field type, the
  broken files, Welcome's links and the Chinook counts. Design: `docs/superpowers/specs/2026-12-02-m10-sample-content-design.md`.
- M11 (mobile and release) code done (3 December 2026), on `m6-schema-editor`: keyboard reach for sort headers,
  cells, list rows, cards and ref links (`src/ui/a11y.js`); the ref picker, link suggestions and database list as
  listboxes worked with the arrow keys; form labels tied to inputs and errors to fields, error lines announced;
  44 px touch targets and focus rings in `src/styles-touch.css`; `minAppVersion` 1.5.7 (for
  `getAvailablePathForAttachment`, checked by `test/build.test.mjs`); the user README; `docs/release-notes/0.1.0.md`;
  the M11 section of `docs/manual-tests.md`. Plan: `docs/superpowers/plans/2026-12-03-m11-mobile-release.md`. The
  id `simple-db` and name "Simple DB" are free in the community list (checked 3 December 2026).
- After the first Windows test (3 December 2026), on `m6-schema-editor`: databases are `.sdb` files (plain YAML;
  Obsidian lists them and opens them in Simple DB); a `.sdb` file, the sidebar button and Open default database open
  the database in a tab (`src/ui/database-view.js`) on its new `default_query`, else its first saved query, else a
  table, not the entry form; `SUM`, `AVG`, `MIN` and `MAX` beside `COUNT(*)` (`src/query/aggregate.js`). Design:
  `docs/superpowers/specs/2026-12-03-sdb-files-open-aggregates-design.md`; plan:
  `docs/superpowers/plans/2026-12-03-sdb-files-open-aggregates.md`; checks at the end of `docs/manual-tests.md`.
- Simple path (M12 to M14) built (1 January 2027), on branch `simple-path-build` (from `simple-path`): databases open on
  a grid (`src/ui/grid*.js` over `src/core/grid-model.js`), a list on a phone; New database starts from ten templates
  (`templates/`), blank or a CSV file; columns change from their headings (`src/ui/column-menu.js`); Insert into note
  (`src/ui/insert-note.js`); Undo after a delete; one ⋯ menu on each block; the rest behind Show advanced features.
  Browse table is gone. The sample vault, guide and release notes put the simple path first. Specified in SPEC.md §14.
  Tried in Chromium with a stand-in for Obsidian, not yet in Obsidian itself.
- Not released. The manifest says 0.0.1; `tools/release.sh 0.1.0` sets 0.1.0.

## Next

- Kevin confirms or changes the details marked Proposed in SPEC.md §14.
- Kevin's manual pass: the twelve checks at the top of `docs/manual-tests.md`, on desktop and one phone. The longer list
  under them is for the advanced features, which 0.1.0 labels experimental.
- Then the first release: `tools/release.sh 0.1.0` (fast-forwards `main`, tags, pushes, publishes the draft).
- Later: submit to the community list (a pull request to `obsidianmd/obsidian-releases`).
- Known gaps, in the release notes' Known limits: renaming or moving an image file doesn't update links in database files
  (Obsidian only rewrites links in notes); only the row form triggers download and store (inline edits don't edit
  images, and CSV import doesn't download them: SPEC §9 says to run Download web images afterwards).
- `sdbSave` refuses only errors; forms and inline edits check values first with `sdbCheckRowValues`.

## Checks before a release

- `node tools/build.mjs && node --test test/*.test.mjs && node tools/check.mjs`
- The twelve checks at the top of `docs/manual-tests.md` on desktop and one phone.
- `tools/release.sh X.Y.Z --dry-run` first.
