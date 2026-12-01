# M1 Core Model Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A pure, tested core that turns a database YAML file into a checked in-memory model (with every problem located by line and column) and writes it back in the fixed layout, byte for byte stable.

**Architecture:** `src/core/` files with no Obsidian use, joined into one scope by `tools/build.mjs`. `sdbParse` walks the vendored `yaml` library's document tree into the model, keeping source positions. `sdbValidate` runs schema, row, primary-key and limit passes and sets `status`. `sdbSerialize` rebuilds the file with the library's Document API. Field types are objects registered in `sdbFieldTypes`, one file each.

**Tech Stack:** Plain JavaScript (ES2020), the vendored `yaml` 2.9.1 library (`src/vendor/yaml.js`, global `YAML`), `node --test`.

**Spec:** `SPEC.md` (§2 limits, §3 file format, §4 field types, §5 foreign keys, §9 broken YAML), `DESIGN.md` (§5 data model, §6.1 load, §6.2 serialize, §15 M1). Executors read both.

## Global Constraints

- Every top-level name starts with `sdb`, `Sdb` or `SDB_`. The build joins all files into one scope.
- `src/core/` uses no `require`, `app`, DOM or Obsidian API. It runs under `node --test` through `test/load.mjs`.
- New files go into `tools/files.json` → `js`, in the order listed under File Structure, always before `src/plugin.js`. `src/vendor/yaml.js` stays first.
- Limits: at most **15 fields per table, counting the autoindex field**, and at most **500 rows per table**. The format version is **1**.
- Table and field names match `/^[A-Za-z][A-Za-z0-9_]*$/` and are case-sensitive.
- Messages use British English, in plain sentences, and name the table, row and field they are about.
- Files: target under 400 lines, cap 500 (`tools/check.mjs` enforces the cap).
- Tests use `node:test` and `node:assert/strict`, and load the real sources with `load([...names])` from `test/load.mjs`. Objects from the sandbox have different prototypes, so compare with `assert.deepEqual(plain(x), …)`, where `plain` is added in Task 1.
- Each task ends green: `node tools/build.mjs && node --test test/*.test.mjs && node tools/check.mjs`, then `node tools/map.mjs`.
- Commits: author Kevin Mulholland, with **no** Claude attribution lines (CLAUDE.md).

## Review Focus

These are the inputs a hand-editing user will produce that the spec never mentions. Each has a test in the task named.

1. **A file saved on Windows (CRLF) or with a BOM** should load like any other, with the same line numbers (Task 8).
2. **YAML anchors and aliases** (`&a`, `*a`), including an alias bomb, should give a clear schema error, never a hang (Task 8).
3. **Text that looks like another type** (`"007"`, `"yes"`, `"null"`, `"1e3"`, `"2026-01-01"`, `"# x"`, `"a, b"`, `"key: v"`, leading or trailing spaces, quotes, backslashes, newlines, emoji) should come back from a save as exactly the same string (Task 11).
4. **Rows typed by hand in block style, with keys in any order and extra keys**, should load, and the first save should rewrite them as one line each, in schema order, with the extra keys kept at the end (Task 11).
5. **A key typed twice in one row** (`{ id: 1, id: 2 }`) should be a parse error naming the line, never a silent last-one-wins (Task 8).

---

## File Structure

New files, in build order (`tools/files.json` → `js`):

| File | Job |
|---|---|
| `src/vendor/yaml.js` | Vendored library (generated, never edited) |
| `src/core/model.js` | Constants, `sdbFieldTypes` registry, `sdbIsEmpty`, `sdbCompareCodePoints`, `sdbHash` |
| `src/core/problems.js` | `sdbProblem`, `sdbProblemText`, `sdbClosest`, `sdbUnknownKeyMessage` |
| `src/core/patterns.js` | Regex presets, `sdbCompilePattern` |
| `src/core/dates.js` | `sdbIsDate`, `sdbIsDateTime` |
| `src/core/field-types/text.js` | `text` |
| `src/core/field-types/numbers.js` | `number`, `float`, `autoindex`, `boolean` |
| `src/core/field-types/lists.js` | `choice`, `tags`, `multichoice` |
| `src/core/field-types/dates.js` | `date`, `datetime` |
| `src/core/field-types/links.js` | `ref`, `link`, `image` |
| `src/core/parse.js` | `sdbParse`: text → Database with positions |
| `src/core/validate-schema.js` | `sdbValidateSchema` |
| `src/core/validate-rows.js` | `sdbValidateRows`, `sdbValidateIntegrity` |
| `src/core/validate.js` | `sdbValidate`, `sdbLoadDatabase` |
| `src/core/serialize.js` | `sdbSerialize` |

DESIGN §4 shows one file per type. Grouping related types keeps each file well under 400 lines. The lookup is still `sdbFieldTypes[type]`, so a type can move to its own file later without changing anything else.

Tests: `test/model.test.mjs`, `test/types-*.test.mjs`, `test/parse.test.mjs`, `test/validate.test.mjs`, `test/serialize.test.mjs`, `test/samples.test.mjs`, and fixtures in `test/fixtures/`.

## Shared shapes (DESIGN §5, as built here)

```js
// SourcePos: { line, col }, both 1-based, or null
// Problem:   { severity: 'error'|'warning', kind: 'parse'|'schema'|'version'|'limit'|'data'|'repair',
//              message, line, col, path }          path: array such as ['tables','books','rows',3,'year']
// FieldDef:  { name, type, label, required, unique, default, options: {…every other key…}, pos, keyPos: {key: pos} }
// Table:     { name, label, fields: FieldDef[], primaryKey: string|null, nextId, rows: Row[], pos, unknownKeys: [{key,pos}] }
// Row:       { values: {field: Value}, extra: {key: raw}, pos, cellPos: {key: pos} }
// Database:  { name, path, version, tables: Map, queries: Map, views: Map, defaultTable, status: 'ok'|'readonly',
//              problems: Problem[], sourceHash, unknownKeys: [{key,pos}] }
// SavedQuery: { name, description, sql, view, pos, unknownKeys }      SavedView: { name, settings: plain object, pos }
```

`status` is `'readonly'` exactly when some problem has `severity: 'error'`.

---

### Task 1: Vendor the YAML library and expose it to tests

**Files:**
- Create: `src/vendor/yaml.js` (generated by `node tools/vendor-yaml.mjs`)
- Modify: `tools/files.json` (the tool adds the vendor file first)
- Modify: `test/load.mjs` (add `plain`)
- Test: `test/build.test.mjs`

