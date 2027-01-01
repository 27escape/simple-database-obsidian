// New database (SPEC §14.2): the ten templates, a blank one, and the dialog.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { templatesSource, OUT } from '../tools/make-templates.mjs';
import { load, plain, fakeApp, find, findAll, textOf, click, dispatch, notices } from './load.mjs';

const N = load(['SimpleDbPlugin', 'SDB_TEMPLATES', 'sdbTemplateText', 'sdbBlankText', 'sdbFileName', 'sdbLoadDatabase', 'sdbSerialize', 'sdbCheckQuery', 'sdbGuessColumns', 'sdbDatabaseFromCsv', 'sdbParseCsv', 'sdbReadCsvFile']);
const settle = () => new Promise((r) => setTimeout(r, 15));
const loadText = (text) => N.sdbLoadDatabase(text, 'x', 'x.sdb');
const only = (db) => [...db.tables.values()][0];

test('the built-in templates match templates/', () => assert.equal(fs.readFileSync(OUT, 'utf8'), templatesSource()));
test('there are ten', () => assert.deepEqual(plain(N.SDB_TEMPLATES.map((t) => t.title)),
  ['Contacts', 'Tasks', 'Books', 'Films and TV', 'Recipes', 'Home inventory', 'Expenses', 'Collection', 'Events and trips', 'Vehicle log']));
for (const t of plain(N.SDB_TEMPLATES)) for (const examples of [true, false]) test(`${t.title} loads clean ${examples ? 'with' : 'without'} examples`, () => {
  const text = N.sdbTemplateText(t, { label: 'Mine: 2', examples });
  const db = loadText(text);
  assert.deepEqual(plain(db.problems), []);
  assert.equal(N.sdbSerialize(db), text);
  const table = only(db);
  assert.equal(table.label, 'Mine: 2');
  assert.ok(table.fields.length <= 15);
  assert.equal(table.rows.length > 0, examples);
  if (!examples) assert.equal(table.nextId, 1);
  for (const q of db.queries.values()) assert.equal(N.sdbCheckQuery(db, q.sql), null);
  for (const f of table.fields) assert.equal(f.options.multiline === true, f.name === 'notes', f.name);
});
test('a blank database has a hidden id and a Name', () => {
  for (const label of ['Order', '日本']) {
    const db = loadText(N.sdbBlankText(label));
    assert.deepEqual(plain(db.problems), []);
    const t = only(db);
    assert.equal(t.label, label);
    assert.equal(db.defaultTable, t.name);
    assert.deepEqual(plain(t.fields.map((f) => [f.name, f.type, f.label || null])), [['id', 'autoindex', null], ['name', 'text', 'Name']]);
  }
});
test('file names', () => {
  for (const [label, want] of [['My books', 'my_books'], ['Café', 'cafe'], ['2026 trips', 'n_2026_trips'], ['日本', 'database'], ['123', null], ['', null], ['?!', null]]) {
    assert.equal(N.sdbFileName(label), want, label);
  }
});

async function start(files = {}) {
  const { app, log } = fakeApp(files);
  const p = new N.SimpleDbPlugin(app, { id: 'simple-db' });
  await p.onload();
  app.views = p.views;
  app.modals = [];
  notices.length = 0;
  p.commands.find((c) => c.id === 'new-database').callback();
  return { app, log, p, m: app.modals[0] };
}
const options = (m) => findAll(m.contentEl, '.sdb-new-choice');
const pick = (m, title) => click(options(m).find((b) => textOf(find(b, '.sdb-new-title')) === title));
const button = (m, text) => findAll(m.contentEl, 'button').find((b) => textOf(b) === text);
const nameBox = (m) => find(m.contentEl, 'input.sdb-input');
const type = (m, text) => { nameBox(m).value = text; dispatch(nameBox(m), 'input'); };
const error = (m) => textOf(find(m.contentEl, '.sdb-form-error'));

