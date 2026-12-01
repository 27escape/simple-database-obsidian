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
- Not released. The manifest says 0.0.1 and `minAppVersion` 1.5.0: check that against the APIs used before the
  first release.

## Next

- M3 (query engine) from DESIGN.md §15. Notes carried over from M2:
  - The Reload / Overwrite conflict prompt and the first caller of `plugin.save` arrive in M5. "Overwrite" calls
    `plugin.save(name, mutate, { force: true })`; "Reload" calls `registry.forget(path)`.
  - `sdbSave` refuses only errors. Checking each value before a save is the form's job (M5).
  - For the M7 settings tab: check values, not just types (positive whole numbers; normalise the folder: trim,
    strip `./`, collapse `//`). When the folder changes, clear the registry cache and emit for the names that came
    or went (today old entries stay cached and nothing is emitted).
  - Known small gap: a file renamed during a save gets a stray `<old path>.bak` and its cache entry under the old
    path (a window of milliseconds).

## Checks before a release

- `node tools/build.mjs && node --test test/*.test.mjs && node tools/check.mjs`
- The manual checklist in `docs/manual-tests.md` on desktop and one phone (once it exists).
