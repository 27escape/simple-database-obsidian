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
test('indexes .sdb files under the folder and its subfolders only', () => {
  const { reg } = R({ 'Databases/library.sdb': lib, 'Databases/Work/jobs.sdb': lib, 'Databases/library.sdb.bak': lib,
    'Databases/old.yaml': lib, 'Databases/older.yml': lib, 'Databases-old/old.sdb': lib, 'Other/x.sdb': lib, 'Databases/notes.md': '', 'top.sdb': lib });
  assert.deepEqual(plain(reg.list().map((d) => d.name)), ['jobs', 'library']);
  assert.equal(reg.isDatabasePath('Databases-old/old.sdb'), false);
  assert.equal(reg.isDatabasePath('Databases/a/b.sdb'), true);
  assert.equal(reg.isDatabasePath('Databases/a.yaml'), false);
  assert.equal(reg.isDatabasePath('Databases/a.sdb.bak'), false);
});
test('the folder setting is used', () => {
  const { reg } = R({ 'Databases/a.sdb': lib, 'Work/DBs/b.sdb': lib }, { databaseFolder: '/Work/DBs/' });
  assert.deepEqual(plain(reg.list().map((d) => d.name)), ['b']);
});
test('get loads once and caches', async () => {
  const { reg, app } = R({ 'Databases/library.sdb': lib });
  const a = await reg.get('library');
  assert.equal(a.ok, true);
  assert.equal(a.path, 'Databases/library.sdb');
  assert.equal(a.db.tables.get('books').rows.length, 4);
  app.vault.set('Databases/library.sdb', 'version: 1\ntables: {}\n');
  assert.equal((await reg.get('library')).db, a.db);
});
test('unknown name', async () => {
  assert.deepEqual(plain(await R({}).reg.get('nope')), { ok: false, reason: 'unknown', message: 'No database named nope' });
});
test('duplicate names are refused, never picked', async () => {
  const { reg } = R({ 'Databases/library.sdb': lib, 'Databases/A/library.sdb': lib, 'Databases/B/library.sdb': lib });
  assert.deepEqual(plain(await reg.get('library')), { ok: false, reason: 'duplicate',
    message: 'Two files are named library: Databases/A/library.sdb, Databases/B/library.sdb and Databases/library.sdb. Rename one of them.' });
  assert.equal(reg.list()[0].duplicate, true);
});
test('a broken file still loads, read-only', async () => {
  const r = await R({ 'Databases/b.sdb': 'tables: [\n' }).reg.get('b');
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
  const { reg, app, events } = watch({ 'Databases/library.sdb': lib });
  app.vault.set('Databases/music.sdb', lib);
  await app.vault.trigger('create', new TFile('Databases/music.sdb'));
  await app.vault.trigger('create', new TFile('Other/x.sdb'));
  assert.deepEqual(plain(reg.list().map((d) => d.name)), ['library', 'music']);
  await app.vault.rename('Databases/music.sdb', 'Databases/songs.sdb');
  await app.vault.remove('Databases/library.sdb');
  assert.deepEqual(plain(events), ['music', 'music', 'songs', 'library']);
  assert.deepEqual(plain(reg.list().map((d) => d.name)), ['songs']);
});
test('moving a file out of the folder is noticed', async () => {
  const { reg, app, events } = watch({ 'Databases/library.sdb': lib });
  await app.vault.rename('Databases/library.sdb', 'Archive/library.sdb');
  assert.deepEqual(plain(events), ['library']);
  assert.deepEqual(plain(reg.list()), []);
});
test('an outside edit drops the cache and notifies', async () => {
  const { reg, app, events } = watch({ 'Databases/library.sdb': lib });
  const first = (await reg.get('library')).db;
  app.vault.set('Databases/library.sdb', lib.replace('Guards! Guards!', 'Mort'));
  await app.vault.trigger('modify', new TFile('Databases/library.sdb'));
  assert.deepEqual(plain(events), ['library']);
  assert.notEqual((await reg.get('library')).db, first);
});
test('a modify whose text matches the cache is ignored', async () => {
  const { reg, app, events } = watch({ 'Databases/library.sdb': lib });
  const first = (await reg.get('library')).db;
  await app.vault.trigger('modify', new TFile('Databases/library.sdb'));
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
  const { reg, app, events } = watch({ 'Databases/library.sdb': lib });
  let release;
  const gate = new Promise((r) => { release = r; });
  app.vault.cachedReadImpl = async (f) => { const t = app.vault.text(f.path); await gate; return t; };
  const loading = reg.get('library');
  app.vault.set('Databases/library.sdb', lib.replace('Guards! Guards!', 'Mort'));
  app.vault.cachedReadImpl = async (f) => app.vault.text(f.path);
  await app.vault.trigger('modify', new TFile('Databases/library.sdb'));
  release();
  await loading;
  assert.deepEqual(plain(events), ['library']);
  const again = await reg.get('library');
  assert.equal(again.db.tables.get('books').rows[2].values.title, 'Mort');
});
test('a read failure is reported, not thrown', async () => {
  const { reg, app } = R({ 'Databases/library.sdb': lib });
  app.vault.cachedReadImpl = async () => { throw new Error('ENOENT'); };
  assert.deepEqual(plain(await reg.get('library')), { ok: false, reason: 'read', message: "library.sdb couldn't be read: ENOENT" });
});
