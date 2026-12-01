# M4 Read-Only Views Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An `sdb` code block in a note runs a query and shows the result as a table, list, cards or template, with pages, saved layouts, the mobile fallback, an error box, a read-only banner, and a view switcher that writes `view:` back into the block.

**Architecture:** The logic is pure and tested under Node:
- `block-config.js` reads and merges the block's settings;
- `views/display.js` turns values into display text;
- `template.js` is the template engine;
- `views/shape.js` picks the columns, sort, page and view;
- `note-write.js` edits the block's text.

The DOM parts are thin, and are tested against a small fake DOM in `test/dom.mjs`:
- `views/cells.js`, `views/table.js`, `views/list.js`, `views/cards.js`, `views/template-view.js` and `views/pager.js`;
- `block.js`, an `SdbBlock`, which is a `MarkdownRenderChild`.

Nothing in M4 edits data. Editing is M5.

**Tech Stack:** Plain JavaScript, the Obsidian API (`registerMarkdownCodeBlockProcessor`, `MarkdownRenderChild`, `MarkdownRenderer.render`, `Platform`, `vault.process`, `workspace.openLinkText`, `metadataCache.getFirstLinkpathDest`), the M1–M3 core, `node --test`.

**Spec:** `SPEC.md` (§7 code blocks, §8 views, §9 "Broken YAML", §10 settings `rowsPerPage`, `cardFallbackColumns`, `dateFormat`), `DESIGN.md` (§8.1–§8.3, §8.5, §11, §12, §13). Executors read both.

## Global Constraints

- Every top-level name starts with `sdb`, `Sdb` or `SDB_`. The build joins all files into one scope.
- `src/core/`, `src/query/`, `src/template.js`, `src/block-config.js`, `src/views/display.js` and `src/views/shape.js` are pure: no `app`, DOM or Obsidian API.
- **No HTML strings** (CLAUDE.md, `check.mjs`): build every element with `createEl`/`createDiv`/`createSpan`, and use `setText`, never `innerHTML`. Values reach Markdown only through `sdbEscapeMarkdown`.
- Only `src/note-write.js` writes to a note (`vault.process`). `check.mjs` already allows it.
- CSS uses Obsidian theme variables only, in `src/styles.css`, with every class prefixed `sdb-`.
- Settings used: `rowsPerPage` (50), `cardFallbackColumns` (5) and `dateFormat` (`YYYY-MM-DD`).
- Messages use British English in plain sentences.
- Files: target under 400 lines, cap 500. New files go into `tools/files.json` → `js` after `src/query/executor.js` and before `src/settings.js`, in the File Structure order, with `src/block.js` just before `src/plugin.js`.
- DOM code may use only the element API the fake DOM provides (Task 6). That keeps the tests honest about what renders.
- Each task ends green: `node tools/build.mjs && node --test test/*.test.mjs`, then `node tools/check.mjs` on its own, then `node tools/map.mjs`.
- Commits: author Kevin Mulholland, with **no** Claude attribution lines (CLAUDE.md).

## Review Focus

These will reach the views in real use, though the spec doesn't spell them out. Each has a test in the task named.

1. **Values that try to inject**: `*bold*`, `<b>`, `[[note]]`, `|` in a table template, `==mark==`, `%%`, `$x$`, `#tag` and line breaks, in a template. They must show as typed and never break a Markdown table (Task 3).
2. **A block edited by hand while it is shown**: when the switcher writes `view:`, the block's lines may have changed or moved. The write must be skipped then, never land in the wrong place. CRLF notes must keep CRLF (Task 5).
3. **A block in a broken state**: bad block YAML, an unknown database, a duplicate name, an unparseable file, a schema problem, a bad query, a bad template, or a template note that's missing. Each must give one clear message inside the block and never throw out of the block (Tasks 1 and 9).
4. **Bad values kept by M1, and empty values**: they must render in every view and in templates (as typed, marked bad, or empty), never crash a cell (Tasks 2 and 6).
5. **The database changing while a block is shown**: an outside edit, or a save from elsewhere, must re-render the block, on the same page where it still exists. Unloading the block must stop it listening (Task 9).

---

## File Structure

| File | Job |
|---|---|
| `src/block-config.js` | `sdbParseBlock`, `sdbResolveBlock`, `sdbCheckViewSettings`, `sdbValidateViews` |
| `src/views/display.js` | `sdbHasValue`, `sdbFormatDate`, `sdbColumnInfo`, `sdbCellText`, `sdbParseLink` |
| `src/template.js` | `SdbTemplateError`, `sdbEscapeMarkdown`, `sdbCompileTemplate`, `sdbRenderTemplate` |
| `src/views/shape.js` | `sdbShapeView` |
| `src/note-write.js` | `sdbSetBlockView`, `sdbWriteBlockView` |
| `src/views/cells.js` | `sdbRenderCell` |
| `src/views/pager.js` | `sdbRenderPager` |
| `src/views/table.js` | `sdbRenderTable` |
| `src/views/list.js` | `sdbRenderList` |
| `src/views/cards.js` | `sdbRenderCards` |
| `src/views/template-view.js` | `sdbRenderTemplateView` |
| `src/block.js` | `SdbBlock` |

Modified: `src/core/parse.js` (shares the folded-SQL reader), `src/core/validate.js` (calls `sdbValidateViews`), `src/imports.js`, `src/plugin.js`, `src/styles.css`, `test/load.mjs` (with the new `test/dom.mjs`), `test/samples.test.mjs`, `sample vault/`, `docs/manual-tests.md` (new), `docs/status.md`.

## Decisions this plan makes (the spec and design leave them open)

- **Images show as text until M8.** An image cell, or `{{cover}}` in a template, shows the stored link or URL as plain text. M8 brings the real images, lazy loading and sizes. This keeps M4 off the network.
- **Booleans are checkboxes, shown but not tickable**, until M5 adds editing. `{{edit}}` renders nothing until M5. There is no "Add row" button and no row menu yet. The `editable` and `add_button` keys are read and checked now, so blocks written today keep working.
- **The read-only banner** names the first problem (`library.yaml has problems, so it can't be changed: <problem>`). The "Validate database" button comes with the Validate panel in M5.
- **The mobile fallback uses `Platform.isPhone`**, because the spec says "on a phone screen", so tablets keep tables. A table falls back when it shows more than `cardFallbackColumns` columns.
- **Template values have line breaks turned into spaces**, so a value can never break a Markdown table row. Every ASCII punctuation character in a value is backslash-escaped. That covers Markdown, HTML and Obsidian's own syntax (`[[`, `==`, `%%`, `$`, `#`, `^`).
- **Date display format tokens:** `YYYY`, `MM`, `DD`, `HH`, `mm` and `ss`. Everything else in the format is kept as typed.
- **A view's settings merge** in this order, each overriding the one before (DESIGN §8.1): the saved view named by `layout` (its `type` read as `view`), then the saved query's `view`, then the block's own keys. With no view anywhere, the view is `table`.
- **Saved view keys are checked on load.** Unknown keys and bad values are warnings of kind `view` (M1 left this to M4).
- **`sort:` in a block** works like a saved view's `sort`: a list of `{ field, order }`, where `field` is a result column. It overrides the query's `ORDER BY`. Tapping a table header sorts for this session only (ascending, then descending, then back to off), and overrides both.
- **Each view lays out its fields this way:**
  - **List:** the first shown field is the title, and the next two are secondary, joined with ` · `.
  - **Cards:** the first field is the title, then a label and value for each other field. Empty values are left out.
- **Template notes** (`template_file` and the `_before`, `_after` and `_empty` variants) may be written as `[[Note]]` or a path. They are found with `getFirstLinkpathDest`, read with `cachedRead`, and the block re-renders when one of those notes changes.
- **Choosing the template view without a template** keeps the current view and shows a hint in the block: `Add template: to this block to use the template view`.
- **The view switcher writes `view:` only** when all of these hold: the block isn't `editable: false`, the database isn't read-only, `getSectionInfo` gives the block's lines, and those lines still hold the text that was rendered. Otherwise the switch lasts until the note is reopened (SPEC §8, DESIGN §8.3).

