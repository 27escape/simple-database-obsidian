# M2 Registry and Saving Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The plugin finds every database file in the database folder, loads each one on first use, keeps up with vault changes, and saves changes through one safe pipeline: validate, conflict check, `.bak`, one write.

**Architecture:** `src/settings.js` holds the settings and their defaults. `SdbRegistry` (`src/registry.js`) is the only thing that reads database files. It indexes names to paths, caches `{ text, db }` per path, and listens to vault events. `sdbSave` (`src/save-pipeline.js`) is the only thing that writes them. It applies the change to a fresh copy, loaded from the cached text, then serializes it and loads the result again to validate it, checks the disk, writes the `.bak`, then writes the file. `plugin.js` wires all three together. Nothing is visible in Obsidian yet: M4 adds the first view.

**Tech Stack:** Plain JavaScript (ES2020), the Obsidian API (`Plugin`, `TFile`, `app.vault`), the M1 core (`sdbLoadDatabase`, `sdbSerialize`, `sdbHash`, `sdbProblemText`), `node --test` with a vault stand-in.

**Spec:** `SPEC.md` (§2 R8, R11, R13 and limits, §3 file names and duplicate names, §9 broken YAML and safe saving, §10 settings), `DESIGN.md` (§3 architecture, §6.3 save pipeline, §6.4 watching the folder, §13 testing, §15 M2). Executors read both.

## Global Constraints

- Every top-level name starts with `sdb`, `Sdb` or `SDB_`. The build joins all files into one scope.
- Only `src/save-pipeline.js` writes to the vault (`vault.modify`, `vault.adapter.write`). `tools/check.mjs` enforces this. The registry only reads (`vault.read`, `vault.cachedRead`, `vault.getFiles`, `vault.on`).
- Only Obsidian's public API. No `fs`, `path`, Node or Electron (R1, mobile).
- Database files are `.yaml` and `.yml` files in the database folder and its subfolders (SPEC §10). The file name without its extension is the database name, case-sensitive.
- Limits: at most **15 fields** and **500 rows** per table (`SDB_MAX_FIELDS`, `SDB_MAX_ROWS`). A save that adds a row or a field beyond a limit is refused (SPEC §2).
- Settings keys are permanent once released (CLAUDE.md). This plan fixes them; later milestones only read them.
- Messages use British English in plain sentences, and name the database (the file name) they are about.
- Files: target under 400 lines, cap 500.
- Tests use `node:test` and `node:assert/strict`, and load the real sources with `load([...names])` from `test/load.mjs`. Compare sandbox objects with `assert.deepEqual(plain(x), …)`.
- Each task ends green: `node tools/build.mjs && node --test test/*.test.mjs && node tools/check.mjs`, then `node tools/map.mjs`.
- Commits: author Kevin Mulholland, with **no** Claude attribution lines (CLAUDE.md).

## Review Focus

These inputs and conditions will reach the plugin in real use, though the spec doesn't spell them out. Each has a test in the task named.

1. **A file changed by sync on another device between load and save** must give a conflict: nothing is written and the `.bak` is untouched. With "Overwrite" (`force`) the save goes through (Task 4).
2. **Two saves started together without waiting** (a quick double edit) must both apply, in order, with no false conflict (Task 4).
3. **Two files with the same name** (`library.yaml` and `library.yml`, or `A/library.yaml` and `B/library.yaml`) must both be refused with the duplicate-name message, never one picked silently (Task 2).
4. **YAML that isn't a database**: a `.yaml` outside the folder, a folder named `Databases-old`, `library.yaml.bak` and `notes.md` must never be indexed (Task 2).
5. **The plugin's own write** must not look like an outside change: one `changed` event per save, the cache kept. A real outside edit drops the cache and emits `changed` (Task 3).

---

## File Structure

New files, in build order (`tools/files.json` → `js`, after `src/core/serialize.js`, before `src/plugin.js`):

| File | Job |
|---|---|
| `src/settings.js` | `SDB_DEFAULT_SETTINGS`, `sdbLoadSettings`, `sdbFolderOf` |
| `src/registry.js` | `SdbRegistry`: index, duplicate names, lazy cached load, vault events, `changed` listeners |
| `src/save-pipeline.js` | `sdbSave`: the one write path, with a queue per file |