test('the picker offers ten templates, blank and a CSV file', async () => {
  const { m } = await start();
  const titles = options(m).map((b) => textOf(find(b, '.sdb-new-title')));
  assert.equal(titles.length, 12);
  assert.deepEqual(titles.slice(-2), ['Blank', 'Start from a CSV file']);
});
test('choosing Books shows what it holds', async () => {
  const { m } = await start();
  pick(m, 'Books');
  assert.deepEqual(findAll(m.contentEl, '.sdb-new-column').map(textOf),
    ['Title: Text', 'Author: Text', 'Genre: Tags', 'Status: Pick one', 'Finished: Date', 'Rating (1-5): Number', 'Notes: Text']);
  assert.equal(nameBox(m).value, 'Books');
  assert.equal(textOf(find(m.contentEl, '.sdb-new-file')), 'Saved as books.sdb');
  assert.equal(find(m.contentEl, 'input.sdb-check').checked, true);
  type(m, 'My books');
  assert.equal(textOf(find(m.contentEl, '.sdb-new-file')), 'Saved as my_books.sdb');
  click(button(m, 'Back'));
  assert.equal(options(m).length, 12);
});
test('Create makes the file and opens it', async () => {
  const { app, m } = await start();
  pick(m, 'Books');
  find(m.contentEl, 'input.sdb-check').checked = false;
  click(button(m, 'Create'));
  await settle();
  assert.equal(only(loadText(app.vault.text('Databases/books.sdb'))).rows.length, 0);
  assert.equal(app.workspace.getLeavesOfType('sdb-database')[0].view.file.path, 'Databases/books.sdb');
  assert.equal(app.modals.length, 0);
});
test('a taken name, or one with no letters, keeps the dialog open', async () => {
  const { app, log, m } = await start({ 'Databases/books.sdb': 'version: 1\n\ntables: {}\n' });
  pick(m, 'Books');
  click(button(m, 'Create'));
  await settle();
  assert.equal(error(m), 'There is already a database called books');
  type(m, '123');
  assert.equal(textOf(find(m.contentEl, '.sdb-new-file')), '');
  click(button(m, 'Create'));
  await settle();
  assert.equal(error(m), 'Use at least one letter');
  assert.deepEqual(app.modals, [m]);
  assert.ok(!log.some((l) => l.startsWith('create:')));
});
test('a blank database has no examples to choose, and its name is asked for', async () => {
  const { app, m } = await start();
  pick(m, 'Blank');
  assert.equal(find(m.contentEl, 'input.sdb-check'), null);
  assert.equal(nameBox(m).value, '');
  type(m, 'Seeds');
  dispatch(nameBox(m), 'keydown', { key: 'Enter' });
  await settle();
  assert.match(app.vault.text('Databases/seeds.sdb'), /label: Seeds/);
});

