# Status

Where Simple DB stands, what is decided, and what comes next. Read this before starting work in a new chat; update
it when something here changes.

## Now

- SPEC.md and DESIGN.md agreed (1 December 2026), reviewed with the paad skills. DESIGN.md brought in line with the
  SPEC pushback decisions (1 December 2026).
- M0 (scaffold and tools) in progress: `tools/`, the release workflow and a placeholder plugin that loads.
- Not released. The manifest says 0.0.1 and `minAppVersion` 1.5.0: check that against the APIs used before the
  first release.

## Next

- `node tools/vendor-yaml.mjs` to add the YAML library, then M1 (core model) from DESIGN.md §15.

## Checks before a release

- `node tools/build.mjs && node --test test/*.test.mjs && node tools/check.mjs`
- The manual checklist in `docs/manual-tests.md` on desktop and one phone (once it exists).