Modified: `src/imports.js` (add `TFile`), `src/plugin.js` (settings, registry, events), `test/load.mjs` (Obsidian stand-in: `TFile`, `Plugin`, a fake app and vault).

Tests: `test/settings.test.mjs`, `test/registry.test.mjs`, `test/save.test.mjs`, `test/plugin.test.mjs`.

## Decisions this plan makes (the spec and design leave them open)

- **The copy is the cached text, loaded again.** `sdbSave` gets its copy with `sdbLoadDatabase(entry.text, …)`. Loading is deterministic, so the copy matches the cache, repairs included. There is no deep-clone code to get wrong, and the cached model is never touched.
- **Validation is a second load.** The mutated copy is serialized, and the text is loaded again with `sdbLoadDatabase`. Any **error** refuses the save. **Warnings never refuse it**, so existing data warnings don't block unrelated saves (M1 note, SPEC §9). The model loaded from the new text becomes the cache, with fresh positions and `sourceHash`. Checking each value before a save is the form's job (M5, "the form won't save until every value is valid").
- **Limits on write.** The save is refused when a table that is over a limit after the change has more rows (or fields) than it had before. A hand-edited file that is already over a limit can still be edited (SPEC §2).
- **An unchanged file isn't written.** If the new text equals the disk text, nothing is written (no `.bak`, no `modify`), and the result is still `ok`.
- **The conflict prompt is M5's.** `sdbSave` returns `{ ok: false, reason: 'conflict' }`. "Overwrite" calls `sdbSave` again with `{ force: true }`, and "Reload" calls `registry.forget(path)`. The Reload / Overwrite modal (`ui/conflict-modal.js`) comes with its first caller in M5.
- **The settings tab is M7's.** M2 only loads the settings, with defaults, and fixes their keys.
- **An empty folder setting means `Databases`**, never the whole vault, so other YAML is never touched by accident.
- **Events start when the layout is ready** (`app.workspace.onLayoutReady`), so the startup flood of `create` events isn't treated as new files.

## Shared shapes

```js
// Settings: { databaseFolder: 'Databases/', keepBackup: true, warnOnConflict: true, cardFallbackColumns: 5,
//             rowsPerPage: 50, dateFormat: 'YYYY-MM-DD', downloadImages: false, attachmentFolder: '',
//             blockWebImages: false, defaultDatabase: '', hiddenQuickEntry: [] }
//             attachmentFolder '' = Obsidian's attachment folder; defaultDatabase '' = none
// Registry entry (per path): { text, db }     db from sdbLoadDatabase(text, name, path)
// GetResult:  { ok: true, db, path } | { ok: false, reason: 'unknown'|'duplicate'|'read', message }
// SaveResult: { ok: true, db } | { ok: false, reason, message, problems? }
//             reason: 'unknown'|'duplicate'|'read'|'missing'|'readonly'|'error'|'invalid'|'limit'|'conflict'|'write'
```

---

### Task 1: Settings

**Files:**
- Create: `src/settings.js`
- Test: `test/settings.test.mjs`

