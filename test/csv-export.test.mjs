import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain, fakeApp, fakeDocument, find, findAll, click, dispatch, notices } from './load.mjs';

const { SimpleDbPlugin, sdbExportTable, sdbParseCsv, sdbExportBlock } = load(['SimpleDbPlugin', 'sdbExportTable', 'sdbParseCsv', 'sdbExportBlock']);
const lib = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');
const settle = () => new Promise((r) => setTimeout(r, 10));
const rowsOf = (text) => plain(sdbParseCsv(text).rows);

async function plugin(text = lib, files = {}) {
  const { app, log } = fakeApp({ 'Databases/library.sdb': text, ...files });
  const p = new SimpleDbPlugin(app, { id: 'simple-db' });
  await p.onload();
  app.modals = [];
  notices.length = 0;
  return { app, log, p };
}

async function block(body, settings = {}) {
  const { app, p } = await plugin(lib, { 'Notes/n.md': `\`\`\`sdb\n${body}\`\`\`\n` });
  Object.assign(p.settings, settings);
  const el = fakeDocument.createElement('div');
  let b;
  const ctx = { sourcePath: 'Notes/n.md', getSectionInfo: () => null, addChild: (c) => { b = c; c.load(); } };
  p.processors.sdb(body, el, ctx);
  await b.rendering;
  return { app, p, el, b };
}

test('export a table', async () => {
  const { app, p } = await plugin();
  const r = plain(await sdbExportTable(p, 'library', 'books'));
  assert.deepEqual(r, { ok: true, path: 'Databases/library-books.csv' });
  const text = app.vault.text('Databases/library-books.csv');
  assert.ok(text.startsWith('id,title,author_id,year,genre,status,owned,rating\r\n'));
  const rows = rowsOf(text);
  assert.equal(rows.length, 5);
  assert.deepEqual(rows[3], ['3', 'Guards! Guards!', '2', '1989', 'fantasy;comedy', 'read', 'false', '5']);
  assert.deepEqual(rows[4], ['5', 'Normal People', '3', '2018', 'literary', 'unread', 'true', '']);
  assert.deepEqual(notices, ['Exported 4 rows to Databases/library-books.csv']);
  assert.equal((await sdbExportTable(p, 'library', 'books')).path, 'Databases/library-books-2.csv');
  assert.equal((await sdbExportTable(p, 'library', 'books')).path, 'Databases/library-books-3.csv');
});

test('export from a block exports what is shown', async () => {
  const { app, el, b } = await block('db: library\nsql: SELECT title, year FROM books\n', { rowsPerPage: 2 });
  b.sortBy('year');
  await b.rendering;
  b.sortBy('year');
  await b.rendering;
  const btn = find(el, 'button.sdb-export');
  assert.equal(btn.getAttr('aria-label'), 'Export CSV');
  click(btn);
  await settle();
  assert.deepEqual(rowsOf(app.vault.text('Notes/n-library.csv')),
    [['title', 'year'], ['Normal People', '2018'], ['Guards! Guards!', '1989'], ['The Dispossessed', '1974'], ['A Wizard of Earthsea', '1968']]);
  assert.deepEqual(notices, ['Exported 4 rows to Notes/n-library.csv']);
});

test('fields and counts', async () => {
  let { app, el } = await block('db: library\nsql: SELECT title, year FROM books\nfields: [year]\n');
  click(find(el, 'button.sdb-export'));
  await settle();
  assert.deepEqual(rowsOf(app.vault.text('Notes/n-library.csv')).map((r) => r[0]), ['year', '1968', '1974', '1989', '2018']);
  ({ app, el } = await block('db: library\nsql: SELECT COUNT(*) FROM books\n'));
  click(find(el, 'button.sdb-export'));
  await settle();
  assert.deepEqual(rowsOf(app.vault.text('Notes/n-library.csv')), [['count'], ['4']]);
  assert.deepEqual(notices, ['Exported 1 row to Notes/n-library.csv']);
});

test('a note at the vault root exports to the root', async () => {
  const { app, p } = await plugin(lib, { 'Top.md': '' });
  const el = fakeDocument.createElement('div');
  let b;
  p.processors.sdb('db: library\nsql: SELECT title FROM books\n', el, { sourcePath: 'Top.md', getSectionInfo: () => null, addChild: (c) => { b = c; c.load(); } });
  await b.rendering;
  click(find(el, 'button.sdb-export'));
  await settle();
  assert.ok(app.vault.text('Top-library.csv'));
});

test('read-only databases export', async () => {
  const { app, p } = await plugin(lib.replace('on_delete: restrict', 'on_delete: cascade\n        bogus: 1'));
  assert.equal((await p.registry.get('library')).db.status, 'readonly');
  assert.equal((await sdbExportTable(p, 'library', 'authors')).ok, true);
  assert.ok(app.vault.text('Databases/library-authors.csv'));
});

test('command', async () => {
  const { app, p } = await plugin();
  const c = p.commands.find((x) => x.id === 'export-table-csv');
  assert.equal(c.name, 'Export table to CSV');
  c.callback();
  const choose = (label) => {
    const m = app.modals[app.modals.length - 1];
    m.input.value = label;
    dispatch(m.input, 'input');
    dispatch(m.input, 'keydown', { key: 'Enter' });
  };
  choose('library');
  await settle();
  choose('authors');
  await settle();
  assert.equal(rowsOf(app.vault.text('Databases/library-authors.csv')).length, 4);
});

test('Export CSV from Browse table writes next to the database', async () => {
  const { app, p } = await plugin();
  const el = fakeDocument.createElement('div');
  let b;
  p.processors.sdb('db: library\nsql: SELECT * FROM authors\n', el, { sourcePath: '', getSectionInfo: () => null, addChild: (c) => { b = c; c.load(); } });
  await b.rendering;
  click(find(el, 'button.sdb-export'));
  await settle();
  assert.equal(rowsOf(app.vault.text('Databases/library-authors.csv')).length, 4);
});

test('Export CSV of SELECT * leaves the id out; the whole table keeps it', async () => {
  const { app, p } = await plugin();
  const el = fakeDocument.createElement('div');
  let b;
  p.processors.sdb('db: library\nsql: SELECT * FROM authors\n', el, { sourcePath: 'Note.md', getSectionInfo: () => null, addChild: (c) => { b = c; c.load(); } });
  await b.rendering;
  await sdbExportBlock(p, b);
  assert.match(app.vault.text('Note-library.csv'), /^name,/);
  await sdbExportTable(p, 'library', 'authors');
  assert.match(app.vault.text('Databases/library-authors.csv'), /^id,/);
});
