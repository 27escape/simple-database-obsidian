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