// From a CSV file.
const guess = (...cells) => plain(N.sdbGuessColumns([['H'], ...cells.map((c) => [c])]))[0].type;
test('what a column of a CSV file holds', () => {
  for (const [cells, want] of [
    [['1', '2', ''], 'number'], [['-3', '0'], 'number'], [['1.5', '2'], 'float'], [['2026-01-31', '2026-02-01'], 'date'], [['2026-02-31'], 'text'],
    [['yes', 'no'], 'boolean'], [['True', 'FALSE'], 'boolean'], [['1', '0'], 'number'], [['007', '8'], 'text'], [['12345678901234567890'], 'text'],
    [['0.12345678901234567890'], 'text'], [['1e5'], 'text'], [['', ''], 'text'], [['1', 'x'], 'text'], [['1,5'], 'text'],
  ]) assert.equal(guess(...cells), want, cells.join(' | '));
  assert.deepEqual(plain(N.sdbGuessColumns([['Notes'], ['one\ntwo']]))[0].options, { multiline: true });
});
const labels = (header, ...rows) => plain(N.sdbGuessColumns([header, ...rows]).map((c) => c.label));
test('headings', () => {
  assert.deepEqual(labels(['Title', ' title ', '', 'Title']), ['Title', 'title 2', 'Column 3', 'Title 3']);
  assert.deepEqual(labels(['A', 'A 2', 'A']), ['A', 'A 2', 'A 3']);
  assert.deepEqual(labels(['A'], ['1', 'extra']), ['A', 'Column 2'], 'a cell past the last heading is kept');
  assert.deepEqual(labels(['A', '', ''], ['1', '', '']), ['A'], 'empty columns at the end are dropped');
});
const from = (text, label = 'Things') => N.sdbDatabaseFromCsv(label, N.sdbParseCsv(text).rows, new Date());
test('the database holds what the file holds', () => {
  const r = from('ID,Order,Price,Bought,Kept,Code\n7,First,1.50,2026-01-31,yes,007\n9,"Two, and",2,,no,\n,Third,,,,x\n');
  assert.equal(r.ok, true);
  assert.equal(r.count, 3);
  const db = loadText(r.text);
  assert.equal(db.status, 'ok');
  assert.deepEqual(plain(db.problems), []);
  const t = only(db);
  assert.deepEqual(plain(t.fields.map((f) => [f.name, f.label || null, f.type])), [['id', null, 'autoindex'], ['id_2', 'ID', 'number'], ['order_2', 'Order', 'text'],
    ['price', 'Price', 'float'], ['bought', 'Bought', 'date'], ['kept', 'Kept', 'boolean'], ['code', 'Code', 'text']]);
  assert.deepEqual(plain(t.rows.map((x) => Object.fromEntries(Object.entries(x.values).filter(([, v]) => v !== null)))), [
    { id: 1, id_2: 7, order_2: 'First', price: 1.5, bought: '2026-01-31', kept: true, code: '007' },
    { id: 2, id_2: 9, order_2: 'Two, and', price: 2, kept: false },
    { id: 3, order_2: 'Third', code: 'x' },
  ]);
  const none = from('A,B\n');
  assert.equal(none.count, 0);
  assert.equal(loadText(none.text).status, 'ok');
});
test('files that are too big or make no sense', () => {
  const wide = (n) => Array.from({ length: n }, (_, i) => `c${i}`).join(',') + '\n';
  assert.equal(from(wide(14)).ok, true);
  assert.equal(from(wide(15)).message, 'This file has 15 columns; a database can have 14');
  assert.equal(from('a\n' + 'x\n'.repeat(500)).count, 500);
  assert.equal(from('a\n' + 'x\n'.repeat(501)).message, 'This file has 501 rows; a database can have 500');
  assert.equal(from('').message, 'This file is empty');
  assert.equal(from('a;b\n1;2\n').message, "This file seems to use semicolons between its columns, which Simple DB doesn't read");
});
test('the dialog makes a database from a CSV file', async () => {
  const { app, m } = await start({ 'Lists/garden_seeds.csv': 'Seed,Packets\nPeas,2\nBeans,3\n', 'bad.csv': 'a\n"b\n' });
  pick(m, 'Start from a CSV file');
  click(button(m, 'bad.csv'));
  await settle();
  assert.equal(error(m), 'bad.csv: Line 2: a quoted value is never closed');
  click(button(m, 'Lists/garden_seeds.csv'));
  await settle();
  assert.equal(nameBox(m).value, 'garden seeds');
  assert.deepEqual(findAll(m.contentEl, '.sdb-new-column').map(textOf), ['Seed: Text', 'Packets: Number']);
  click(button(m, 'Create'));
  await settle();
  const t = only(loadText(app.vault.text('Databases/garden_seeds.sdb')));
  assert.equal(t.label, 'garden seeds');
  assert.equal(t.rows.length, 2);
});
test('a vault with no CSV files says so', async () => {
  const { m } = await start();
  pick(m, 'Start from a CSV file');
  assert.match(textOf(m.contentEl), /There are no CSV files in this vault/);
});