**Interfaces:**
- Produces: global `YAML` (`parseDocument`, `LineCounter`, `Document`, `Scalar`, `YAMLMap`, `YAMLSeq`, `isMap`, `isSeq`, `isScalar`, `isAlias`, `isPair`). `plain(x)` in `test/load.mjs` returns `JSON.parse(JSON.stringify(x))`.

- [ ] **Step 1: Write the failing test** (append to `test/build.test.mjs`)

```js
import { load, plain } from './load.mjs'; // replace the existing import line

test('the vendored YAML library loads and keeps positions', () => {
  const { YAML } = load(['YAML']);
  const lc = new YAML.LineCounter();
  const doc = YAML.parseDocument('a: 1\nb: [x, y]\n', { lineCounter: lc });
  assert.deepEqual(plain(doc.toJS()), { a: 1, b: ['x', 'y'] });
  assert.deepEqual(plain(lc.linePos(doc.contents.items[1].key.range[0])), { line: 2, col: 1 });
});
```

- [ ] **Step 2: Run it.** `node --test test/build.test.mjs` should FAIL, with `plain` not exported or `YAML is not defined`.

- [ ] **Step 3: Vendor and export.** Run `node tools/vendor-yaml.mjs` (it needs npm and network once). Add `export const plain = (x) => JSON.parse(JSON.stringify(x));` to `test/load.mjs`.

- [ ] **Step 4: Verify.** `node tools/build.mjs && node --test test/*.test.mjs && node tools/check.mjs` should end with all tests passing and `check passed`. If `check.mjs` flags the vendored code (for example `new Function`), stop and report: don't edit the vendor file or weaken the check.

- [ ] **Step 5: Commit**

```bash
node tools/map.mjs
git add src/vendor/yaml.js tools/files.json test/load.mjs test/build.test.mjs MAP.md
git commit -m "Vendor yaml 2.9.1 and load it in tests"
```

---

### Task 2: Model helpers and problems

**Files:**
- Create: `src/core/model.js`, `src/core/problems.js`
- Modify: `tools/files.json`
- Test: `test/model.test.mjs`

**Interfaces:**
- Produces:
  - `SDB_FORMAT_VERSION = 1`, `SDB_MAX_FIELDS = 15`, `SDB_MAX_ROWS = 500`, `SDB_NAME_RE`, `sdbFieldTypes = {}`
  - `sdbIsEmpty(v) → boolean`: true for `null`, `undefined`, `''` and `[]`
  - `sdbCompareCodePoints(a, b) → -1|0|1`: compares strings by Unicode code point
  - `sdbHash(text) → string`: a stable hex hash (cyrb53 or similar, 53-bit)
  - `sdbProblem(severity, kind, message, pos, path) → Problem` (`pos` may be null, which gives `line` and `col` null)
  - `sdbProblemText(p) → string`
  - `sdbClosest(word, candidates) → string|null`: the candidate with the smallest Levenshtein distance, if that distance is ≤ 2
  - `sdbUnknownKeyMessage(key, allowed) → string`

- [ ] **Step 1: Write the failing tests**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './load.mjs';
const m = load(['sdbIsEmpty', 'sdbCompareCodePoints', 'sdbHash', 'sdbProblem', 'sdbProblemText', 'sdbClosest', 'sdbUnknownKeyMessage', 'SDB_NAME_RE']);

test('empty values', () => {
  for (const v of [null, undefined, '', []]) assert.equal(m.sdbIsEmpty(v), true);
  for (const v of [0, false, ' ', ['a']]) assert.equal(m.sdbIsEmpty(v), false);
});
test('code point order, not UTF-16 order', () => {
  assert.equal(m.sdbCompareCodePoints('\uFF5E', '😀'), -1); // U+FF5E < U+1F600
  assert.equal(m.sdbCompareCodePoints('B', 'a'), -1);
  assert.equal(m.sdbCompareCodePoints('ab', 'a'), 1);
  assert.equal(m.sdbCompareCodePoints('é', 'é'), 0);
});
test('hash is stable and sensitive', () => {
  assert.equal(m.sdbHash('abc'), m.sdbHash('abc'));
  assert.notEqual(m.sdbHash('abc'), m.sdbHash('abd'));
});
test('problems carry position and print it', () => {
  const p = m.sdbProblem('error', 'parse', 'bad indentation', { line: 42, col: 7 }, []);
  assert.deepEqual(plain(p), { severity: 'error', kind: 'parse', message: 'bad indentation', line: 42, col: 7, path: [] });
  assert.equal(m.sdbProblemText(p), 'line 42, column 7: bad indentation');
  assert.equal(m.sdbProblemText(m.sdbProblem('warning', 'data', 'x', null, [])), 'x');
});
test('did you mean', () => {
  assert.equal(m.sdbClosest('requird', ['required', 'unique']), 'required');
  assert.equal(m.sdbClosest('zzzzzz', ['required']), null);
  assert.equal(m.sdbUnknownKeyMessage('requird', ['required']), "Unknown key 'requird'; did you mean 'required'?");
  assert.equal(m.sdbUnknownKeyMessage('colour', ['required']), "Unknown key 'colour'");
});
test('names', () => {
  for (const n of ['books', 'a1', 'B_2']) assert.match(n, m.SDB_NAME_RE);
  for (const n of ['1a', '_a', 'a-b', 'a b', '']) assert.doesNotMatch(n, m.SDB_NAME_RE);
});
```

- [ ] **Step 2: Run it.** `node --test test/model.test.mjs` should FAIL (not defined).
- [ ] **Step 3: Implement** the names above in `src/core/model.js` and `src/core/problems.js`, and add both files to `tools/files.json` after `src/imports.js`.
- [ ] **Step 4: Verify.** The full check command passes.
- [ ] **Step 5: Commit** with the message `Core model helpers and problems` (run `node tools/map.mjs` and include `MAP.md`).

---

### Task 3: Text type and regex presets

**Files:**
- Create: `src/core/patterns.js`, `src/core/field-types/text.js`
- Test: `test/types-text.test.mjs`

**Interfaces:**
- Consumes: `sdbFieldTypes`, `sdbClosest`.
- Produces:
  - `SDB_PATTERN_PRESETS = { name: { regex, message } }`
  - `sdbCompilePattern(entry, ignoreCase) → { re, message } | { error }`, where `entry` is a preset name or `{ regex, message }`
  - `sdbFieldTypes.text = { options: ['max_length', 'patterns', 'ignore_case', 'message'], checkDef(def, db) → string[], check(raw, def, db) → {ok, value}|{ok:false, message} }`

  Every type in Tasks 3 to 7 has this same shape. A `def` in tests is `{ name, type, options: {…} }`.

Presets (SPEC §4; the plugin adds `^(?:` … `)$` itself):

| Name | regex | message |
|---|---|---|
| `email` | `[^\s@]+@[^\s@]+\.[^\s@]+` | `Enter an email address, such as name@example.com` |
| `url` | `https?://[^\s]+` | `Enter a web address starting with http:// or https://` |
| `phone_international` | `\+[1-9][0-9]{6,14}` | `Enter an international number starting with +, such as +447700900123` |
| `uk_postcode` | `[A-Z]{1,2}[0-9][A-Z0-9]? ?[0-9][A-Z]{2}` | `Enter a UK postcode, such as SW1A 1AA` |
| `us_zip` | `[0-9]{5}(?:-[0-9]{4})?` | `Enter a US ZIP code, such as 12345 or 12345-6789` |
| `uk_phone` | `(?:0\|\+44 ?)[1-9](?: ?[0-9]){8,9}` | `Enter a UK phone number, such as 07700 900123` |

