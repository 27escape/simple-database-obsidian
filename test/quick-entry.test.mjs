import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain, fakeApp, findAll, dispatch, find, notices, TFile } from './load.mjs';

const { SimpleDbPlugin, sdbTargetDatabase, sdbDatabaseItems, sdbOpenEntry, sdbOpenDatabaseList, sdbOpenDefault } = load([
  'SimpleDbPlugin', 'sdbTargetDatabase', 'sdbDatabaseItems', 'sdbOpenEntry', 'sdbOpenDatabaseList', 'sdbOpenDefault',
]);
const lib = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8') + 'default_table: books\n';
const notesDb = `version: 1
tables:
  ideas:
    fields:
      id: { type: autoindex }
      title: { type: text }
    rows: []
  tasks:
    fields:
      id: { type: autoindex }
      title: { type: text }
    rows: []
`;
const settle = () => new Promise((r) => setTimeout(r, 10));

async function setup(files = {}, data = { showAdvanced: true }) {
  const { app } = fakeApp({ 'Databases/library.sdb': lib, 'Databases/notes.sdb': notesDb, 'Note.md': 'x', ...files });
  app.pluginData = data;
  const p = new SimpleDbPlugin(app, { id: 'simple-db' });
  await p.onload();
  app.views = p.views;
  app.modals = [];
  notices.length = 0;
  return { app, p };
}
const kind = (app, name) => (app.modals || []).filter((m) => m.constructor.name === name);
const picker = (app) => kind(app, 'SdbPickModal')[0];

test('property beats the default', async () => {
  const { app, p } = await setup();
  app.activeFile = new TFile('Note.md');
  app.frontmatter['Note.md'] = { simpledb: ' notes ' };
  const s = { ...p.settings, defaultDatabase: 'library' };
  assert.deepEqual(plain(sdbTargetDatabase(app, p.registry, s)), { name: 'notes' });
  app.activeFile = null;
  assert.deepEqual(plain(sdbTargetDatabase(app, p.registry, s)), { name: 'library' });
  assert.deepEqual(plain(sdbTargetDatabase(app, p.registry, p.settings)), { pick: true });
});

test('bad property values', async () => {
  const { app, p } = await setup();
  app.activeFile = new TFile('Note.md');
  for (const v of [['library'], 7, '[[library]]', 'nope']) {
    app.frontmatter['Note.md'] = { simpledb: v };
    assert.deepEqual(plain(sdbTargetDatabase(app, p.registry, p.settings)), { pick: true, message: `No database named ${String(v)}` }, String(v));
  }
});

test('a note without the property falls through to the default', async () => {
  const { app, p } = await setup();
  app.activeFile = new TFile('Note.md');
  app.frontmatter['Note.md'] = { other: 1 };
  assert.deepEqual(plain(sdbTargetDatabase(app, p.registry, { ...p.settings, defaultDatabase: 'notes' })), { name: 'notes' });
});

test('default that no longer exists', async () => {
  const { app, p } = await setup();
  assert.deepEqual(plain(sdbTargetDatabase(app, p.registry, { ...p.settings, defaultDatabase: 'gone' })), { pick: true, message: 'No database named gone' });
});

test('entry uses default_table', async () => {
  const { app, p } = await setup();
  await sdbOpenEntry(p, 'library');
  assert.equal(picker(app), undefined);
  const forms = kind(app, 'SdbRowFormModal');
  assert.equal(forms.length, 1);
  assert.deepEqual([forms[0].dbName, forms[0].tableName, forms[0].pk], ['library', 'books', null]);
});

test('entry asks for a table when there is no default', async () => {
  const { app, p } = await setup();
  await sdbOpenEntry(p, 'notes');
  const m = picker(app);
  assert.deepEqual(plain(m.shown.map((i) => [i.label, i.detail])), [['ideas', '0 rows'], ['tasks', '0 rows']]);
  dispatch(m.input, 'keydown', { key: 'ArrowDown' });
  dispatch(m.input, 'keydown', { key: 'Enter' });
  const forms = kind(app, 'SdbRowFormModal');
  assert.deepEqual([forms[0].dbName, forms[0].tableName], ['notes', 'tasks']);
  assert.equal(picker(app), undefined);
});

test('default_table naming a missing table asks instead', async () => {
  const { app, p } = await setup();
  (await p.registry.get('notes')).db.defaultTable = 'gone';
  await sdbOpenEntry(p, 'notes');
  assert.equal(picker(app).shown.length, 2);
  assert.equal(kind(app, 'SdbRowFormModal').length, 0);
});