**Interfaces:**
- Produces:
  - `SDB_DEFAULT_SETTINGS`: the Settings shape above, with exactly those keys and defaults (SPEC §10).
  - `sdbLoadSettings(data) → Settings`: a fresh object with the defaults, overlaid with every known key from `data` whose type matches the default's type. Unknown keys and wrong types are dropped. Lists are copied, never shared with the defaults.
  - `sdbFolderOf(settings) → string`: the database folder with no leading or trailing `/` and `\` turned into `/`. Empty or only slashes gives `'Databases'`.

- [ ] **Step 1: Write the failing tests**

```js
const { SDB_DEFAULT_SETTINGS, sdbLoadSettings, sdbFolderOf } = load(['SDB_DEFAULT_SETTINGS', 'sdbLoadSettings', 'sdbFolderOf']);
test('defaults', () => {
  assert.deepEqual(plain(sdbLoadSettings(null)), plain(SDB_DEFAULT_SETTINGS));
  assert.equal(SDB_DEFAULT_SETTINGS.databaseFolder, 'Databases/');
  assert.equal(SDB_DEFAULT_SETTINGS.keepBackup, true);
  assert.equal(SDB_DEFAULT_SETTINGS.rowsPerPage, 50);
});
test('known keys of the right type are kept; others dropped', () => {
  const s = sdbLoadSettings({ keepBackup: false, rowsPerPage: '10', colour: 'red', hiddenQuickEntry: ['library'] });
  assert.equal(s.keepBackup, false);
  assert.equal(s.rowsPerPage, 50);
  assert.equal('colour' in s, false);
  assert.deepEqual(plain(s.hiddenQuickEntry), ['library']);
});
test('lists are not shared with the defaults', () => {
  sdbLoadSettings(null).hiddenQuickEntry.push('x');
  assert.deepEqual(plain(SDB_DEFAULT_SETTINGS.hiddenQuickEntry), []);
});
test('folder normalised', () => {
  for (const [given, want] of [['Databases/', 'Databases'], ['/Work/DBs/', 'Work/DBs'], ['Work\\DBs', 'Work/DBs'], ['', 'Databases'], ['/', 'Databases']])
    assert.equal(sdbFolderOf({ databaseFolder: given }), want, given);
});
```

- [ ] **Step 2: Run it.** `node --test test/settings.test.mjs` should FAIL (not defined).
- [ ] **Step 3: Implement** `src/settings.js` and add it to `tools/files.json` after `src/core/serialize.js`.
- [ ] **Step 4: Verify.** The full check command passes.
- [ ] **Step 5: Commit** with the message `Settings with defaults`.

---

### Task 2: Registry: index, duplicate names, cached load

**Files:**
- Create: `src/registry.js`
- Modify: `src/imports.js` (`const { Plugin, TFile } = require('obsidian');`), `test/load.mjs`
- Test: `test/registry.test.mjs`

**Interfaces:**
- Consumes: `sdbFolderOf`, `sdbLoadDatabase`.
- Produces, in `test/load.mjs`:
  - The `obsidian` stand-in gets real classes. `TFile` takes `(path)` and sets `path`, `name`, `basename` and `extension` from it. `Plugin` takes `(app, manifest)` and has `loadData()` (resolves `app.pluginData`, else null), `saveData(d)` (sets `app.pluginData`), `registerEvent(ref)` (records it) and `addCommand(c)` (records it).
  - `export function fakeApp(files = {})` returns `{ app, log }`. `app.vault` holds the `{ path: text }` files and has `getFiles()`, `getAbstractFileByPath(p)`, `read(f)`, `cachedRead(f)`, `modify(f, text)`, `adapter.write(p, text)`, `on(name, cb) → ref`, `offref(ref)`, and test helpers: `set(path, text)` (changes a file without events), `trigger(name, ...args)` and `text(path)`. `modify` and `adapter.write` append `'modify:<path>'` and `'write:<path>'` to `log`. `modify` then triggers `modify` with the file, as Obsidian does. Setting `vault.fail = 'modify'` (or `'write'`) makes that call throw `Error('disk full')`. `app.workspace.onLayoutReady(cb)` calls `cb` at once.
  - The stand-in's `TFile` is exported from `load.mjs` as `TFile`, so tests make the same class the sources check against.
- Produces, in `src/registry.js`, `class SdbRegistry`:
  - `constructor(app, getSettings)`: `getSettings()` returns the current Settings.
  - `index()`: rebuilds `name → [paths]` from `vault.getFiles()`. A file counts when it is a `TFile`, its extension is `yaml` or `yml`, and its path starts with `folder + '/'`. Paths in each list are sorted.
  - `isDatabasePath(path) → boolean`: the same test on a path string.
  - `list() → [{ name, paths, duplicate }]`, sorted by name with `sdbCompareCodePoints`.
  - `async get(name) → GetResult`. An unknown name gives `No database named ${name}`. A duplicate name gives `Two files are named ${name}: ${paths joined with ', ' and a final ' and '}. Rename one of them.` Otherwise it returns the cached entry for the path, or loads one with `vault.cachedRead` and caches it.
  - `entry(path) → { text, db } | undefined`, `store(path, text, db)`, `forget(path)`: cache access for the save pipeline and the conflict prompt.

- [ ] **Step 1: Write the failing tests**

```js
const { SdbRegistry, sdbLoadSettings } = load(['SdbRegistry', 'sdbLoadSettings']);
const lib = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');
const R = (files, settings = {}) => {
  const { app, log } = fakeApp(files);
  const s = sdbLoadSettings(settings);
  const reg = new SdbRegistry(app, () => s);
  reg.index();
  return { reg, app, log };
};
test('indexes yaml and yml under the folder and its subfolders only', () => {
  const { reg } = R({ 'Databases/library.yaml': lib, 'Databases/Work/jobs.yml': lib, 'Databases/library.yaml.bak': lib,
    'Databases-old/old.yaml': lib, 'Other/x.yaml': lib, 'Databases/notes.md': '', 'top.yaml': lib });
  assert.deepEqual(plain(reg.list().map((d) => d.name)), ['jobs', 'library']);
  assert.equal(reg.isDatabasePath('Databases-old/old.yaml'), false);
  assert.equal(reg.isDatabasePath('Databases/a/b.yml'), true);
});
test('the folder setting is used', () => {
  const { reg } = R({ 'Databases/a.yaml': lib, 'Work/DBs/b.yaml': lib }, { databaseFolder: '/Work/DBs/' });
  assert.deepEqual(plain(reg.list().map((d) => d.name)), ['b']);
});
test('get loads once and caches', async () => {
  const { reg, app } = R({ 'Databases/library.yaml': lib });
  const a = await reg.get('library');
  assert.equal(a.ok, true);
  assert.equal(a.path, 'Databases/library.yaml');
  assert.equal(a.db.tables.get('books').rows.length, 4);
  app.vault.set('Databases/library.yaml', 'version: 1\ntables: {}\n');
  assert.equal((await reg.get('library')).db, a.db);
});
test('unknown name', async () => {
  assert.deepEqual(plain(await R({}).reg.get('nope')), { ok: false, message: 'No database named nope' });
});
test('duplicate names are refused, never picked', async () => {
  const { reg } = R({ 'Databases/library.yaml': lib, 'Databases/library.yml': lib, 'Databases/B/library.yaml': lib });
  assert.deepEqual(plain(await reg.get('library')), { ok: false,
    message: 'Two files are named library: Databases/B/library.yaml, Databases/library.yaml and Databases/library.yml. Rename one of them.' });
  assert.equal(reg.list()[0].duplicate, true);
});
test('a broken file still loads, read-only', async () => {
  const r = await R({ 'Databases/b.yaml': 'tables: [\n' }).reg.get('b');
  assert.equal(r.ok, true);
  assert.equal(r.db.status, 'readonly');
});
```

- [ ] **Step 2: Run it.** It should FAIL (`fakeApp` or `SdbRegistry` not defined).
- [ ] **Step 3: Implement** the stand-in, then `SdbRegistry`, and add `src/registry.js` after `src/settings.js`. Check that `test/build.test.mjs`'s "the plugin class loads" still passes with the new stand-in.
- [ ] **Step 4: Verify.** The full check command passes.
- [ ] **Step 5: Commit** with the message `Registry: index, duplicate names and cached load`.

---

### Task 3: Registry: vault events and change listeners

**Files:**
- Modify: `src/registry.js`
- Test: `test/registry.test.mjs`

**Interfaces:**
- Consumes: Task 2's `SdbRegistry`, `fakeApp`.
- Produces, on `SdbRegistry`:
  - `onChange(cb) → () => void`: `cb(name)` is called on every change. The returned function removes `cb`.
  - `listen(plugin)`: registers `create`, `modify`, `delete` and `rename` handlers with `plugin.registerEvent(app.vault.on(…))`.
  - The handlers (DESIGN §6.4), for paths where `isDatabasePath` holds:
    - **create / delete:** drop the cache entry, re-index, and emit for the file's name.
    - **rename(file, oldPath):** drop both cache entries, re-index, and emit for the old name and the new name (once if they are the same). It counts when either path is a database path, so moving a file into or out of the folder is noticed.
    - **modify:** read the file with `vault.read`. If its `sdbHash` equals the cached entry's `db.sourceHash`, do nothing: that was the plugin's own write. Otherwise drop the entry and emit. No cached entry: emit only.
  - `emit(name)`, so the save pipeline can announce a save.

- [ ] **Step 1: Write the failing tests** (append to `test/registry.test.mjs`)

```js
const watch = (files) => {
  const r = R(files);
  const events = [];
  r.reg.onChange((n) => events.push(n));
  r.reg.listen({ registerEvent() {} });
  return { ...r, events };
};
test('create, delete and rename re-index and notify', async () => {
  const { reg, app, events } = watch({ 'Databases/library.yaml': lib });
  app.vault.set('Databases/music.yaml', lib);
  app.vault.trigger('create', new TFile('Databases/music.yaml'));
  app.vault.trigger('create', new TFile('Other/x.yaml'));
  assert.deepEqual(plain(reg.list().map((d) => d.name)), ['library', 'music']);
  await app.vault.rename('Databases/music.yaml', 'Databases/songs.yaml'); // moves the text, then triggers rename(file, oldPath)
  await app.vault.remove('Databases/library.yaml'); // deletes, then triggers delete(file)
  assert.deepEqual(plain(events), ['music', 'music', 'songs', 'library']);
  assert.deepEqual(plain(reg.list().map((d) => d.name)), ['songs']);
});
test('moving a file out of the folder is noticed', async () => {
  const { reg, app, events } = watch({ 'Databases/library.yaml': lib });
  await app.vault.rename('Databases/library.yaml', 'Archive/library.yaml');
  assert.deepEqual(plain(events), ['library']);
  assert.deepEqual(plain(reg.list()), []);
});
test('an outside edit drops the cache and notifies', async () => {
  const { reg, app, events } = watch({ 'Databases/library.yaml': lib });
  const first = (await reg.get('library')).db;
  app.vault.set('Databases/library.yaml', lib.replace('Guards! Guards!', 'Mort'));
  await app.vault.trigger('modify', new TFile('Databases/library.yaml'));
  assert.deepEqual(plain(events), ['library']);
  assert.notEqual((await reg.get('library')).db, first);
});
test('a modify whose text matches the cache is ignored', async () => {
  const { reg, app, events } = watch({ 'Databases/library.yaml': lib });
  const first = (await reg.get('library')).db;
  await app.vault.trigger('modify', new TFile('Databases/library.yaml'));
  assert.deepEqual(plain(events), []);
  assert.equal((await reg.get('library')).db, first);
});
test('onChange returns an unsubscribe function', () => {
  const { reg } = R({});
  const seen = [];
  const off = reg.onChange((n) => seen.push(n));
  reg.emit('a');
  off();
  reg.emit('b');
  assert.deepEqual(plain(seen), ['a']);
});
```

`fakeApp`'s vault also gets `rename(from, to)` and `remove(path)` test helpers. Each changes the files, then returns the `trigger` of the matching event, the way Obsidian does: `rename(file, oldPath)` with `file.path` already the new path, and `delete(file)`. `trigger` returns a promise that settles when every handler has settled.

- [ ] **Step 2: Run it.** It should FAIL.
- [ ] **Step 3: Implement** the listeners and handlers in `src/registry.js`.
- [ ] **Step 4: Verify.** The full check command passes.
- [ ] **Step 5: Commit** with the message `Registry: vault events and change listeners`.

---

### Task 4: Save pipeline

**Files:**
- Create: `src/save-pipeline.js`
- Test: `test/save.test.mjs`

**Interfaces:**
- Consumes: `SdbRegistry` (`get`, `entry`, `store`, `emit`), `sdbLoadDatabase`, `sdbSerialize`, `sdbHash`, `sdbProblemText`, `SDB_MAX_ROWS`, `SDB_MAX_FIELDS`.
- Produces: `async sdbSave(registry, settings, name, mutate, options = {}) → SaveResult`. `mutate(copy)` changes a Database in place, and may be async. `options.force` skips the conflict check. Saves to the same path run one after another (a promise chain per path), so each one starts from the result of the one before.

Steps, in order (DESIGN §6.3). The first failing step returns its result, and **nothing after it runs**:

| # | Step | Failure result (`reason`, `message`) |
|---|---|---|
| 1 | `registry.get(name)` | `unknown` or `duplicate`, with the registry's message |
| 2 | Cached db `status === 'readonly'` | `readonly`: `${file} can't be changed until its problems are fixed: ${sdbProblemText(first error)}` |
| 3 | `copy = sdbLoadDatabase(entry.text, name, path)`, then `await mutate(copy)` | `error` when `mutate` throws: `The change wasn't saved: ${err.message}` |
| 4 | `text = sdbSerialize(copy)`, then `next = sdbLoadDatabase(text, name, path)`. Refuse if `next` has an error | `invalid`: `The change wasn't saved: ${sdbProblemText(first error)}`, with `problems` = every error |
| 5 | Limits: a table over a limit in `next` that has more rows (or fields) than in the cached db, where a new table counts as 0 | `limit`: `${table} can't have more than 500 rows` or `${table} can't have more than 15 fields` |
| 6 | `file = vault.getAbstractFileByPath(path)`. Missing, or not a `TFile` | `missing`: `${file} no longer exists` |
| 7 | `disk = await vault.read(file)`. If `settings.warnOnConflict` and not `force`, and `sdbHash(disk) !== cached db.sourceHash` | `conflict`: `${file} changed on disk since it was loaded` |
| 8 | If `text === disk`: store, and return ok (nothing written) | none |
| 9 | If `settings.keepBackup`: `vault.adapter.write(path + '.bak', disk)` | `write`: `${file} couldn't be saved: ${err.message}` |
| 10 | `registry.store(path, text, next)` **before** `vault.modify(file, text)`, so the `modify` event matches by hash and is ignored | `write`, as above. On failure the old entry is put back |
| 11 | `registry.emit(name)` and return `{ ok: true, db: next }` | none |