Rules:
- **Values:** text accepts strings, and also finite numbers converted with `String(raw)`, so `title: 1984` loads as `'1984'`. Booleans, lists and maps fail with `must be text`.
- **`max_length`:** counts code points (`[...s].length`). Failing gives `must be at most N characters`.
- **Messages when no pattern matches:** the field's `message` if it has one. Otherwise the custom patterns' messages joined with `'; '`. Otherwise, with presets only, the presets' messages joined with `'; '`.
- **`checkDef`:**
  - `max_length` must be a whole number above 0, else `max_length must be a whole number above 0`.
  - `patterns` must be a non-empty list, else `patterns must be a list`.
  - A bad regex gives `Pattern N isn't a valid regular expression: <engine message>`, with N counting from 1.
  - An unknown preset gives `Unknown pattern preset 'uk_post'; did you mean 'uk_postcode'?`, or without the hint if nothing is close.
  - `ignore_case` must be a boolean.

- [ ] **Step 1: Write the failing tests**

```js
const { sdbFieldTypes } = load(['sdbFieldTypes']);
const T = sdbFieldTypes.text;
const def = (options) => ({ name: 'f', type: 'text', options });
const ok = (raw, d) => plain(T.check(raw, d, null));

test('text values', () => {
  assert.deepEqual(ok('abc', def({})), { ok: true, value: 'abc' });
  assert.deepEqual(ok(1984, def({})), { ok: true, value: '1984' });
  assert.deepEqual(ok(true, def({})), { ok: false, message: 'must be text' });
  assert.equal(ok('😀😀😀', def({ max_length: 3 })).ok, true);
  assert.deepEqual(ok('abcd', def({ max_length: 3 })), { ok: false, message: 'must be at most 3 characters' });
});
test('patterns: any match, whole value, messages', () => {
  const phone = def({ patterns: ['uk_phone', 'phone_international'], message: 'Enter a UK number or one starting with +' });
  for (const v of ['07700 900123', '07700900123', '+44 7700 900123', '+447700900123']) assert.equal(ok(v, phone).ok, true, v);
  assert.deepEqual(ok('hello', phone), { ok: false, message: 'Enter a UK number or one starting with +' });
  const site = def({ ignore_case: true, patterns: ['uk_postcode', { regex: '[A-Z]{2}[0-9]{4}', message: 'Or a site code, such as AB1234' }] });
  for (const v of ['SW1A 1AA', 'sw1a 1aa', 'ab1234']) assert.equal(ok(v, site).ok, true, v);
  assert.deepEqual(ok('nope', site), { ok: false, message: 'Or a site code, such as AB1234' });
  assert.deepEqual(ok('x', def({ patterns: ['email', 'us_zip'] })).message,
    'Enter an email address, such as name@example.com; Enter a US ZIP code, such as 12345 or 12345-6789');
  assert.equal(ok('ab', def({ patterns: [{ regex: 'a' }] })).ok, false); // anchored
});
test('text definitions', () => {
  assert.deepEqual(plain(T.checkDef(def({ patterns: ['uk_post'] }), null)), ["Unknown pattern preset 'uk_post'; did you mean 'uk_postcode'?"]);
  assert.match(T.checkDef(def({ patterns: ['email', { regex: '(' }] }), null)[0], /^Pattern 2 isn't a valid regular expression: /);
  assert.deepEqual(plain(T.checkDef(def({ max_length: 0 }), null)), ['max_length must be a whole number above 0']);
  assert.deepEqual(plain(T.checkDef(def({ max_length: 80, patterns: ['email'] }), null)), []);
});
```

- [ ] **Step 2: Run it.** It should FAIL.
- [ ] **Step 3: Implement** `patterns.js` and `text.js` (`sdbFieldTypes.text = {…}` at the top level). Compile without the `u` flag, adding `i` only when `ignore_case` is true. Add both files to `tools/files.json` after `problems.js`.
- [ ] **Step 4: Verify.** The full check command passes.
- [ ] **Step 5: Commit** with the message `Text field type with regex presets`.

---

### Task 4: number, float, autoindex, boolean

**Files:**
- Create: `src/core/field-types/numbers.js`
- Test: `test/types-numbers.test.mjs`

**Interfaces:** `sdbFieldTypes.number` (options `['min', 'max']`), `.float` (`['min', 'max', 'decimals']`), `.autoindex` (`[]`), `.boolean` (`[]`), with the shape from Task 3.

Messages:

| Case | Message |
|---|---|
| number, not an integer | `must be a whole number` |
| float, not a finite number | `must be a number` |
| below `min` | `must be at least N` |
| above `max` | `must be at most N` |
| float, too many decimals | `must have at most 1 decimal place` / `… 2 decimal places` |
| autoindex, not an integer ≥ 1 | `must be a whole number above 0` |
| boolean, anything else | `must be true or false` |

Values are strict: `"1968"` (a string) fails for `number`. To check `decimals`, test `Number(v.toFixed(d)) === v`.

`checkDef` messages:
- number `min` or `max` not an integer: `min must be a whole number` (same for `max`).
- float `min` or `max` not a number: `min must be a number`.
- `min` above `max`: `min is more than max`.
- `decimals` not an integer from 0 to 10: `decimals must be a whole number from 0 to 10`.