test('one table needs no pick list', async () => {
  const { app, p } = await setup({ 'Databases/one.sdb': 'version: 1\ntables:\n  only:\n    fields:\n      id: { type: autoindex }\n    rows: []\n' });
  await sdbOpenEntry(p, 'one');
  assert.equal(kind(app, 'SdbRowFormModal')[0].tableName, 'only');
});

test('no tables', async () => {
  const { app, p } = await setup({ 'Databases/empty.sdb': 'version: 1\n\ntables: {}\n' });
  await sdbOpenEntry(p, 'empty');
  assert.deepEqual(notices, ['empty has no tables yet; add one with Edit schema']);
  assert.equal(app.modals.length, 0);
});

test('duplicate and unknown names notice', async () => {
  const { app, p } = await setup({ 'Databases/dup.sdb': notesDb, 'Databases/more/dup.sdb': notesDb });
  await sdbOpenEntry(p, 'dup');
  assert.match(notices[0], /^Two files are named dup: /);
  await sdbOpenEntry(p, 'gone');
  assert.equal(notices[1], 'No database named gone');
  assert.equal(app.modals.length, 0);
});

test('database items mark duplicates', async () => {
  const { p } = await setup({ 'Databases/dup.sdb': notesDb, 'Databases/more/dup.sdb': notesDb });
  const items = sdbDatabaseItems(p.registry);
  const dup = items.find((i) => i.label === 'dup');
  assert.equal(dup.warning, '2 files have this name');
  assert.equal(items.find((i) => i.label === 'library').detail, 'Databases/library.sdb');
  assert.equal(items.find((i) => i.label === 'library').warning, undefined);
});

test('database list keys', async () => {
  const { app, p } = await setup();
  sdbOpenDatabaseList(p);
  let m = picker(app);
  assert.deepEqual(plain(m.shown.map((i) => i.label)), ['library', 'notes']);
  assert.ok(find(m.contentEl, '.sdb-pick-help').textContent.startsWith('↵ add a row'));
  dispatch(m.input, 'keydown', { key: 'Enter', shiftKey: true });
  await settle();
  assert.equal(app.leaves.length, 1);
  assert.deepEqual(plain(app.leaves[0].view.getState()), { file: 'Databases/library.sdb' });

  sdbOpenDatabaseList(p);
  m = picker(app);
  dispatch(m.input, 'keydown', { key: 'Enter', metaKey: true });
  await settle();
  const schema = kind(app, 'SdbSchemaModal');
  assert.equal(schema.length, 1);
  assert.equal(schema[0].dbName, 'library');
});

test('database list with no databases says so', async () => {
  const { app } = fakeApp({});
  const p = new SimpleDbPlugin(app, { id: 'simple-db' });
  await p.onload();
  sdbOpenDatabaseList(p);
  assert.equal(findAll(picker(app).contentEl, '.sdb-pick-empty')[0].textContent, 'No databases in Databases');
});

test('open default with a bad property', async () => {
  const { app, p } = await setup();
  app.activeFile = new TFile('Note.md');
  app.frontmatter['Note.md'] = { simpledb: 'nope' };
  await sdbOpenDefault(p);
  assert.deepEqual(notices, ['No database named nope']);
  assert.ok(picker(app));
});

test('open default with nothing set opens the list silently', async () => {
  const { app, p } = await setup();
  await sdbOpenDefault(p);
  assert.deepEqual(notices, []);
  assert.ok(picker(app));
});

test('open default opens the database tab, not the entry form', async () => {
  const { app, p } = await setup();
  p.settings.defaultDatabase = 'library';
  await sdbOpenDefault(p);
  assert.equal(kind(app, 'SdbRowFormModal').length, 0);
  assert.equal(app.workspace.getLeavesOfType('sdb-database')[0].view.file.path, 'Databases/library.sdb');
});

test("a file that can't be read says so, not that it has no tables", async () => {
  const { app, p } = await setup({ 'Databases/broken.sdb': 'tables: [\n' });
  await sdbOpenEntry(p, 'broken');
  assert.equal(notices.length, 1);
  assert.match(notices[0], /^broken\.sdb can't be read: line \d+, column \d+: /);
  assert.equal(app.modals.length, 0);
});

test('with advanced features off, the list only opens the database', async () => {
  const { app, p } = await setup({}, {});
  sdbOpenDatabaseList(p);
  const m = picker(app);
  assert.equal(find(m.contentEl, '.sdb-pick-help').textContent, '↵ open');
  assert.equal(findAll(m.contentEl, 'button').length, 0);
  dispatch(m.input, 'keydown', { key: 'Enter' });
  await settle();
  assert.equal(kind(app, 'SdbRowFormModal').length, 0);
  assert.deepEqual(plain(app.leaves[0].view.getState()), { file: 'Databases/library.sdb' });
});
