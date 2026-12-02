# Status

Where Simple DB stands, what is decided, and what comes next. Read this before starting work in a new chat; update
it when something here changes.

## Now

- SPEC.md and DESIGN.md agreed (1 December 2026), reviewed with the paad skills. DESIGN.md brought in line with the
  SPEC pushback decisions (1 December 2026).
- M0 (scaffold and tools) in progress: `tools/`, the release workflow and a placeholder plugin that loads.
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
- Not released. The manifest says 0.0.1 and `minAppVersion` 1.5.0: check that against the APIs used before the
  first release.

## Next

- M10 (sample content) from DESIGN.md §15: finish the hand-made databases and example notes, `Welcome.md`, the
  Chinook conversion script and its output, and the sample tests. Not started.
  Notes carried over:
  - Known M8 gaps: renaming or moving an image file doesn't update links in database files (Obsidian only rewrites
    links in notes), so the cover shows the placeholder until edited; only the row form triggers download and store
    (inline edits don't edit images, and CSV import doesn't download them: SPEC §9 says to run Download web images
    afterwards).
  - `sdbSave` refuses only errors; forms and inline edits check values first with `sdbCheckRowValues`.
  - Small M5 gaps found in review, not yet fixed: after an inline edit hits a conflict and Reload, its message is
    lost in the re-render; double-tapping "New …" opens two nested forms; the id a new-row form shows can differ from
    the one it saves after a concurrent insert; whitespace-only text passes `required` and text keys aren't trimmed;
    `-0` and integers above 2^53 aren't refused; a tags field without `options` starts its list from the new values
    only; comma-to-add in tags may not fire on Android keyboards and Enter isn't guarded during IME composition; the
    delete modal repeats its error on retries; joined boolean cells don't open their row; some touch targets (chip
    remove, multichoice and table checkboxes) are under 44px, the Add-row limit reason is only a tooltip, and
    full-screen modals use `100vh`; inline choice edits save on pick (fine) but other selects only on blur or Enter.
  - Small M4 gaps found in review, not yet fixed: a bad saved view used through `layout:` can give an unclear
    message; template notes are followed for edits but not renames or deletes, and `[[Note#Heading]]` isn't
    stripped; a non-Markdown `template_file` is read as text; two quick view switches can leave the note and the
    screen disagreeing; a ref whose display field is a date ignores the date format; leading spaces in the first
    template value can make an indented code block; elements are made with the global `document` (popout windows).
  - Known small gap: a file renamed during a save gets a stray `<old path>.bak` and its cache entry under the old
    path (a window of milliseconds).

## Checks before a release

- `node tools/build.mjs && node --test test/*.test.mjs && node tools/check.mjs`
- The manual checklist in `docs/manual-tests.md` on desktop and one phone (once it exists).