`${file}` is the file name with its extension, such as `library.yaml`.

- [ ] **Step 1: Write the failing tests**

```js
const { SdbRegistry, sdbLoadSettings, sdbSave } = load(['SdbRegistry', 'sdbLoadSettings', 'sdbSave']);
const lib = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');
const P = 'Databases/library.yaml';
const setup = (text = lib, settings = {}) => {
  const { app, log } = fakeApp({ [P]: text });
  const s = sdbLoadSettings(settings);
  const reg = new SdbRegistry(app, () => s);
  reg.index();
  reg.listen({ registerEvent() {} });
  const events = [];
  reg.onChange((n) => events.push(n));
  return { app, log, reg, s, events, save: (fn, o) => sdbSave(reg, s, 'library', fn, o) };
};
const rename = (title) => (db) => { db.tables.get('books').rows.find((r) => r.values.id === 1).values.title = title; };
const addBook = (id) => (db) => { db.tables.get('books').rows.push({ values: { id, title: `B${id}`, author_id: 1 }, extra: {}, pos: null, cellPos: {} }); };

test('a save writes the .bak first, then the file, once', async () => {
  const { app, log, events, save } = setup();
  const r = await save(rename('Earthsea'));
  assert.equal(r.ok, true);
  assert.deepEqual(plain(log), [`write:${P}.bak`, `modify:${P}`]);
  assert.equal(app.vault.text(`${P}.bak`), lib);
  assert.match(app.vault.text(P), /title: Earthsea/);
  assert.deepEqual(plain(events), ['library']); // own modify event ignored
});
test('the cached model is untouched when a save is refused', async () => {
  const { reg, log, save } = setup();
  const before = (await reg.get('library')).db;
  const r = await save((db) => { rename('X')(db); throw new Error('boom'); });
  assert.deepEqual(plain([r.ok, r.reason, r.message]), [false, 'error', "The change wasn't saved: boom"]);
  assert.equal((await reg.get('library')).db, before);
  assert.equal(before.tables.get('books').rows[0].values.title, 'A Wizard of Earthsea');
  assert.deepEqual(plain(log), []);
});
test('a change that makes an error is refused', async () => {
  const { log, save } = setup();
  const r = await save(addBook(1)); // id 1 is taken
  assert.equal(r.reason, 'invalid');
  assert.match(r.message, /^The change wasn't saved: line \d+, column \d+: books: two rows have id 1/);
  assert.deepEqual(plain(log), []);
});
test('existing data warnings do not block an unrelated save', async () => {
  const { save } = setup(lib.replace('author_id: 3, year: 2018', 'author_id: 9, year: 2018'));
  assert.equal((await save(rename('Earthsea'))).ok, true);
});
test('a read-only file is refused', async () => {
  const r = await setup('tables: [\n').save(rename('x'));
  assert.equal(r.reason, 'readonly');
  assert.match(r.message, /^library\.yaml can't be changed until its problems are fixed: line \d+, column \d+: /);
});
test('an unknown name is refused', async () => {
  const { reg, s } = setup();
  assert.equal((await sdbSave(reg, s, 'nope', () => {})).reason, 'unknown');
});
test('a conflict writes nothing; force overwrites', async () => {
  const { app, log, save } = setup();
  await save(rename('First'));
  log.length = 0;
  app.vault.set(P, app.vault.text(P).replace('Guards! Guards!', 'Mort')); // sync, no event yet
  const r = await save(rename('Second'));
  assert.deepEqual(plain([r.reason, r.message]), ['conflict', 'library.yaml changed on disk since it was loaded']);
  assert.deepEqual(plain(log), []);
  assert.equal((await save(rename('Second'), { force: true })).ok, true);
  assert.match(app.vault.text(P), /title: Second/);
});
test('with the conflict warning off, a changed file is overwritten', async () => {
  const { app, save } = setup(lib, { warnOnConflict: false });
  app.vault.set(P, lib.replace('Guards! Guards!', 'Mort'));
  assert.equal((await save(rename('X'))).ok, true);
});
test('with .bak off, no .bak is written', async () => {
  const { log, save } = setup(lib, { keepBackup: false });
  await save(rename('X'));
  assert.deepEqual(plain(log), [`modify:${P}`]);
});
test('two saves started together both apply, in order', async () => {
  const { app, save } = setup();
  const [a, b] = await Promise.all([save(addBook(10)), save(addBook(11))]);
  assert.equal(a.ok && b.ok, true);
  assert.match(app.vault.text(P), /id: 10, title: B10.*\n.*id: 11, title: B11/);
});
test('repairs reach the file on the next save', async () => {
  const { app, save } = setup(lib.replace('- { id: 5, title: Normal People', '- { title: Normal People'));
  await save(() => {});
  assert.match(app.vault.text(P), /next_id: 7\n/);
  assert.match(app.vault.text(P), /- \{ id: 6, title: Normal People/);
});
test('an unchanged file is not written', async () => {
  const { log, save } = setup();
  assert.equal((await save(() => {})).ok, true);
  assert.deepEqual(plain(log), []);
});
const many = (n) => `version: 1\ntables:\n  books:\n    next_id: ${n + 1}\n    fields:\n      id:\n        type: autoindex\n      title:\n        type: text\n    rows:\n`
  + Array.from({ length: n }, (_, i) => `      - { id: ${i + 1}, title: T }\n`).join('');
const addRow = (db) => { db.tables.get('books').rows.push({ values: { id: 900, title: 'N' }, extra: {}, pos: null, cellPos: {} }); };
const addFields = (k) => (db) => { for (let i = 0; i < k; i++) db.tables.get('books').fields.push({ name: `f${i}`, type: 'text', required: false, unique: false, options: {}, pos: null, keyPos: {} }); };
test('adding past the row limit is refused', async () => {
  const r = await setup(many(500)).save(addRow);
  assert.deepEqual(plain([r.reason, r.message]), ['limit', "books can't have more than 500 rows"]);
});
test('adding past the field limit is refused', async () => {
  const r = await setup(many(1)).save(addFields(14)); // 2 + 14 = 16
  assert.deepEqual(plain([r.reason, r.message]), ['limit', "books can't have more than 15 fields"]);
  assert.equal((await setup(many(1)).save(addFields(13))).ok, true);
});
test('a file already over the row limit can still be edited', async () => {
  const r = await setup(many(501)).save((db) => { db.tables.get('books').rows[0].values.title = 'U'; });
  assert.equal(r.ok, true);
});
test('a failed write keeps the old cache and says why', async () => {
  const { app, reg, save } = setup();
  const before = (await reg.get('library')).db;
  app.vault.fail = 'modify';
  const r = await save(rename('X'));
  assert.deepEqual(plain([r.reason, r.message]), ['write', "library.yaml couldn't be saved: disk full"]);
  assert.equal((await reg.get('library')).db, before);
});
```

