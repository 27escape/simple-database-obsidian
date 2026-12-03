// The build set-up: the manifest is valid, every listed file exists, and the plugin class loads.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain } from './load.mjs';

const o = JSON.parse(fs.readFileSync(new URL('../tools/files.json', import.meta.url), 'utf8'));
const manifest = JSON.parse(fs.readFileSync(new URL(`../${o.manifest}`, import.meta.url), 'utf8'));

test('the manifest has what Obsidian needs', () => {
  for (const k of ['id', 'name', 'version', 'minAppVersion', 'description', 'author']) assert.ok(manifest[k], k);
  assert.match(manifest.version, /^\d+\.\d+\.\d+$/);
  assert.equal(manifest.isDesktopOnly, false);
  assert.doesNotMatch(manifest.id, /obsidian/);
});

test('versions.json lists the manifest version', () => {
  const versions = JSON.parse(fs.readFileSync(new URL('../versions.json', import.meta.url), 'utf8'));
  assert.equal(versions[manifest.version], manifest.minAppVersion);
});

test('every file in tools/files.json exists', () => {
  for (const f of [o.header, ...o.js, ...o.css]) assert.ok(fs.existsSync(new URL(`../${f}`, import.meta.url)), f);
});

test('the plugin class loads', () => {
  const { SimpleDbPlugin } = load([o.main]);
  assert.equal(typeof SimpleDbPlugin, 'function');
});

test('the vendored YAML library loads and keeps positions', () => {
  const { YAML } = load(['YAML']);
  const lc = new YAML.LineCounter();
  const doc = YAML.parseDocument('a: 1\nb: [x, y]\n', { lineCounter: lc });
  assert.deepEqual(plain(doc.toJS()), { a: 1, b: ['x', 'y'] });
  assert.deepEqual(plain(lc.linePos(doc.contents.items[1].key.range[0])), { line: 2, col: 1 });
});

// Obsidian APIs newer than 1.5.0 that the plugin uses, with the version that added them (obsidian.d.ts @since).
const SDB_API_SINCE = { getAvailablePathForAttachment: '1.5.7' };
const sdbVersionParts = (v) => v.split('.').map(Number);
const sdbAtLeast = (v, min) => {
  const [a, b] = [sdbVersionParts(v), sdbVersionParts(min)];
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return true;
};

test('minAppVersion covers the APIs used', () => {
  const code = o.js.map((f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')).join('\n');
  for (const [api, since] of Object.entries(SDB_API_SINCE)) {
    if (code.includes(api)) assert.ok(sdbAtLeast(manifest.minAppVersion, since), `${api} needs Obsidian ${since}, the manifest says ${manifest.minAppVersion}`);
  }
});

// Touch targets and focus rings (SPEC §9 "Keyboard, screen readers and touch", DESIGN §12).
test('touch targets and focus rings', () => {
  const css = o.css.map((f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = css.split('}').map((chunk) => {
    const [sel, body = ''] = chunk.split('{');
    return { selectors: sel.split(',').map((x) => x.trim()), body };
  });
  const sized = (selector) => rules.some((r) => r.selectors.includes(selector) && /min-height:\s*44px/.test(r.body));
  for (const s of ['.sdb-edit-schema', '.sdb-export', '.sdb-validate', '.sdb-link-option', '.sdb-modal button', '.sdb-sortable', '.sdb-switch', '.sdb-ref-option']) {
    assert.ok(sized(`.is-mobile ${s}`), `.is-mobile ${s} has no 44px minimum`);
  }
  const ring = rules.find((r) => r.selectors.some((x) => x.includes(':focus-visible')) && /outline:/.test(r.body));
  assert.ok(ring, 'no focus ring');
  for (const s of ['.sdb-open-row', '.sdb-editable', '.sdb-sortable']) assert.ok(ring.selectors.includes(`${s}:focus-visible`), s);
  for (const f of o.css) assert.ok(fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').split('\n').length <= 500, `${f} is over 500 lines`);
});

test('the README\'s example database loads without problems', () => {
  const { sdbLoadDatabase } = load(['sdbLoadDatabase']);
  const readme = fs.readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  const yaml = readme.match(/```yaml\n([\s\S]*?)\n```/)[1];
  const db = sdbLoadDatabase(yaml, 'library', 'Databases/library.yaml');
  assert.deepEqual(plain(db.problems.map((p) => p.message)), []);
});
