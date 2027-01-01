import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain, fakeApp, find, findAll, textOf, click, dispatch, notices, TFile } from './load.mjs';

const { SimpleDbPlugin, SdbCsvImportModal, sdbParseCsv, sdbInsertRow } = load(['SimpleDbPlugin', 'SdbCsvImportModal', 'sdbParseCsv', 'sdbInsertRow']);
const lib = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');
const settle = () => new Promise((r) => setTimeout(r, 10));
const CSV = 'id,title,author_id,year\n6,Dune,1,1965\n,Beautiful World,Sally Rooney,2021\n,Bad,1,99\n2,Taken,2,2000\n';

async function setup(files = {}, text = lib) {
  const { app, log } = fakeApp({ 'Databases/library.sdb': text, 'Imports/books.csv': CSV, ...files });
  const p = new SimpleDbPlugin(app, { id: 'simple-db' });
  await p.onload();
  app.modals = [];
  notices.length = 0;
  log.length = 0;
  return { app, log, p };
}
async function open(p, csvText = CSV) {
  const m = new SdbCsvImportModal(p, { file: new TFile('Imports/books.csv'), dbName: 'library', tableName: 'books', rows: sdbParseCsv(csvText).rows });
  m.open();
  await m.ready;
  return m;
}
const texts = (m, sel) => findAll(m.contentEl, sel).map(textOf);
const importButton = (m) => findAll(m.contentEl, 'button').find((b) => textOf(b).startsWith('Import'));
const rows = async (p) => (await p.registry.get('library')).db.tables.get('books').rows.map((r) => r.values);

test('preview shows everything', async () => {
  const { p } = await setup();
  const m = await open(p);
  assert.equal(textOf(m.titleEl), 'Import books.csv into books');
  assert.equal(textOf(find(m.contentEl, '.sdb-csv-summary')), '3 rows ready, 1 fails');
  assert.ok(textOf(find(m.contentEl, '.sdb-csv-mapping')).includes('title ← title'));
  assert.deepEqual(texts(m, '.sdb-csv-failed div'), ['Row 3: year: must be at least 1000']);
  assert.ok(texts(m, '.sdb-csv-notes div').includes('Row 4: id 2 is taken, so it gets 8'));
  assert.ok(textOf(find(m.contentEl, '.sdb-csv-ready')).includes('author_id 3 → Sally Rooney'));
  assert.deepEqual(texts(m, '.sdb-csv-warning'), ['Numbers in author_id are matched as ids of rows already in authors']);
  assert.equal(textOf(importButton(m)), 'Import 3 rows');
});

test('import writes once', async () => {
  const { app, log, p } = await setup();
  const m = await open(p);
  click(importButton(m));
  await m.saving;
  assert.deepEqual(log.filter((l) => l.startsWith('modify:')), ['modify:Databases/library.sdb']);
  const titles = (await rows(p)).map((v) => v.title);
  assert.ok(['Dune', 'Beautiful World', 'Taken'].every((t) => titles.includes(t)));
  assert.ok(!titles.includes('Bad'));
  assert.deepEqual(notices, ['Imported 3 rows into books']);
  assert.ok(!app.modals.includes(m));
});

test('cancel writes nothing', async () => {
  const { app, log, p } = await setup();
  const m = await open(p);
  click(findAll(m.contentEl, 'button').find((b) => textOf(b) === 'Cancel'));
  assert.deepEqual(log, []);
  assert.ok(!app.modals.includes(m));
});

test('the file changes under the preview', async () => {
  const { log, p } = await setup();
  const m = await open(p);
  await p.save('library', (d) => sdbInsertRow(d, 'books', { title: 'Elsewhere', author_id: 1 }));
  log.length = 0;
  click(importButton(m));
  await m.saving;
  assert.deepEqual(log, []);
  assert.equal(textOf(find(m.contentEl, '.sdb-form-error')), 'The database changed while the preview was open; check the preview again');
  assert.ok(texts(m, '.sdb-csv-notes div').includes('Row 1: id 6 is taken, so it gets 7'));
  click(importButton(m));
  await m.saving;
  assert.equal((await rows(p)).length, 8);
});

test('limit disables import', async () => {
  const { p } = await setup();
  await p.save('library', (d) => {
    while (d.tables.get('books').rows.length < 499) sdbInsertRow(d, 'books', { title: 'x', author_id: 1 });
  });
  const m = await open(p);
  assert.equal(importButton(m).disabled, true);
  assert.equal(textOf(find(m.contentEl, '.sdb-csv-limit')), 'books has 499 rows; only 1 more fit, and the file has 3 valid rows');
});

test('a header problem shows only the message', async () => {
  const { p } = await setup();
  const m = await open(p, 'foo,bar\n1,2\n');
  assert.equal(textOf(find(m.contentEl, '.sdb-form-error')), 'No columns match the columns of books');
  assert.equal(importButton(m), undefined);
});

const choose = (app, label) => {
  const m = app.modals[app.modals.length - 1];
  m.input.value = label;
  dispatch(m.input, 'input');
  dispatch(m.input, 'keydown', { key: 'Enter' });
};

test('command', async () => {
  const { app, p } = await setup({ 'Notes/n.md': 'x', 'Imports/bad.csv': 'a\n"oops\n' });
  const c = p.commands.find((x) => x.id === 'import-csv');
  assert.equal(c.name, 'Import CSV into table');
  c.callback();
  assert.deepEqual(plain(app.modals[0].opts.items.map((i) => i.label)).sort(), ['Imports/bad.csv', 'Imports/books.csv']);
  choose(app, 'Imports/books.csv');
  await settle();
  choose(app, 'library');
  await settle();
  choose(app, 'books');
  await settle();
  const m = app.modals.find((x) => x.constructor.name === 'SdbCsvImportModal');
  await m.ready;
  assert.equal(textOf(find(m.contentEl, '.sdb-csv-summary')), '3 rows ready, 1 fails');

  app.modals.length = 0;
  c.callback();
  choose(app, 'Imports/bad.csv');
  await settle();
  assert.deepEqual(notices, ['Line 2: a quoted value is never closed']);
});

test('command: read-only database and big files', async () => {
  const { app, p } = await setup({ 'Imports/big.csv': 'x'.repeat(5 * 1024 * 1024 + 1) }, lib.replace('on_delete: restrict', 'on_delete: restrict\n        bogus: 1'));
  const c = p.commands.find((x) => x.id === 'import-csv');
  c.callback();
  choose(app, 'Imports/books.csv');
  await settle();
  choose(app, 'library');
  await settle();
  assert.deepEqual(notices, ["library.sdb has problems, so it can't be changed; see Validate database"]);
  notices.length = 0;
  c.callback();
  choose(app, 'Imports/big.csv');
  await settle();
  assert.deepEqual(notices, ['big.csv is over 5 MB']);
});

test('the preview uses the labels on screen', async () => {
  const { p } = await setup({}, lib.replace('  books:\n', '  books:\n    label: My books\n').replace('      year:\n', '      year:\n        label: Published\n'));
  const m = await open(p);
  await m.ready;
  assert.equal(textOf(m.titleEl), 'Import books.csv into My books');
  assert.ok(textOf(find(m.contentEl, '.sdb-csv-mapping')).includes('Published ← year'));
  click(importButton(m));
  await m.saving;
  assert.deepEqual(notices, ['Imported 3 rows into My books']);
});
