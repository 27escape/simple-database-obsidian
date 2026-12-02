import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain, fakeApp } from './load.mjs';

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

const lib = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');
async function withLib(data) {
  const { app } = fakeApp({ 'Databases/library.yaml': lib, 'Work/a.yaml': 'version: 1\ntables: {}\n' });
  if (data) app.pluginData = data;
  const p = new SimpleDbPlugin(app, { id: 'simple-db' });
  await p.onload();
  const emitted = [];
  p.registry.onChange((n) => emitted.push(n));
  return { app, p, emitted };
}
test('folder change re-indexes and re-renders', async () => {
  const { p, emitted } = await withLib();
  await p.registry.get('library');
  await p.updateSettings({ databaseFolder: 'Work/' });
  assert.deepEqual(plain(emitted).sort(), ['a', 'library']);
  assert.equal(p.registry.cache.size, 0);
  assert.ok(p.commands.some((c) => c.id === 'add-row-a'));
});
test('display settings re-render blocks', async () => {
  const { p, emitted } = await withLib();
  await p.updateSettings({ rowsPerPage: 10 });
  assert.deepEqual(plain(emitted), ['library']);
  emitted.length = 0;
  await p.updateSettings({ keepBackup: false });
  assert.deepEqual(plain(emitted), []);
});
test('hiding a quick entry and showing it again registers it', async () => {
  const { p } = await withLib({ hiddenQuickEntry: ['library'] });
  assert.ok(!p.commands.some((c) => c.id === 'add-row-library'));
  await p.updateSettings({ hiddenQuickEntry: [] });
  assert.ok(p.commands.some((c) => c.id === 'add-row-library'));
});
test('default follows rename and delete', async () => {
  let { app, p } = await withLib({ defaultDatabase: 'library' });
  await app.vault.rename('Databases/library.yaml', 'Databases/books.yaml');
  assert.equal(p.settings.defaultDatabase, 'books');
  assert.equal(app.pluginData.defaultDatabase, 'books');
  await app.vault.remove('Databases/books.yaml');
  assert.equal(p.settings.defaultDatabase, '');
  assert.equal(app.pluginData.defaultDatabase, '');

  ({ app, p } = await withLib({ defaultDatabase: 'library' }));
  await app.vault.rename('Databases/library.yaml', 'Elsewhere/books.yaml');
  assert.equal(p.settings.defaultDatabase, '');
});
test('hidden list follows rename', async () => {
  const { app, p } = await withLib({ hiddenQuickEntry: ['library'] });
  await app.vault.rename('Databases/library.yaml', 'Databases/books.yaml');
  assert.deepEqual(plain(p.settings.hiddenQuickEntry), ['books']);
});
test('unrelated renames save nothing', async () => {
  const { app, p } = await withLib({ defaultDatabase: 'library' });
  app.pluginData = 'untouched';
  app.vault.set('Notes/x.md', 'x');
  await app.vault.rename('Notes/x.md', 'Notes/y.md');
  await app.vault.remove('Notes/y.md');
  assert.equal(app.pluginData, 'untouched');
  assert.equal(p.settings.defaultDatabase, 'library');
});
test('blocking web images re-renders', async () => {
  const { p, emitted } = await withLib();
  await p.updateSettings({ blockWebImages: true });
  assert.deepEqual(plain(emitted), ['library']);
});
