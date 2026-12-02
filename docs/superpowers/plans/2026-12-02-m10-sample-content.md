# M10 Sample content Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Finish the sample vault: the hand-made databases, Chinook (`store.yaml`, `music.yaml`) built by a script,
the example notes, `Welcome.md`, and sample tests.

**Architecture:** Sample databases are YAML files in `sample vault/Databases/`, written in the plugin's own written
form (`sdbSerialize` of `sdbLoadDatabase`), so loading and saving them changes nothing. Chinook is converted by
`tools/chinook/convert.mjs`, a pure transform (`sdbChinookConvert`) plus a thin download-and-write shell; the
transform reuses the plugin source through `test/load.mjs`'s `load()`. Notes are plain Markdown with `sdb` blocks,
checked by `test/samples.test.mjs`.

**Tech Stack:** Node 20+ (`node:test`, `fetch`, `node:crypto`), plain JavaScript, no dependencies.

**Spec:** `docs/superpowers/specs/2026-12-02-m10-sample-content-design.md` (with SPEC §12, DESIGN §14.1–14.2).

## Global Constraints

- British English in notes and docs. Top-level names in `src/` start with `sdb`/`Sdb` (no `src/` changes expected).
- Never edit `sample vault/Guide/` (generated) or `src/vendor/yaml.js`.
- Every sample database except `broken.yaml` and `problems.yaml` loads with no problems and equals its
  `sdbSerialize` output; every `sdb` block in the sample notes parses, resolves and runs.
- At most 15 fields per table, 500 rows per table (SPEC R5, §2).
- Chinook source: release `v1.4.5` of `lerocha/chinook-database`, asset `ChinookData.json`, SHA-256
  `2998161de437518e3447e779c7ce7418f081895e388081bff315f3c258752d8c`; licence from the same tag's `LICENSE.md`.
- Chinook counts (SPEC §12 after this milestone): employees 8, customers 59, invoices 412, genres 25, artists 25,
  albums 40, tracks 498.
- Commits: author Kevin Mulholland, no Claude attribution lines. Rebuild (`node tools/build.mjs`) before each commit.
- Checks: `node tools/build.mjs && node --test test/*.test.mjs && node tools/check.mjs`.

## Review Focus

- A Chinook value with characters YAML must quote (`&`, `:`, `#`, quotes, leading `-`, `’`): written so it reads
  back identical. Pinned by the round-trip assertion in Task 1's test (fixture includes `AC/DC`, `Rock & Roll`,
  `90’s Music`, a `:` in a title).
- A track on two playlists with the same name (Chinook has duplicate "Music", "Movies"): its `playlists` tag list
  has the name once. Pinned in Task 1's test.
- A sample block whose query returns no rows (empty template, LEFT JOIN with no match): shows `template_empty` or
  an empty table, not an error. Pinned by `samples.test.mjs` running every block (existing) and Task 3's LEFT JOIN.
- The Wikimedia image URL going away later: the recipe card shows the placeholder, nothing breaks. No test (network);
  the Recipes note says the image is loaded from the web.
- Someone saving a sample database in Obsidian: the file doesn't change (written form). Pinned by the existing
  "loads clean and is already in written form" test, which covers every new file.

---

### Task 1: Chinook conversion

**Files:**
- Create: `tools/chinook/mapping.mjs`, `tools/chinook/convert.mjs`, `tools/chinook/README.md`
- Create: `test/fixtures/chinook-mini.json`, `test/chinook.test.mjs`
- Create (by running the script): `sample vault/Databases/store.yaml`, `music.yaml`, `LICENSE-chinook.md`
- Modify: `DESIGN.md` §14.2 (reader is the JSON asset, not sql.js; trimming rule skips artists with no tracks),
  `SPEC.md` §12 (498 tracks; the trimming sentence)

**Interfaces:**
- Produces: `sdbChinookConvert(data) -> { store: string, music: string, counts: { employees, customers, invoices,
  genres, artists, albums, tracks } }` exported from `tools/chinook/convert.mjs`; `data` is the parsed
  `ChinookData.json` shape (`{ Genre: [...], MediaType, Artist, Album, Track, Employee, Customer, Invoice, Playlist,
  PlaylistTrack }`). Throws an `Error` naming the table, row and field when any value fails its field, or when
  `sdbLoadDatabase` of the result reports a problem.
- Produces: `CHINOOK_COUNTS` (the Global Constraints counts) exported from `mapping.mjs`.

- [ ] **Step 1: Write the mini fixture and the failing test.** The fixture is real-shaped: 2 employees (one
  `ReportsTo: null`), 2 customers, 2 invoices, 3 genres (one `Rock & Roll`), 2 media types, 3 artists (`AC/DC`,
  one with no albums, one ordinary), 3 albums (one title with `: `), 4 tracks, playlists `Music` (id 1),
  `90’s Music` (2), `Music` (8) with a track on 1 and 8. Test `test/chinook.test.mjs`:

```js
test('mini Chinook converts to two clean databases in written form', () => {
  const r = sdbChinookConvert(mini);
  for (const [name, text] of [['store', r.store], ['music', r.music]]) {
    const db = sdbLoadDatabase(text, name, `Databases/${name}.yaml`);
    assert.deepEqual(plain(db.problems), [], name);
    assert.equal(sdbSerialize(db), text, name);
  }
  const music = sdbLoadDatabase(r.music, 'music', 'm.yaml');
  assert.deepEqual(plain(music.tables.get('tracks').rows.find((x) => x.values.id === 1).values.playlists), ['Music']);
  assert.equal(music.tables.get('artists').rows.some((x) => x.values.name === 'AC/DC'), true);
  assert.equal(r.counts.artists, 2); // the artist with no albums is skipped
  const store = sdbLoadDatabase(r.store, 'store', 's.yaml');
  assert.equal(store.tables.get('employees').fields.length, 14);
  assert.match(String(store.tables.get('employees').rows[0].values.birth_date), /^\d{4}-\d{2}-\d{2}$/);
});
test('a value that fails its field stops the conversion, naming it', () => {
  const bad = structuredClone(mini); bad.Customer[0].Email = 'not an email';
  assert.throws(() => sdbChinookConvert(bad), /customers row 1, email/);
});
```

- [ ] **Step 2: Run** `node --test test/chinook.test.mjs` — expected FAIL (module not found).

- [ ] **Step 3: Implement `mapping.mjs` and `sdbChinookConvert`.** `mapping.mjs` declares per output table:
  source table, key, and per field `{ from, name, type, options }` as design "Mapping". Field names snake_case
  (`first_name`, `reports_to`, `support_rep_id`, `invoice_date`, `billing_postal_code`, `unit_price`, …); each table's
  key is an `autoindex` `id` holding the Chinook id (`next_id` = max + 1). Trim (design rule) before building rows.
  Build the model text by writing YAML for `version: 1`, `tables`, plus queries (`store`: `invoices_by_country`
  with `:country`, `top_customers` joining invoices → customers → employees; `music`: `tracks_by_artist` with
  `:artist`, `albums_with_artists`), then `sdbLoadDatabase` and return `sdbSerialize` of it. Check each value with
  `sdbCheckRowValues` before writing; throw `"<table> row <id>, <field>: <message>"`. Load the plugin source with
  `load([...])` from `test/load.mjs`. Employee display `last_name`; customer display `last_name`.

- [ ] **Step 4: Run** `node --test test/chinook.test.mjs` — expected PASS.

- [ ] **Step 5: Add the shell to `convert.mjs`** (runs when invoked directly): download the pinned asset to
  `tools/chinook/source/ChinookData.json` if missing, check SHA-256 (fail with both hashes if not equal), convert,
  compare `counts` with `CHINOOK_COUNTS` (fail listing differences), write the two YAML files and
  `LICENSE-chinook.md` (a heading, the source and tag, then the licence text), print the counts. README: what it
  does, `node tools/chinook/convert.mjs`, the pin, the trimming rule.

- [ ] **Step 6: Run** `node tools/chinook/convert.mjs` — expected: counts printed equal to Global Constraints;
  three files written. Run the full checks — the existing samples test covers both new files.

- [ ] **Step 7: Update DESIGN §14.2 and SPEC §12** (reader, trimming rule, 498). Build, commit
  "Chinook: conversion script and store.yaml, music.yaml".

### Task 2: contacts.yaml and recipes.yaml, with their notes

**Files:**
- Create: `sample vault/Databases/contacts.yaml`, `recipes.yaml`; `sample vault/Attachments/recipes/*.svg` (5);
  `sample vault/Examples/Contacts.md`, `Recipes.md`

- [ ] **Step 1: Write `contacts.yaml`**: table `people` (design fields; `phone` patterns `[uk_phone,
  phone_international]`, `postcode` `[uk_postcode, us_zip]`, `email` `[email]`), 8 made-up rows, a saved query
  `favourites`. **`recipes.yaml`**: table `recipes`, `primary_key: slug`, design fields, 6 rows; 5 `picture`s link
  `[[Attachments/recipes/<slug>.svg]]`, 1 is a Wikimedia Commons `https://upload.wikimedia.org/...` URL of a freely
  licensed food photo, checked with `curl -sI` (200, `image/*`) before use. Saved view `menu` (cards, `image_size:
  medium`). Write each file, then normalise it: load and `sdbSerialize`, and keep the serialized text.
- [ ] **Step 2: Draw the 5 SVGs** in the style of `Attachments/covers/` (simple shapes, under 2 KB each).
- [ ] **Step 3: Write the notes**: `Contacts.md` (table with patterns explained, a list of favourites, how
  `default: today` fills `added`), `Recipes.md` (cards with pictures via `layout: menu`, a `params:` block for
  vegetarian, the text key, credit for the web image with its licence).
- [ ] **Step 4: Run** the full checks — the samples test now covers both files and every new block. Commit
  "Sample: contacts and recipes".

### Task 3: projects.yaml and the Projects note