- [ ] **Step 2: Run it.** It should FAIL.
- [ ] **Step 3: Implement** `sdbSave` in `src/save-pipeline.js` and add it after `src/registry.js`. The per-path queue is a `Map` of path to the last save's promise, held on the registry (`registry.saveQueue`), so every caller shares it. One failed save must not stop the next one in the queue.
- [ ] **Step 4: Verify.** The full check command passes. `check.mjs` must not flag `src/save-pipeline.js`, which is on its list of files allowed to write, nor `src/registry.js`, which must not write.
- [ ] **Step 5: Commit** with the message `Save pipeline: validate, conflict check, .bak, one write`.

---

### Task 5: Wire it into the plugin

**Files:**
- Modify: `src/plugin.js`, `docs/status.md`, `MAP.md`
- Test: `test/plugin.test.mjs`

**Interfaces:**
- Consumes: `sdbLoadSettings`, `SdbRegistry`, `sdbSave`, and the stand-in's `Plugin` and `fakeApp`.
- Produces, on `SimpleDbPlugin`:
  - `settings`, `registry`.
  - `async onload()`: `this.settings = sdbLoadSettings(await this.loadData())`. Then `this.registry = new SdbRegistry(this.app, () => this.settings)`. Then, in `app.workspace.onLayoutReady`, it calls `registry.index()` and then `registry.listen(this)`.
  - `async saveSettings()`: `await this.saveData(this.settings)`, then `registry.index()`, because the folder may have changed.
  - `save(name, mutate, options)`: `sdbSave(this.registry, this.settings, name, mutate, options)`, the one entry point later milestones call.

