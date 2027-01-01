import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain, fakeApp, find, findAll, textOf, dispatch } from './load.mjs';

const { SimpleDbPlugin, sdbCountDatabaseFiles } = load(['SimpleDbPlugin', 'sdbCountDatabaseFiles']);
const lib = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');

async function setup(data = { showAdvanced: true }) {
  const { app } = fakeApp({ 'Databases/library.sdb': lib, 'Databases/old.sdb': 'version: 1\ntables: {}\n', 'Databases/readme.md': 'x' });
  app.pluginData = data;
  const p = new SimpleDbPlugin(app, { id: 'simple-db' });
  await p.onload();
  const tab = p.settingTab;
  tab.display();
  return { app, p, tab };
}
const item = (tab, name) => findAll(tab.containerEl, '.setting-item').find((s) => textOf(find(s, '.setting-item-name')) === name);
const settle = () => new Promise((r) => setTimeout(r, 10));

test('counting database files', async () => {
  const { app } = await setup();
  assert.equal(sdbCountDatabaseFiles(app, 'Databases'), 2);
  assert.equal(sdbCountDatabaseFiles(app, 'Data'), 0);
});

test('folder count is live, saving waits for change', async () => {
  const { p, tab } = await setup();
  const s = item(tab, 'Database folder');
  assert.ok(textOf(s).includes('2 database files found'));
  const input = find(s, 'input');
  input.value = 'Nowhere';
  dispatch(input, 'input');
  assert.ok(textOf(s).includes('No database files found'));
  assert.equal(p.settings.databaseFolder, 'Databases/');
  dispatch(input, 'change');
  await settle();
  assert.equal(p.settings.databaseFolder, 'Nowhere/');
});

test('a folder outside the vault is refused', async () => {
  const { p, tab } = await setup();
  const s = item(tab, 'Database folder');
  const input = find(s, 'input');
  input.value = '../x';
  dispatch(input, 'change');
  await settle();
  assert.equal(textOf(find(s, '.sdb-setting-error')), 'The folder must be inside the vault');
  assert.equal(p.settings.databaseFolder, 'Databases/');
});

test('bad numbers are refused with the message', async () => {
  const { p, tab } = await setup();
  const s = item(tab, 'Rows per page');
  const input = find(s, 'input');
  input.value = '0';
  dispatch(input, 'change');
  await settle();
  assert.equal(textOf(find(s, '.sdb-setting-error')), 'Rows per page must be a whole number from 1 to 1000');
  assert.equal(p.settings.rowsPerPage, 50);
  input.value = '20';
  dispatch(input, 'change');
  await settle();
  assert.equal(p.settings.rowsPerPage, 20);
  assert.equal(textOf(find(s, '.sdb-setting-error')), '');
});

test('default database dropdown', async () => {
  const { p, tab } = await setup();
  const select = find(item(tab, 'Default database'), 'select');
  assert.deepEqual(plain(findAll(select, 'option').map((o) => [o.getAttr('value'), textOf(o)])), [['', 'None'], ['library', 'library'], ['old', 'old']]);
  select.value = 'library';
  dispatch(select, 'change');
  await settle();
  assert.equal(p.settings.defaultDatabase, 'library');
});

test('quick entry toggles', async () => {
  const { p, tab } = await setup();
  const toggle = find(item(tab, 'library'), 'input');
  assert.equal(toggle.checked, true);
  toggle.checked = false;
  dispatch(toggle, 'change');
  await settle();
  assert.deepEqual(plain(p.settings.hiddenQuickEntry), ['library']);
  toggle.checked = true;
  dispatch(toggle, 'change');
  await settle();
  assert.deepEqual(plain(p.settings.hiddenQuickEntry), []);
});

test('tab text', async () => {
  const { tab } = await setup();
  const t = textOf(tab.containerEl);
  assert.ok(t.includes('Comments in database files are not kept when Simple DB saves them.'));
  assert.ok(t.includes('Turning one on adds it to the command palette straight away.'));
  const names = findAll(tab.containerEl, '.setting-item-name').map(textOf);
  for (const n of ['Database folder', 'Rows per page',
    'Mobile card fallback above N columns', 'Date display format', 'Default database', 'Add row commands'])
    assert.ok(names.includes(n), n);

});
test('image settings in the tab', async () => {
  const { p, tab } = await setup();
  const names = findAll(tab.containerEl, '.setting-item-name').map(textOf);
  const at = names.indexOf('Download and store images from URLs');
  assert.equal(names[at + 1], 'Attachments folder for stored images');
  assert.ok(textOf(item(tab, 'Block images from the web')).includes('Each web image tells its website when the note is opened.'));
  assert.ok(textOf(item(tab, 'Attachments folder for stored images')).includes("Empty means Obsidian's attachment folder."));
  const toggle = find(item(tab, 'Download and store images from URLs'), 'input');
  toggle.checked = true;
  dispatch(toggle, 'change');
  await settle();
  assert.equal(p.settings.downloadImages, true);
  const folder = find(item(tab, 'Attachments folder for stored images'), 'input');
  folder.value = 'Pics';
  dispatch(folder, 'change');
  await settle();
  assert.equal(p.settings.attachmentFolder, 'Pics');
});

test('with advanced features off, four settings; the toggle redraws the tab', async () => {
  const { p, tab } = await setup({});
  const names = () => findAll(tab.containerEl, '.setting-item-name').map(textOf);
  const simple = ['Database folder', 'Date display format', 'Block images from the web', 'Show advanced features'];
  assert.deepEqual(names(), simple);
  const flip = async (on) => {
    const toggle = find(item(tab, 'Show advanced features'), 'input');
    toggle.checked = on;
    dispatch(toggle, 'change');
    await settle();
  };
  await flip(true);
  assert.equal(p.settings.showAdvanced, true);
  assert.deepEqual(names(), simple.concat(['Mobile card fallback above N columns', 'Rows per page', 'Download and store images from URLs',
    'Attachments folder for stored images', 'Default database', 'Add row commands', 'library', 'old']));
  await flip(false);
  assert.deepEqual(names(), simple);
});
