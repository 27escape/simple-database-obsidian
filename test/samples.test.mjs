// Every database in the sample vault loads with no problems, and saving it changes nothing (DESIGN §13).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain } from './load.mjs';
import { CHINOOK_COUNTS } from '../tools/chinook/mapping.mjs';

const { sdbLoadDatabase, sdbSerialize, sdbCheckQuery } = load(['sdbLoadDatabase', 'sdbSerialize', 'sdbCheckQuery']);
const dir = 'sample vault/Databases';
const BROKEN = ['broken.sdb', 'problems.sdb'];
const read = (f) => fs.readFileSync(`${dir}/${f}`, 'utf8');
const files = fs.readdirSync(dir).filter((f) => /\.sdb$/.test(f) && !BROKEN.includes(f));
test('the sample vault has databases', () => assert.ok(files.length > 0));
for (const f of files) test(`sample ${f} loads clean and is already in written form`, () => {
  const text = fs.readFileSync(`${dir}/${f}`, 'utf8');
  const db = sdbLoadDatabase(text, f.replace(/\.ya?ml$/, ''), `Databases/${f}`);
  assert.deepEqual(plain(db.problems), []);
  assert.equal(sdbSerialize(db), text);
  for (const [name, q] of db.queries) assert.equal(sdbCheckQuery(db, q.sql), null, `${f}: ${name}`);
});

// Every sdb block in the sample notes parses, resolves, runs, and its template parts compile.
const B = load(['sdbParseBlock', 'sdbResolveBlock', 'sdbRunQuery', 'sdbCompileTemplate']);
const notes = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = `${dir}/${e.name}`;
  if (e.isDirectory()) return ['Guide', '.obsidian'].includes(e.name) ? [] : notes(p);
  return p.endsWith('.md') ? [p] : [];
});
// Blocks on broken.sdb show its parse error instead of running (the Problems note), so they are left out here.
const blocks = notes('sample vault').flatMap((p) => [...fs.readFileSync(p, 'utf8').matchAll(/^```sdb\n([\s\S]*?)^```/gm)].map((m) => [p, m[1]]))
  .filter(([, body]) => !/^db: broken$/m.test(body));
test('the sample notes have sdb blocks', () => assert.ok(blocks.length >= 6));
for (const [p, body] of blocks) test(`sample block in ${p} runs: ${body.split('\n')[1]}`, () => {
  const parsed = B.sdbParseBlock(body);
  assert.equal(parsed.ok, true, parsed.message);
  const db = sdbLoadDatabase(fs.readFileSync(`sample vault/Databases/${parsed.block.db}.sdb`, 'utf8'), parsed.block.db, `Databases/${parsed.block.db}.sdb`);
  const r = B.sdbResolveBlock(parsed.block, db);
  assert.equal(r.ok, true, r.message);
  const run = B.sdbRunQuery(db, r.sql, r.params);
  assert.equal(run.ok, true, run.message);
  const keys = run.result.columns.map((c) => c.key);
  for (const part of ['template', 'template_before', 'template_after', 'template_empty']) {
    if (typeof r.settings[part] === 'string') B.sdbCompileTemplate(r.settings[part], part, keys);
  }
});

// The sample CSV previews into the sample library with no header problem, and shows ready and failing rows.
const C = load(['sdbParseCsv', 'sdbCsvPreview']);
test('sample import-me.csv previews into library.books', () => {
  const db = sdbLoadDatabase(fs.readFileSync(`${dir}/library.sdb`, 'utf8'), 'library', 'Databases/library.sdb');
  const parsed = C.sdbParseCsv(fs.readFileSync(`${dir}/import-me.csv`, 'utf8'));
  assert.equal(parsed.ok, true);
  const p = plain(C.sdbCsvPreview(db, 'books', parsed.rows, new Date(2026, 11, 2)));
  assert.equal(p.ok, true, p.message);
  assert.deepEqual([p.valid, p.failed, p.limit], [6, 2, null]);
  assert.ok(p.rows.some((r) => r.note === 'Row 2: id 2 is taken, so it gets 7'));
  assert.ok(p.rows.some((r) => r.resolved.includes('author_id 3 → Sally Rooney')));
});