- [ ] **Step 1: Write the failing tests.** Make them table-driven over the rows above: for each type, at least one value that passes and one per message. Include `float` `5` with `decimals: 1` passing (`{ ok: true, value: 5 }`), `4.55` with `decimals: 1` failing, `0` with `min: 0` passing, and `autoindex` `0` and `1.5` failing.
- [ ] **Step 2: Run it.** It should FAIL.
- [ ] **Step 3: Implement** `numbers.js` and add it to `tools/files.json` after `text.js`.
- [ ] **Step 4: Verify.** The full check command passes.
- [ ] **Step 5: Commit** with the message `Number, float, autoindex and boolean field types`.

---

### Task 5: choice, tags, multichoice

**Files:**
- Create: `src/core/field-types/lists.js`
- Test: `test/types-lists.test.mjs`

**Interfaces:** `sdbFieldTypes.choice`, `.tags` and `.multichoice`, each with options `['options']`.

Rules:
- **`choice`:** a string in `options`, else `must be one of: UK, US, Ireland, Other`.
- **`tags`:** a list of non-empty strings with no repeats. Values not in `options` are **allowed**, because options are only starting values (SPEC §4); the form appends new ones in M5.
- **`multichoice`:** like `tags`, but every entry must be in `options`.
- **Messages:**
  - Not a list: `must be a list, such as [a, b]`.
  - A non-string entry: `must be a list of text values`.
  - A repeat: `lists 'x' twice`.
  - Multichoice entry not in `options`: `'x' isn't one of: a, b`.
- **`checkDef`:**
  - `choice` and `multichoice` need `options`: a non-empty list of distinct non-empty strings, else `needs an options list, such as [a, b]`.
  - `tags` `options` is optional, but if present it follows the same rule.
  - A repeated option gives `options lists 'x' twice`.

- [ ] **Step 1: Write the failing tests.** Cover each rule above, including `tags: ['new']` with `options: ['fantasy']` returning `{ ok: true, value: ['new'] }` and `choice: 'uk'` failing (case-sensitive).
- [ ] **Step 2: Run it.** It should FAIL.
- [ ] **Step 3: Implement** `lists.js` and add it after `numbers.js`.
- [ ] **Step 4: Verify.** The full check command passes.
- [ ] **Step 5: Commit** with the message `Choice, tags and multichoice field types`.

---

### Task 6: date and datetime

**Files:**
- Create: `src/core/dates.js`, `src/core/field-types/dates.js`
- Test: `test/types-dates.test.mjs`

**Interfaces:**
- `sdbIsDate(s) → boolean`: `YYYY-MM-DD` and a real calendar day, so `2024-02-29` passes and `2023-02-29` fails.
- `sdbIsDateTime(s) → boolean`: `YYYY-MM-DD HH:MM` or `YYYY-MM-DD HH:MM:SS`, 24-hour, with hours 00–23, minutes 00–59 and seconds 00–59.
- `sdbFieldTypes.date` (options `['min', 'max']`) and `.datetime` (`[]`).

Messages:
- Bad date: `must be a date, YYYY-MM-DD`.
- Bad datetime: `must be a date and time, YYYY-MM-DD HH:MM or YYYY-MM-DD HH:MM:SS`.
- Date below `min`: `must be on or after 1900-01-01`. Above `max`: `must be on or before …`.
- `checkDef`: a `min` or `max` that isn't a date gives `min must be a date, YYYY-MM-DD`.

Values are stored exactly as typed: no seconds are added and no padding is fixed. `2026-1-5` fails. A `T` separator (`2026-12-01T10:00`) fails.

- [ ] **Step 1: Write the failing tests.** Cover the leap-day cases, `24:00` failing, `23:59:59` passing, `10:00` kept as `'2026-12-01 10:00'`, and `min` and `max`.
- [ ] **Step 2: Run it.** It should FAIL.
- [ ] **Step 3: Implement** both files. Add `src/core/dates.js` after `patterns.js`, and `field-types/dates.js` after `lists.js`.
- [ ] **Step 4: Verify.** The full check command passes.
- [ ] **Step 5: Commit** with the message `Date and datetime field types`.

---

### Task 7: ref, link, image

**Files:**
- Create: `src/core/field-types/links.js`
- Test: `test/types-links.test.mjs`

**Interfaces:**
- `sdbFieldTypes.ref` (options `['table', 'display', 'on_delete']`), `.link` (`[]`), `.image` (`[]`).
- `ref.checkDef(def, db)` and `ref.check(raw, def, db)` read `db.tables` (a `Map` of name → Table) to find the target table and its primary-key field, using `table.primaryKey` and `table.fields`.

Rules:
- **`ref.checkDef`:**
  - No `table`: `needs a table`.
  - Unknown table: `refers to a missing table 'x'`.
  - `on_delete` set and not `restrict`: `on_delete: cascade isn't supported yet; only restrict is` (naming the given value; SPEC §5).
  - `display` not a field of the target: `display names a missing field 'x' in authors`.
- **`ref.check`:** if the target key is `autoindex` or `number`, the value must be an integer, else `must be the id of a row in authors`. If the target key is `text`, numbers are converted with `String()`, as `text` does. Whether the row exists is **not** checked here: Task 10 checks that, as a dangling-reference warning.
- **`link`:** must match `/^\[\[([^\[\]|\n]+)(?:\|([^\[\]|\n]+))?\]\]$/` (SPEC §8), else `must be a link to a note, such as [[Note]] or [[Note|text]]`.
- **`image`:** one of three forms:
  - `[[path]]` with no alias;
  - a vault path, with no `[[`, no leading `/` and no `..` segment;
  - an `https://` URL.

  Messages: `http://` gives `web images must use https`. A vault link or path whose extension isn't png, jpg, jpeg, gif, webp or svg (case-insensitive) gives `must be a png, jpg, gif, webp or svg image`. Anything else gives `must be a vault link such as [[cover.jpg]], a vault path, or an https URL`. URLs aren't checked for an extension. `jpeg` is accepted as a jpg file.

- [ ] **Step 1: Write the failing tests.** Build a small `db` by hand: `{ tables: new Map([['authors', { name: 'authors', primaryKey: 'id', fields: [{ name: 'id', type: 'autoindex', options: {} }, { name: 'name', type: 'text', options: {} }] }]]) }`, plus a text-key `recipes` table. Cover every message above, plus `[[Le Guin]]`, `[[Note#Heading|text]]` and `https://example.com/a` passing, and `[[a]] ![](x)`, `[[a|b|c]]` and `covers/../x.png` failing.
- [ ] **Step 2: Run it.** It should FAIL.
- [ ] **Step 3: Implement** `links.js` and add it after `field-types/dates.js`.
- [ ] **Step 4: Verify.** The full check command passes.
- [ ] **Step 5: Commit** with the message `Ref, link and image field types`.

---

### Task 8: Parse text into the model, with positions

