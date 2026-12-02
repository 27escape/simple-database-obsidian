import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain, fakeApp, fakeDocument, find, findAll, textOf, click, dispatch, menus, notices } from './load.mjs';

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
test('tapping a tickable cell around its checkbox ticks it (a bigger target on phones)', async () => {
  const { app, el } = await show('db: library\nsql: SELECT id, owned FROM books ORDER BY id\n');
  const td = findAll(findAll(el, 'tr')[3], 'td')[1];
  click(td);
  await settle();
  assert.equal(find(td, 'input').checked, true);
  assert.match(app.vault.text(P), /id: 3, title: Guards! Guards!, author_id: 2, year: 1989, genre: \[fantasy, comedy\], status: read, owned: true/);
});
test('Add row at the row limit is turned off and says why in the bar', async () => {
  const rows = Array.from({ length: 500 }, (_, i) => `      - { id: ${i + 1} }`).join('\n');
  const { el } = await show('db: library\nsql: SELECT id FROM t\n', `version: 1\ntables:\n  t:\n    next_id: 501\n    fields:\n      id: { type: autoindex }\n    rows:\n${rows}\n`);
  assert.equal(find(el, 'button.sdb-add').disabled, true);
  assert.equal(textOf(find(el, '.sdb-add-limit')), 't has 500 rows, the limit');
});
test('a joined boolean cell shows a fixed checkbox and opens its own row', async () => {
  const { app, el } = await show('db: library\nsql: SELECT a.name, b.owned FROM authors AS a JOIN books AS b ON b.author_id = a.id ORDER BY b.id\n');
  const td = findAll(findAll(el, 'tr')[1], 'td')[1];
  assert.equal(find(td, 'input.sdb-check').disabled, true);
  click(td);
  await settle();
  assert.equal(textOf(app.modals[app.modals.length - 1].titleEl), 'Edit row 1 in books');
});
test('an inline edit that hits a conflict and is reloaded still says why', async () => {
  const { app, el } = await show('db: library\nsql: SELECT id, title FROM books ORDER BY id\n');
  const cell = findAll(el, 'td.sdb-editable')[0];
  click(cell);
  app.vault.set(P, lib.replace('Guards! Guards!', 'Mort'));
  const input = find(cell, 'input');
  input.value = 'Earthsea';
  notices.length = 0;
  dispatch(input, 'keydown', { key: 'Enter' });
  await settle();
  click(findAll(app.modals[app.modals.length - 1].contentEl, 'button').find((b) => textOf(b) === 'Reload'));
  await settle();
  assert.deepEqual(plain(notices), ["Reloaded from the file; your change wasn't saved"]);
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

test('list and cards open the row form; the cards menu does not', async () => {
  const { app, el } = await show('db: library\nsql: SELECT title, year FROM books ORDER BY id\nview: list\n');
  click(findAll(el, 'li')[2]);
  await settle();
  assert.equal(textOf(app.modals[app.modals.length - 1].titleEl), 'Edit row 3 in books');
  const c = await show('db: library\nsql: SELECT title, year FROM books ORDER BY id\nview: cards\n');
  menus.length = 0;
  click(find(findAll(c.el, '.sdb-card')[0], 'button.sdb-card-menu'));
  assert.equal(c.app.modals.length, 0);
  assert.equal(menus.length, 1);
});
test('{{edit}} becomes an edit button only when editable', async () => {
  const body = 'db: library\nsql: SELECT title FROM books ORDER BY id LIMIT 1\nview: template\ntemplate: "{{title}} {{edit}}"\n';
  const { app, el } = await show(body);
  click(find(el, 'button.sdb-edit'));
  await settle();
  assert.equal(textOf(app.modals[app.modals.length - 1].titleEl), 'Edit row 1 in books');
  const ro = await show(`${body}editable: false\n`);
  assert.equal(findAll(ro.el, 'button.sdb-edit').length, 0);
});
test('Add row opens a new-row form; add_button: false hides it', async () => {
  const { app, el } = await show('db: library\nsql: SELECT title FROM books WHERE year > 1980\n');
  click(find(el, 'button.sdb-add'));
  await settle();
  assert.equal(textOf(app.modals[app.modals.length - 1].titleEl), 'New row in books');
  assert.equal(findAll((await show('db: library\nsql: SELECT title FROM books\nadd_button: false\n')).el, 'button.sdb-add').length, 0);
});
test('an edit that takes a row out of the WHERE removes it on re-render', async () => {
  const { el, block, p } = await show("db: library\nsql: SELECT id, status FROM books WHERE status != 'read' ORDER BY id\n");
  assert.equal(findAll(el, 'tr').length, 3);
  await p.save('library', (d) => { d.tables.get('books').rows.find((r) => r.values.id === 2).values.status = 'read'; });
  await block.rendering;
  assert.equal(findAll(el, 'tr').length, 2);
});

// Final review fixes.
test('an inline save that changes nothing closes the editor, and the next edit saves', async () => {
  const { app, el, block } = await show('db: library\nsql: SELECT id, title FROM books ORDER BY id\n');
  let cell = findAll(el, 'td.sdb-editable')[0];
  click(cell);
  dispatch(find(cell, 'input'), 'keydown', { key: 'Enter' });
  await settle();
  assert.equal(findAll(cell, 'input').length, 0);
  cell = findAll(el, 'td.sdb-editable')[0];
  click(cell);
  const input = find(cell, 'input');
  input.value = 'Earthsea';
  dispatch(input, 'keydown', { key: 'Enter' });
  await settle();
  await block.rendering;
  assert.match(app.vault.text(P), /title: Earthsea/);
});
test('inline: a ref saves when an option is picked, even after the search box lost focus', async () => {
  const { app, el } = await show('db: library\nsql: SELECT id, author_id FROM books ORDER BY id\n');
  const cell = findAll(el, 'td.sdb-editable')[0];
  click(cell);
  find(cell, 'input').blur();
  click(findAll(cell, '.sdb-ref-option').find((o) => textOf(o) === 'Sally Rooney'));
  await new Promise((r) => setTimeout(r, 250));
  assert.match(app.vault.text(P), /id: 1, title: A Wizard of Earthsea, author_id: 3/);
});
test('inline: leaving a text cell saves it', async () => {
  const { app, el } = await show('db: library\nsql: SELECT id, title FROM books ORDER BY id\n');
  const cell = findAll(el, 'td.sdb-editable')[0];
  click(cell);
  const input = find(cell, 'input');
  input.value = 'Blurred';
  input.blur();
  await new Promise((r) => setTimeout(r, 250));
  assert.match(app.vault.text(P), /title: Blurred/);
});
test('a failed tick is undone and says why', async () => {
  const { app, el } = await show('db: library\nsql: SELECT id, owned FROM books ORDER BY id\n');
  app.vault.fail = 'modify';
  const box = find(findAll(el, 'tr')[3], 'input');
  box.checked = true;
  dispatch(box, 'change');
  await settle();
  assert.equal(box.checked, false);
  assert.match(textOf(find(findAll(el, 'tr')[3], '.sdb-cell-error')), /couldn't be saved: disk full/);
});
test('checkboxes tick in cards and lists too', async () => {
  const { app, el } = await show('db: library\nsql: SELECT title, owned FROM books ORDER BY id\nview: cards\n');
  const box = find(findAll(el, '.sdb-card')[2], 'input');
  assert.equal(box.disabled, false);
  box.checked = true;
  dispatch(box, 'change');
  await settle();
  assert.match(app.vault.text(P), /id: 3, title: Guards! Guards!, author_id: 2, year: 1989, genre: \[fantasy, comedy\], status: read, owned: true/);
  assert.equal(app.modals.length, 0);
});
test('a link inside a card opens the note, not the row form', async () => {
  const { el } = await show('db: library\nsql: SELECT name, note FROM authors ORDER BY id\nview: cards\n');
  let stopped = false;
  dispatch(find(el, 'a.internal-link'), 'click', { stopPropagation() { stopped = true; } });
  assert.equal(stopped, true);
});

test('inline: a half-typed date is refused with the message', async () => {
  const { app, el } = await show('db: library\nsql: SELECT id, born FROM authors ORDER BY id\n');
  const cell = findAll(el, 'td.sdb-editable')[0];
  click(cell);
  const input = find(cell, 'input');
  input.value = '';
  input.validity = { badInput: true };
  dispatch(input, 'keydown', { key: 'Enter' });
  await settle();
  assert.equal(textOf(find(cell, '.sdb-cell-error')), 'Finish the date, or clear it');
  assert.match(app.vault.text(P), /born: "1929-10-21"/);
});
