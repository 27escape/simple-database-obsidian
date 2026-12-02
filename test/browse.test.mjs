import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain, fakeApp, find, findAll, textOf, click } from './load.mjs';

const { SimpleDbPlugin, sdbYamlName, sdbBrowseSource, sdbParseBlock } = load(['SimpleDbPlugin', 'sdbYamlName', 'sdbBrowseSource', 'sdbParseBlock']);
const lib = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');
const settle = () => new Promise((r) => setTimeout(r, 10));

async function setup() {
  const { app, log } = fakeApp({ 'Databases/library.yaml': lib });
  const p = new SimpleDbPlugin(app, { id: 'simple-db' });
  await p.onload();
  app.views = p.views;
  return { app, log, p };
}
const blockOf = (view) => view.children.find((c) => c.rendering);

test('opens a full table', async () => {
  const { p } = await setup();
  const view = await p.openBrowse('library', 'books');
  await blockOf(view).rendering;
  assert.equal(findAll(view.contentEl, 'table.sdb-table').length, 1);
  const books = (await p.registry.get('library')).db.tables.get('books').rows.length;
  assert.equal(findAll(view.contentEl, 'tbody tr').length, books);
  assert.ok(books > 1);
  assert.equal(view.getDisplayText(), 'books (library)');
  assert.equal(view.getViewType(), 'sdb-browse');
  assert.equal(view.getIcon(), 'table');
  assert.ok(view.contentEl.hasClass('sdb-browse'));
});

test('follows changes', async () => {
  const { p } = await setup();
  const view = await p.openBrowse('library', 'books');
  await blockOf(view).rendering;
  await p.save('library', (d) => { d.tables.get('books').rows[0].values.title = 'A New Title'; });
  await settle();
  await blockOf(view).rendering;
  assert.ok(textOf(view.contentEl).includes('A New Title'));
});

test("view switch doesn't write anywhere", async () => {
  const { p, log } = await setup();
  const view = await p.openBrowse('library', 'books');
  await blockOf(view).rendering;
  click(findAll(view.contentEl, 'button.sdb-switch').find((b) => b.getAttr('aria-label') === 'Cards'));
  await settle();
  await blockOf(view).rendering;
  assert.ok(findAll(view.contentEl, '.sdb-card').length > 0);
  assert.equal(log.filter((l) => l.startsWith('process:')).length, 0);
});

test('state round-trips', async () => {
  const { p } = await setup();
  const view = await p.openBrowse('library', 'books');
  assert.deepEqual(plain(view.getState()), { db: 'library', table: 'books' });
});

test('a new view has a title before its state is set', async () => {
  const { app, p } = await setup();
  const view = p.views['sdb-browse']({ app });
  assert.equal(view.getDisplayText(), 'Browse table');
});

test('redrawing unloads the previous block', async () => {
  const { p } = await setup();
  const view = await p.openBrowse('library', 'books');
  const first = blockOf(view);
  await view.setState({ db: 'library', table: 'authors' }, {});
  assert.equal(first.loaded, false);
  assert.equal(view.children.filter((c) => c.loaded).length, 1);
});

test('sdbYamlName', () => {
  assert.equal(sdbYamlName('library'), 'library');
  assert.equal(sdbYamlName('my db'), '"my db"');
  assert.equal(sdbBrowseSource('library', 'books'), 'db: library\nsql: SELECT * FROM books\n');
  for (const name of ['my db', 'yes', '123', 'a: b', '#x', 'null']) {
    const r = sdbParseBlock(sdbBrowseSource(name, 'books'));
    assert.equal(r.ok && r.block.db, name, name);
  }
});

test('missing table shows the error box', async () => {
  const { p } = await setup();
  const view = await p.openBrowse('library', 'nope');
  await blockOf(view).rendering;
  assert.equal(findAll(view.contentEl, '.sdb-error').length, 1);
});
