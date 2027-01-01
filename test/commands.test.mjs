import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain, fakeApp, dispatch, notices } from './load.mjs';

const { SimpleDbPlugin, sdbQueryBlockText, sdbInsertQueryBlock, sdbParseBlock } = load(['SimpleDbPlugin', 'sdbQueryBlockText', 'sdbInsertQueryBlock', 'sdbParseBlock']);
const lib = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8') + 'default_table: books\n';
const films = 'version: 1\ntables:\n  films:\n    fields:\n      id: { type: autoindex }\n    rows: []\n';
const settle = () => new Promise((r) => setTimeout(r, 10));

async function setup(data) {
  const { app } = fakeApp({ 'Databases/library.sdb': lib });
  app.pluginData = { showAdvanced: true, ...data };
  const p = new SimpleDbPlugin(app, { id: 'simple-db' });
  await p.onload();
  app.views = p.views;
  app.modals = [];
  notices.length = 0;
  return { app, p };
}
const cmd = (p, id) => p.commands.find((c) => c.id === id);
const kind = (app, name) => (app.modals || []).filter((m) => m.constructor.name === name);
const picker = (app) => kind(app, 'SdbPickModal')[0];
const choose = (m, label) => {
  m.input.value = label;
  dispatch(m.input, 'input');
  dispatch(m.input, 'keydown', { key: 'Enter' });
};
function fakeEditor(line, ch) {
  const ed = { inserted: [] };
  ed.getCursor = () => ({ line: 0, ch });
  ed.getLine = () => line;
  ed.replaceSelection = (t) => ed.inserted.push(t);
  return ed;
}

test('static command ids', async () => {
  const { p } = await setup();
  assert.deepEqual(plain(p.commands.map((c) => c.id)).sort(), ['add-row-library', 'browse-table', 'download-web-images', 'edit-schema', 'export-table-csv', 'import-csv', 'insert-query-block',
    'new-database', 'open-database-list', 'open-default-database', 'validate-database']);
  assert.ok(p.commands.every((c) => !('hotkeys' in c)));
  assert.equal(cmd(p, 'add-row-library').name, 'Add row to library');
});

test('quick entry follows the folder', async () => {
  const { app, p } = await setup();
  await app.vault.create('Databases/films.sdb', films);
  assert.ok(cmd(p, 'add-row-films'));
  assert.equal(p.commands.filter((c) => c.id === 'add-row-films').length, 1);
  await app.vault.remove('Databases/films.sdb');
  const c = cmd(p, 'add-row-films');
  assert.ok(c);
  assert.equal(c.checkCallback(true), true);
  c.checkCallback(false);
  await settle();
  assert.deepEqual(notices, ['No database named films']);
});

test('hidden quick entry', async () => {
  let { p } = await setup({ hiddenQuickEntry: ['library'] });
  assert.equal(cmd(p, 'add-row-library'), undefined);
  ({ p } = await setup());
  p.settings.hiddenQuickEntry = ['library'];
  assert.equal(cmd(p, 'add-row-library').checkCallback(true), false);
});

test('running a quick entry command opens the form', async () => {
  const { app, p } = await setup();
  cmd(p, 'add-row-library').checkCallback(false);
  await settle();
  assert.equal(kind(app, 'SdbRowFormModal')[0].tableName, 'books');
});

test('ribbon', async () => {
  const { app, p } = await setup({ defaultDatabase: 'library' });
  assert.deepEqual(plain(p.ribbon.map((r) => [r.icon, r.title])), [['database', 'Simple DB']]);
  p.ribbon[0].cb();
  await settle();
  assert.equal(kind(app, 'SdbRowFormModal').length, 0);
  assert.equal(app.workspace.getLeavesOfType('sdb-database')[0].view.file.path, 'Databases/library.sdb');
});

test('block text', () => {
  const t = sdbQueryBlockText('library', { query: 'books_by_year' });
  assert.equal(t, '```sdb\ndb: library\nquery: books_by_year\n```\n');
  const inner = t.replace(/^```sdb\n/, '').replace(/```\n$/, '');
  assert.equal(sdbParseBlock(inner).block.query, 'books_by_year');
  assert.equal(sdbQueryBlockText('my db', { table: 'books' }), '```sdb\ndb: "my db"\nsql: SELECT * FROM books\n```\n');
  assert.equal(sdbParseBlock('db: "my db"\nsql: SELECT * FROM books\n').block.db, 'my db');
});

