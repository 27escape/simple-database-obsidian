import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain, fakeApp, fakeDocument, find, findAll, textOf, click, dispatch, notices } from './load.mjs';

const { SimpleDbPlugin } = load(['SimpleDbPlugin']);
const lib = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');
const P = 'Databases/library.yaml';
const start = async () => { const { app } = fakeApp({ [P]: lib }); app.modals = []; const p = new SimpleDbPlugin(app, { id: 'simple-db' }); await p.onload(); return { app, p }; };
const open = async (p, table = 'books') => { const m = p.openSchema('library', table); await m.ready; return m; };
const field = (m, name) => findAll(m.contentEl, '.sdb-schema-field').find((f) => f.getAttr('data-field') === name);
const btn = (el, text) => findAll(el, 'button').find((b) => textOf(b) === text || b.getAttr('aria-label') === text);
test('shows tables and fields, with the meter and the key', async () => {
  const { p } = await start();
  const m = await open(p);
  assert.equal(textOf(m.titleEl), 'Schema of library.yaml');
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
  assert.match(textOf(m.contentEl), /library\.yaml has problems, so its schema can't be changed here/);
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
