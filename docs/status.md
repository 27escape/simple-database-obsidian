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
- Not released. The manifest says 0.0.1 and `minAppVersion` 1.5.0: check that against the APIs used before the
  first release.

## Next

- M2 (registry and saving) from DESIGN.md §15. Notes carried over from M1:
  - The save pipeline must validate only the rows a change touches. Existing data warnings must not block
    unrelated saves (SPEC §9: data problems keep the file editable).
  - Missing autoindex ids repaired in memory are written by the next save.

## Checks before a release

- `node tools/build.mjs && node --test test/*.test.mjs && node tools/check.mjs`
- The manual checklist in `docs/manual-tests.md` on desktop and one phone (once it exists).
