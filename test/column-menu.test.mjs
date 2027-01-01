// Changing columns from their headings (SPEC §14.4).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, fakeApp, find, findAll, textOf, click, notices, menus, TFile } from './load.mjs';

const C = load(['SimpleDbPlugin', 'sdbRunQuery', 'sdbInsertRow']);
const P = 'Databases/books.sdb';
const text = `version: 1

tables:
  books:
    label: Books
    next_id: 4
    fields:
      id:
        type: autoindex
      title:
        type: text
        label: Title
        max_length: 50
      genre:
        type: tags
        label: Genre
      pages:
        type: text
        label: Pages
      friend:
        type: ref
        label: Friend
        table: people
        display: name
    rows:
      - { id: 1, title: Emma, genre: [Novel], pages: "300", friend: 1 }
      - { id: 2, title: Dune, genre: [Sci-fi], pages: lots }
      - { id: 3, title: Iliad, genre: [Poem], pages: many }

  people:
    primary_key: name
    fields:
      name:
        type: text
        label: Name
        required: true
        unique: true
    rows: []

queries:
  by_genre:
    sql: SELECT title FROM books WHERE genre CONTAINS 'Novel'
`.replace("        table: people\n        display: name\n", "        table: books\n        display: title\n");
const wait = (ms = 20) => new Promise((r) => setTimeout(r, ms));

async function start({ file = text, notes = {}, settings = {}, table } = {}) {
  const { app } = fakeApp({ [P]: file, ...notes });
  app.pluginData = settings;
  const p = new C.SimpleDbPlugin(app, { id: 'simple-db' });
  await p.onload();
  app.views = p.views;
  app.modals = [];
  notices.length = 0;
  const leaf = app.workspace.getLeaf('tab');
  await leaf.openFile(new TFile(P));
  const { view } = leaf;
  if (table) await view.chooseTable(table);
  const heading = (label) => findAll(view.contentEl, 'button.sdb-grid-heading').find((b) => textOf(b).startsWith(label));
  const menu = (label) => { click(heading(label)); return menus[menus.length - 1].items; };
  const pick = async (label, item) => {
    await menu(label).find((i) => i.title === item).click();
    await wait();
    const m = app.modals[app.modals.length - 1];
    if (m && m.ready) await m.ready;
    return m;
  };
  const press = async (m, name) => { click(findAll(m.contentEl, 'button').find((b) => textOf(b) === name)); await wait(); };
  const field = async (name) => (await p.registry.get('books')).db.tables.get('books').fields.find((f) => f.name === name);
  const headings = () => findAll(view.contentEl, 'button.sdb-grid-heading').map(textOf);
  return { app, p, view, menu, pick, press, field, headings };
}
const set = async (m, type) => { m.type.value = type; await m.look(); };

