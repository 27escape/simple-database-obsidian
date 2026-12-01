# Status

Where Simple DB stands, what is decided, and what comes next. Read this before starting work in a new chat; update
it when something here changes.

## Now

- SPEC.md and DESIGN.md agreed (1 December 2026), reviewed with the paad skills.
- M0 (scaffold and tools) in progress: `tools/`, the release workflow and a placeholder plugin that loads.
- Not released. The manifest says 0.0.1 and `minAppVersion` 1.5.0: check that against the APIs used before the
  first release.

## Next

- `node tools/vendor-yaml.mjs` to add the YAML library, then M1 (core model) from DESIGN.md §15.
- DESIGN.md needs the follow-ups from the SPEC pushback review (one-to-many joins and the 10,000-row guard, primary
  key repair, rename-table rewriting, CSV ref matching order, download file names).

## Checks before a release

- `node tools/build.mjs && node --test test/*.test.mjs && node tools/check.mjs`
- The manual checklist in `docs/manual-tests.md` on desktop and one phone (once it exists).
