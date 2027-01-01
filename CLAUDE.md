# Simple DB — notes for Claude

Obsidian plugin (desktop and mobile): a small relational database, schema and data together, in one YAML file per
database in the vault, with forms, `sdb` code blocks running SQL-like queries, and table, list, cards and template
views. Plain JavaScript, no runtime dependencies, no bundler: `tools/build.mjs` joins `src/` files in the order listed
in `tools/files.json`. Same conventions as Kevin's Threat Modelling, Neon Work and Simple Glossary plugins.

## Read first
- `SPEC.md`: what the plugin does. It is the specification: change it first, then the code.
- `DESIGN.md`: how it is built (architecture, modules, milestones in §15).
- `docs/status.md`: what is released, what is next, the checks to run. Read it first in a new chat, keep it up to date.
- `MAP.md`: every source file with its functions (regenerate: `node tools/map.mjs`). Find code there first.

## Build and test
- `node tools/build.mjs` → `dist/simple-db/{main.js,styles.css,manifest.json}`, the manifest copied to the repo root,
  and a copy in `sample vault/.obsidian/plugins/simple-db/` (committed, so the sample vault works without a build:
  commit it with every change to `src/`). It also copies `README.md` and
  `docs/advanced.md` into `sample vault/Guide/` as notes (`tools/vault-docs.mjs`); never edit those notes.
- `node --test test/*.test.mjs` runs the tests (real source files, a small Obsidian stand-in in `test/load.mjs`).
- `node tools/check.mjs`: no eval, shell, notifications or HTML strings in the build; network use and vault writes
  only in the files it allows; every src file listed; file sizes.
- `node tools/vendor-yaml.mjs` refreshes `src/vendor/yaml.js` (the YAML library, one vendored file; never edit it).
- `node tools/make-templates.mjs` writes `src/core/templates-data.js` from `templates/`: run it after changing a template.
- `tools/setup-repo.sh [--dry-run]` sets up git and GitHub once. `tools/release.sh [X.Y.Z] [--dry-run]` releases a
  version (needs `docs/release-notes/X.Y.Z.md`); GitHub Actions (`.github/workflows/release.yml`) drafts the release,
  which the script publishes.

## Rules
- Never change the user's notes unasked. Database files change only through the save pipeline (validate, re-read
  and compare, `.bak`, one write).
- Local only, apart from image URLs: no `child_process`, no `eval`, no `innerHTML` with data.
- Top-level names start with `sdb` / `Sdb`, because the build joins every file into one scope.
- Keep the file format backwards compatible once released; keep settings keys and command ids.
- Use British English in UI text and docs.
- Files: one job each, target under 400 lines (soft cap 500). New feature = new file + entry in `tools/files.json` +
  `node tools/map.mjs`.
- Every bug fixed gets a unit test or a check. Commits have no Claude attribution lines (no "Co-Authored-By: Claude",
  no "Claude-Session"); the author is Kevin Mulholland.