**Files:**
- Create: `sample vault/Databases/projects.yaml`, `sample vault/Examples/Projects.md`

- [ ] **Step 1: Write `projects.yaml`**: `projects` (id, name, status choice, started datetime `default: now`,
  areas multichoice), `tasks` (id, project_id ref projects, parent_id ref tasks (self), title, done boolean, due
  date), `tags` (id, name), `task_tags` (id, task_id ref tasks, tag_id ref tags). 3 projects (one with no tasks),
  ~10 tasks (some subtasks), 4 tags, ~10 task_tags. Normalise as in Task 2.
- [ ] **Step 2: Write `Projects.md`** with blocks: tasks with their tags (two joins through `task_tags`), projects
  with no tasks (`LEFT JOIN … WHERE t.id IS NULL`), subtasks with their parent's title (self join), a template
  checklist using `{{edit}}`.
- [ ] **Step 3: Run** the full checks. Commit "Sample: projects with a many-to-many join".

### Task 4: The broken samples and the Problems note

**Files:**
- Create: `sample vault/Databases/broken.yaml`, `problems.yaml`, `sample vault/Examples/Problems.md`
- Modify: `test/samples.test.mjs`, `SPEC.md` §12 (both files in the hand-made table)

- [ ] **Step 1: Write the failing tests** in `samples.test.mjs` (and change the clean-load filter to skip both):

```js
test('sample broken.yaml reports a parse error with its line', () => {
  const db = sdbLoadDatabase(read('broken.yaml'), 'broken', 'Databases/broken.yaml');
  const p = db.problems.find((x) => x.kind === 'parse');
  assert.ok(p && p.pos && p.pos.line > 1);
});
test('sample problems.yaml is read-only, with a dangling reference and bad values', () => {
  const db = sdbLoadDatabase(read('problems.yaml'), 'problems', 'Databases/problems.yaml');
  assert.equal(db.status, 'readonly');
  const kinds = new Set(db.problems.filter((x) => x.severity === 'warning').map((x) => x.kind));
  for (const k of ['ref', 'value']) assert.ok(kinds.has(k), k);
});
```

  (Use the problem kinds the validator actually emits for dangling refs and bad values; check
  `src/core/validate-rows.js` and adjust the two names, not the intent.)
- [ ] **Step 2: Run** — FAIL (files missing).
- [ ] **Step 3: Write the files.** `broken.yaml`: a short database with an unclosed flow mapping on a row line.
  `problems.yaml`: `on_delete: cascade` (the schema error), a row whose ref points at a missing id, a `number`
  holding text, a required field empty. Hand-written, not normalised. `Problems.md`: a block on each (the error box
  and the read-only banner), what each message means, and opening Validate database.
- [ ] **Step 4: Run** — PASS. Update SPEC §12's table. Commit "Sample: broken and problems databases".

### Task 5: Store note, Welcome.md, coverage tests, docs

**Files:**
- Create: `sample vault/Examples/Store.md`
- Modify: `sample vault/Welcome.md`, `test/samples.test.mjs`, `SPEC.md` §12 (committed plugin files line),
  `docs/status.md`, `docs/manual-tests.md`

- [ ] **Step 1: Write the failing tests:**

```js
test('every field type appears in a sample database', () => {
  const used = new Set(files.flatMap((f) => [...read(f).matchAll(/^\s+type: (\w+)$/gm)].map((m) => m[1])));
  for (const t of Object.keys(sdbFieldTypes)) assert.ok(used.has(t), t);
});
test('Welcome links every sample database and example note', () => {
  const w = fs.readFileSync('sample vault/Welcome.md', 'utf8');
  for (const f of fs.readdirSync(dir).filter((n) => /\.ya?ml$/.test(n))) assert.ok(w.includes(f), f);
  for (const n of fs.readdirSync('sample vault/Examples')) assert.ok(w.includes(`[[${n.replace(/\.md$/, '')}]]`), n);
});
test('Chinook samples have the counts in SPEC §12', () => { /* load store and music; compare row counts with CHINOOK_COUNTS */ });
```

  (Load `sdbFieldTypes` through `load`; import `CHINOOK_COUNTS` from `tools/chinook/mapping.mjs`.)
- [ ] **Step 2: Run** — FAIL on Welcome links and the Store note.
- [ ] **Step 3: Write `Store.md`** (invoices → customers → employees join, `params:` for a country, top customers,
  the tracks table with the pager, a template of albums by artist) and **rewrite `Welcome.md`**: a table of the
  databases and what each shows, the example notes in a sensible reading order, commands worth a hotkey (Open
  database list, Add row to …, Browse table, Export table to CSV), the Guide, and that `broken.yaml` and
  `problems.yaml` are broken on purpose.
- [ ] **Step 4: Run** the full checks — PASS. Fix SPEC §12's committed-plugin line. Update `docs/status.md` (M10
  done, Next: M11) and add an M10 section to `docs/manual-tests.md` (open each new note; Chinook pages and opens
  quickly; the web image loads). Build, commit "Sample: Store note, Welcome, coverage tests".