## Shared shapes

```js
// Block (from sdbParseBlock): the block's YAML keys, checked; plain object with the keys as typed
// Resolved (sdbResolveBlock): { ok: true, sql, params, settings } | { ok: false, message }
//   settings: { view, fields?, sort?, template?, template_file?, template_before?, template_before_file?, template_after?,
//               template_after_file?, template_empty?, mobile_fallback, editable, add_button }
// ColumnInfo (sdbColumnInfo): { key, label, field: FieldDef|null, kind, refDisplay: Map|null }
// Shaped (sdbShapeView): { view, fellBack, columns: number[] (indexes into rs.columns), rows: rs rows on this page,
//                          page (1-based), pageCount, total }
// ViewEnv: { app, sourcePath, settings (plugin settings), isPhone }
```

---

### Task 1: Block settings and saved views

**Files:** Create `src/block-config.js`. Modify `src/core/parse.js` and `src/core/validate.js`. Test: `test/block-config.test.mjs`.

**Interfaces:**
- Consumes: `YAML`, `sdbParseErrorMessage`, `sdbParseErrorPos` and `sdbClosest`.
- Refactor in `parse.js`: `sdbParseSql(cx, node)` becomes a call to the new `sdbSqlFromNode(text, node, value)`. This returns `value`, or, for a `BLOCK_FOLDED` scalar whose value contains `--`, the block re-read as `|` literal. The block reader shares it.
- Produces:
  - `sdbParseBlock(source) → { ok: true, block } | { ok: false, message }`. It checks every key and type:

    | Problem | Message |
    |---|---|
    | YAML error | `The sdb block isn't valid YAML: line L, column C: <library message>` |
    | not a map | `The sdb block must be YAML keys, such as db: library` |
    | unknown key | `Unknown key 'qeury' in the sdb block; did you mean 'query'?` (no hint when `sdbClosest` finds none) |
    | no `db` | `The sdb block needs db: with the database name` |
    | neither `query` nor `sql` | `The sdb block needs query: (a saved query) or sql: (a query)` |
    | both | `The sdb block has both query: and sql:; keep one` |
    | `view` | `view must be table, list, cards or template` |
    | `fields` | `fields must be a list of field names, such as [title, year]` |
    | `sort` | `sort must be a list such as [{ field: year, order: desc }]` |
    | `params` | `params must be keys and values, such as country: UK` |
    | `editable`, `add_button`, `mobile_fallback` | `<key> must be true or false` |
    | `db`, `query`, `sql`, `layout`, `template*` | `<key> must be text` |

    Block keys: `db`, `query`, `sql`, `params`, `view`, `fields`, `sort`, `template`, `template_file`, `template_before`, `template_before_file`, `template_after`, `template_after_file`, `template_empty`, `editable`, `add_button`, `layout`, `mobile_fallback`. `sql` goes through `sdbSqlFromNode` and is trimmed.
  - `sdbCheckViewSettings(obj, allowedKeys, where) → string|null`: the first problem, or null. It covers unknown keys and the shared keys (`view`/`type`, `fields`, `sort`, the templates and `mobile_fallback`). `where` goes into the unknown-key message: `Unknown key 'x'${where}; did you mean 'y'?`. The block passes ` in the sdb block`; saved views pass `''`. Both readers use it.
  - `sdbResolveBlock(block, db) → Resolved`.
    - An unknown saved query gives `No saved query 'x' in library; did you mean 'y'?`, and an unknown layout gives `No saved view 'x' in library; did you mean 'y'?` (`library` is `db.name`).
    - Settings merge as in the Decisions section. The defaults are `editable: true`, `add_button: true` and `mobile_fallback: true`.
  - `sdbValidateViews(db)`: for each saved view, `sdbCheckViewSettings` with the saved-view keys (`type`, `fields`, `sort`, the templates and `mobile_fallback`) and `where` = `''`. A problem gives `sdbProblem('warning', 'view', "Saved view 'name': <message>", v.pos, ['views', name])`. A missing `type` is already a schema error from M1, so it is skipped here. `sdbValidate` calls it after `sdbValidateQueries`.

- [ ] **Step 1: Write the failing tests**

```js
const { sdbParseBlock, sdbResolveBlock, sdbLoadDatabase } = load(['sdbParseBlock', 'sdbResolveBlock', 'sdbLoadDatabase']);
const lib = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');
const db = sdbLoadDatabase(lib, 'library', 'Databases/library.yaml');
const msg = (src) => sdbParseBlock(src).message;
test('a good block', () => {
  const r = sdbParseBlock('db: library\nsql: >\n  SELECT title\n  -- note\n  FROM books\nparams:\n  country: UK\nview: cards\nfields: [title]\n');
  assert.equal(r.ok, true);
  assert.equal(r.block.sql, 'SELECT title\n-- note\nFROM books');
  assert.deepEqual(plain(r.block.params), { country: 'UK' });
});
test('block errors', () => {
  assert.match(msg('db: library\nquery: [\n'), /^The sdb block isn't valid YAML: line \d+, column \d+: /);
  assert.equal(msg('- a\n'), 'The sdb block must be YAML keys, such as db: library');
  assert.equal(msg('db: library\nqeury: x\n'), "Unknown key 'qeury' in the sdb block; did you mean 'query'?");
  assert.equal(msg('query: x\n'), 'The sdb block needs db: with the database name');
  assert.equal(msg('db: library\n'), 'The sdb block needs query: (a saved query) or sql: (a query)');
  assert.equal(msg('db: library\nquery: q\nsql: SELECT 1\n'), 'The sdb block has both query: and sql:; keep one');
  assert.equal(msg('db: library\nquery: q\nview: grid\n'), 'view must be table, list, cards or template');
  assert.equal(msg('db: library\nquery: q\nfields: title\n'), 'fields must be a list of field names, such as [title, year]');
  assert.equal(msg('db: library\nquery: q\nsort: year\n'), 'sort must be a list such as [{ field: year, order: desc }]');
  assert.equal(msg('db: library\nquery: q\nparams: [1]\n'), 'params must be keys and values, such as country: UK');
  assert.equal(msg('db: library\nquery: q\neditable: no thanks\n'), 'editable must be true or false');
  assert.equal(msg('db: library\nquery: [q]\n'), 'query must be text');
});
test('resolve: saved query, layout and merge order', () => {
  const b = (src) => sdbResolveBlock(sdbParseBlock(src).block, db);
  const r = b('db: library\nquery: unread_books\n');
  assert.deepEqual(plain([r.ok, r.settings.view, r.settings.editable]), [true, 'cards', true]);
  assert.equal(b('db: library\nquery: unread_books\nview: list\n').settings.view, 'list');
  const l = b('db: library\nsql: SELECT title FROM books\nlayout: reading_list\n');
  assert.deepEqual(plain([l.settings.view, l.settings.fields, l.settings.sort]), ['cards', ['title', 'author', 'status', 'rating'], [{ field: 'year', order: 'desc' }]]);
  assert.equal(b('db: library\nsql: SELECT title FROM books\n').settings.view, 'table');
  assert.equal(b('db: library\nquery: unred_books\n').message, "No saved query 'unred_books' in library; did you mean 'unread_books'?");
  assert.equal(b('db: library\nsql: SELECT 1\nlayout: nope\n').message, "No saved view 'nope' in library");
});
test('saved views are checked on load, as warnings', () => {
  const d = sdbLoadDatabase(lib.replace('    fields: [title, author, status, rating]', '    feilds: [title]'), 'library', 'l.yaml');
  assert.deepEqual(plain(d.problems.map((p) => [p.severity, p.kind, p.message])),
    [['warning', 'view', "Saved view 'reading_list': Unknown key 'feilds'; did you mean 'fields'?"]]);
});
```

