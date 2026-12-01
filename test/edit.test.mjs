import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain, fakeApp, fakeDocument, find, findAll, textOf, click, dispatch, menus } from './load.mjs';

const { SimpleDbPlugin } = load(['SimpleDbPlugin']);
const lib = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');
const P = 'Databases/library.yaml';
const show = async (body, dbText = lib) => {
  const note = `\`\`\`sdb\n${body}\`\`\`\n`;
  const { app } = fakeApp({ [P]: dbText, 'Notes/n.md': note });
  app.modals = [];
  const p = new SimpleDbPlugin(app, { id: 'simple-db' });
  await p.onload();
  const el = fakeDocument.createElement('div');
  let block;
  p.processors.sdb(body, el, { sourcePath: 'Notes/n.md', getSectionInfo: () => null, addChild: (c) => { block = c; c.load(); } });
  await block.rendering;
  return { app, p, el, block };
};
const settle = () => new Promise((r) => setTimeout(r, 15));
test('inline edit: Enter saves once; the block re-renders; Escape cancels', async () => {
  const { app, el, block } = await show('db: library\nsql: SELECT id, title FROM books ORDER BY id\n');
  const cell = findAll(el, 'td.sdb-editable')[0];
  click(cell);
  const input = find(cell, 'input');
  input.value = 'Earthsea';
  dispatch(input, 'keydown', { key: 'Enter' });
  dispatch(input, 'keydown', { key: 'Enter' });
  await settle();
  await block.rendering;
  assert.match(app.vault.text(P), /title: Earthsea/);
  assert.equal(textOf(findAll(el, 'td.sdb-editable')[0]), 'Earthsea');
  const again = findAll(el, 'td.sdb-editable')[1];
  click(again);
  dispatch(find(again, 'input'), 'keydown', { key: 'Escape' });
  assert.equal(textOf(again), 'The Dispossessed');
});
test('inline edit: an invalid value keeps the editor with the message', async () => {
  const { app, el } = await show('db: library\nsql: SELECT id, year FROM books ORDER BY id\n');
  const cell = findAll(el, 'td.sdb-editable')[0];
  click(cell);
  const input = find(cell, 'input');
  input.value = '99';
  dispatch(input, 'keydown', { key: 'Enter' });
  await settle();
  assert.equal(textOf(find(cell, '.sdb-cell-error')), 'must be at least 1000');
  assert.match(app.vault.text(P), /year: 1968/);
});
test('ticking a checkbox saves; a second tick during the save is ignored', async () => {
  const { app, el } = await show('db: library\nsql: SELECT id, owned FROM books ORDER BY id\n');
  const box = find(findAll(el, 'tr')[3], 'input');
  assert.equal(box.disabled, false);
  box.checked = true;
  dispatch(box, 'change');
  dispatch(box, 'change');
  await settle();
  assert.match(app.vault.text(P), /id: 3, title: Guards! Guards!, author_id: 2, year: 1989, genre: \[fantasy, comedy\], status: read, owned: true/);
});
test('joined columns are not edited in place; they open their own row', async () => {
  const { app, el } = await show('db: library\nsql: SELECT b.title, a.name AS author FROM books AS b JOIN authors AS a ON b.author_id = a.id ORDER BY b.id\n');
  const row = findAll(el, 'tr')[1];
  const tds = findAll(row, 'td');
  assert.equal(tds[1].hasClass('sdb-editable'), false);
  click(tds[1]);
  await settle();
  assert.equal(textOf(app.modals[app.modals.length - 1].titleEl), 'Edit row 1 in authors');
});
test('row menu: Edit row and Delete row', async () => {
  const { el } = await show('db: library\nsql: SELECT id, title FROM books\n');
  menus.length = 0;
  click(find(findAll(el, 'tr')[1], 'td.sdb-row-menu button'));
  assert.deepEqual(menus[0].items.map((i) => i.title), ['Edit row', 'Delete row']);
});
test('a read-only database or editable: false edits nothing', async () => {
  for (const [body, text] of [['db: library\nsql: SELECT id, title, owned FROM books\neditable: false\n', lib],
    ['db: library\nsql: SELECT id, title, owned FROM books\n', lib.replace('on_delete: restrict', 'on_delete: cascade')]]) {
    const { el } = await show(body, text);
    assert.equal(findAll(el, '.sdb-editable').length, 0);
    assert.equal(findAll(el, '.sdb-row-menu').length, 0);
    assert.equal(find(findAll(el, 'tr')[1], 'input').disabled, true);
  }
});
