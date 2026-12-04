# M7 Commands and Settings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reach every database from anywhere in Obsidian. This adds:
- the settings tab;
- the static commands (Edit schema, Browse table, Validate database, Insert query block, Open database list);
- the database list, where Enter opens the entry form and Shift+Enter browses;
- one "Add row to *name*" command per database;
- Open default database, as a command and a ribbon button, overridden by a note's `simpledb` property.

**Architecture:**
- **Pure parts.** Settings checks and folder clean-up go in `settings.js`. Picking the target database and building
  the query block text go in `quick-entry.js` and `commands.js`, as functions tested directly.
- **The list.** One generic `SdbPickModal` (`ui/picker.js`, a plain `Modal`) serves the database, table and query
  lists. It is not Obsidian's `SuggestModal`, because Shift+Enter and Mod+Enter need the highlighted item, which
  `SuggestModal` doesn't expose publicly. Each row also has small Browse and Edit schema buttons for phones, which
  have no Shift key.
- **Browse table.** An `ItemView` tab (`ui/browse-view.js`) that hosts an ordinary `SdbBlock` over
  `SELECT * FROM <table>`. All of M4 and M5 (sorting, pages, editing, Add row) comes for free, and the view switcher
  can't write back, because there is no note.
- **Plugin.** `plugin.js` gains `updateSettings(patch)`. It saves, and then re-indexes and re-renders as the change
  needs. It also makes the default-database setting and the hidden list follow file renames and deletes.

**Not in M7:** Export table to CSV and Import CSV into table come in M9, and Download web images in M8. Each
adds its command then.

**Tech Stack:** Plain JavaScript, the Obsidian API (`Modal`, `ItemView`, `PluginSettingTab`, `Setting`, `addCommand`
with `checkCallback`/`editorCallback`, `addRibbonIcon`, `registerView`, `metadataCache.getFileCache`), `node --test`
with the fake DOM.

**Spec:** `SPEC.md` §10 (settings table, commands, hotkeys for quick entry, default database, per-note override),
`DESIGN.md` §11 and §15 (M7). Executors read both.

## Global Constraints

- Top-level names start with `sdb`, `Sdb` or `SDB_`. Settings keys and command ids are permanent once released.
  Existing: `new-database`.
- New command ids:
  - `edit-schema`, `browse-table`, `validate-database`, `insert-query-block`, `open-database-list`,
    `open-default-database`;
  - `add-row-<database name>`, one per database.
- No default hotkeys (`hotkeys` is never passed to `addCommand`).
- The frontmatter property is exactly `simpledb`, and its value is a bare database name. Messages:
  - a name that matches no database: `No database named <value>`;
  - with no default and no property, the database list opens silently.
- Settings defaults stay as `SDB_DEFAULT_SETTINGS`. The image settings (`downloadImages`, `attachmentFolder`,
  `blockWebImages`) are not shown in the tab until M8, which uses them.
- Ranges, with these exact messages:
  - `rowsPerPage`: whole number 1–1000, else `Rows per page must be a whole number from 1 to 1000`;
  - `cardFallbackColumns`: whole number 1–100, else `Columns must be a whole number from 1 to 100`;
  - `dateFormat`: non-empty after trimming, else `Enter a date format, such as YYYY-MM-DD`;
  - the folder: no `..` segment, else `The folder must be inside the vault`.
- The tab states, word for word:
  - `Comments in database files are not kept when Simple DB saves them.`
  - `The .bak file is a single copy of the file before the last save.`
- No vault writes outside the save pipeline and the files `check.mjs` allows (`commands.js` already may).
  Inserting a block uses `editor.replaceSelection`, not the vault.
- No HTML strings, British English, 44px touch targets on phones.
- Files: target under 400 lines, cap 500. In `tools/files.json`:
  - `src/ui/picker.js` and `src/ui/browse-view.js` go after `src/ui/schema-editor.js`;
  - `src/quick-entry.js` goes after `src/commands.js`;
  - `src/settings-tab.js` goes after `src/settings.js`.
- Each task ends green: `node tools/build.mjs && node --test test/*.test.mjs`, then `node tools/check.mjs`, then
  `node tools/map.mjs`. Commit the rebuilt `sample vault/.obsidian/plugins/simple-db/` with each task.
- Commits: author Kevin Mulholland, **no** Claude attribution lines (CLAUDE.md).

## Review Focus