- [ ] **Step 1: Write the failing test**

```js
const { SimpleDbPlugin } = load(['SimpleDbPlugin']);
test('the plugin loads settings, indexes the folder and saves', async () => {
  const { app } = fakeApp({ 'Databases/library.yaml': fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8') });
  app.pluginData = { rowsPerPage: 20 };
  const p = new SimpleDbPlugin(app, { id: 'simple-db' });
  await p.onload();
  assert.equal(p.settings.rowsPerPage, 20);
  assert.deepEqual(plain(p.registry.list().map((d) => d.name)), ['library']);
  const r = await p.save('library', (db) => { db.tables.get('authors').rows[0].values.name = 'U. K. Le Guin'; });
  assert.equal(r.ok, true);
  assert.match(app.vault.text('Databases/library.yaml'), /name: U\. K\. Le Guin/);
});
test('changing the folder re-indexes', async () => {
  const { app } = fakeApp({ 'Work/a.yaml': 'version: 1\ntables: {}\n' });
  const p = new SimpleDbPlugin(app, { id: 'simple-db' });
  await p.onload();
  p.settings.databaseFolder = 'Work';
  await p.saveSettings();
  assert.deepEqual(plain(p.registry.list().map((d) => d.name)), ['a']);
  assert.equal(app.pluginData.databaseFolder, 'Work');
});
```

