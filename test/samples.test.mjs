// Every database in the sample vault loads with no problems, and saving it changes nothing (DESIGN §13).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain } from './load.mjs';

const { sdbLoadDatabase, sdbSerialize, sdbCheckQuery } = load(['sdbLoadDatabase', 'sdbSerialize', 'sdbCheckQuery']);
const dir = 'sample vault/Databases';
const BROKEN = ['broken.yaml', 'problems.yaml'];
const read = (f) => fs.readFileSync(`${dir}/${f}`, 'utf8');
const files = fs.readdirSync(dir).filter((f) => /\.ya?ml$/.test(f) && !BROKEN.includes(f));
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
// Blocks on broken.yaml show its parse error instead of running (the Problems note), so they are left out here.
const blocks = notes('sample vault').flatMap((p) => [...fs.readFileSync(p, 'utf8').matchAll(/^```sdb\n([\s\S]*?)^```/gm)].map((m) => [p, m[1]]))
  .filter(([, body]) => !/^db: broken$/m.test(body));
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

// The sample CSV previews into the sample library with no header problem, and shows ready and failing rows.
const C = load(['sdbParseCsv', 'sdbCsvPreview']);
test('sample import-me.csv previews into library.books', () => {
  const db = sdbLoadDatabase(fs.readFileSync(`${dir}/library.yaml`, 'utf8'), 'library', 'Databases/library.yaml');
  const parsed = C.sdbParseCsv(fs.readFileSync(`${dir}/import-me.csv`, 'utf8'));
  assert.equal(parsed.ok, true);
  const p = plain(C.sdbCsvPreview(db, 'books', parsed.rows, new Date(2026, 11, 2)));
  assert.equal(p.ok, true, p.message);
  assert.deepEqual([p.valid, p.failed, p.limit], [6, 2, null]);
  assert.ok(p.rows.some((r) => r.note === 'Row 2: id 2 is taken, so it gets 7'));
  assert.ok(p.rows.some((r) => r.resolved.includes('author_id 3 → Sally Rooney')));
});

// The two broken samples fail the way the Problems note says.
test('sample broken.yaml reports a parse error with its line', () => {
  const db = sdbLoadDatabase(read('broken.yaml'), 'broken', 'Databases/broken.yaml');
  const p = db.problems.find((x) => x.kind === 'parse');
  assert.ok(p && p.line > 1, JSON.stringify(plain(db.problems)));
});
test('sample problems.yaml is read-only, with a dangling reference and bad values', () => {
  const db = sdbLoadDatabase(read('problems.yaml'), 'problems', 'Databases/problems.yaml');
  assert.equal(db.status, 'readonly');
  const warnings = db.problems.filter((x) => x.severity === 'warning').map((x) => x.message);
  assert.ok(warnings.some((m) => /refers to \w+ \d+, which doesn't exist/.test(m)), warnings.join('\n'));
  assert.ok(warnings.some((m) => /must be a whole number/.test(m)), warnings.join('\n'));
  assert.ok(warnings.some((m) => /is required/.test(m)), warnings.join('\n'));
});
