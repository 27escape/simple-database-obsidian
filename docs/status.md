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
- Not released. The manifest says 0.0.1 and `minAppVersion` 1.5.0: check that against the APIs used before the
  first release.

## Next

- M4 (read-only views) from DESIGN.md §15. Notes carried over:
  - Blocks run queries with `sdbRunQuery(db, sql, params, { now })`, which never throws; saved query problems are
    warnings of kind `query`.
  - SQL in a code block's `sql: >` folds line breaks into spaces, so a `--` comment would swallow the rest. Read the
    block's `sql` the way `sdbParseSql` in `core/parse.js` reads saved queries (folded text with `--` is re-read
    as `|` literal).
  - The ResultSet carries `keys` (every table's key) per row and `source.alias` per column, so a joined cell can link
    to its row.
  - From M2: the conflict prompt (Reload / Overwrite) and the first caller of `plugin.save` arrive in M5.
    "Overwrite" calls `plugin.save(name, mutate, { force: true })`; "Reload" calls `registry.forget(path)`.
    `sdbSave` refuses only errors; checking each value before a save is the form's job (M5).
  - For the M7 settings tab: check values, not just types (positive whole numbers; normalise the folder: trim,
    strip `./`, collapse `//`). When the folder changes, clear the registry cache and emit for the names that came
    or went.
  - Known small gap: a file renamed during a save gets a stray `<old path>.bak` and its cache entry under the old
    path (a window of milliseconds).

## Checks before a release

- `node tools/build.mjs && node --test test/*.test.mjs && node tools/check.mjs`
- The manual checklist in `docs/manual-tests.md` on desktop and one phone (once it exists).
