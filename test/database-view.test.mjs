import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain, fakeApp, find, findAll, textOf, click, dispatch, notices, menus, Platform, TFile } from './load.mjs';

const { SimpleDbPlugin, sdbLoadDatabase, sdbOpeningChoice, sdbQueryParams, sdbOpenDefault, sdbOpenDatabase, SDB_DRAFT } = load(['SimpleDbPlugin', 'sdbLoadDatabase', 'sdbOpeningChoice', 'sdbQueryParams', 'sdbOpenDefault', 'sdbOpenDatabase', 'SDB_DRAFT']);
const golden = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');
const L = (t) => sdbLoadDatabase(t, 'library', 'Databases/library.sdb');
const noQueries = golden.slice(0, golden.indexOf('queries:'));
const choice = (t, advanced) => plain(sdbOpeningChoice(L(t), advanced));
const warnings = (t) => plain(L(t).problems.filter((p) => p.kind === 'query').map((p) => p.message));

test('query parameters are listed', () => {
  assert.deepEqual(plain(sdbQueryParams('SELECT a FROM t WHERE a = :who AND b > :min')), ['who', 'min']);
  assert.deepEqual(plain(sdbQueryParams("SELECT a FROM t WHERE a = ':no'")), []);
  assert.deepEqual(plain(sdbQueryParams('SELECT "')), []);
});
test('what a database opens on', () => {
  const dq = golden + 'default_query: books_with_authors\n';
  assert.deepEqual(choice(dq, true), { query: 'books_with_authors' });
  assert.deepEqual(choice(dq + 'default_table: books\n', false), { table: 'books' });
  assert.deepEqual(choice(golden, true), { table: 'authors' }, 'never the first saved query');
  assert.deepEqual(choice(noQueries + 'default_table: books\n', true), { table: 'books' });
  assert.deepEqual(choice(noQueries + 'default_table: gone\n', false), { table: 'authors' });
  assert.deepEqual(choice('version: 1\ntables: {}\n', false), { empty: true });
});
test('a broken default_query is a warning and opens the table', () => {
  assert.deepEqual(choice(golden + 'default_query: nope\n', true), { table: 'authors' });
  assert.deepEqual(warnings(golden + 'default_query: nope\n'), ["default_query names a missing query 'nope'"]);
  assert.deepEqual(choice(golden + 'default_query: by_author\n', true), { table: 'authors' });
  assert.deepEqual(warnings(golden + 'default_query: by_author\n'), ["default_query 'by_author' needs parameters, so it can't open the database"]);
});

async function setup(files, settings = {}) {
  const { app } = fakeApp({ 'Note.md': 'x', ...files });
  app.pluginData = settings;
  const p = new SimpleDbPlugin(app, { id: 'simple-db' });
  await p.onload();
  app.views = p.views;
  app.modals = [];
  notices.length = 0;
  return { app, p };
}
const blockOf = (view) => view.children.find((c) => c.rendering);
async function openFile(app, path) {
  const leaf = app.workspace.getLeaf('tab');
  await leaf.openFile(new TFile(path));
  const b = blockOf(leaf.view);
  if (b) await b.rendering;
  return leaf.view;
}

const wait = (ms = 10) => new Promise((r) => setTimeout(r, ms));
const books = noQueries + 'default_table: books\n';
const rowsIn = (view) => findAll(view.contentEl, 'tr.sdb-grid-row').length;
const mode = (view, label) => findAll(view.contentEl, 'button.sdb-switch').find((b) => b.getAttr('aria-label') === label);
const more = (view) => {
  click(find(view.contentEl, 'button.sdb-more'));
  return menus[menus.length - 1].items;
};