test('the menu', async () => {
  const g = await start();
  assert.deepEqual(g.menu('Title').map((i) => i.title), ['Rename', 'What it holds', 'Sort A to Z', 'Sort Z to A', 'Delete column']);
  g.menu('Title')[3].click();
  assert.equal(g.headings()[0], 'Title ▼');
  assert.ok(g.menu('Title').some((i) => i.title === 'Clear sort'));
  const key = await start({ table: 'people' });
  assert.deepEqual(key.menu('Name').map((i) => i.title), ['Rename', 'Sort A to Z', 'Sort Z to A']);
  const ro = await start({ file: text.replace('display: title', 'on_delete: cascade') });
  assert.deepEqual(ro.menu('Title').map((i) => i.title), ['Sort A to Z', 'Sort Z to A']);
});
test('Rename changes the label and nothing else', async () => {
  const g = await start();
  const m = await g.pick('Title', 'Rename');
  const input = find(m.contentEl, 'input.sdb-input');
  assert.equal(input.value, 'Title');
  input.value = ' pages ';
  await g.press(m, 'Rename');
  assert.equal(textOf(find(m.contentEl, '.sdb-field-error')), 'There is already a column called Pages');
  input.value = ' Name of book ';
  await g.press(m, 'Rename');
  assert.equal(g.app.modals.length, 0);
  assert.equal(g.headings()[0], 'Name of book');
  assert.equal(g.app.vault.text(P), text.replace('label: Title', 'label: Name of book'));
});
test('What it holds', async () => {
  const g = await start();
  const m = await g.pick('Pages', 'What it holds');
  assert.equal(textOf(m.titleEl), 'What Pages holds');
  assert.deepEqual(findAll(m.type, 'option').map(textOf), ['Text', 'Number', 'Yes or no', 'Date', 'Pick one', 'Tags', 'Image', 'Link to a note']);
  await set(m, 'number');
  assert.equal(textOf(m.impactEl), "2 values don't fit Number and will be kept as they are, marked as wrong.");
  assert.equal((await g.field('pages')).type, 'text');
  await g.press(m, 'Change');
  assert.equal((await g.field('pages')).type, 'number');
  assert.equal(g.app.modals.length, 0);
});
test('Pick one starts from the values there are', async () => {
  const g = await start();
  const m = await g.pick('Pages', 'What it holds');
  await set(m, 'choice');
  assert.equal(m.choices.input.value, '300\nlots\nmany');
  assert.equal(textOf(m.impactEl), '');
  m.choices.input.value = '';
  await m.look();
  await g.press(m, 'Change');
  assert.equal(textOf(m.errorEl), 'Give at least one choice');
  m.choices.input.value = 'lots\n\nmany \nlots\n300';
  await g.press(m, 'Change');
  assert.deepEqual(plain((await g.field('pages')).options), { options: ['lots', 'many', '300'] });
});
test('a saved query that would stop working is named', async () => {
  const g = await start();
  const m = await g.pick('Genre', 'What it holds');
  await set(m, 'number');
  assert.match(textOf(m.impactEl), /A saved query will stop working: by_genre\./);
});
test('a link to another table is named, not offered', async () => {
  const g = await start();
  const m = await g.pick('Friend', 'What it holds');
  assert.match(textOf(m.contentEl), /^Link to another table\. To change it, turn on Show advanced features/);
});
test('the database changing meanwhile is shown, not applied', async () => {
  const g = await start();
  const m = await g.pick('Pages', 'What it holds');
  await set(m, 'number');
  await g.p.save('books', (d) => { C.sdbInsertRow(d, 'books', { title: 'X', pages: 'few' }); });
  await g.press(m, 'Change');
  assert.equal((await g.field('pages')).type, 'text');
  assert.match(textOf(m.impactEl), /^3 values don't fit/);
  await g.press(m, 'Change');
  assert.equal((await g.field('pages')).type, 'number');
});
test('Delete says what goes with it', async () => {
  const notes = { 'Shelf.md': '```sdb\ndb: books\nsql: SELECT title FROM books WHERE books.genre IS NULL\n```\n', 'Other.md': '```sdb\ndb: books\nsql: SELECT title FROM books\n```\n' };
  const g = await start({ notes });
  let m = await g.pick('Genre', 'Delete column');
  assert.equal(textOf(m.titleEl), 'Delete Genre?');
  assert.deepEqual(findAll(m.contentEl, 'p').map(textOf), ['3 rows have something in it, and it will be gone for good.',
    'A saved query uses it and will stop working: by_genre.', 'A note uses it and will show an error until you change it: Shelf.']);
  await g.p.save('books', (d) => { delete d.tables.get('books').rows[0].values.genre; });
  await g.press(m, 'Delete');
  assert.ok(await g.field('genre'));
  m = g.app.modals[0];
  assert.match(textOf(m.contentEl), /check again.*2 rows have something/);
  await g.press(m, 'Delete');
  assert.equal(await g.field('genre'), undefined);
  assert.deepEqual(g.headings(), ['Title', 'Pages', 'Friend']);
  m = await g.pick('Title', 'Delete column');
  assert.match(textOf(m.contentEl), /Books shows it in Friend, which will show row numbers instead/);
});
test('+ adds a column at the end and goes to it', async () => {
  const g = await start();
  const add = async () => {
    click(find(g.view.contentEl, 'button.sdb-grid-add'));
    await wait();
    const m = g.app.modals[0];
    await m.ready;
    return m;
  };
  let m = await add();
  m.name.value = 'title';
  await g.press(m, 'Add');
  assert.equal(textOf(m.errorEl), 'There is already a column called Title');
  m.name.value = 'Order';
  await set(m, 'number');
  m.decimals.input.checked = true;
  await g.press(m, 'Add');
  const f = await g.field('order_2');
  assert.equal(f.label, 'Order');
  assert.equal(f.type, 'float');
  assert.equal(g.headings().pop(), 'Order');
  assert.deepEqual(plain(g.view.grid.model.cell), { pk: 1, field: 'order_2' });
  m = await add();
  m.name.value = 'Notes';
  m.multiline.input.checked = true;
  await g.press(m, 'Add');
  assert.deepEqual(plain((await g.field('notes')).options), { multiline: true });
});
test('what is being typed is saved before a column changes', async () => {
  const g = await start();
  g.view.grid.edit(2, 'pages');
  find(g.view.contentEl, 'td.is-editing input').value = '412';
  const m = await g.pick('Pages', 'What it holds');
  await set(m, 'number');
  assert.match(textOf(m.impactEl), /^1 value doesn't fit Number and will be kept as it is/);
});