- [ ] **Step 2: Run it.** `node --test test/block-config.test.mjs` should FAIL.
- [ ] **Step 3: Implement** `src/block-config.js`, the `parse.js` refactor and the `validate.js` call. Add `src/block-config.js` after `src/query/executor.js`.
- [ ] **Step 4: Verify.** The full check passes, and M1's golden test is unchanged.
- [ ] **Step 5: Commit** with the message `Block settings, layouts and saved view checks`.

---

### Task 2: Display values

**Files:** Create `src/views/display.js`. Test: `test/display.test.mjs`.

**Interfaces:**
- Consumes: `sdbKindOf`, `sdbValueFits`, `sdbIsDate`, `sdbIsDateTime`, `SDB_LINK_RE`.
- Produces:
  - `sdbHasValue(v) → boolean`: false for `null`, `undefined`, `''`, `false` and `[]`; true otherwise, `0` included (SPEC §8).
  - `sdbFormatDate(v, format) → string`: replaces `YYYY`, `MM`, `DD`, `HH`, `mm` and `ss` with parts of a valid date or datetime. A datetime with no seconds gives `00`. Anything else is returned as `String(v)`.
  - `sdbParseLink(v) → { target, alias } | null`, by the M1 link grammar.
  - `sdbColumnInfo(db, rs) → ColumnInfo[]`: one per `rs.columns`. `field` is the source field (null for `COUNT(*)`), and `kind` is `sdbKindOf` (`number` for `COUNT(*)`). For a `ref` field, `refDisplay` maps each target key to the display text of the target row's `display` field. With no `display`, it is null.
  - `sdbCellText(info, v, dateFormat) → { text, bad }`:
    - An empty value gives `''`.
    - A value that doesn't fit its kind gives `String(v)` with `bad: true`. So does a `link` that fails the grammar, and a `ref` key with no target row, which shows the key.
    - `bool` gives `✓` or `✗`. A `list` gives its items joined with `, `.
    - A `ref` gives its display text, or the key when there is no display field.
    - `date` and `datetime` go through `sdbFormatDate`.
    - A `link` gives its alias, or else its target.
    - Anything else gives `String(v)`.

- [ ] **Step 1: Write the failing tests**

```js
const N = ['sdbHasValue', 'sdbFormatDate', 'sdbColumnInfo', 'sdbCellText', 'sdbParseLink', 'sdbRunQuery', 'sdbLoadDatabase'];
const D = load(N);
const lib = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');
const db = D.sdbLoadDatabase(lib, 'library', 'l.yaml');
test('has value', () => {
  assert.deepEqual([null, '', false, [], 0, 'x', ['a'], true].map(D.sdbHasValue), [false, false, false, false, true, true, true, true]);
});
test('date formats', () => {
  assert.equal(D.sdbFormatDate('1929-10-21', 'DD/MM/YYYY'), '21/10/1929');
  assert.equal(D.sdbFormatDate('2026-12-01 09:05', 'YYYY-MM-DD HH:mm:ss'), '2026-12-01 09:05:00');
  assert.equal(D.sdbFormatDate('soon', 'DD/MM/YYYY'), 'soon');
});
test('cell text by type', () => {
  const rs = D.sdbRunQuery(db, 'SELECT b.title, b.author_id, b.genre, b.owned, b.rating, a.born, a.note FROM books AS b JOIN authors AS a ON b.author_id = a.id ORDER BY b.id').result;
  const info = D.sdbColumnInfo(db, rs);
  const row = (i) => rs.rows[i].cells.map((v, c) => D.sdbCellText(info[c], v, 'DD/MM/YYYY').text);
  assert.deepEqual(plain(row(0)), ['A Wizard of Earthsea', 'Ursula K. Le Guin', 'fantasy', '✓', '4.5', '21/10/1929', 'Le Guin']);
  assert.deepEqual(plain(row(1).slice(2, 5)), ['sci-fi, fantasy', '✓', '']);
});
test('bad values show as typed, marked bad', () => {
  const bad = D.sdbLoadDatabase(lib.replace('author_id: 2, year: 1989', 'author_id: 9, year: soon'), 'l', 'l.yaml');
  const rs = D.sdbRunQuery(bad, 'SELECT year, author_id FROM books WHERE id = 3').result;
  const info = D.sdbColumnInfo(bad, rs);
  assert.deepEqual(plain(rs.rows[0].cells.map((v, c) => D.sdbCellText(info[c], v, 'YYYY-MM-DD'))), [{ text: 'soon', bad: true }, { text: '9', bad: true }]);
});
test('links', () => {
  assert.deepEqual(plain(D.sdbParseLink('[[Le Guin|Ursula]]')), { target: 'Le Guin', alias: 'Ursula' });
  assert.equal(D.sdbParseLink('Le Guin'), null);
});
```

- [ ] **Step 2: Run it.** It should FAIL.
- [ ] **Step 3: Implement** `src/views/display.js` and add it after `block-config.js`.
- [ ] **Step 4: Verify.** The full check passes.
- [ ] **Step 5: Commit** with the message `Display values for views and templates`.

---

### Task 3: Template engine

**Files:** Create `src/template.js`. Test: `test/template.test.mjs`.