- [ ] **Step 2: Run it.** It should FAIL.
- [ ] **Step 3: Implement** the changes to `plugin.js`. Rewrite its header comment: it wires settings, the registry and the save pipeline, and features arrive milestone by milestone.
- [ ] **Step 4: Update `docs/status.md`.** Under "Now", record that M2 (registry and saving) is done, with nothing visible yet. Set "Next" to M3 (query engine), with this note: the conflict prompt (Reload / Overwrite) and the first caller of `plugin.save` arrive in M5.
- [ ] **Step 5: Verify.** Run `node tools/build.mjs && node --test test/*.test.mjs && node tools/check.mjs && node tools/map.mjs`: every test passes and the output ends with `check passed`. Open `sample vault/` in Obsidian and confirm the plugin loads with no errors in the developer console.
- [ ] **Step 6: Commit** with the message `Plugin wires settings, registry and save pipeline` (include `MAP.md` and `docs/status.md`).

---

## Not in M2 (so nobody builds it early)

- **The Reload / Overwrite modal** and any other UI: M5. The settings tab: M7.
- **Row and schema mutation helpers** (`core/mutate.js`, `planDelete`): M5. M2's `mutate` callbacks change the model directly.
- **Per-database commands, the database picker, and the default database following a rename:** M7.
- **The "can't be read" error box text for views:** M4.
- **New database (creating a file):** M7, in `commands.js`.