test('insert on a line with text', () => {
  let ed = fakeEditor('Hello', 5);
  sdbInsertQueryBlock(ed, 'BLOCK');
  assert.deepEqual(ed.inserted, ['\nBLOCK']);
  ed = fakeEditor('', 0);
  sdbInsertQueryBlock(ed, 'BLOCK');
  assert.deepEqual(ed.inserted, ['BLOCK']);
});

test('insert query block command', async () => {
  const { app, p } = await setup();
  const ed = fakeEditor('', 0);
  cmd(p, 'insert-query-block').editorCheckCallback(false, ed);
  choose(picker(app), 'library');
  await settle();
  const m = picker(app);
  assert.deepEqual(plain(m.shown.map((i) => i.label)), ['unread_books', 'books_with_authors', 'by_author', 'authors_without_books', 'All rows of authors', 'All rows of books']);
  assert.match(m.shown[0].detail, /^SELECT title, year, status FROM books/);
  choose(m, 'All rows of books');
  assert.deepEqual(ed.inserted, ['```sdb\ndb: library\nsql: SELECT * FROM books\n```\n']);
});

test('insert query block on an empty database', async () => {
  const { app, p } = await setup();
  await app.vault.create('Databases/empty.sdb', 'version: 1\n\ntables: {}\n');
  cmd(p, 'insert-query-block').editorCheckCallback(false, fakeEditor('', 0));
  choose(picker(app), 'empty');
  await settle();
  assert.deepEqual(notices, ['empty has no tables yet']);
  assert.equal(picker(app), undefined);
});

test('edit schema, browse table and validate commands', async () => {
  const { app, p } = await setup();
  cmd(p, 'edit-schema').checkCallback(false);
  choose(picker(app), 'library');
  await settle();
  assert.equal(kind(app, 'SdbSchemaModal')[0].current, 'books');
  app.modals.length = 0;

  cmd(p, 'browse-table').callback();
  choose(picker(app), 'library');
  await settle();
  // preferDefault is false: the table list opens even though library has a default table
  choose(picker(app), 'authors');
  await settle();
  assert.deepEqual(plain(app.leaves[0].view.getState()), { db: 'library', table: 'authors' });
  app.modals.length = 0;

  cmd(p, 'validate-database').callback();
  choose(picker(app), 'library');
  await settle();
  assert.equal(kind(app, 'SdbValidateModal')[0].dbName, 'library');
});

test("insert query block on a file that can't be read says so", async () => {
  const { app, p } = await setup();
  await app.vault.create('Databases/broken.sdb', 'tables: [\n');
  cmd(p, 'insert-query-block').editorCheckCallback(false, fakeEditor('', 0));
  choose(picker(app), 'broken');
  await settle();
  assert.match(notices[0], /^broken\.sdb can't be read: /);
});

test('advanced commands come and go with the setting, without a reload', async () => {
  const { p } = await setup({ showAdvanced: false });
  const ids = ['edit-schema', 'download-web-images', 'open-default-database', 'add-row-library'];
  const seen = () => ids.map((id) => cmd(p, id).checkCallback(true)).concat(cmd(p, 'insert-query-block').editorCheckCallback(true, fakeEditor('', 0)));
  assert.deepEqual(plain(seen()), [false, false, false, false, false]);
  await p.updateSettings({ showAdvanced: true });
  assert.deepEqual(plain(seen()), [true, true, true, true, true]);
  for (const id of ['new-database', 'open-database-list', 'import-csv', 'export-table-csv', 'validate-database']) assert.ok(cmd(p, id).callback, id);
});

test('the sidebar button opens the database list while advanced features are off', async () => {
  const { app, p } = await setup({ showAdvanced: false, defaultDatabase: 'library' });
  p.ribbon[0].cb();
  await settle();
  assert.ok(picker(app));
  assert.equal(app.leaves.length, 0);
});