test('.sdb files open on the grid, under the table\u2019s name', async () => {
  const { app, p } = await setup({ 'Databases/library.sdb': books });
  assert.equal(app.extensionViews.sdb, 'sdb-database');
  const view = await openFile(app, 'Databases/library.sdb');
  assert.equal(view.getViewType(), 'sdb-database');
  assert.equal(view.getIcon(), 'database');
  assert.equal(view.canAcceptExtension('sdb'), true);
  assert.equal(view.canAcceptExtension('yaml'), false);
  const table = (await p.registry.get('library')).db.tables.get('books');
  assert.equal(view.getDisplayText(), table.label || 'books');
  assert.equal(rowsIn(view), table.rows.length);
});
test('with advanced features on, default_query opens, with a way to all rows', async () => {
  const text = golden + 'default_query: books_with_authors\n';
  const { app } = await setup({ 'Databases/library.sdb': text }, { showAdvanced: true });
  const view = await openFile(app, 'Databases/library.sdb');
  assert.equal(view.getDisplayText(), 'books_with_authors (library)');
  assert.equal(findAll(view.contentEl, 'table.sdb-table').length, 1);
  click(find(view.contentEl, 'button.sdb-all-rows'));
  await wait();
  assert.ok(rowsIn(view) > 0);
  const off = await setup({ 'Databases/library.sdb': text });
  assert.ok(rowsIn(await openFile(off.app, 'Databases/library.sdb')) > 0);
});
test('grid, list and cards share the search', async () => {
  const { app } = await setup({ 'Databases/library.sdb': books });
  const view = await openFile(app, 'Databases/library.sdb');
  const box = find(view.contentEl, 'input.sdb-search');
  box.value = 'dispossessed';
  dispatch(box, 'input');
  await wait(150);
  assert.equal(rowsIn(view), 1);
  view.grid.setSort('title', true);
  click(mode(view, 'List'));
  await wait();
  assert.equal(find(view.contentEl, 'input.sdb-search').value, 'dispossessed');
  assert.equal(findAll(view.contentEl, '.sdb-list-item').length, 1);
  assert.deepEqual(plain(view.sort), { field: 'title', desc: true });
  await view.setSearch('');
  const titles = findAll(view.contentEl, '.sdb-list-title').map(textOf);
  assert.deepEqual(titles, titles.slice().sort().reverse());
  assert.ok(titles.length > 1);
  click(mode(view, 'Cards'));
  await wait();
  assert.equal(findAll(view.contentEl, '.sdb-card').length, titles.length);
  assert.equal(mode(view, 'Cards').getAttr('aria-pressed'), 'true');
  await view.setSearch('zzz');
  assert.equal(textOf(find(view.contentEl, '.sdb-database-message')), 'No rows match the search');
  click(mode(view, 'Grid'));
  await wait();
  assert.equal(rowsIn(view), 0);
});
test('a phone opens the list, with a + button for the form', async () => {
  Platform.isPhone = true;
  try {
    const { app, p } = await setup({ 'Databases/library.sdb': books });
    const view = await openFile(app, 'Databases/library.sdb');
    assert.ok(findAll(view.contentEl, '.sdb-list-item').length > 1);
    click(find(view.contentEl, 'button.sdb-add'));
    assert.equal(app.modals[0].pk, null);
    await p.save('library', (d) => { d.tables.get('books').rows[0].values.title = 'Changed'; });
    await wait();
    assert.match(textOf(view.contentEl), /Changed/);
    click(mode(view, 'Grid'));
    await wait();
    assert.ok(rowsIn(view) > 1);
  } finally {
    Platform.isPhone = false;
  }
});
test('several tables have a chooser, and changing saves what was typed', async () => {
  for (const showAdvanced of [false, true]) {
    const { app } = await setup({ 'Databases/library.sdb': books }, { showAdvanced });
    const view = await openFile(app, 'Databases/library.sdb');
    const choose = find(view.contentEl, 'select.sdb-table-choice');
    assert.equal(choose.value, 'books');
    view.grid.edit(1, 'title');
    find(view.contentEl, 'td.is-editing input').value = 'Typed';
    choose.value = 'authors';
    dispatch(choose, 'change');
    await wait(20);
    assert.match(app.vault.text('Databases/library.sdb'), /title: Typed/);
    assert.equal(find(view.contentEl, 'select.sdb-table-choice').value, 'authors');
    assert.match(textOf(view.contentEl), /Rooney/);
  }
  const { app } = await setup({ 'Databases/one.sdb': 'version: 1\ntables:\n  only:\n    fields:\n      id: { type: autoindex }\n      a: { type: text }\n    rows: []\n' });
  assert.equal(find((await openFile(app, 'Databases/one.sdb')).contentEl, 'select.sdb-table-choice'), null);
});
test('the menu', async () => {
  const { app, p } = await setup({ 'Databases/library.sdb': books });
  const view = await openFile(app, 'Databases/library.sdb');
  assert.deepEqual(more(view).map((i) => i.title), ['Import CSV', 'Export CSV']);
  await more(view)[1].click();
  await wait();
  assert.ok(app.vault.text('Databases/library-books.csv'));
  await more(view)[0].click();
  assert.equal(textOf(app.modals[0].titleEl), 'Import a CSV file');
  app.modals[0].run('primary', app.modals[0].shown[0]);
  await wait();
  assert.equal(app.modals[0].opts.tableName, 'books');
  await p.updateSettings({ showAdvanced: true });
  await wait();
  assert.deepEqual(more(view).map((i) => i.title), ['Import CSV', 'Export CSV', 'Edit schema']);
});
test('Undo delete is in the menu after a delete', async () => {
  const { app, p } = await setup({ 'Databases/library.sdb': books });
  const view = await openFile(app, 'Databases/library.sdb');
  await p.deleteRow('library', 'books', 5);
  await wait();
  const item = more(view).find((i) => i.title === 'Undo delete: Normal People');
  await item.click();
  await wait();
  assert.match(textOf(view.contentEl), /Normal People/);
  assert.deepEqual(more(view).map((i) => i.title), ['Import CSV', 'Export CSV']);
});
test('a half-filled new row survives the list, a label changed elsewhere, and a redraw', async () => {
  const { app, p } = await setup({ 'Databases/library.sdb': books });
  const view = await openFile(app, 'Databases/library.sdb');
  const { grid } = view;
  grid.edit(SDB_DRAFT, 'year');
  find(view.contentEl, 'td.is-editing input').value = '1999';
  const editor = grid.editor;
  await p.save('library', (d) => { d.tables.get('authors').label = 'Writers'; });
  await wait();
  assert.equal(view.grid, grid);
  assert.equal(grid.editor, editor, 'the editor in use stays');
  assert.match(textOf(find(view.contentEl, 'select.sdb-table-choice')), /Writers/);
  click(mode(view, 'List'));
  await wait();
  assert.match(notices[0], /^Something in the grid isn't saved yet/);
  assert.ok(findAll(view.contentEl, '.sdb-list-item').length > 1);
  click(mode(view, 'Grid'));
  await wait();
  assert.equal(findAll(view.contentEl, '.sdb-list-item').length, 0);
  assert.match(textOf(find(view.contentEl, 'tr.sdb-grid-new')), /1999/);
  grid.setSort('title', true);
  await p.save('library', (d) => { d.tables.get('authors').label = 'People'; });
  await wait();
  assert.deepEqual(plain(grid.model.sort), { field: 'title', desc: true });
});
test('a read-only file says why, and shows its rows', async () => {
  const { app } = await setup({ 'Databases/library.sdb': books.replace('on_delete: restrict', 'on_delete: cascade') });
  const view = await openFile(app, 'Databases/library.sdb');
  assert.match(textOf(find(view.contentEl, '.sdb-banner')), /has problems, so it can't be changed/);
  assert.ok(rowsIn(view) > 0);
  assert.deepEqual(more(view).map((i) => i.title), ['Export CSV']);
});
test('a file mended or broken elsewhere is drawn again', async () => {
  const { app } = await setup({ 'Databases/library.sdb': books });
  const view = await openFile(app, 'Databases/library.sdb');
  const put = async (t) => {
    app.vault.set('Databases/library.sdb', t);
    await app.vault.trigger('modify', new TFile('Databases/library.sdb'));
    await wait(20);
  };
  await put('tables: [\n');
  assert.match(textOf(view.contentEl), /library\.sdb can't be read: line \d+/);
  await put(books);
  assert.ok(rowsIn(view) > 0);
});
test('a .sdb file outside the database folder is not read', async () => {
  const { app } = await setup({ 'Other/library.sdb': golden });
  const view = await openFile(app, 'Other/library.sdb');
  assert.equal(textOf(find(view.contentEl, '.sdb-database-message')), "library.sdb is outside the database folder (Databases/), so Simple DB doesn't read it");
  assert.equal(findAll(view.contentEl, 'table').length, 0);
  assert.equal(blockOf(view), undefined);
});
test('a database with no columns offers to add one', async () => {
  const { app } = await setup({ 'Databases/empty.sdb': 'version: 1\ntables: {}\n' });
  const view = await openFile(app, 'Databases/empty.sdb');
  assert.equal(textOf(find(view.contentEl, '.sdb-database-message')), 'This database has no columns yet');
  click(find(view.contentEl, 'button.sdb-database-start'));
  const m = app.modals[0];
  await m.ready;
  m.name.value = 'Title';
  await m.submit();
  await wait(20);
  const text = app.vault.text('Databases/empty.sdb');
  assert.match(text, /tables:\n {2}empty:\n/);
  assert.match(text, /type: autoindex\n {6}title:\n {8}type: text\n {8}label: Title/);
  assert.deepEqual(findAll(view.contentEl, 'button.sdb-grid-heading').map(textOf), ['Title']);
});
test('a file that cannot be read shows its error, not "no tables"', async () => {
  const { app } = await setup({ 'Databases/broken.sdb': 'tables: [\n' });
  const view = await openFile(app, 'Databases/broken.sdb');
  assert.match(textOf(view.contentEl), /broken\.sdb can't be read: line \d+/);
  assert.doesNotMatch(textOf(view.contentEl), /no tables/);
});
test('closing the tab unloads the grid', async () => {
  const { app } = await setup({ 'Databases/library.sdb': golden });
  const view = await openFile(app, 'Databases/library.sdb');
  const { grid } = view;
  app.leaves[0].detach();
  assert.equal(grid.loaded, false);
});
test('a renamed file keeps what was being typed', async () => {
  const { app } = await setup({ 'Databases/library.sdb': books });
  const view = await openFile(app, 'Databases/library.sdb');
  view.grid.edit(1, 'title');
  find(view.contentEl, 'td.is-editing input').value = 'Typed';
  view.file = new TFile('Databases/shelf.sdb'); // Obsidian changes the open file's path before it says so
  await app.vault.rename('Databases/library.sdb', 'Databases/shelf.sdb');
  await view.onRename(view.file);
  await wait(20);
  assert.equal(find(view.contentEl, 'td.is-editing input').value, 'Typed');
  await view.flush();
  assert.match(app.vault.text('Databases/shelf.sdb'), /title: Typed/);
  assert.equal(view.dbName, 'shelf');
  assert.ok(rowsIn(view) > 0);
  assert.equal(notices.length, 0);
});
test('the sidebar button opens the default database in one tab', async () => {
  const { app, p } = await setup({ 'Databases/library.sdb': golden }, { defaultDatabase: 'library', showAdvanced: true });
  assert.equal(p.ribbon[0].title, 'Simple DB');
  await p.ribbon[0].cb();
  await sdbOpenDefault(p);
  const leaves = app.workspace.getLeavesOfType('sdb-database');
  assert.equal(leaves.length, 1);
  assert.equal(leaves[0].view.file.path, 'Databases/library.sdb');
  assert.equal(app.revealed.length, 1);
  assert.equal(app.modals.length, 0);
});
test("the note's simpledb property picks the database", async () => {
  const { app, p } = await setup({ 'Databases/library.sdb': golden, 'Databases/contacts.sdb': noQueries }, { defaultDatabase: 'library' });
  app.activeFile = new TFile('Note.md');
  app.frontmatter['Note.md'] = { simpledb: 'contacts' };
  await sdbOpenDefault(p);
  assert.equal(app.workspace.getLeavesOfType('sdb-database')[0].view.file.path, 'Databases/contacts.sdb');
});
test('a duplicate name gives a notice and opens nothing', async () => {
  const { app, p } = await setup({ 'Databases/library.sdb': golden, 'Databases/B/library.sdb': golden });
  notices.length = 0;
  assert.equal(await sdbOpenDatabase(p, 'library'), null);
  assert.match(notices[0], /^Two files are named library/);
  assert.equal(app.leaves.length, 0);
});
