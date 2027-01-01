import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain, fakeApp, find, findAll, textOf, click, notices, TFile } from './load.mjs';

const { SimpleDbPlugin, sdbLoadDatabase, sdbOpeningChoice, sdbOpeningSource, sdbQueryParams, sdbOpenDefault, sdbOpenDatabase } = load(['SimpleDbPlugin', 'sdbLoadDatabase', 'sdbOpeningChoice', 'sdbOpeningSource', 'sdbQueryParams', 'sdbOpenDefault', 'sdbOpenDatabase']);
const golden = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');
const L = (t) => sdbLoadDatabase(t, 'library', 'Databases/library.sdb');
const noQueries = golden.slice(0, golden.indexOf('queries:'));
const choice = (t) => plain(sdbOpeningChoice(L(t)));
const warnings = (t) => plain(L(t).problems.filter((p) => p.kind === 'query').map((p) => p.message));

test('query parameters are listed', () => {
  assert.deepEqual(plain(sdbQueryParams('SELECT a FROM t WHERE a = :who AND b > :min')), ['who', 'min']);
  assert.deepEqual(plain(sdbQueryParams("SELECT a FROM t WHERE a = ':no'")), []);
  assert.deepEqual(plain(sdbQueryParams('SELECT "')), []);
});
test('default_query opens first', () => {
  assert.deepEqual(choice(golden + 'default_query: books_with_authors\n'), { query: 'books_with_authors' });
});
test('else the first saved query without parameters', () => {
  assert.deepEqual(choice(golden), { query: 'unread_books' });
  const paramsFirst = golden.replace('queries:\n', 'queries:\n  mine:\n    sql: SELECT title FROM books WHERE year > :y\n\n');
  assert.deepEqual(choice(paramsFirst), { query: 'unread_books' });
});
test('a broken default_query is a warning and falls through', () => {
  assert.deepEqual(choice(golden + 'default_query: nope\n'), { query: 'unread_books' });
  assert.deepEqual(warnings(golden + 'default_query: nope\n'), ["default_query names a missing query 'nope'"]);
  assert.deepEqual(choice(golden + 'default_query: by_author\n'), { query: 'unread_books' });
  assert.deepEqual(warnings(golden + 'default_query: by_author\n'), ["default_query 'by_author' needs parameters, so it can't open the database"]);
});
test('with no usable query, default_table, then the first table, then nothing', () => {
  assert.deepEqual(choice(noQueries + 'default_table: books\n'), { table: 'books' });
  assert.deepEqual(choice(noQueries), { table: 'authors' });
  assert.deepEqual(choice(noQueries + 'default_table: gone\n'), { table: 'authors' });
  assert.deepEqual(choice('version: 1\ntables: {}\n'), { empty: true });
});
test('the block source for a choice', () => {
  assert.equal(sdbOpeningSource('library', { query: 'unread_books' }), 'db: library\nquery: unread_books\n');
  assert.equal(sdbOpeningSource('my lib', { table: 'books' }), 'db: "my lib"\nsql: SELECT * FROM books\n');
});

async function setup(files, settings = {}) {
  const { app } = fakeApp({ 'Note.md': 'x', ...files });
  app.pluginData = settings;
  const p = new SimpleDbPlugin(app, { id: 'simple-db' });
  await p.onload();
  app.views = p.views;
  app.modals = [];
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

test('.sdb files open in the database view', async () => {
  const { app, p } = await setup({ 'Databases/library.sdb': golden + 'default_query: books_with_authors\n' });
  assert.equal(app.extensionViews.sdb, 'sdb-database');
  const view = await openFile(app, 'Databases/library.sdb');
  assert.equal(view.getViewType(), 'sdb-database');
  assert.equal(view.getIcon(), 'database');
  assert.equal(view.canAcceptExtension('sdb'), true);
  assert.equal(view.canAcceptExtension('yaml'), false);
  assert.equal(view.getDisplayText(), 'books_with_authors (library)');
  assert.equal(findAll(view.contentEl, 'table.sdb-table').length, 1);
  assert.equal(findAll(view.contentEl, 'tbody tr').length, (await p.registry.get('library')).db.tables.get('books').rows.length);
});
test('a table shows when there is no usable query', async () => {
  const { app } = await setup({ 'Databases/library.sdb': noQueries + 'default_table: books\n' });
  const view = await openFile(app, 'Databases/library.sdb');
  assert.equal(view.getDisplayText(), 'books (library)');
  assert.ok(findAll(view.contentEl, 'tbody tr').length > 0);
});
test('a .sdb file outside the database folder is not read', async () => {
  const { app } = await setup({ 'Other/library.sdb': golden });
  const view = await openFile(app, 'Other/library.sdb');
  assert.equal(textOf(find(view.contentEl, '.sdb-database-message')), "library.sdb is outside the database folder (Databases/), so Simple DB doesn't read it");
  assert.equal(findAll(view.contentEl, 'table').length, 0);
  assert.equal(blockOf(view), undefined);
});
test('a database with no tables offers Edit schema', async () => {
  const { app, p } = await setup({ 'Databases/empty.sdb': 'version: 1\ntables: {}\n' });
  const view = await openFile(app, 'Databases/empty.sdb');
  assert.equal(textOf(find(view.contentEl, '.sdb-database-message')), 'empty has no tables yet');
  const opened = [];
  p.openSchema = (db, t) => opened.push([db, t]);
  click(find(view.contentEl, 'button.sdb-database-schema'));
  assert.deepEqual(opened, [['empty', undefined]]);
});
test('a file that cannot be read shows its error, not "no tables"', async () => {
  const { app } = await setup({ 'Databases/broken.sdb': 'tables: [\n' });
  const view = await openFile(app, 'Databases/broken.sdb');
  assert.match(textOf(view.contentEl), /broken\.sdb can't be read: line \d+/);
  assert.doesNotMatch(textOf(view.contentEl), /no tables/);
});
test('closing the tab unloads the block', async () => {
  const { app } = await setup({ 'Databases/library.sdb': golden });
  const view = await openFile(app, 'Databases/library.sdb');
  const block = blockOf(view);
  app.leaves[0].detach();
  assert.equal(block.loaded, false);
});
test('a renamed file redraws under its new name', async () => {
  const { app } = await setup({ 'Databases/library.sdb': golden });
  const view = await openFile(app, 'Databases/library.sdb');
  await app.vault.rename('Databases/library.sdb', 'Databases/books.sdb');
  view.file = new TFile('Databases/books.sdb');
  await view.onRename(view.file);
  assert.equal(view.getDisplayText(), 'unread_books (books)');
  assert.match(blockOf(view).source, /^db: books\n/);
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
