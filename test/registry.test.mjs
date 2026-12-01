import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain, fakeApp, TFile } from './load.mjs';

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