1. **Typing in the folder setting.** Saving per keystroke would index `D`, `Da`, … and register "Add row to"
   commands for databases in folders the person only passed through, and those commands stay until reload. So the
   folder (and the number settings) save on `change` (blur or Enter), and only the found-file count updates as they
   type (Task 6).
2. **The database behind a command goes away or changes:**
   - a quick-entry command whose database was renamed or deleted;
   - a `default_table` that names no table;
   - a database with no tables;
   - a duplicate name;
   - a read-only file.

   Each gives one clear notice or the existing read-only message, and never an exception or a blank form (Task 4).
3. **`simpledb` values that aren't a plain name:** a list, a number, `[[library]]`, padding spaces. Trim strings.
   Anything else gives `No database named <value as text>`, then the list (Task 4).
4. **Renaming or deleting the default database file.** The setting follows the rename, or falls back to None after
   a delete; the hidden list follows renames too. A file moved out of the folder counts as a delete (Task 6).
5. **Inserting a block into a line that already has text, or with a selection.** The block goes on its own lines
   and the selection is replaced. A database name that isn't a plain word is quoted so the block's YAML still reads
   back as that name (Task 5).

---

### Task 1: Settings checks and folder clean-up

**Files:**
- Modify: `src/settings.js`
- Test: `test/settings.test.mjs`

**Interfaces:**
- Produces:
  - `sdbNormaliseFolder(raw: string) -> { ok: true, folder: string } | { ok: false, message }`. The folder has no
    leading or trailing `/`, and `''` becomes `'Databases'`.
  - `sdbCheckSetting(key: string, raw: string|boolean) -> { ok: true, value } | { ok: false, message }`. It covers
    `databaseFolder` (stored as `folder + '/'`), `rowsPerPage`, `cardFallbackColumns` and `dateFormat` (trimmed).
    Other keys are passed through unchanged.
  - `sdbFolderOf(settings)` uses `sdbNormaliseFolder`, and falls back to `'Databases'` when that isn't ok.
  - `sdbLoadSettings` also replaces out-of-range saved numbers with the defaults.

- [ ] **Step 1: Write the failing tests**

```js
test('folder clean-up', () => {
  for (const [given, want] of [[' Work/DBs ', 'Work/DBs'], ['./Work//DBs/', 'Work/DBs'], ['Work\\DBs', 'Work/DBs'], ['', 'Databases'], ['/', 'Databases'], ['.', 'Databases']])
    assert.equal(sdbNormaliseFolder(given).folder, want, given);
  assert.deepEqual(plain(sdbNormaliseFolder('../Outside')), { ok: false, message: 'The folder must be inside the vault' });
  assert.equal(sdbNormaliseFolder('a/../b').ok, false);
});
test('setting checks', () => {
  assert.deepEqual(plain(sdbCheckSetting('rowsPerPage', ' 25 ')), { ok: true, value: 25 });
  for (const bad of ['0', '-3', '2.5', 'ten', '', '1001'])
    assert.deepEqual(plain(sdbCheckSetting('rowsPerPage', bad)), { ok: false, message: 'Rows per page must be a whole number from 1 to 1000' }, bad);
  assert.equal(sdbCheckSetting('cardFallbackColumns', '101').message, 'Columns must be a whole number from 1 to 100');
  assert.equal(sdbCheckSetting('dateFormat', '  ').message, 'Enter a date format, such as YYYY-MM-DD');
  assert.deepEqual(plain(sdbCheckSetting('databaseFolder', './Work//')), { ok: true, value: 'Work/' });
  assert.deepEqual(plain(sdbCheckSetting('keepBackup', false)), { ok: true, value: false });
});
test('out-of-range saved numbers fall back to defaults', () => {
  const s = sdbLoadSettings({ rowsPerPage: 0, cardFallbackColumns: 2.5 });
  assert.equal(s.rowsPerPage, 50);
  assert.equal(s.cardFallbackColumns, 5);
});
```

Add `sdbNormaliseFolder` and `sdbCheckSetting` to the file's `load([...])` list.

- [ ] **Step 2: Run them and see them fail**

Run: `node --test test/settings.test.mjs`. Expected: FAIL (`sdbNormaliseFolder is not defined`).

- [ ] **Step 3: Implement both functions, and use them in `sdbFolderOf` and `sdbLoadSettings`**

