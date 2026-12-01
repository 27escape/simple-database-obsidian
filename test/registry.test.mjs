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
  assert.deepEqual(plain(await R({}).reg.get('nope')), { ok: false, reason: 'unknown', message: 'No database named nope' });
});
test('duplicate names are refused, never picked', async () => {
  const { reg } = R({ 'Databases/library.yaml': lib, 'Databases/library.yml': lib, 'Databases/B/library.yaml': lib });
  assert.deepEqual(plain(await reg.get('library')), { ok: false, reason: 'duplicate',
    message: 'Two files are named library: Databases/B/library.yaml, Databases/library.yaml and Databases/library.yml. Rename one of them.' });
  assert.equal(reg.list()[0].duplicate, true);
});
test('a broken file still loads, read-only', async () => {
  const r = await R({ 'Databases/b.yaml': 'tables: [\n' }).reg.get('b');
  assert.equal(r.ok, true);
  assert.equal(r.db.status, 'readonly');
});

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
  await app.vault.trigger('create', new TFile('Databases/music.yaml'));
  await app.vault.trigger('create', new TFile('Other/x.yaml'));
  assert.deepEqual(plain(reg.list().map((d) => d.name)), ['library', 'music']);
  await app.vault.rename('Databases/music.yaml', 'Databases/songs.yaml');
  await app.vault.remove('Databases/library.yaml');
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

test('an outside edit during the first load is not cached over', async () => {
  const { reg, app, events } = watch({ 'Databases/library.yaml': lib });
  let release;
  const gate = new Promise((r) => { release = r; });
  app.vault.cachedReadImpl = async (f) => { const t = app.vault.text(f.path); await gate; return t; };
  const loading = reg.get('library');
  app.vault.set('Databases/library.yaml', lib.replace('Guards! Guards!', 'Mort'));
  app.vault.cachedReadImpl = async (f) => app.vault.text(f.path);
  await app.vault.trigger('modify', new TFile('Databases/library.yaml'));
  release();
  await loading;
  assert.deepEqual(plain(events), ['library']);
  const again = await reg.get('library');
  assert.equal(again.db.tables.get('books').rows[2].values.title, 'Mort');
});
test('a read failure is reported, not thrown', async () => {
  const { reg, app } = R({ 'Databases/library.yaml': lib });
  app.vault.cachedReadImpl = async () => { throw new Error('ENOENT'); };
  assert.deepEqual(plain(await reg.get('library')), { ok: false, reason: 'read', message: "library.yaml couldn't be read: ENOENT" });
});
