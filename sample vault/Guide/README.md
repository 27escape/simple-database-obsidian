> [!info] Copied from `README.md` in the plugin's repository when the plugin is built. Edit that file, not this note.

# Simple DB

An Obsidian plugin that keeps a small relational database in one human-readable YAML file in your vault: its tables,
fields, rows and saved queries together. Enter and edit rows with forms, run SQL-like queries in `sdb` code blocks,
and show the results as a table, list, cards or your own Markdown template. It works the same on desktop and mobile.

> [!NOTE]
> Not released yet. The plan is in [[Specification]] (what it does) and [DESIGN.md](https://github.com/27escape/simple-database-obsidian/blob/main/DESIGN.md) (how it is built).

## Try it

Clone the repository, run `node tools/build.mjs` (Node 20 or later, nothing to install), then open the
`sample vault` folder as a vault in Obsidian. The plugin is already enabled there.

## For developers

- `node tools/build.mjs` builds `dist/simple-db/` and copies the build into the sample vault.
- `node --test test/*.test.mjs` runs the tests; `node tools/check.mjs` checks the build's rules.
- `tools/setup-repo.sh` sets up git and GitHub once; `tools/release.sh X.Y.Z` makes a release.
- See [CLAUDE.md](https://github.com/27escape/simple-database-obsidian/blob/main/CLAUDE.md) for the layout and the rules.

## Licence

MIT, see [LICENSE](https://github.com/27escape/simple-database-obsidian/blob/main/LICENSE).