**Interfaces:**
- Produces:
  - `class SdbTemplateError extends Error`.
  - `sdbEscapeMarkdown(s) → string`: turns line breaks (`\r\n` or `\n`) into spaces, then backslash-escapes every ASCII punctuation character (`/[!-\/:-@[-`{-~]/g`).
  - `sdbCompileTemplate(text, part, columns) → compiled`. `part` is `'template'`, `'template_before'`, `'template_after'` or `'template_empty'`, and `columns` is the result column keys. Tags may have spaces inside the braces (`{{ title }}`).
    - In `template`: `{{name}}`, `{{name.text}}`, `{{#if name}}…{{/if}}` (nesting allowed) and `{{edit}}`.
    - In the other parts: `{{count}}`, `{{page_count}}`, and `{{#if count}}`/`{{#if page_count}}`.
    - Errors, thrown as `SdbTemplateError`:

      | Case | Message |
      |---|---|
      | unknown column | `Unknown field 'titel' in template; the query gives title, year` |
      | row field outside `template` | `template_before can use only {{count}} and {{page_count}}` (with the part's name) |
      | `{{count}}`/`{{page_count}}` in `template` | `{{count}} works only in template_before, template_after and template_empty` |
      | missing close | `{{#if rating}} has no {{/if}}` |
      | stray close | `{{/if}} has no {{#if}} before it` |
      | other tag | `Unknown template tag {{#each x}}` |

  - `sdbRenderTemplate(compiled, ctx) → string`, where `ctx = { text(name), raw(name), has(name), edit(), count, pageCount }`. `text` gives Markdown that is already escaped (or a marker), and `raw` gives the escaped stored value for `.text`. The engine inserts these as given, and keeps the template's own text as written.

- [ ] **Step 1: Write the failing tests**

```js
const { sdbEscapeMarkdown, sdbCompileTemplate, sdbRenderTemplate } = load(['sdbEscapeMarkdown', 'sdbCompileTemplate', 'sdbRenderTemplate']);
const cols = ['title', 'year', 'rating', 'genre'];
const ctxOf = (row) => ({ text: (n) => sdbEscapeMarkdown(row[n] ?? ''), raw: (n) => sdbEscapeMarkdown(String(row[n] ?? '')), has: (n) => ![null, undefined, '', false].includes(row[n]) && !(Array.isArray(row[n]) && !row[n].length), edit: () => 'EDIT', count: 4, pageCount: 2 });
const R = (t, row, part = 'template') => sdbRenderTemplate(sdbCompileTemplate(t, part, cols), ctxOf(row));
const err = (t, part = 'template') => { try { sdbCompileTemplate(t, part, cols); } catch (e) { return e.message; } return null; };
test('values, .text and spaces in tags', () => {
  assert.equal(R('### {{title}} ({{ year }})', { title: 'Dune', year: 1965 }), '### Dune (1965)');
  assert.equal(R('{{title.text}}', { title: 'A.B' }), 'A\\.B');
});
test('#if: empty, false and [] are no value; 0 is a value; nesting', () => {
  const t = '{{#if rating}}R{{#if year}}Y{{/if}}{{/if}}';
  assert.equal(R(t, { rating: 0, year: 1 }), 'RY');
  for (const v of [null, '', false, []]) assert.equal(R(t, { rating: v, year: 1 }), '');
  assert.equal(R(t, { rating: 5, year: null }), 'R');
});
test('values cannot inject Markdown, HTML or Obsidian syntax', () => {
  assert.equal(sdbEscapeMarkdown('*bold* <b>x</b> [[n]] | ==m== %%c%% $x$ #tag\nnext'),
    '\\*bold\\* \\<b\\>x\\<\\/b\\> \\[\\[n\\]\\] \\| \\=\\=m\\=\\= \\%\\%c\\%\\% \\$x\\$ \\#tag next');
  assert.equal(R('| {{title}} |', { title: 'a | b' }), '| a \\| b |');
});
test('before and after use count and page_count', () => {
  assert.equal(R('*{{count}} books, {{page_count}} here*', {}, 'template_after'), '*4 books, 2 here*');
  assert.equal(R('{{#if count}}some{{/if}}', {}, 'template_before'), 'some');
});
test('edit', () => { assert.equal(R('{{title}} {{edit}}', { title: 'x' }), 'x EDIT'); });
test('errors', () => {
  assert.equal(err('{{titel}}'), "Unknown field 'titel' in template; the query gives title, year, rating, genre");
  assert.equal(err('{{title}}', 'template_before'), 'template_before can use only {{count}} and {{page_count}}');
  assert.equal(err('{{count}}'), '{{count}} works only in template_before, template_after and template_empty');
  assert.equal(err('{{#if rating}}x'), '{{#if rating}} has no {{/if}}');
  assert.equal(err('x{{/if}}'), '{{/if}} has no {{#if}} before it');
  assert.equal(err('{{#each genre}}'), 'Unknown template tag {{#each genre}}');
});
```

- [ ] **Step 2: Run it.** It should FAIL.
- [ ] **Step 3: Implement** `src/template.js` and add it after `views/display.js`.
- [ ] **Step 4: Verify.** The full check passes.
- [ ] **Step 5: Commit** with the message `Template engine with escaping`.

---

### Task 4: View shaping

**Files:** Create `src/views/shape.js`. Test: `test/shape.test.mjs`.

**Interfaces:**
- Consumes: `sdbSortCompare`.
- Produces: `sdbShapeView(rs, info, settings, state, env) → Shaped`. Throws `SdbTemplateError` for a bad `fields` or `sort`; the block shows those as errors.
  - `state = { view?, sort?: { key, desc }, page }` is the block's session state. `env = { rowsPerPage, cardFallbackColumns, isPhone }`.
  - The columns are `settings.fields` in that order, else every column. An unknown one gives `Unknown field 'x' in fields; the query gives title, year`.
  - Sorting is stable, and the first of these that is set wins: `state.sort`, else `settings.sort` (each `{ field, order }`). It uses `sdbSortCompare` with each column's kind, and `desc` reverses only values that fit (as in M3). An unknown sort field gives `Unknown field 'x' in sort; the query gives …`.
  - Pages: `pageCount = max(1, ceil(total / rowsPerPage))`, and `page` is clamped to `1..pageCount`.
  - The view is `state.view || settings.view`. When it is `table`, `env.isPhone` is true, `settings.mobile_fallback !== false` and there are more than `cardFallbackColumns` shown columns, the view becomes `cards` and `fellBack` is true.

- [ ] **Step 1: Write the failing tests**

```js
const { sdbShapeView, sdbColumnInfo, sdbRunQuery, sdbLoadDatabase } = load(['sdbShapeView', 'sdbColumnInfo', 'sdbRunQuery', 'sdbLoadDatabase']);
const db = sdbLoadDatabase(fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8'), 'library', 'l.yaml');
const rs = sdbRunQuery(db, 'SELECT id, title, year, rating, status, owned FROM books').result;
const info = sdbColumnInfo(db, rs);
const env = { rowsPerPage: 3, cardFallbackColumns: 5, isPhone: false };
const S = (settings, state = { page: 1 }, e = env) => sdbShapeView(rs, info, { view: 'table', mobile_fallback: true, ...settings }, state, e);
const ids = (s) => plain(s.rows.map((r) => r.cells[0]));
test('fields pick and order columns', () => {
  assert.deepEqual(plain(S({ fields: ['year', 'title'] }).columns), [2, 1]);
});
test('sort: settings, then header state; empty values last', () => {
  assert.deepEqual(ids(S({ sort: [{ field: 'rating', order: 'desc' }] })), [3, 1, 2]);
  assert.deepEqual(ids(S({ sort: [{ field: 'rating', order: 'desc' }] }, { page: 1, sort: { key: 'year', desc: false } })), [1, 2, 3]);
});
test('pages', () => {
  const s = S({}, { page: 2 });
  assert.deepEqual(plain([s.page, s.pageCount, s.total, ids(s)]), [2, 2, 4, [5]]);
  assert.equal(S({}, { page: 9 }).page, 2);
});
test('mobile fallback only on a phone, only past the column limit, and can be turned off', () => {
  assert.deepEqual(plain([S({}, { page: 1 }, { ...env, isPhone: true }).view, S({}, { page: 1 }, { ...env, isPhone: true }).fellBack]), ['cards', true]);
  assert.equal(S({ fields: ['title', 'year'] }, { page: 1 }, { ...env, isPhone: true }).view, 'table');
  assert.equal(S({ mobile_fallback: false }, { page: 1 }, { ...env, isPhone: true }).view, 'table');
  assert.equal(S({}, { page: 1, view: 'list' }).view, 'list');
});
test('unknown fields and sort fields', () => {
  assert.throws(() => S({ fields: ['titel'] }), { message: 'Unknown field \'titel\' in fields; the query gives id, title, year, rating, status, owned' });
  assert.throws(() => S({ sort: [{ field: 'x', order: 'asc' }] }), { message: 'Unknown field \'x\' in sort; the query gives id, title, year, rating, status, owned' });
});
```

- [ ] **Step 2: Run it.** It should FAIL.
- [ ] **Step 3: Implement** `src/views/shape.js` and add it after `template.js`.
- [ ] **Step 4: Verify.** The full check passes.
- [ ] **Step 5: Commit** with the message `View shaping: fields, sort, pages and the mobile fallback`.

---

### Task 5: Writing `view:` back into the block

**Files:** Create `src/note-write.js`. Modify `test/load.mjs` (`fakeApp` gains `vault.process`). Test: `test/note-write.test.mjs`.

**Interfaces:**
- Produces:
  - `sdbSetBlockView(bodyLines, view) → string[]`. It replaces a top-level `view:` line (one matching `/^view\s*:/`), or else adds `view: <view>` after the top-level `db:` line, or else at the top. Indented lines, such as a `view:` key inside `params:`, are never touched.
  - `async sdbWriteBlockView(app, sourcePath, section, source, view) → boolean`. `section` is `{ lineStart, lineEnd }` from `getSectionInfo` (the fence lines), and `source` is the body the processor rendered. Inside `vault.process`, it splits the note on `\n` (keeping a trailing `\r` on each line, so CRLF stays CRLF). It writes only when the lines strictly between `lineStart` and `lineEnd`, with any `\r` stripped and joined with `\n`, equal `source` with any trailing line break removed. Otherwise it returns the text unchanged. It returns whether it wrote, and returns false (never throws) when the note is missing or `process` throws.
- `fakeApp`'s `vault.process(file, fn)` sets the file's text to `fn(old)` and logs `process:<path>` only when the text changed.

- [ ] **Step 1: Write the failing tests**

```js
const { sdbSetBlockView, sdbWriteBlockView } = load(['sdbSetBlockView', 'sdbWriteBlockView']);
test('set view: replace, add after db, or add at top; nested keys untouched', () => {
  assert.deepEqual(plain(sdbSetBlockView(['db: library', 'view: table', 'query: q'], 'cards')), ['db: library', 'view: cards', 'query: q']);
  assert.deepEqual(plain(sdbSetBlockView(['query: q', 'db: library', 'params:', '  view: x'], 'list')), ['query: q', 'db: library', 'view: list', 'params:', '  view: x']);
  assert.deepEqual(plain(sdbSetBlockView(['query: q'], 'list')), ['view: list', 'query: q']);
});
const note = 'Intro\n\n```sdb\ndb: library\nquery: unread_books\n```\n\nEnd\n';
const section = { lineStart: 2, lineEnd: 5 };
test('writes into the block when it still holds what was rendered', async () => {
  const { app, log } = fakeApp({ 'Notes/n.md': note });
  assert.equal(await sdbWriteBlockView(app, 'Notes/n.md', section, 'db: library\nquery: unread_books\n', 'cards'), true);
  assert.equal(app.vault.text('Notes/n.md'), 'Intro\n\n```sdb\ndb: library\nview: cards\nquery: unread_books\n```\n\nEnd\n');
  assert.deepEqual(plain(log), ['process:Notes/n.md']);
});
test('skips the write when the block changed or moved', async () => {
  const { app } = fakeApp({ 'Notes/n.md': 'New line\n' + note });
  assert.equal(await sdbWriteBlockView(app, 'Notes/n.md', section, 'db: library\nquery: unread_books', 'cards'), false);
  assert.equal(app.vault.text('Notes/n.md'), 'New line\n' + note);
});
test('keeps CRLF', async () => {
  const crlf = note.replace(/\n/g, '\r\n');
  const { app } = fakeApp({ 'Notes/n.md': crlf });
  assert.equal(await sdbWriteBlockView(app, 'Notes/n.md', section, 'db: library\nquery: unread_books', 'list'), true);
  assert.equal(app.vault.text('Notes/n.md'), crlf.replace('db: library\r\n', 'db: library\r\nview: list\r\n'));
});
test('a missing note is no write, not an error', async () => {
  const { app } = fakeApp({});
  assert.equal(await sdbWriteBlockView(app, 'Notes/gone.md', section, 'x', 'list'), false);
});
```

- [ ] **Step 2: Run it.** It should FAIL.
- [ ] **Step 3: Implement** `src/note-write.js` (add it after `views/shape.js`) and `vault.process` in the stand-in.
- [ ] **Step 4: Verify.** The full check passes. `check.mjs` allows `vault.process` only in `note-write.js` and `save-pipeline.js`.
- [ ] **Step 5: Commit** with the message `Write view: back into the code block`.

---

### Task 6: Fake DOM, cells, pager and the table view

**Files:** Create `test/dom.mjs`, `src/views/cells.js`, `src/views/pager.js`, `src/views/table.js`. Modify `test/load.mjs` and `src/imports.js`. Test: `test/views.test.mjs`.

**Interfaces:**
- **The fake DOM** (`test/dom.mjs`, exported through `load.mjs`):
  - `fakeDocument`, with `createElement(tag)` and `createTextNode(text)`. `load()` passes it to the sandbox as `document`.
  - Elements support: `createEl(tag, { cls, text, attr })`, `createDiv(o)`, `createSpan(o)`, `empty()`, `setText(t)`, `addClass(...c)`, `removeClass(...c)`, `toggleClass(c, on)`, `hasClass(c)`, `setAttr(k, v)`, `getAttr(k)`, `addEventListener(type, fn)`, `appendChild(n)`, `insertBefore(n, ref)`, `removeChild(n)`, `remove()`, `childNodes`, `children`, `parentNode`, `nodeType` (1, or 3 for text), `nodeValue`, `textContent` (read), `checked`, `disabled`, `scrollLeft`, and `querySelectorAll(sel)`, where `sel` is `.class`, `tag` or `tag.class`.
  - Test helpers: `findAll(el, sel)`, `find(el, sel)`, `textOf(el)` (`textContent` with whitespace squeezed) and `click(el)` (runs the `click` listeners with `{ preventDefault() {}, target: el }`).
  - Source code may use **only** this API.
- **The `obsidian` stand-in** gains:
  - `MarkdownRenderChild`: `constructor(el)`, `load()` (calls `onload`), `unload()` (calls `onunload` and the registered callbacks), `register(fn)` and `registerEvent(ref)`.
  - `MarkdownRenderer.render(app, md, el, sourcePath, component)`, which appends a `div.markdown-rendered` holding one text node of `md`.
  - `Platform` (`{ isPhone: false, isMobile: false }`, which tests may change), and `setIcon(el, name)`, which sets `data-icon`.
  - `imports.js` takes `MarkdownRenderChild`, `MarkdownRenderer`, `Platform` and `setIcon`.
- `fakeApp` gains `workspace.openLinkText(link, sourcePath)`, which pushes to `app.opened`, and `metadataCache.getFirstLinkpathDest(link, sourcePath)`, which finds a file by path, by path plus `.md`, or by base name.
- Produces:
  - `sdbRenderCell(parent, info, value, env)` puts one value into `parent` (a `td` or `span`):
    - empty: nothing;
    - `bool`: an `input` with `type=checkbox`, `checked` and `disabled`;
    - `list`: a `span.sdb-chip` per item;
    - `link`: an `a.internal-link` with `data-href` and `href` set to the target, text = alias or target, and a click calling `app.workspace.openLinkText(target, env.sourcePath)`;
    - anything else: the `sdbCellText` text in a span.
    - A bad value adds `sdb-bad` and a `title` of `Not a valid <kind word> value`.
  - `sdbRenderPager(parent, shaped, onPage)`: nothing when `pageCount` is 1. Otherwise `div.sdb-pager`, holding a `‹` button, the text `Page P of N`, and a `›` button. The buttons are disabled at the ends and call `onPage(p)`.
  - `sdbRenderTable(parent, rs, info, shaped, env, onSort)`: `div.sdb-table-wrap` > `table.sdb-table`, then the pager. A `th` per shown column, with its label and `▲` or `▼` when it is sorted. Clicking a `th` calls `onSort(key)`. A `tr` per row on the page.

- [ ] **Step 1: Write the failing tests**

```js
const N = ['sdbRenderTable', 'sdbRenderPager', 'sdbShapeView', 'sdbColumnInfo', 'sdbRunQuery', 'sdbLoadDatabase'];
const V = load(N);
const lib = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');
const db = V.sdbLoadDatabase(lib.replace('year: 1974', 'year: soon'), 'library', 'l.yaml');
const { app } = fakeApp({});
const env = { app, sourcePath: 'Notes/n.md', settings: { dateFormat: 'YYYY-MM-DD' }, isPhone: false };
const run = (sql) => { const rs = V.sdbRunQuery(db, sql).result; return { rs, info: V.sdbColumnInfo(db, rs) }; };
const table = (sql, settings = {}, state = { page: 1 }, rowsPerPage = 50) => {
  const { rs, info } = run(sql);
  const shaped = V.sdbShapeView(rs, info, { view: 'table', mobile_fallback: true, ...settings }, state, { rowsPerPage, cardFallbackColumns: 5, isPhone: false });
  const el = fakeDocument.createElement('div');
  const sorted = [];
  V.sdbRenderTable(el, rs, info, shaped, env, (k) => sorted.push(k));
  return { el, sorted };
};
test('table: headers, cells by type, bad values', () => {
  const { el } = table('SELECT b.title, b.year, b.genre, b.owned, a.note FROM books AS b JOIN authors AS a ON b.author_id = a.id ORDER BY b.id');
  assert.deepEqual(findAll(el, 'th').map(textOf), ['title', 'year', 'genre', 'owned', 'note']);
  const first = findAll(el, 'tr')[1];
  assert.deepEqual(findAll(first, 'span.sdb-chip').map(textOf), ['fantasy']);
  const box = find(first, 'input');
  assert.deepEqual([box.getAttr('type'), box.checked, box.disabled], ['checkbox', true, true]);
  const a = find(first, 'a.internal-link');
  assert.deepEqual([a.getAttr('data-href'), textOf(a)], ['Le Guin', 'Le Guin']);
  click(a);
  assert.deepEqual(plain(app.opened), [['Le Guin', 'Notes/n.md']]);
  const bad = findAll(el, '.sdb-bad');
  assert.deepEqual([bad.length, textOf(bad[0])], [1, 'soon']);
});
test('header click asks to sort; sorted header shows its arrow', () => {
  const { el, sorted } = table('SELECT title, year FROM books', {}, { page: 1, sort: { key: 'year', desc: true } });
  click(findAll(el, 'th')[0]);
  assert.deepEqual(plain(sorted), ['title']);
  assert.equal(textOf(findAll(el, 'th')[1]), 'year ▼');
});
test('pager only with more than one page', () => {
  assert.equal(findAll(table('SELECT title FROM books').el, '.sdb-pager').length, 0);
  const { el } = table('SELECT title FROM books', {}, { page: 1 }, 3);
  assert.equal(textOf(find(el, '.sdb-pager')).includes('Page 1 of 2'), true);
});
test('a value with HTML in it stays text', () => {
  const d = V.sdbLoadDatabase(lib.replace('title: Normal People', 'title: "<b>Normal</b>"'), 'l', 'l.yaml');
  const rs = V.sdbRunQuery(d, 'SELECT title FROM books WHERE id = 5').result;
  const info = V.sdbColumnInfo(d, rs);
  const el = fakeDocument.createElement('div');
  V.sdbRenderTable(el, rs, info, V.sdbShapeView(rs, info, { view: 'table' }, { page: 1 }, { rowsPerPage: 50, cardFallbackColumns: 5, isPhone: false }), env, () => {});
  assert.equal(findAll(el, 'b').length, 0);
  assert.equal(textOf(findAll(el, 'td')[0]), '<b>Normal</b>');
});
```

- [ ] **Step 2: Run it.** It should FAIL.
- [ ] **Step 3: Implement** the fake DOM, the stand-in additions, then `cells.js`, `pager.js` and `table.js`, added after `note-write.js` in that order. Add their CSS (`sdb-table-wrap` scrolls sideways, plus `sdb-chip`, `sdb-bad` and `sdb-pager`) to `src/styles.css`.
- [ ] **Step 4: Verify.** The full check passes, `check.mjs` finds no HTML strings, and `build.test.mjs` still loads the plugin.
- [ ] **Step 5: Commit** with the message `Table view with cells, sorting headers and pages`.

---

### Task 7: List and cards views

**Files:** Create `src/views/list.js` and `src/views/cards.js`. Test: `test/views.test.mjs`.

**Interfaces:**
- Produces:
  - `sdbRenderList(parent, rs, info, shaped, env)`: `ul.sdb-list`, then the pager. A `li` per row, holding `span.sdb-list-title` (the first shown column, through `sdbRenderCell`), then, when the next two shown columns have values, `span.sdb-list-sub` with those cells separated by ` · `.
  - `sdbRenderCards(parent, rs, info, shaped, env)`: `div.sdb-cards` (a CSS grid), then the pager. A `div.sdb-card` per row, with `div.sdb-card-title` (the first shown column), then, for each other shown column with a value, `div.sdb-card-field` holding `span.sdb-card-label` (the label) and `span.sdb-card-value` (the cell).

- [ ] **Step 1: Write the failing tests** (append; reuse `run` and `env`)

```js
const shapeOf = (rs, info, view, fields) => V.sdbShapeView(rs, info, { view, fields, mobile_fallback: true }, { page: 1 }, { rowsPerPage: 50, cardFallbackColumns: 5, isPhone: false });
test('list: title plus two secondary fields', () => {
  const { rs, info } = run('SELECT title, year, status, rating FROM books ORDER BY id');
  const el = fakeDocument.createElement('div');
  V2.sdbRenderList(el, rs, info, shapeOf(rs, info, 'list'), env);
  const items = findAll(el, 'li');
  assert.deepEqual([textOf(find(items[0], '.sdb-list-title')), textOf(find(items[0], '.sdb-list-sub'))], ['A Wizard of Earthsea', '1968 · read']);
});
test('cards: title, then label and value pairs, empty values left out', () => {
  const { rs, info } = run('SELECT title, year, rating FROM books ORDER BY id');
  const el = fakeDocument.createElement('div');
  V2.sdbRenderCards(el, rs, info, shapeOf(rs, info, 'cards'), env);
  const cards = findAll(el, '.sdb-card');
  assert.equal(cards.length, 4);
  assert.deepEqual(findAll(cards[1], '.sdb-card-label').map(textOf), ['year']); // The Dispossessed has no rating
  assert.equal(textOf(find(cards[0], '.sdb-card-title')), 'A Wizard of Earthsea');
});
```

(Load `V2 = load(['sdbRenderList', 'sdbRenderCards'])` beside `V`. The `year: soon` replacement in this file's `db` affects only book 2's year, which these assertions don't read.)

- [ ] **Step 2: Run it.** It should FAIL.
- [ ] **Step 3: Implement** both files (add them after `table.js`) and their CSS.
- [ ] **Step 4: Verify.** The full check passes.
- [ ] **Step 5: Commit** with the message `List and cards views`.

---

### Task 8: Template view

**Files:** Create `src/views/template-view.js`. Test: `test/views.test.mjs`.

**Interfaces:**
- Consumes: `sdbCompileTemplate`, `sdbRenderTemplate`, `sdbEscapeMarkdown`, `sdbCellText`, `sdbHasValue`, `sdbParseLink`, `sdbRenderPager`, `MarkdownRenderer`.
- Produces: `async sdbRenderTemplateView(parent, rs, info, shaped, env, texts, component)`. `texts` is `{ template, template_before, template_after, template_empty }` (strings or undefined), already read from notes by the block.
  - It compiles every part first, and lets any `SdbTemplateError` propagate.
  - With rows, the Markdown is `before` (with a `\n` added if it doesn't end with one), then each row rendered and joined with `\n`, then `\n`, then `after`. A missing `before` or `after` counts as `''`, so a lone template gives its rows and one final `\n`. Here `count` is `shaped.total` and `pageCount` is the number of rows on the page.
  - With no rows, it is `template_empty`, or `No rows` when there is none.
  - Per row, `text(name)` is `sdbEscapeMarkdown(sdbCellText(...).text)`. A valid `link` value is the exception: it becomes a marker `sdbm<seed>n<i>z`, where `<seed>` is random letters per render and `i` counts up. `raw(name)` escapes `String(value)` (a list joined with `, `, empty as `''`), `has` is `sdbHasValue`, and `edit()` is `''` (M5).
  - It renders into `div.sdb-template` with `MarkdownRenderer.render(env.app, md, div, env.sourcePath, component)`.
  - A post-pass then walks the text nodes under that `div`. It splits any text holding markers, and swaps each marker for the same `a.internal-link` that `sdbRenderCell` builds.
  - The pager comes after the `div`, never inside the Markdown.

- [ ] **Step 1: Write the failing tests** (append)

```js
const T = load(['sdbRenderTemplateView']);
const tview = async (sql, texts, rowsPerPage = 50) => {
  const { rs, info } = run(sql);
  const shaped = V.sdbShapeView(rs, info, { view: 'template', mobile_fallback: true }, { page: 1 }, { rowsPerPage, cardFallbackColumns: 5, isPhone: false });
  const el = fakeDocument.createElement('div');
  await T.sdbRenderTemplateView(el, rs, info, shaped, env, texts, null);
  return el;
};
test('template view: before, rows joined by newlines, after with count', async () => {
  const el = await tview('SELECT b.title, a.name AS author FROM books AS b JOIN authors AS a ON b.author_id = a.id ORDER BY b.id',
    { template_before: '| Title | Author |\n| --- | --- |\n', template: '| {{title}} | {{author}} |', template_after: '\n*{{count}} books*\n' });
  assert.equal(find(el, '.markdown-rendered').childNodes[0].nodeValue,
    '| Title | Author |\n| --- | --- |\n| A Wizard of Earthsea | Ursula K\\. Le Guin |\n| The Dispossessed | Ursula K\\. Le Guin |\n| Guards\\! Guards\\! | Terry Pratchett |\n| Normal People | Sally Rooney |\n\n*4 books*\n');
});
test('template view: empty result uses template_empty, else "No rows"', async () => {
  assert.equal(textOf(await tview("SELECT title FROM books WHERE title = 'none'", { template: '{{title}}', template_before: 'B' })), 'No rows');
  assert.equal(textOf(await tview("SELECT title FROM books WHERE title = 'none'", { template: '{{title}}', template_empty: 'Nothing yet' })), 'Nothing yet');
});
test('template view: link values become real links after rendering', async () => {
  const el = await tview('SELECT name, note FROM authors WHERE id = 1', { template: '{{name}}: {{note}} ({{note.text}})' });
  const a = find(el, 'a.internal-link');
  assert.equal(a.getAttr('data-href'), 'Le Guin');
  assert.equal(textOf(el).includes('\\[\\[Le Guin\\]\\]'), true);
  assert.equal(/sdbm[a-z]+n\d+z/.test(textOf(el)), false);
});
test('template view pages: the pager sits outside the rendered Markdown', async () => {
  const el = await tview('SELECT title FROM books', { template: '{{title}}', template_after: '{{page_count}} of {{count}}' }, 3);
  assert.equal(find(el, '.markdown-rendered').childNodes[0].nodeValue.endsWith('3 of 4'), true);
  assert.equal(findAll(find(el, '.sdb-template'), '.sdb-pager').length, 0);
  assert.equal(findAll(el, '.sdb-pager').length, 1);
});
test('template errors propagate', async () => {
  await assert.rejects(tview('SELECT title FROM books', { template: '{{titel}}' }), { message: "Unknown field 'titel' in template; the query gives title" });
});
```

- [ ] **Step 2: Run it.** It should FAIL.
- [ ] **Step 3: Implement** `src/views/template-view.js` (add it after `cards.js`).
- [ ] **Step 4: Verify.** The full check passes.
- [ ] **Step 5: Commit** with the message `Template view with before, after, empty and pages`.

---

### Task 9: The `sdb` block

**Files:** Create `src/block.js`. Modify `src/plugin.js`, `src/styles.css` and `test/load.mjs` (the `Plugin` stand-in gains `registerMarkdownCodeBlockProcessor(lang, fn)`, which stores `this.processors[lang] = fn`). Test: `test/block.test.mjs`.

**Interfaces:**
- Consumes: everything above, plus `SdbRegistry` and `sdbWriteBlockView`.
- Produces:
  - `class SdbBlock extends MarkdownRenderChild`, with `constructor(plugin, source, el, ctx)`. `onload()` subscribes to `plugin.registry.onChange` (unsubscribing in `register`) and to vault `modify` for template notes. Then it calls `this.render()`, which stores `this.rendering`, a promise the tests await.
  - `render()`, in order (DESIGN §8.1). Every step's failure renders `div.sdb-error` with the message and stops. Nothing throws out of `render`.
    1. `sdbParseBlock(source)`.
    2. `registry.get(block.db)`. The message comes from the registry.
    3. A database with any `parse` problem gives `<file name> can't be read: <sdbProblemText(first parse problem)>`.
    4. `sdbResolveBlock`.
    5. Template notes are read. A missing one gives `Template note 'x' not found`.
    6. `sdbRunQuery(db, sql, params)`, and its message on failure.
    7. `sdbColumnInfo` and `sdbShapeView`, with `env.isPhone` from `Platform.isPhone`. Then the view, or its `SdbTemplateError` message.
  - On success the block's element holds:
    - `div.sdb-banner`, when `db.status === 'readonly'`, reading `<file> has problems, so it can't be changed: <sdbProblemText(first error)>`;
    - `div.sdb-bar`, with four `button.sdb-switch` (`aria-label` set to Table, List, Cards or Template), the current one with `is-active`, and a `div.sdb-note` reading `Shown as cards on a phone` when `fellBack`;
    - `div.sdb-hint`, holding the template hint when it applies;
    - the view.
  - **Switcher click:** set `state.view`, re-render, then call `sdbWriteBlockView` only when the Decisions section allows it. Choosing the template view with no `template` or `template_file` shows the hint and keeps the view.
  - **Registry change** for this database's name: re-render, keeping `state` (page, sort and view).
  - `plugin.js`: in `onload`, `this.registerMarkdownCodeBlockProcessor('sdb', (source, el, ctx) => ctx.addChild(new SdbBlock(this, source, el, ctx)))`.

- [ ] **Step 1: Write the failing tests**

```js
const { SimpleDbPlugin, SdbBlock } = load(['SimpleDbPlugin', 'SdbBlock']);
const lib = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');
const setup = async (body, files = {}) => {
  const note = `Intro\n\n\`\`\`sdb\n${body}\`\`\`\n`;
  const { app, log } = fakeApp({ 'Databases/library.yaml': lib, 'Notes/n.md': note, ...files });
  const p = new SimpleDbPlugin(app, { id: 'simple-db' });
  await p.onload();
  const el = fakeDocument.createElement('div');
  let block;
  const ctx = { sourcePath: 'Notes/n.md', getSectionInfo: () => ({ text: app.vault.text('Notes/n.md'), lineStart: 2, lineEnd: 2 + body.split('\n').length }), addChild: (c) => { block = c; c.load(); } };
  p.processors.sdb(body, el, ctx);
  await block.rendering;
  return { app, log, el, block, plugin: p };
};
test('renders a saved query in its default view', async () => {
  const { el } = await setup('db: library\nquery: unread_books\n');
  assert.equal(findAll(el, '.sdb-card').length, 2);
  assert.deepEqual(findAll(el, 'button.sdb-switch.is-active').map((b) => b.getAttr('aria-label')), ['Cards']);
});
test('errors stay inside the block', async () => {
  for (const [body, want] of [
    ['db: nope\nquery: x\n', 'No database named nope'],
    ['db: library\nsql: SELECT titel FROM books\n', "Unknown field 'titel' (did you mean 'title'?), at column 8"],
    ['db: library\nqeury: x\n', "Unknown key 'qeury' in the sdb block; did you mean 'query'?"],
    ['db: library\nsql: SELECT title FROM books\nview: template\ntemplate: "{{titel}}"\n', "Unknown field 'titel' in template; the query gives title"],
    ['db: library\nsql: SELECT title FROM books\nview: template\ntemplate_file: "[[Missing]]"\n', "Template note 'Missing' not found"],
  ]) {
    const { el } = await setup(body);
    assert.equal(textOf(find(el, '.sdb-error')), want, body);
  }
});
test('an unparseable database file shows the can\'t-be-read message', async () => {
  const { el } = await setup('db: broken\nsql: SELECT x FROM t\n', { 'Databases/broken.yaml': 'tables: [\n' });
  assert.match(textOf(find(el, '.sdb-error')), /^broken\.yaml can't be read: line \d+, column \d+: /);
});
test('a read-only database still renders, under a banner, and the switcher writes nothing', async () => {
  const { el, app } = await setup('db: library\nsql: SELECT title FROM books\n', { 'Databases/library.yaml': lib.replace('on_delete: restrict', 'on_delete: cascade') });
  assert.match(textOf(find(el, '.sdb-banner')), /^library\.yaml has problems, so it can't be changed: /);
  assert.equal(findAll(el, 'tr').length, 5);
  click(findAll(el, 'button.sdb-switch')[1]);
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(findAll(el, 'ul.sdb-list').length, 1);
  assert.equal(app.vault.text('Notes/n.md').includes('view: list'), false);
});
test('the switcher writes view: into the block', async () => {
  const { el, app } = await setup('db: library\nsql: SELECT title FROM books\n');
  click(findAll(el, 'button.sdb-switch')[2]);
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(findAll(el, '.sdb-card').length, 4);
  assert.equal(app.vault.text('Notes/n.md'), 'Intro\n\n```sdb\ndb: library\nview: cards\nsql: SELECT title FROM books\n```\n');
});
test('template without a template shows the hint and keeps the view', async () => {
  const { el } = await setup('db: library\nsql: SELECT title FROM books\n');
  click(findAll(el, 'button.sdb-switch')[3]);
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(textOf(find(el, '.sdb-hint')), 'Add template: to this block to use the template view');
  assert.equal(findAll(el, 'table.sdb-table').length, 1);
});
test('an outside change to the database re-renders; unload stops listening', async () => {
  const { el, app, block } = await setup('db: library\nsql: SELECT title FROM books ORDER BY id\n');
  app.vault.set('Databases/library.yaml', lib.replace('Guards! Guards!', 'Mort'));
  await app.vault.trigger('modify', new TFile('Databases/library.yaml'));
  await block.rendering;
  assert.equal(textOf(findAll(el, 'td')[2]), 'Mort');
  block.unload();
  app.vault.set('Databases/library.yaml', lib);
  await app.vault.trigger('modify', new TFile('Databases/library.yaml'));
  assert.equal(textOf(findAll(el, 'td')[2]), 'Mort');
});
test('a template note is read and followed', async () => {
  const { el } = await setup('db: library\nsql: SELECT title FROM books ORDER BY id LIMIT 1\nview: template\ntemplate_file: "[[Row]]"\n', { 'Templates/Row.md': '* {{title}}' });
  assert.equal(find(el, '.markdown-rendered').childNodes[0].nodeValue, '* A Wizard of Earthsea\n');
});
```

- [ ] **Step 2: Run it.** It should FAIL.
- [ ] **Step 3: Implement** `src/block.js` (just before `src/plugin.js` in `tools/files.json`), the processor registration, and the CSS for `sdb-error` (red, from `--background-modifier-error`), `sdb-banner`, `sdb-bar`, `sdb-switch` (`is-active`), `sdb-hint`, `sdb-list`, `sdb-cards` and `sdb-card`. Touch targets are at least 44px on `.is-mobile`.
- [ ] **Step 4: Verify.** The full check passes.
- [ ] **Step 5: Commit** with the message `The sdb block: errors, banner, view switcher and live updates`.

---

### Task 10: Sample notes, manual checklist and status

**Files:** Create `sample vault/Examples/Views.md`, `sample vault/Examples/Templates.md`, `sample vault/Templates/Book row.md` and `docs/manual-tests.md`. Modify `sample vault/Welcome.md`, `test/samples.test.mjs` and `docs/status.md`.

- [ ] **Step 1: Write the failing test** (append to `test/samples.test.mjs`): every `sdb` block in every note of the sample vault (outside `Guide/` and `.obsidian/`) parses, resolves against its database, runs, and its template parts compile:

```js
const B = load(['sdbParseBlock', 'sdbResolveBlock', 'sdbRunQuery', 'sdbCompileTemplate']);
const notes = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = `${dir}/${e.name}`;
  if (e.isDirectory()) return ['Guide', '.obsidian'].includes(e.name) ? [] : notes(p);
  return p.endsWith('.md') ? [p] : [];
});
const blocks = notes('sample vault').flatMap((p) => [...fs.readFileSync(p, 'utf8').matchAll(/^```sdb\n([\s\S]*?)^```/gm)].map((m) => [p, m[1]]));
test('the sample notes have sdb blocks', () => assert.ok(blocks.length >= 6));
for (const [p, body] of blocks) test(`sample block in ${p} runs: ${body.split('\n')[1]}`, () => {
  const parsed = B.sdbParseBlock(body);
  assert.equal(parsed.ok, true, parsed.message);
  const db = sdbLoadDatabase(fs.readFileSync(`sample vault/Databases/${parsed.block.db}.yaml`, 'utf8'), parsed.block.db, `Databases/${parsed.block.db}.yaml`);
  const r = B.sdbResolveBlock(parsed.block, db);
  assert.equal(r.ok, true, r.message);
  const run = B.sdbRunQuery(db, r.sql, r.params);
  assert.equal(run.ok, true, run.message);
  const keys = run.result.columns.map((c) => c.key);
  for (const part of ['template', 'template_before', 'template_after', 'template_empty']) {
    if (typeof r.settings[part] === 'string') B.sdbCompileTemplate(r.settings[part], part, keys);
  }
});
```

- [ ] **Step 2: Run it.** It should FAIL ("the sample notes have sdb blocks").
- [ ] **Step 3: Write the notes.**
  - `Examples/Views.md` has one block per view type over `library`: the SPEC §7 cards example, the join-with-parameter table example, a list, and the `reading_list` layout. Each comes with a sentence saying what it shows.
  - `Examples/Templates.md` has the SPEC §7 template example, the SPEC §8 before-and-after table example, and a `template_file: "[[Book row]]"` block.
  - `Templates/Book row.md` holds a one-line template.
  - In `Welcome.md`, replace "The plugin is not written yet…" with a short "Start here" pointing at the two example notes. Say that editing comes later.
  - In `docs/manual-tests.md`, write the M4 desktop and phone checklist: each view, header sort, pages, the switcher writing `view:`, the mobile fallback on a phone, the error box, the read-only banner (edit `library.yaml` by hand to `on_delete: cascade`), a live update after editing the YAML, dark and light themes.
- [ ] **Step 4: Update `docs/status.md`.** Under "Now", record that M4 (read-only views) is done and visible in the sample vault. Set "Next" to M5 (editing), and keep the M2 and M5 notes that still apply. Add these:
  - `{{edit}}`, row menus, "Add row", tickable checkboxes and the Validate button are M5's.
  - Images show as text until M8.
- [ ] **Step 5: Verify.** Run `node tools/build.mjs && node --test test/*.test.mjs`, then `node tools/check.mjs` on its own, then `node tools/map.mjs`. Every test passes. Then open `sample vault/` in Obsidian and go through `docs/manual-tests.md` on desktop.
- [ ] **Step 6: Commit** with the message `Sample notes for views and templates; manual checklist`.

---

## Not in M4 (so nobody builds it early)

- **Editing of any kind:** inline edit, checkbox ticks, the row menu, Delete, "Add row", `{{edit}}` icons, the form, the Validate panel and the conflict prompt are all M5.
- **Real images**, lazy loading, sizes and placeholders: M8.
- **The settings tab** (rows per page, date format, the fallback column count): M7. M4 reads the settings with their defaults.
- **Showing a ref's target row** when a ref cell is clicked: M5, with the form.
