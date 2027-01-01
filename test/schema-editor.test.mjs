import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain, fakeApp, fakeDocument, find, findAll, textOf, click, dispatch, notices } from './load.mjs';

const { SimpleDbPlugin } = load(['SimpleDbPlugin']);
const lib = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');
const P = 'Databases/library.sdb';
const start = async () => { const { app } = fakeApp({ [P]: lib }); app.modals = []; const p = new SimpleDbPlugin(app, { id: 'simple-db' }); await p.onload(); return { app, p }; };
const open = async (p, table = 'books') => { const m = p.openSchema('library', table); await m.ready; return m; };
const field = (m, name) => findAll(m.contentEl, '.sdb-schema-field').find((f) => f.getAttr('data-field') === name);
const btn = (el, text) => findAll(el, 'button').find((b) => textOf(b) === text || b.getAttr('aria-label') === text);
test('shows tables and fields, with the meter and the key', async () => {
  const { p } = await start();
  const m = await open(p);
  assert.equal(textOf(m.titleEl), 'Schema of library.sdb');
  assert.deepEqual(findAll(m.contentEl, '.sdb-schema-tab').map(textOf), ['authors', 'books']);
  assert.equal(textOf(find(m.contentEl, '.sdb-field-meter')), '8 of 15 fields');
  assert.equal(textOf(find(field(m, 'id'), '.sdb-schema-type')), 'autoindex · key');
  assert.equal(btn(field(m, 'id'), 'Remove'), undefined);
  assert.equal(btn(m.contentEl, 'Apply').disabled, true);
});
test('stage a removal and a move; the report shows; unstage; apply', async () => {
  const { app, p } = await start();
  const m = await open(p);
  click(btn(field(m, 'rating'), 'Remove'));
  click(btn(field(m, 'genre'), 'Move up'));
  assert.deepEqual(findAll(m.contentEl, '.sdb-staged-op').map((o) => textOf(o).replace(/×$/, '').trim()), ['Remove field books.rating', 'Reorder fields of books']);
  assert.ok(findAll(m.contentEl, '.sdb-impact-item').map(textOf).includes('books.rating: 2 rows lose their value'));
  assert.equal(field(m, 'rating'), undefined);
  click(find(findAll(m.contentEl, '.sdb-staged-op')[1], 'button.sdb-unstage'));
  assert.equal(findAll(m.contentEl, '.sdb-staged-op').length, 1);
  click(btn(m.contentEl, 'Apply'));
  await m.saving;
  assert.doesNotMatch(app.vault.text(P), /rating:/);
  assert.equal(app.modals.includes(m), false);
  assert.ok(notices.includes('Schema saved'));
});
test('a read-only database is not edited here', async () => {
  const { app } = fakeApp({ [P]: lib.replace('on_delete: restrict', 'on_delete: cascade') });
  app.modals = [];
  const p = new SimpleDbPlugin(app, { id: 'simple-db' });
  await p.onload();
  const m = await open(p);
  assert.match(textOf(m.contentEl), /library\.sdb has problems, so its schema can't be changed here/);
});
test('a schema save re-renders a block showing the database', async () => {
  const { app, p } = await start();
  const el = fakeDocument.createElement('div');
  let block;
  p.processors.sdb('db: library\nsql: SELECT * FROM books\n', el, { sourcePath: 'n.md', getSectionInfo: () => null, addChild: (c) => { block = c; c.load(); } });
  await block.rendering;
  const m = await open(p);
  click(btn(field(m, 'rating'), 'Remove'));
  click(btn(m.contentEl, 'Apply'));
  await m.saving;
  await block.rendering;
  assert.equal(findAll(el, 'th').map(textOf).includes('rating'), false);
});

const fe = (m) => find(m.contentEl, '.sdb-field-editor');
const setKey = (el, key, value) => { const i = findAll(el, 'input').concat(findAll(el, 'select')).find((x) => x.getAttr('data-key') === key); if (i.getAttr('type') === 'checkbox') i.checked = value; else i.value = value; dispatch(i, 'change'); dispatch(i, 'input'); };
test('add a choice field', async () => {
  const { app, p } = await start();
  const m = await open(p);
  click(btn(m.contentEl, 'Add field'));
  setKey(fe(m), 'name', 'format');
  setKey(fe(m), 'type', 'choice');
  setKey(fe(m), 'options', 'paperback, hardback ,ebook');
  setKey(fe(m), 'default', 'paperback');
  click(btn(fe(m), 'Stage change'));
  assert.deepEqual(findAll(m.contentEl, '.sdb-staged-op').map((o) => textOf(o).replace(/×$/, '').trim()), ['Add field books.format (choice)']);
  click(btn(m.contentEl, 'Apply'));
  await m.saving;
  assert.match(app.vault.text(P), /      format:\n        type: choice\n        options: \[paperback, hardback, ebook\]\n        default: paperback\n/);
  assert.match(app.vault.text(P), /owned: true, rating: 4\.5, format: paperback \}/);
});
test('rename and retype in one edit; a bad name stages nothing', async () => {
  const { p } = await start();
  const m = await open(p);
  click(btn(field(m, 'year'), 'Edit'));
  setKey(fe(m), 'name', '9year');
  click(btn(fe(m), 'Stage change'));
  assert.match(textOf(fe(m)), /'9year' isn't a valid name/);
  setKey(fe(m), 'name', 'published');
  setKey(fe(m), 'type', 'text');
  click(btn(fe(m), 'Stage change'));
  assert.deepEqual(findAll(m.contentEl, '.sdb-staged-op').map((o) => textOf(o).replace(/×$/, '').trim()), ['Rename field books.year to published', 'Change books.published to text']);
  assert.ok(find(m.contentEl, 'label.sdb-update-queries'));
});
test('a ref field: table and display', async () => {
  const { app, p } = await start();
  const m = await open(p, 'authors');
  click(btn(m.contentEl, 'Add field'));
  setKey(fe(m), 'name', 'favourite');
  setKey(fe(m), 'type', 'ref');
  setKey(fe(m), 'table', 'books');
  setKey(fe(m), 'display', 'title');
  click(btn(fe(m), 'Stage change'));
  click(btn(m.contentEl, 'Apply'));
  await m.saving;
  assert.match(app.vault.text(P), /      favourite:\n        type: ref\n        table: books\n        display: title\n/);
});

test('new table with a text key; rename a table; remove a table', async () => {
  const { app, p } = await start();
  const m = await open(p);
  click(btn(m.contentEl, 'New table'));
  const te = find(m.contentEl, '.sdb-table-editor');
  setKey(te, 'name', 'shops');
  setKey(te, 'key_type', 'text');
  setKey(te, 'key_name', 'code');
  click(btn(te, 'Stage change'));
  assert.equal(textOf(find(m.contentEl, '.sdb-schema-tab.is-active')), 'shops');
  click(btn(m.contentEl, 'Apply'));
  await m.saving;
  assert.match(app.vault.text(P), /  shops:\n    primary_key: code\n    fields:\n      code:\n        type: text\n        required: true\n        unique: true\n    rows: \[\]/);
  const m2 = await open(p, 'shops');
  click(btn(m2.contentEl, 'Remove table'));
  click(btn(m2.contentEl, 'Apply'));
  await m2.saving;
  assert.doesNotMatch(app.vault.text(P), /shops/);
});
test('renaming a table lists notes whose blocks will break', async () => {
  const { app } = fakeApp({ [P]: lib, 'Notes/a.md': '```sdb\ndb: library\nsql: SELECT name FROM authors\n```\n', 'Notes/b.md': '```sdb\ndb: library\nsql: SELECT title FROM books\n```\n' });
  app.modals = [];
  const p = new SimpleDbPlugin(app, { id: 'simple-db' });
  await p.onload();
  const m = await open(p, 'authors');
  click(btn(m.contentEl, 'Rename table'));
  const box = find(m.contentEl, 'input.sdb-rename-table');
  box.value = 'writers';
  click(btn(m.contentEl, 'Stage rename'));
  await m.scanning;
  const texts = findAll(m.contentEl, '.sdb-impact-item').map(textOf);
  assert.ok(texts.includes("Notes/a.md has an sdb block that uses authors, which won't work after this change"));
  assert.equal(texts.some((t) => t.startsWith('Notes/b.md')), false);
});

test('Edit schema from a block', async () => {
  const { app, p } = await start();
  const el = fakeDocument.createElement('div');
  let block;
  p.processors.sdb('db: library\nsql: SELECT title FROM books\n', el, { sourcePath: 'n.md', getSectionInfo: () => null, addChild: (c) => { block = c; c.load(); } });
  await block.rendering;
  click(find(el, 'button.sdb-edit-schema'));
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(textOf(app.modals[app.modals.length - 1].titleEl), 'Schema of library.sdb');
});
test('New database creates the file and refuses a taken or bad name', async () => {
  const { app, p } = await start();
  const C = load(['sdbCreateDatabase']).sdbCreateDatabase;
  assert.deepEqual(plain(await C(p, 'recipes', 'version: 1\n\ntables: {}\n')), { ok: true, path: 'Databases/recipes.sdb' });
  assert.equal(app.vault.text('Databases/recipes.sdb'), 'version: 1\n\ntables: {}\n');
  assert.deepEqual(plain(p.registry.list().map((d) => d.name)), ['library', 'recipes']);
  assert.equal((await C(p, 'library')).message, 'There is already a database called library');
  assert.equal((await C(p, 'my db')).message, "'my db' isn't a valid name: use letters, digits and _, starting with a letter");
  assert.ok(p.commands.some((c) => c.id === 'new-database' && c.name === 'New database'));
});