// The two broken samples fail the way the Problems note says.
test('sample broken.sdb reports a parse error with its line', () => {
  const db = sdbLoadDatabase(read('broken.sdb'), 'broken', 'Databases/broken.sdb');
  const p = db.problems.find((x) => x.kind === 'parse');
  assert.ok(p && p.line > 1, JSON.stringify(plain(db.problems)));
});
test('sample problems.sdb is read-only, with a dangling reference and bad values', () => {
  const db = sdbLoadDatabase(read('problems.sdb'), 'problems', 'Databases/problems.sdb');
  assert.equal(db.status, 'readonly');
  const warnings = db.problems.filter((x) => x.severity === 'warning').map((x) => x.message);
  assert.ok(warnings.some((m) => /refers to \w+ \d+, which doesn't exist/.test(m)), warnings.join('\n'));
  assert.ok(warnings.some((m) => /must be a whole number/.test(m)), warnings.join('\n'));
  assert.ok(warnings.some((m) => /is required/.test(m)), warnings.join('\n'));
});

// Coverage: every field type is shown somewhere, Welcome.md points at everything, and Chinook has its SPEC counts.
const { sdbFieldTypes } = load(['sdbFieldTypes']);
test('every field type appears in a sample database', () => {
  const used = new Set(files.flatMap((f) => {
    const db = sdbLoadDatabase(read(f), f.replace(/\.ya?ml$/, ''), `Databases/${f}`);
    return [...db.tables.values()].flatMap((t) => t.fields.map((x) => x.type));
  }));
  for (const t of Object.keys(sdbFieldTypes)) assert.ok(used.has(t), t);
});
// The simple path first (SPEC §14): Welcome offers three notes and the guide, and the rest starts from one note.
const SIMPLE = ['Books', 'Tasks', 'Expenses'];
const note = (n) => fs.readFileSync(`sample vault/${n}.md`, 'utf8');
const links = (text) => [...text.matchAll(/\[\[([^\]|]+)/g)].map((m) => m[1]).sort();
const names = (d) => fs.readdirSync(`sample vault/${d}`).map((n) => n.replace(/\.md$/, '')).sort();
test('Welcome links only to the simple notes, the guide and where advanced features start', () => {
  assert.deepEqual(links(note('Welcome')), [...SIMPLE, 'Guide', 'Advanced/Start here'].sort());
  assert.deepEqual(names('Guide'), ['Advanced features', 'Guide']);
});
test('Advanced/Start here links every advanced note and names every other database', () => {
  const s = note('Advanced/Start here');
  for (const n of names('Advanced').filter((x) => x !== 'Start here')) assert.ok(links(s).includes(n), n);
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.sdb') && !SIMPLE.includes(noteName(x)))) assert.ok(s.includes(`\`${f}\``), f);
});
function noteName(file) {
  return file[0].toUpperCase() + file.slice(1).replace(/\.sdb$/, '');
}
const I = load(['sdbFilterChoices', 'sdbBuildInsertBlock']);
test('every block in the simple notes is one Insert into note writes', () => {
  for (const n of SIMPLE) {
    const dbName = n.toLowerCase();
    const db = sdbLoadDatabase(read(`${dbName}.sdb`), dbName, `Databases/${dbName}.sdb`);
    const { fields } = db.tables.get(dbName);
    const found = [...note(n).matchAll(/^```sdb\n[\s\S]*?^```\n/gm)].map((m) => m[0]);
    assert.ok(found.length >= 2, n);
    for (const text of found) {
      const value = (/ (?:!?=|>=|<=|CONTAINS) (?:'([^']*)'|([\d.]+))/.exec(text) || []).slice(1).find((x) => x !== undefined);
      const view = /^view: (\w+)$/m.exec(text)[1];
      const filters = [null, ...fields.flatMap((field) => I.sdbFilterChoices(field).map((c) => ({ field, op: c.id, value })))];
      const orders = [null, ...fields.flatMap((field) => [{ field, desc: false }, { field, desc: true }])];
      const could = filters.some((filter) => orders.some((order) => {
        try {
          return I.sdbBuildInsertBlock({ dbName, tableName: dbName, view, filter, order }) === text;
        } catch (e) {
          return false; // a value that doesn't suit this column
        }
      }));
      assert.ok(could, text);
    }
  }
});
test('the README is one page in plain words', () => {
  const text = fs.readFileSync('README.md', 'utf8');
  assert.ok(text.split('\n').length < 120);
  const simple = text.slice(0, text.indexOf('## For developers'));
  assert.deepEqual(simple.match(/\b(schemas?|fields?|autoindex|refs?|floats?|booleans?|quer(y|ies))\b/gi), null);
});
test('Chinook samples have the counts in SPEC §12', () => {
  const counts = {};
  for (const f of ['store.sdb', 'music.sdb']) {
    const db = sdbLoadDatabase(read(f), f.replace('.sdb', ''), `Databases/${f}`);
    for (const t of db.tables.values()) counts[t.name] = t.rows.length;
  }
  assert.deepEqual(counts, { ...CHINOOK_COUNTS });
});

// The Store note totals the invoices with aggregates, and the library opens on its default query.
test('the Store note has an aggregate block giving one row', () => {
  const store = fs.readFileSync('sample vault/Advanced/Store.md', 'utf8');
  const body = [...store.matchAll(/^```sdb\n([\s\S]*?)^```/gm)].map((m) => m[1]).find((b) => /SUM\(/.test(b));
  assert.ok(body, 'no SUM block in Store.md');
  const parsed = B.sdbParseBlock(body);
  const db = sdbLoadDatabase(fs.readFileSync(`${dir}/store.sdb`, 'utf8'), 'store', 'Databases/store.sdb');
  const r = B.sdbResolveBlock(parsed.block, db);
  const run = B.sdbRunQuery(db, r.sql, r.params);
  assert.equal(run.ok, true, run.message);
  assert.equal(run.result.rows.length, 1);
  assert.equal(run.result.rows[0].cells[0], 412);
});
test('the sample library opens on its default query', () => {
  const O = load(['sdbOpeningChoice']);
  const db = sdbLoadDatabase(fs.readFileSync(`${dir}/library.sdb`, 'utf8'), 'library', 'Databases/library.sdb');
  assert.equal(typeof db.defaultQuery, 'string');
  assert.deepEqual(plain(O.sdbOpeningChoice(db, true)), { query: db.defaultQuery });
  assert.deepEqual(plain(db.problems.filter((p) => p.kind === 'query')), []);
});