**Files:**
- Create: `src/core/parse.js`
- Test: `test/parse.test.mjs`

**Interfaces:**
- Consumes: `YAML`, `sdbProblem`, `sdbHash`.
- Produces: `sdbParse(text, name, path) → Database`, using the shapes from "Shared shapes".
  - Rows hold **raw** values in `row.values`, every key included; Task 10 moves unknown keys to `extra` and checks values.
  - `status` is set by `sdbValidate`, not here.

Rules:
- **BOM and line endings:** strip a leading BOM. Parse with `YAML.parseDocument(text, { lineCounter, uniqueKeys: true, prettyErrors: false })`. CRLF needs no special handling, but it is tested.
- **YAML errors:** each `doc.errors` entry becomes `('error', 'parse', err.message without its position suffix, err.linePos[0])`. With any parse error, stop: return the database with empty maps and those problems.
- **Anchors and aliases:** any alias node anywhere gives a schema error at the alias, `Anchors and aliases (& and *) aren't supported`, and the subtree holding it is skipped. This also defuses alias bombs, because nothing is expanded.
- **Wrong shapes:** each is a schema error at the node, and the bad part is skipped. Messages:
  - top level not a map: `The file must be a map, starting with version: 1`
  - `tables` not a map (`null` is allowed and means no tables): `tables must be a map of table names`
  - a table not a map: `Table books must be a map with fields and rows`
  - `fields` not a map: `books: fields must be a map of field names`
  - a field definition not a map: `books.title: a field must be a map, such as { type: text }`
  - `rows` not a list: `books: rows must be a list`
  - a row not a map: `books: each row must be a map, such as { id: 1 }`
  - `queries` or `views` not a map: `queries must be a map of query names`, `views must be a map of view names`
- **Field definitions:** `type`, `label`, `required`, `unique` and `default` are lifted out. Every other key goes into `options` with its position in `keyPos`. Values are converted with `node.toJS(doc)`.
- **Unknown keys:** keys at the top level (other than `version`, `tables`, `queries`, `views` and `default_table`) and on a table (other than `fields`, `rows`, `primary_key`, `next_id` and `label`) go into `unknownKeys` with their positions.
- **Saved queries:** `sql` is `.trim()`med when it is a string.
- **Views:** `settings` is the view's `toJS` value.
- **Positions:** `pos` is `lineCounter.linePos(node.range[0])` for every table, field, row, cell (`cellPos[key]`), query and view.
- **`sourceHash`:** `sdbHash(text)` of the original text, BOM included.

- [ ] **Step 1: Write the failing tests**

```js
const { sdbParse } = load(['sdbParse']);
const P = (t) => sdbParse(t, 'test', 'Databases/test.yaml');
const lib = 'version: 1\ntables:\n  books:\n    next_id: 2\n    fields:\n      id: { type: autoindex }\n      title: { type: text, max_length: 120 }\n    rows:\n      - { id: 1, title: Dune, extra_key: x }\n';

test('model with positions', () => {
  const db = P(lib);
  const t = db.tables.get('books');
  assert.deepEqual(plain(t.fields.map((f) => [f.name, f.type, f.options])), [['id', 'autoindex', {}], ['title', 'text', { max_length: 120 }]]);
  assert.deepEqual(plain(t.rows[0].values), { id: 1, title: 'Dune', extra_key: 'x' });
  assert.deepEqual(plain(t.rows[0].pos), { line: 9, col: 9 });
  assert.equal(t.nextId, 2);
  assert.deepEqual(plain(db.problems), []);
});
test('CRLF and BOM load the same, with the same lines', () => {
  const a = P(lib), b = P('\uFEFF' + lib.replace(/\n/g, '\r\n'));
  assert.deepEqual(plain(b.tables.get('books').rows), plain(a.tables.get('books').rows));
});
test('parse errors have line and column', () => {
  const db = P('version: 1\ntables:\n  books:\n   fields: {}\n  rows: [\n');
  assert.ok(db.problems.length > 0);
  assert.equal(db.problems[0].kind, 'parse');
  assert.equal(typeof db.problems[0].line, 'number');
});
test('a key typed twice in a row is a parse error on that line', () => {
  const db = P(lib.replace('{ id: 1,', '{ id: 1, id: 2,'));
  assert.equal(db.problems[0].kind, 'parse');
  assert.equal(db.problems[0].line, 9);
});
test('aliases are refused, so an alias bomb cannot hang', () => {
  const bomb = 'version: 1\na: &a [x, x, x, x, x, x, x, x, x]\nb: &b [*a, *a, *a, *a, *a, *a, *a, *a]\nc: &c [*b, *b, *b, *b, *b, *b, *b, *b]\ntables: {}\n';
  const db = P(bomb);
  assert.ok(db.problems.some((p) => p.message === "Anchors and aliases (& and *) aren't supported"));
});
test('wrong shapes are schema errors', () => {
  assert.equal(P('version: 1\ntables:\n  books:\n    fields: {}\n    rows: 3\n').problems[0].message, 'books: rows must be a list');
  assert.equal(P('- a\n').problems[0].message, 'The file must be a map, starting with version: 1');
});
test('saved query sql is trimmed', () => {
  const db = P('version: 1\ntables: {}\nqueries:\n  q:\n    sql: >\n      SELECT a\n      FROM b\n');
  assert.equal(db.queries.get('q').sql, 'SELECT a FROM b');
});
```

- [ ] **Step 2: Run it.** It should FAIL.
- [ ] **Step 3: Implement** `sdbParse` in `src/core/parse.js` and add it after `field-types/links.js`. Walk nodes with `YAML.isMap`, `isSeq`, `isScalar` and `isAlias`. Don't use `doc.toJS()` on the whole document, because it would expand aliases.
- [ ] **Step 4: Verify.** The full check command passes. If the row `pos` column differs from 9 because of the library's offsets, check what `range[0]` points at (the `{`) before changing the test.
- [ ] **Step 5: Commit** with the message `Parse database files into the model with positions`.

---

### Task 9: Schema validation

**Files:**
- Create: `src/core/validate-schema.js`
- Test: `test/validate.test.mjs` (new; Task 10 adds to it)