Folder steps:
1. Trim the text.
2. Turn `\` into `/`.
3. Split on `/` and drop empty and `.` segments.
4. Refuse if any segment is `..`.
5. Join with `/`.

A whole number means the trimmed text matches `/^\d+$/`. Update the file's header comment, since it still says the
tab comes in M7.

- [ ] **Step 4: Run the tests and see them pass**

Run: `node --test test/*.test.mjs`. Expected: all PASS (the existing `folder normalised` test still passes).

- [ ] **Step 5: Build, check, map and commit**

```bash
node tools/build.mjs && node tools/check.mjs && node tools/map.mjs
git add -A && git commit -m "Settings: check values and clean up the folder"
```

---

### Task 2: The pick list, and the Obsidian stand-ins M7 needs

**Files:**
- Create: `src/ui/picker.js`
- Modify: `src/imports.js` (add `ItemView`, `PluginSettingTab`, `Setting`), `tools/files.json`, `src/styles.css`
- Modify: `test/load.mjs` (stand-ins, below)
- Test: `test/picker.test.mjs`

**Interfaces:**
- Produces:
  - `class SdbPickModal extends Modal`, built as
    `new SdbPickModal(app, { title, placeholder, items, actions, empty })`:
    - `items` are `{ label: string, detail?: string, warning?: string, value: any }`;
    - `actions` are `{ primary: (value) => void, browse?: (value) => void, schema?: (value) => void }`;
    - `empty` is the text shown when `items` is empty.
  - Keys:
    - typing filters case-insensitively on `label` and `detail`;
    - ArrowUp and ArrowDown move the highlight (`.is-selected`), and Enter runs `primary`;
    - Shift+Enter runs `browse`, and Mod+Enter (`ctrlKey || metaKey`) runs `schema`, each only when given;
    - clicking a row runs `primary`.

    Each action closes the modal first.
  - Each row has `button.sdb-pick-browse` and `button.sdb-pick-schema` when those actions are given, with
    `aria-label` "Browse table" and "Edit schema". Each row shows `label`, plus `detail` and `warning` in smaller
    text.
  - The footer `.sdb-pick-help` lists the keys for the actions given, for example
    `↵ add a row · shift ↵ browse · ctrl/cmd ↵ edit schema`. `primaryHint` (default `'choose'`) words the first part.
  - The class keeps `this.shown`, the filtered items in display order, for tests.
- Test stand-ins added to `test/load.mjs`:
  - `ItemView` (a `Component` with `leaf`, `app`, and `containerEl` holding two children, `children[1]` being the
    content);
  - `PluginSettingTab` (`app`, `plugin`, `containerEl`);
  - `Setting`. It creates `div.setting-item` with `.setting-item-name` and `.setting-item-description` text, and its
    `addText`, `addToggle`, `addDropdown` and `addButton` give components with `setValue`, `getValue`, `onChange`,
    `setPlaceholder`, `addOption`, `setButtonText` and `onClick`. Each component has a real fake-DOM `inputEl` or
    `selectEl` or `buttonEl`, and its `onChange` handler fires on that element's `change` event.
  - On `Plugin`: `addRibbonIcon(icon, title, cb)`, which records to `this.ribbon`; `addSettingTab(tab)`, which
    records `this.settingTab`; and `registerView(type, factory)`, which records `this.views[type]`.
  - On the app, `workspace` gains:
    - `getActiveFile()`, returning `app.activeFile`;
    - `getLeaf()`, returning a fake leaf whose `setViewState({ type, state })` builds the registered view with
      `this.views`, runs `setState`, loads it and pushes it to `app.leaves`.

    `metadataCache` gains `getFileCache(f)`, returning `{ frontmatter: app.frontmatter[f.path] }` or `null`.

- [ ] **Step 1: Write the failing tests** in `test/picker.test.mjs`:

  - `filters by label and detail, case-insensitive`:
    - with items `library` (detail `Databases/library.yaml`) and `contacts`, typing `LIB` leaves one row;
    - typing `contacts.y` matches nothing, because a detail of `undefined` doesn't match.
  - `Enter, Shift+Enter and Mod+Enter run their actions on the highlighted item`:
    - ArrowDown, then a `keydown` with `{ key: 'Enter', shiftKey: true }` calls `browse` with the second value and
      closes the modal (`app.modals` is empty);
    - Mod+Enter with `metaKey` calls `schema`;
    - plain Enter calls `primary`.
  - `row buttons work on touch`: clicking `.sdb-pick-schema` on row one calls `schema(value1)`, not `primary`.
  - `actions not given have no buttons and no hint`: with only `primary`, there is no `.sdb-pick-browse`, and the help
    text has no `shift`.
  - `empty list shows its text`: `items: []` shows `empty`, and Enter does nothing.

- [ ] **Step 2: Run them and see them fail**

Run: `node --test test/picker.test.mjs`. Expected: FAIL (`SdbPickModal` undefined).

- [ ] **Step 3: Implement `SdbPickModal` in `src/ui/picker.js`, the stand-ins, and the CSS**

- The input is focused on open.
- The highlight resets to the first row on every filter.
- Use `keydown` on the input, and call `preventDefault` for the keys it handles.
- The CSS goes under `.sdb-pick-*`, with 44px rows and buttons on `.is-phone`.

- [ ] **Step 4: Run the tests and see them pass**

Run: `node --test test/*.test.mjs`. Expected: all PASS.

- [ ] **Step 5: Build, check, map and commit**

```bash
node tools/build.mjs && node tools/check.mjs && node tools/map.mjs
git add -A && git commit -m "Pick list with Enter, Shift+Enter and Mod+Enter, and buttons for touch"
```

---

### Task 3: Browse table view

**Files:**
- Create: `src/ui/browse-view.js`
- Modify: `src/plugin.js` (`registerView`, `openBrowse`), `tools/files.json`
- Test: `test/browse.test.mjs`

**Interfaces:**
- Consumes: `SdbBlock(plugin, source, el, ctx)` (`src/block.js`); `plugin.whenReady`.
- Produces:
  - `const SDB_BROWSE_VIEW = 'sdb-browse'`.
  - `sdbBrowseSource(dbName: string, tableName: string) -> string`, the block text
    `db: <name>\nsql: SELECT * FROM <table>\n`. The name is written with `sdbYamlName`, defined here and reused in
    Task 5.
  - `sdbYamlName(name: string) -> string`. A name matching `/^[A-Za-z0-9_][A-Za-z0-9_.-]*$/` is written as it is;
    any other is written with `JSON.stringify`.
  - `class SdbBrowseView extends ItemView`:
    - `getViewType()` returns `SDB_BROWSE_VIEW`;
    - `getDisplayText()` returns `` `${table} (${db})` ``, or `Browse table` before a state is set;
    - `getIcon()` returns `'table'`.
    - `setState({ db, table })` stores the state and draws. `getState()` returns `{ db, table }`, so the tab
      survives a restart.
    - Drawing empties the content and adds a child `SdbBlock` with ctx `{ sourcePath: '', getSectionInfo: () => null }`.
  - `plugin.openBrowse(dbName, tableName) -> Promise<view>` runs
    `app.workspace.getLeaf('tab').setViewState({ type: SDB_BROWSE_VIEW, active: true, state: { db, table } })` and
    returns the leaf's view.

- [ ] **Step 1: Write the failing tests** in `test/browse.test.mjs`, using the library fixture:

  - `opens a full table`: after `await p.openBrowse('library', 'books')` and the block's `rendering`, the view shows
    a `table` with one row per book. `getDisplayText()` is `books (library)`.
  - `follows changes`: after `p.save` changes a book title, the browse view shows the new title (it re-renders like
    a block).
  - `view switch doesn't write anywhere`: clicking the Cards switch shows cards, and the vault log has no
    `process:` entry.
  - `state round-trips`: `getState()` deep-equals `{ db: 'library', table: 'books' }`.
  - `sdbYamlName`: `library` stays `library`, and `my db` becomes `"my db"`. Reading
    `sdbBrowseSource('my db', 'books')` back with `sdbParseBlock` gives `block.db === 'my db'`.
  - `missing table shows the error box`: `openBrowse('library', 'nope')` shows `.sdb-error`.

- [ ] **Step 2: Run them and see them fail**

Run: `node --test test/browse.test.mjs`. Expected: FAIL.

- [ ] **Step 3: Implement the view, `openBrowse` and `registerView(SDB_BROWSE_VIEW, (leaf) => new SdbBrowseView(leaf, plugin))`**

Unload the previous block child before drawing a new one. The view's content gets class `sdb-browse` (padding only).

- [ ] **Step 4: Run the tests and see them pass**

Run: `node --test test/*.test.mjs`. Expected: all PASS.

- [ ] **Step 5: Build, check, map and commit**

```bash
node tools/build.mjs && node tools/check.mjs && node tools/map.mjs
git add -A && git commit -m "Browse table: a full tab showing every row of a table"
```

---

### Task 4: Opening a database: the list, entry, and the default database

**Files:**
- Create: `src/quick-entry.js`
- Modify: `tools/files.json`
- Test: `test/quick-entry.test.mjs`

**Interfaces:**
- Consumes:
  - `SdbPickModal` (Task 2) and `plugin.openBrowse` (Task 3);
  - `plugin.openRowForm(db, table, null)`, `plugin.openSchema(db, table)` and `plugin.openValidate(db)`;
  - `plugin.registry.list()` and `.get(name)`.
- Produces:
  - `sdbTargetDatabase(app, registry, settings) -> { name } | { pick: true, message?: string }`. It follows
    DESIGN §11:
    1. The active file's `getFileCache(file)?.frontmatter?.simpledb`. A string, trimmed, that is in
       `registry.names` gives `{ name }`. Any other present value gives
       `{ pick: true, message: 'No database named <String(value)>' }`.
    2. Otherwise `settings.defaultDatabase`, if not `''`. A name not in the index gives the same message.
    3. Otherwise `{ pick: true }`.
  - `sdbDatabaseItems(registry) -> items[]`, one per `registry.list()` entry:
    - `label` is the name and `detail` is the first path;
    - a duplicate has `warning` `` `${paths.length} files have this name` ``.
  - `sdbChooseDatabase(plugin, { title, primaryHint, primary, browse?, schema? })` opens the pick list of databases.
    With no databases it shows `` `No databases in ${folder}` `` as `empty`.
  - `async sdbWithTable(plugin, dbName, { preferDefault: boolean }, then: (table) => void)`:
    1. `registry.get`: if not ok, show `new Notice(message)`.
    2. No tables: `` new Notice(`${dbName} has no tables yet; add one with Edit schema`) ``.
    3. `preferDefault` with a `defaultTable` that is a table: use it.
    4. One table: use it.
    5. Otherwise a pick list of the table names, each with `detail` `` `${n} rows` ``.
  - `sdbOpenEntry(plugin, dbName)` is `sdbWithTable(…, { preferDefault: true }, (t) => plugin.openRowForm(dbName, t, null))`.
  - `sdbBrowse(plugin, dbName)` is the same with `preferDefault: true` and `plugin.openBrowse`.
  - `sdbOpenDatabaseList(plugin)` uses `sdbChooseDatabase` with primary `sdbOpenEntry`, browse `sdbBrowse`, and
    schema `plugin.openSchema(name, db.defaultTable)`. Its `primaryHint` is `'add a row'`.
  - `sdbOpenDefault(plugin)` runs `sdbTargetDatabase`. If it gives a name, it calls `sdbOpenEntry`. Otherwise it shows
    the message as a notice, if there is one, and then `sdbOpenDatabaseList`.

- [ ] **Step 1: Write the failing tests** in `test/quick-entry.test.mjs`. Use a plugin on the library fixture plus
  `Databases/notes.yaml`, which has two tables and no `default_table`. The tests:

  - `property beats the default`:
    - `app.activeFile = 'Note.md'`, `app.frontmatter['Note.md'] = { simpledb: ' notes ' }` and
      `settings.defaultDatabase = 'library'` give `{ name: 'notes' }`;
    - with no active file, the result is `{ name: 'library' }`;
    - with neither, `{ pick: true }`.
  - `bad property values`: each of `['library']`, `7`, `'[[library]]'` and `'nope'` gives `pick: true` with
    `message` `No database named <String(v)>`.
  - `default that no longer exists`: `defaultDatabase: 'gone'` gives `{ pick: true, message: 'No database named gone' }`.
  - `entry uses default_table`: `sdbOpenEntry(p, 'library')` opens the row form for library's `default_table`, with
    no pick list.
  - `entry asks for a table when there is no default`: on `notes`, a pick list of its two tables opens. Choosing one
    opens its row form.
  - `default_table naming a missing table asks instead`: the same as above, built by setting `db.defaultTable` on a
    cached copy.
  - `no tables`: a database with `tables: {}` shows the notice
    `empty has no tables yet; add one with Edit schema` and opens no modal.
  - `duplicate and unknown names notice`: two files named `dup` give the registry's duplicate message as a notice, and
    `sdbOpenEntry(p, 'gone')` gives `No database named gone`.
  - `database list keys`:
    - `sdbOpenDatabaseList` shows `library` and `notes`;
    - Shift+Enter on `library` opens a browse view of its default table;
    - Mod+Enter opens the schema modal.
  - `open default with a bad property`: it notices `No database named nope`, then the database list is open.

- [ ] **Step 2: Run them and see them fail**

Run: `node --test test/quick-entry.test.mjs`. Expected: FAIL.

- [ ] **Step 3: Implement `src/quick-entry.js`**

A read-only database still opens the row form. The form already says it can't be changed.

- [ ] **Step 4: Run the tests and see them pass**

Run: `node --test test/*.test.mjs`. Expected: all PASS.

- [ ] **Step 5: Build, check, map and commit**

```bash
node tools/build.mjs && node tools/check.mjs && node tools/map.mjs
git add -A && git commit -m "Database list, entry with default_table, and the default database with simpledb"
```

---

### Task 5: Commands, the quick-entry commands and the ribbon button

**Files:**
- Modify: `src/commands.js`, `src/plugin.js`
- Test: `test/commands.test.mjs`

**Interfaces:**
- Consumes: Task 4's functions and `sdbYamlName` (Task 3).
- Produces:
  - `sdbQueryBlockText(dbName, choice) -> string`, where `choice` is `{ query: name }` or `{ table: name }`.
    - Saved query: ```` ```sdb\ndb: <sdbYamlName(db)>\nquery: <name>\n```\n ````.
    - Table: ```` ```sdb\ndb: <…>\nsql: SELECT * FROM <table>\n```\n ````.
  - `sdbInsertQueryBlock(editor, text)`: if the cursor's line (`editor.getCursor('from')`) has text before the
    cursor, it prefixes `\n`. Then `editor.replaceSelection(prefix + text)`.
  - `sdbRegisterCommands(plugin)` adds the static commands (ids in Global Constraints):
    - `edit-schema` (`Edit schema`): `sdbChooseDatabase`, then `openSchema(name, db.defaultTable)`.
    - `browse-table` (`Browse table`): choose a database, then `sdbWithTable(…, { preferDefault: false })`, then
      `openBrowse`.
    - `validate-database` (`Validate database`): choose a database, then `openValidate`.
    - `insert-query-block` (`Insert query block`), an `editorCallback`:
      1. Choose a database.
      2. Pick from its saved queries (label = name, detail = the SQL's first line) and then its tables (label
         `` `All rows of ${t}` ``).
      3. Insert.

      With neither saved queries nor tables, show the notice `` `${db} has no tables yet` ``.
    - `open-database-list` (`Open database list`), `open-default-database` (`Open default database`), and the
      existing `new-database`.
  - `sdbSyncQuickEntry(plugin)` registers `add-row-<name>`, named `` `Add row to ${name}` ``, for each indexed name
    that isn't already registered and isn't in `settings.hiddenQuickEntry`. It records names in
    `plugin.quickEntry: Set`. Each command uses `checkCallback(checking)`:
    - if the name is hidden, it returns `false` (it leaves the palette at once);
    - otherwise, when `checking`, it returns `true`;
    - otherwise it runs `sdbOpenEntry(plugin, name)`, which notices `No database named <name>` for a gone file.
  - `plugin.onload` calls `sdbSyncQuickEntry` after the first index, and on every `registry.onChange`. It adds
    `addRibbonIcon('database', 'Open default database', () => sdbOpenDefault(plugin))`.

- [ ] **Step 1: Write the failing tests** in `test/commands.test.mjs`:

  - `static command ids`: the ids are exactly `new-database`, `edit-schema`, `browse-table`, `validate-database`,
    `insert-query-block`, `open-database-list`, `open-default-database` and `add-row-library`, and none has
    `hotkeys`.
  - `quick entry follows the folder`:
    - `vault.create('Databases/films.yaml', …)` adds `add-row-films`;
    - after `vault.remove`, the command is still there, and running it notices `No database named films`.
  - `hidden quick entry`:
    - with `hiddenQuickEntry: ['library']` at load there is no `add-row-library`;
    - after load, adding `'library'` makes `checkCallback(true)` return `false`.
  - `ribbon`: `p.ribbon` has `['database', 'Open default database']`, and its callback opens library's form when
    `defaultDatabase` is `library`.
  - `block text`: `sdbQueryBlockText('library', { query: 'books_by_year' })` is exactly
    ```` '```sdb\ndb: library\nquery: books_by_year\n```\n' ````, and it reads back with `sdbParseBlock` after
    stripping the fences.
  - `insert on a line with text`: with a fake editor whose line 0 is `Hello` and cursor `{ line: 0, ch: 5 }`,
    `replaceSelection` receives the text with a leading `\n`. At `ch: 0` of an empty line it has none.
  - `insert query block command`: running its `editorCallback` with the fake editor opens the database list. Choosing
    `library` then shows the saved queries first, then `All rows of …` per table, and choosing one inserts it.

- [ ] **Step 2: Run them and see them fail**

Run: `node --test test/commands.test.mjs`. Expected: FAIL.

- [ ] **Step 3: Implement the commands, `sdbSyncQuickEntry`, and the plugin wiring**

Update `commands.js`'s header comment. If `commands.js` passes 400 lines, move `SdbNameModal` to `src/ui/name-modal.js`.

- [ ] **Step 4: Run the tests and see them pass**

Run: `node --test test/*.test.mjs`. Expected: all PASS, including `plugin.test.mjs`.

- [ ] **Step 5: Build, check, map and commit**

```bash
node tools/build.mjs && node tools/check.mjs && node tools/map.mjs
git add -A && git commit -m "Commands: Edit schema, Browse table, Validate, Insert query block, database list, Add row to each database, ribbon"
```

---

### Task 6: Settings tab, applying settings, and following renames

**Files:**
- Create: `src/settings-tab.js`
- Modify: `src/plugin.js`, `tools/files.json`, `src/styles.css`
- Test: `test/settings-tab.test.mjs`, `test/plugin.test.mjs`

**Interfaces:**
- Consumes: `sdbCheckSetting` and `sdbNormaliseFolder` (Task 1); `sdbSyncQuickEntry` (Task 5).
- Produces:
  - `plugin.updateSettings(patch: object) -> Promise<void>`:
    1. Assign the patch and `saveData`.
    2. If `databaseFolder` changed:
       - note the old names;
       - `forget` every cached path, then `index()`;
       - emit every name that is in the old or the new index;
       - run `sdbSyncQuickEntry`.
    3. Else if `rowsPerPage`, `dateFormat` or `cardFallbackColumns` changed, emit every indexed name, so blocks
       re-render.
    4. If `hiddenQuickEntry` changed, run `sdbSyncQuickEntry`.

    The existing `saveSettings()` stays, as `updateSettings({})`.
  - `sdbCountDatabaseFiles(app, folder: string) -> number` counts `.yaml` and `.yml` files under the folder. It is
    pure over `app.vault.getFiles()`, for the live count.
  - `class SdbSettingTab extends PluginSettingTab`, whose `display()` draws these, in order:
    1. Database folder:
       - a text box; the count `` `${n} database files found` `` (`1 database file found`, `No database files found`)
         updates on `input`;
       - it saves on `change` through `sdbCheckSetting`;
       - an error shows in `.sdb-setting-error` under it and isn't saved.
    2. Keep a .bak before each save: a toggle, with the `.bak` sentence as its description.
    3. Warn before saving if the file changed on disk: a toggle.
    4. Rows per page and Mobile card fallback above N columns: text boxes, saved on `change` and checked.
    5. Date display format: a text box, saved on `change`.
    6. Default database: a dropdown of `None` (`''`) and each indexed name.
    7. A heading "Add row commands", then one toggle per indexed name (on = shown), writing `hiddenQuickEntry`. The
       description is `Turning one on adds it to the command palette straight away.`
    8. The comments sentence, as a note at the end.
  - In `onload`, the plugin registers `vault.on('rename')` and `vault.on('delete')` after `registry.listen`:
    - **rename:** if the old path was a database path, its name is in `defaultDatabase` or `hiddenQuickEntry`, and the
      new path is still a database path, replace the old name with the new one. If the new path left the folder,
      treat it as a delete.
    - **delete:** a `defaultDatabase` whose name no longer has a file becomes `''`.

    Save only if something changed.

- [ ] **Step 1: Write the failing tests**

  In `test/settings-tab.test.mjs`, with `tab.display()` on a plugin with the library fixture:
  - `folder count is live, saving waits for change`:
    - typing `Nowhere` and dispatching `input` shows `No database files found`, and `settings.databaseFolder` is
      unchanged;
    - dispatching `change` saves `Nowhere/`.
  - `bad numbers are refused with the message`: `0` in Rows per page, then `change`, shows
    `Rows per page must be a whole number from 1 to 1000`, and the setting stays `50`.
  - `default database dropdown`: the options are `''` and `library`, and choosing `library` saves it.
  - `quick entry toggles`: turning library's toggle off puts `['library']` in `hiddenQuickEntry`.
  - `tab text`: the tab contains both fixed sentences from Global Constraints.

  In `test/plugin.test.mjs`:
  - `folder change re-indexes and re-renders`:
    - a listener on `registry.onChange` records names;
    - `updateSettings({ databaseFolder: 'Work/' })` emits both `library` (gone) and `a` (new);
    - `add-row-a` exists.
  - `display settings re-render blocks`: `updateSettings({ rowsPerPage: 10 })` emits `library`.
  - `default follows rename and delete`:
    - with `defaultDatabase: 'library'`, `vault.rename('Databases/library.yaml', 'Databases/books.yaml')` gives
      `'books'`, and `pluginData` is saved;
    - `vault.remove` gives `''`;
    - moving the file to `Elsewhere/books.yaml` also gives `''`.
  - `hidden list follows rename`: `hiddenQuickEntry: ['library']` becomes `['books']`.

- [ ] **Step 2: Run them and see them fail**

Run: `node --test test/settings-tab.test.mjs test/plugin.test.mjs`. Expected: FAIL.

- [ ] **Step 3: Implement the tab, `updateSettings`, the rename and delete handlers, and `addSettingTab(new SdbSettingTab(app, plugin))`**

The CSS for `.sdb-setting-error` uses `var(--text-error)`.

- [ ] **Step 4: Run the tests and see them pass**

Run: `node --test test/*.test.mjs`. Expected: all PASS.

- [ ] **Step 5: Build, check, map and commit**

```bash
node tools/build.mjs && node tools/check.mjs && node tools/map.mjs
git add -A && git commit -m "Settings tab; settings re-index and re-render; default database follows renames"
```

---

### Task 7: Sample note, docs and checklist

**Files:**
- Create: `sample vault/Examples/Commands.md`
- Modify: `docs/manual-tests.md`, `docs/status.md`, `DESIGN.md` §4 and §11, `SPEC.md` §10

**Steps:**

- [ ] **Step 1: Write `Examples/Commands.md`** in the style of `Examples/Schema.md`:
  - Frontmatter `simpledb: library`.
  - Every command by its palette name.
  - The database list keys (Enter, Shift+Enter, Ctrl/Cmd+Enter, and the row buttons on phones).
  - The ribbon button, and how this note's property beats the default.
  - Binding hotkeys in Settings, Hotkeys (the suggested Ctrl/Cmd+Shift+D for Open database list).
  - Hiding Add row commands.
  - One small `sdb` block, to show where Insert query block puts one.
- [ ] **Step 2: Add an M7 section to `docs/manual-tests.md`**, covering the Review Focus items by hand on desktop and
  phone:
  - typing a folder;
  - renaming the default database file;
  - the pick-list buttons on touch;
  - inserting into a line with text;
  - a restart keeping a Browse tab.
- [ ] **Step 3: Bring the docs in line:**
  - **DESIGN §4:** `ui/picker.js` and `ui/browse-view.js`, plus `quick-entry.js` and `settings-tab.js`.
  - **DESIGN §11:**
    - the pick list is a `Modal`, not a `SuggestModal`, and why;
    - Mod+Enter and the row buttons open Edit schema;
    - Browse hosts an `SdbBlock`;
    - hidden commands leave the palette at once through `checkCallback`;
    - image settings move to M8.
  - **SPEC §10:** the list offers Edit schema with Ctrl/Cmd+Enter or its row button. A gone database's command says
    `No database named <name>`.
  - **`docs/status.md`:** M7 done, the next milestone M8, the image settings carried to M8, and the M7 status notes
    removed.
- [ ] **Step 4: Run the full checks**

Run: `node tools/build.mjs && node --test test/*.test.mjs && node tools/check.mjs && node tools/map.mjs`.
Expected: all pass. `sample vault/Guide/Specification.md` is regenerated by the build.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "Commands sample note, manual checklist and status"
```
