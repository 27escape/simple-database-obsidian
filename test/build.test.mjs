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