**Interfaces:**
- Consumes: `sdbParse`, `sdbFieldTypes`, `sdbUnknownKeyMessage`, `sdbClosest`, `SDB_NAME_RE`.
- Produces: `sdbValidateSchema(db) → void`. It appends problems to `db.problems` and sets `table.primaryKey` (the autoindex field's name, or `primary_key`, or `null`).

Checks. All are `('error', 'schema', …)` unless marked warning. Each message is prefixed with `books.title: ` for fields and `books: ` for tables.

| Check | Message |
|---|---|
| table or field name fails `SDB_NAME_RE` | `'my table' isn't a valid name: use letters, digits and _, starting with a letter` |
| unknown top-level, table or field-option key | `sdbUnknownKeyMessage(key, allowed)` |
| missing `type` | `needs a type` |
| unknown `type` | `Unknown field type 'txt'; did you mean 'text'?` (the hint only when close) |
| `required` or `unique` not boolean | `required must be true or false` |
| `label` not a string | `label must be text` |
| any `checkDef` message | as returned |
| `unique` on boolean, tags or multichoice | `unique isn't supported on tags fields` |
| autoindex with `required`, `unique` or `default` | `an autoindex field takes no options except label` |
| `default` that fails `check` | `default: <message>`; `today` is allowed for date and `now` for datetime |
| two or more autoindex fields | `books: only one autoindex field per table (id, num)` |
| autoindex and `primary_key` both set | `books: primary_key isn't used with an autoindex field` |
| no autoindex and no `primary_key` | `books: needs an autoindex field or a primary_key` |
| `primary_key` names a missing field | `books: primary_key names a missing field 'code'` |
| `primary_key` field not text or number | `books: the primary key must be a text or number field` |
| `primary_key` field not `required: true` and `unique: true` | `books: the primary key field 'code' must be required and unique` |
| `next_id` without autoindex (**warning**) | `books: next_id is only used with an autoindex field, and is dropped on the next save` |
| saved query without a non-empty string `sql` | `Saved query 'q' needs sql` |
| saved query `view` not table, list, cards or template | `Saved query 'q': view must be table, list, cards or template` |
| saved view whose `settings.type` isn't one of those four | `Saved view 'v' needs a type: table, list, cards or template` |
| `default_table` not a table (**warning**) | `default_table names a missing table 'x'` |

Ref `checkDef` runs only after every table has been read, so forward references work.

- [ ] **Step 1: Write the failing tests.** Use a helper `const S = (yaml) => { const db = sdbParse(yaml, 't', 't.yaml'); sdbValidateSchema(db); return db; }` and a `messages(db)` that maps problems to `message`. Write one test per row of the table, each asserting the exact message. Then two whole-file tests:
  - the SPEC §11 example (`test/fixtures/spec-example.yaml`, created in this step with the command below) gives `[]` problems, and `primaryKey` is `'id'` for both tables;
  - a text-key table (`primary_key: name`, with `name` required and unique) gives `[]`.

  ```bash
  mkdir -p test/fixtures && node -e "const s=require('fs').readFileSync('SPEC.md','utf8');const i=s.indexOf('## 11.');const m=s.slice(i).match(/\`\`\`yaml\n([\s\S]*?)\`\`\`/);require('fs').writeFileSync('test/fixtures/spec-example.yaml',m[1])"
  ```

- [ ] **Step 2: Run it.** It should FAIL.
- [ ] **Step 3: Implement** `sdbValidateSchema` and add it after `parse.js`.
- [ ] **Step 4: Verify.** The full check command passes.
- [ ] **Step 5: Commit** `test/fixtures/spec-example.yaml` too, with the message `Schema validation`.

---

### Task 10: Rows, primary keys, repair, limits and status

**Files:**
- Create: `src/core/validate-rows.js`, `src/core/validate.js`
- Test: `test/validate.test.mjs`

**Interfaces:**
- Consumes: `sdbValidateSchema`, `sdbFieldTypes`, `sdbIsEmpty`.
- Produces:
  - `sdbValidateRows(db)`: for each row, unknown keys move to `row.extra` with a warning. Empty values become `null`. Other values go through `check`: when it passes, the checked value is stored; when it fails, the **raw value is kept** and a data warning is added. `required` is then checked.
  - `sdbValidateIntegrity(db)`: `unique` clashes and dangling refs, both warnings.
  - `sdbValidate(db) → db`, which runs in this order:
    1. version
    2. stop if any parse error
    3. schema
    4. rows
    5. primary keys and repair
    6. integrity
    7. limits
    8. `status`
  - `sdbLoadDatabase(text, name, path) → Database`: `sdbValidate(sdbParse(text, name, path))`.

Rules and messages. "row 3" means the row's primary-key value, or `at line N` when it has none.

| Check | Severity, kind | Message |
|---|---|---|
| no `version` | warning, version | `No version key: read as version 1, and version: 1 is written on the next save` (and `db.version = 1`) |
| `version` not an integer ≥ 1 | error, version | `version must be a whole number, such as 1` |
| `version` above 1 | error, version | `This file is version 2; update Simple DB to open it` |
| unknown row key | warning, data | `books row 3: 'colour' isn't a field; it is kept as it is` |
| value fails `check` | warning, data | `books row 3, year: must be at least 1000` |
| required and empty | warning, data | `books row 3, title: is required` |
| text or number primary key empty, or failing `check` | error, schema | `recipes row at line 12: the primary key 'name' is empty or not valid` |
| two rows with the same primary key | error, schema | `books: two rows have id 3 (lines 40 and 42)` |
| autoindex value empty | warning, repair | `books row at line 12 has no id; it gets id 7 on the next save` (the id is assigned in memory now) |
| `next_id` missing, or not above the largest id | warning, repair | `books: next_id raised to 6 on the next save` (`nextId` = largest + 1, or 1 for an empty table) |
| `unique` clash (empty values never clash) | warning, data | `books row 5, isbn: same value as row 2` |
| dangling ref | warning, data | `books row 3, author_id: refers to authors 9, which doesn't exist` |
| more than 15 fields | warning, limit | `books has 16 fields; the limit is 15, so no more can be added` |
| more than 500 rows | warning, limit | `books has 501 rows; the limit is 500, so no more can be added` |

The order matters for repair. Duplicate autoindex ids are checked **before** missing ids are assigned. Missing ids are then given ids from `max(nextId, largest + 1)`, in file order, and `nextId` moves past them.

- [ ] **Step 1: Write the failing tests.** One test per row of the table, asserting severity, kind and message. Then:

```js
const specText = fs.readFileSync('test/fixtures/spec-example.yaml', 'utf8');
test('the spec example loads clean and editable', () => {
  const db = sdbLoadDatabase(specText, 'library', 'Databases/library.yaml');
  assert.deepEqual(plain(db.problems), []);
  assert.equal(db.status, 'ok');
  assert.equal(db.tables.get('books').rows.find((r) => r.values.id === 3).values.rating, 5);
});
test('schema errors make it read-only; warnings do not', () => {
  assert.equal(sdbLoadDatabase(specText.replace('on_delete: restrict', 'on_delete: cascade'), 'l', 'l.yaml').status, 'readonly');
  assert.equal(sdbLoadDatabase(specText.replace('year: 1968', 'year: 99'), 'l', 'l.yaml').status, 'ok');
});
test('a bad value is kept raw', () => {
  const db = sdbLoadDatabase(specText.replace('year: 1968', 'year: soon'), 'l', 'l.yaml');
  assert.equal(db.tables.get('books').rows[0].values.year, 'soon');
});
test('hand-added row without id is repaired in memory', () => {
  const db = sdbLoadDatabase(specText.replace('- { id: 5, title: Normal People', '- { title: Normal People'), 'l', 'l.yaml');
  const t = db.tables.get('books');
  assert.equal(t.rows.find((r) => r.values.title === 'Normal People').values.id, 6);
  assert.equal(t.nextId, 7);
  assert.equal(db.status, 'ok');
});
```

- [ ] **Step 2: Run it.** It should FAIL.
- [ ] **Step 3: Implement** `validate-rows.js` and `validate.js`, and add them after `validate-schema.js`.
- [ ] **Step 4: Verify.** The full check command passes.
- [ ] **Step 5: Commit** with the message `Row validation, primary key repair, limits and status`.

---

### Task 11: Deterministic serializer and golden file

**Files:**
- Create: `src/core/serialize.js`, `test/fixtures/library.golden.yaml`
- Test: `test/serialize.test.mjs`

**Interfaces:**
- Consumes: `YAML`, `sdbFieldTypes[type].options` (for key order), `sdbCompareCodePoints`, `sdbLoadDatabase`.
- Produces: `sdbSerialize(db) → string`. It serializes whatever model it is given; refusing read-only databases is M2's save pipeline's job.

Layout (DESIGN §6.2, updated 1 December 2026):
- **Top level:** `version` (always `1`), `default_table` (if set), `tables`, `queries` (if any), `views` (if any). There is a blank line before every top-level key except the first, before every table except the first, and before every saved query except the first. Empty tables are written as `tables: {}`.
- **Table:** `label`, then `primary_key` (key tables) or `next_id` (autoindex tables only), then `fields`, then `rows`. An empty table has `rows: []`.
- **Field:** block map with `type`, `label`, then the type's `options` in its own list order (only keys that are set), then `required: true`, `unique: true` and `default` when set. Lists inside options (`options:`) are flow style. `patterns` is block style; each map entry is block.
- **Rows:** one flow map per line, `- { … }`, in primary-key order: numbers numerically, text by `sdbCompareCodePoints`. Keys follow schema order, `null` values are omitted, and `extra` keys are appended in file order. Lists inside a row are flow.
- **Floats with `decimals`:** written with exactly that many decimals (`5.0`). Build the scalar so it stays a number when read back, for example a `YAML.Scalar` holding the number with `format`/`minFractionDigits` set to `decimals`.
- **Strings:** the library's default (plain when safe) with `singleQuote: false`. Force double quotes when the string matches `/^[-+.\d]/` or `/^(y|n|yes|no|on|off|true|false|null|~)$/i`, and for every `date` and `datetime` value.
- **Saved queries:** `description`, `sql`, `view`. `sql` is on one line, or `|-` when it contains `\n`. Views: `settings` as block maps, with every list in them written flow.
- **`toString` options:** `{ indent: 2, indentSeq: true, lineWidth: 0, minContentWidth: 0, singleQuote: false, flowCollectionPadding: true }`, plus a trailing newline.

`test/fixtures/library.golden.yaml` is the SPEC §11 example with each `sql: >` block on one line. Write this file by hand. Don't generate it with the serializer:

```yaml
version: 1

tables:
  authors:
    next_id: 4
    fields:
      id:
        type: autoindex
      name:
        type: text
        max_length: 80
        required: true
      country:
        type: choice
        options: [UK, US, Ireland, Other]
      born:
        type: date
      note:
        type: link
    rows:
      - { id: 1, name: Ursula K. Le Guin, country: US, born: "1929-10-21", note: "[[Le Guin]]" }
      - { id: 2, name: Terry Pratchett, country: UK, born: "1948-04-28" }
      - { id: 3, name: Sally Rooney, country: Ireland, born: "1991-02-20" }

  books:
    next_id: 6
    fields:
      id:
        type: autoindex
      title:
        type: text
        max_length: 120
        required: true
      author_id:
        type: ref
        table: authors
        display: name
        on_delete: restrict
        required: true
      year:
        type: number
        min: 1000
        max: 2100
      genre:
        type: tags
        options: [fantasy, sci-fi, literary, comedy]
      status:
        type: choice
        options: [unread, reading, read]
        default: unread
      owned:
        type: boolean
        default: true
      rating:
        type: float
        min: 0
        max: 5
        decimals: 1
    rows:
      - { id: 1, title: A Wizard of Earthsea, author_id: 1, year: 1968, genre: [fantasy], status: read, owned: true, rating: 4.5 }
      - { id: 2, title: The Dispossessed, author_id: 1, year: 1974, genre: [sci-fi, fantasy], status: reading, owned: true }
      - { id: 3, title: Guards! Guards!, author_id: 2, year: 1989, genre: [fantasy, comedy], status: read, owned: false, rating: 5.0 }
      - { id: 5, title: Normal People, author_id: 3, year: 2018, genre: [literary], status: unread, owned: true }

queries:
  unread_books:
    description: Books not read yet, newest first
    sql: SELECT title, year, status FROM books WHERE status != 'read' ORDER BY year DESC
    view: cards

  books_with_authors:
    description: Every book with its author's name
    sql: SELECT b.title, a.name AS author, b.year, b.status, b.rating FROM books AS b JOIN authors AS a ON b.author_id = a.id ORDER BY a.name, b.year
    view: table

  by_author:
    description: Books by one author, passed in as a parameter
    sql: SELECT b.title, b.year, b.rating FROM books AS b JOIN authors AS a ON b.author_id = a.id WHERE a.name LIKE :author ORDER BY b.year
    view: list

  authors_without_books:
    description: Authors with no books yet
    sql: SELECT a.name, a.country FROM authors AS a LEFT JOIN books AS b ON b.author_id = a.id WHERE b.id IS NULL

views:
  reading_list:
    type: cards
    fields: [title, author, status, rating]
    sort: [{ field: year, order: desc }]
```

- [ ] **Step 1: Write the failing tests**

```js
const { sdbLoadDatabase, sdbSerialize } = load(['sdbLoadDatabase', 'sdbSerialize']);
const L = (t) => sdbLoadDatabase(t, 'library', 'Databases/library.yaml');
const golden = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');
const spec = fs.readFileSync('test/fixtures/spec-example.yaml', 'utf8');
const mini = (title) => `version: 1\ntables:\n  t:\n    next_id: 2\n    fields:\n      id:\n        type: autoindex\n      title:\n        type: text\n    rows:\n      - { id: 1, title: ${JSON.stringify(title)} }\n`;

test('the spec example writes the golden file', () => assert.equal(sdbSerialize(L(spec)), golden));
test('writing is idempotent', () => assert.equal(sdbSerialize(L(golden)), golden));
test('tricky strings survive a round trip unchanged', () => {
  for (const s of ['007', 'yes', 'No', 'null', '~', '1e3', '-1', '.5', '2026-01-01', '# x', 'a # b', 'a, b', 'key: v', '{x}', '[x]', '- dash',
    ' lead', 'trail ', 'it\'s', 'say "hi"', 'back\\slash', 'two\nlines', 'tab\there', '😀 émoji', '!tag', '&anchor', '*alias', '@at', '`tick', '%pc', '|pipe', '>gt'])
    assert.equal(L(sdbSerialize(L(mini(s)))).tables.get('t').rows[0].values.title, s, JSON.stringify(s));
});
test('hand-typed block rows are normalised, extra keys kept last', () => {
  const t = 'version: 1\ntables:\n  t:\n    next_id: 3\n    fields:\n      id: { type: autoindex }\n      a: { type: text }\n      b: { type: number }\n    rows:\n      - b: 2\n        zz: kept\n        a: x\n        id: 2\n      - { id: 1 }\n';
  assert.match(sdbSerialize(L(t)), /    rows:\n      - \{ id: 1 \}\n      - \{ id: 2, a: x, b: 2, zz: kept \}\n$/);
});
test('text keys in code point order', () => {
  const t = 'version: 1\ntables:\n  t:\n    primary_key: k\n    fields:\n      k: { type: text, required: true, unique: true }\n    rows:\n      - { k: "😀" }\n      - { k: "\uFF5E" }\n      - { k: a }\n      - { k: B }\n';
  const back = L(sdbSerialize(L(t))); // the parser keeps file order
  assert.deepEqual(plain(back.tables.get('t').rows.map((r) => r.values.k)), ['B', 'a', '\uFF5E', '😀']);
});
test('a long row stays on one line', () => {
  const out = sdbSerialize(L(mini('x'.repeat(1000))));
  assert.equal(out.split('\n').filter((l) => l.startsWith('      - {')).length, 1);
});
test('missing version and empty tables', () => {
  assert.equal(sdbSerialize(L('tables:\n')), 'version: 1\n\ntables: {}\n');
});
test('multi-line sql is a literal block', () => {
  assert.match(sdbSerialize(L('version: 1\ntables: {}\nqueries:\n  q:\n    sql: |\n      SELECT a\n      FROM b\n')), /    sql: \|-\n      SELECT a\n      FROM b\n/);
});
```

- [ ] **Step 2: Run it.** It should FAIL.
- [ ] **Step 3: Implement** `sdbSerialize` in `src/core/serialize.js` and add it after `validate.js`. Build the tree with `new YAML.Document()`, `doc.createNode` and `YAML.Scalar`. Set `flow = true` on row maps and lists. Set `spaceBefore = true` on the key node of each pair that needs a blank line before it. If the library breaks a long flow row even with `lineWidth: 0`, stop and report: don't work around it with string surgery without agreeing first.
- [ ] **Step 4: Verify.** The full check command passes. When the golden test fails, diff the actual output against the file. Change the code, never the golden file, unless the difference is in the golden file's typing and SPEC §11 agrees with the actual output.
- [ ] **Step 5: Commit** with the message `Deterministic serializer with golden file`.

---

### Task 12: Sample vault database, sample test and docs

**Files:**
- Create: `sample vault/Databases/library.yaml` (a copy of `test/fixtures/library.golden.yaml`), `test/samples.test.mjs`
- Delete: `sample vault/Databases/.gitkeep`
- Modify: `docs/status.md`, `MAP.md`

**Interfaces:** Consumes `sdbLoadDatabase` and `sdbSerialize`.

- [ ] **Step 1: Write the failing test**

```js
// Every database in the sample vault loads with no problems, and saving it changes nothing (DESIGN §13).
const dir = 'sample vault/Databases';
const files = fs.readdirSync(dir).filter((f) => /\.ya?ml$/.test(f) && f !== 'broken.yaml');
test('the sample vault has databases', () => assert.ok(files.length > 0));
for (const f of files) test(`sample ${f} loads clean and is already in written form`, () => {
  const text = fs.readFileSync(`${dir}/${f}`, 'utf8');
  const db = sdbLoadDatabase(text, f.replace(/\.ya?ml$/, ''), `Databases/${f}`);
  assert.deepEqual(plain(db.problems), []);
  assert.equal(sdbSerialize(db), text);
});
```

- [ ] **Step 2: Run it.** It should FAIL ("the sample vault has databases").
- [ ] **Step 3: Add the sample.** Copy the golden file into the vault and remove the `.gitkeep`. In `docs/status.md`, under "Now", record that M1 (core model) is done, and set "Next" to M2 (registry and saving), with these M2 notes:
  - The save pipeline must validate only the rows a change touches. Existing data warnings must not block unrelated saves (SPEC §9: data problems keep the file editable).
  - Missing autoindex ids repaired in memory are written by the next save.
- [ ] **Step 4: Verify.** Run `node tools/build.mjs && node --test test/*.test.mjs && node tools/check.mjs && node tools/map.mjs`: every test passes and the output ends with `check passed`. Open `sample vault/` in Obsidian and confirm the plugin still loads, although it does nothing visible yet.
- [ ] **Step 5: Commit**

```bash
git add "sample vault/Databases" test/samples.test.mjs docs/status.md MAP.md
git commit -m "Sample library database and sample-vault test"
```

---

## Not in M1 (so nobody builds it early)

- **Later field-type methods:** `compare` (M3), `convertFrom` (M6), `toCsv` and `fromCsv` (M9).
- **The registry and saving (M2):** reading files from the vault, duplicate database names, the save pipeline and `.bak`.
- **Checking saved query SQL (M3):** M1 only checks its shape. The same goes for the keys of saved views (M4), which are kept as written.
- **`default: today` and `now`:** M1 checks that they are allowed. Filling them in when a form opens is M5.
