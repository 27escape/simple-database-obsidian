// The grid on screen (SPEC §14.3): keys, saving each cell, the new row, and changes made elsewhere.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, fakeApp, fakeDocument, FakeElement, find, findAll, textOf, click, dispatch, notices, menus } from './load.mjs';

const G = load(['SimpleDbPlugin', 'SdbGrid', 'SDB_DRAFT', 'sdbInsertRow', 'sdbSerialize', 'sdbLoadDatabase']);
const P = 'Databases/books.sdb';
const text = `version: 1

tables:
  books:
    label: My books
    next_id: 4
    fields:
      id:
        type: autoindex
      title:
        type: text
        label: Title
        required: true
      genre:
        type: tags
        label: Genre
      status:
        type: choice
        label: Status
        options: [Want, Read]
        default: Want
      rating:
        type: number
        label: Rating
        min: 1
        max: 5
      kept:
        type: boolean
        label: Kept
      photo:
        type: image
        label: Photo
      due:
        type: date
        label: Due
    rows:
      - { id: 1, title: Old, status: Read, rating: 5 }
      - { id: 2, title: Emma, rating: 2 }
      - { id: 3, title: Dune }
`;
const wait = (ms = 20) => new Promise((r) => setTimeout(r, ms));

async function start({ file = text, late = false, opts = {} } = {}) {
  const { app, log } = fakeApp({ [P]: file }, { late });
  const p = new G.SimpleDbPlugin(app, { id: 'simple-db' });
  await p.onload();
  app.modals = [];
  notices.length = 0;
  log.length = 0;
  fakeDocument.activeElement = null;
  const el = new FakeElement('div');
  const grid = new G.SdbGrid(p, el, { dbName: 'books', tableName: 'books', ...opts });
  grid.load();
  await grid.refresh();
  const td = (pk, field) => grid.drawn.get(pk === 'new' ? G.SDB_DRAFT : pk).cells.get(field).td;
  const box = () => findAll(el, 'td.is-editing input').concat(findAll(el, 'td.is-editing textarea'), findAll(el, 'td.is-editing select'))[0];
  const at = () => [grid.model.cell.pk === G.SDB_DRAFT ? 'new' : grid.model.cell.pk, grid.model.cell.field];
  const select = (pk, field) => { grid.select(pk === 'new' ? G.SDB_DRAFT : pk, field); grid.focusCell(); };
  const key = (k, more) => dispatch(fakeDocument.activeElement, 'keydown', { key: k, ...more });
  const type = (v) => { box().value = v; dispatch(box(), 'input'); };
  const writes = () => log.filter((l) => l.startsWith('modify:')).length;
  const row = (id) => (app.vault.text(P).match(new RegExp(`- \\{ id: ${id}, .*\\}`)) || [null])[0];
  return { app, log, p, el, grid, td, box, at, select, key, type, writes, row };
}

test('draws a grid with an empty last row, by label, without ids', async () => {
  const { el, td, grid } = await start();
  assert.equal(find(el, 'table').getAttr('role'), 'grid');
  assert.equal(findAll(el, 'tr.sdb-grid-row').length, 3);
  assert.equal(findAll(el, 'tr.sdb-grid-new').length, 1);
  assert.deepEqual(findAll(el, 'button.sdb-grid-heading').map(textOf), ['Title', 'Genre', 'Status', 'Rating', 'Kept', 'Photo', 'Due']);
  assert.equal(findAll(el, 'td').filter((t) => t.getAttr('tabindex') === '0').length, 1);
  assert.equal(textOf(td(1, 'title')), 'Old');
  grid.setSort('title', true);
  assert.equal(textOf(findAll(el, 'button.sdb-grid-heading')[0]), 'Title ▼');
  assert.deepEqual(findAll(el, 'tr.sdb-grid-row').map((tr) => textOf(tr.children[0])), ['Old', 'Emma', 'Dune']);
  grid.setSearch('emma');
  assert.equal(findAll(el, 'tr.sdb-grid-row').length, 1);
  grid.setSearch('nothing like it');
  assert.equal(textOf(find(el, '.sdb-grid-none')), 'No rows match the search');
});
test('typing replaces a value, Enter keeps it, Escape puts it back', async () => {
  const g = await start();
  g.select(1, 'title');
  g.key('D');
  assert.equal(g.box().value, 'D');
  g.type('Dombey');
  g.key('Enter');
  assert.deepEqual(g.at(), [2, 'title']);
  assert.equal(textOf(g.td(1, 'title')), 'Dombey', 'shown before it is saved');
  assert.equal(fakeDocument.activeElement, g.td(2, 'title'));
  g.key('Enter');
  assert.equal(g.box().value, 'Emma');
  g.type('Nope');
  g.key('Escape');
  assert.equal(textOf(g.td(2, 'title')), 'Emma');
  assert.deepEqual(g.at(), [2, 'title']);
  await wait();
  assert.match(g.row(1), /title: Dombey/);
  assert.equal(g.writes(), 1);
  g.key('Enter');
  g.key('Enter');
  await wait();
  assert.equal(g.writes(), 1, 'nothing changed, nothing written');
});
test('moving', async () => {
  const g = await start();
  g.select(1, 'title');
  for (const [k, more, want] of [['ArrowDown', {}, [2, 'title']], ['ArrowRight', {}, [2, 'genre']], ['ArrowUp', {}, [1, 'genre']], ['ArrowLeft', {}, [1, 'title']],
    ['Tab', {}, [1, 'genre']], ['Tab', { shiftKey: true }, [1, 'title']]]) {
    g.key(k, more);
    assert.deepEqual(g.at(), want, k);
  }
  assert.equal(g.key('Tab', { shiftKey: true }).defaultPrevented, undefined, 'Shift+Tab on the first cell leaves the grid');
  let left = 0;
  g.grid.onLeave = () => { left++; };
  g.key('Escape');
  assert.equal(left, 1);
  g.key('ArrowUp');
  assert.equal(textOf(fakeDocument.activeElement), 'Title');
  g.key('ArrowRight');
  assert.equal(textOf(fakeDocument.activeElement), 'Genre');
  g.key('ArrowDown');
  assert.deepEqual(g.at(), [1, 'genre']);
  g.key('x', { isComposing: true });
  g.key('a', { ctrlKey: true });
  assert.equal(g.grid.editor, null);
  g.key('Enter');
  g.key('ArrowDown');
  assert.ok(g.grid.editor, 'arrow keys move in the text');
});
test('typing on while the first save is still running', async () => {
  const g = await start({ late: true });
  g.select(1, 'title');
  g.key('D');
  g.key('Tab');
  g.key('Tab');
  g.key('Tab');
  g.key('4');
  const second = g.box();
  await wait(5);
  assert.equal(g.box(), second);
  await wait(40);
  assert.equal(g.box(), second, 'the save did not replace the editor');
  g.key('Enter');
  await wait(60);
  assert.equal(g.row(1), '- { id: 1, title: D, status: Read, rating: 4 }');
  assert.equal(g.writes(), 2);
  assert.equal(textOf(g.td(1, 'title')), 'D');
  assert.deepEqual(plain(notices), []);
});
test('the same cell twice in a row is not a clash', async () => {
  const g = await start({ late: true });
  for (const v of ['3', '4', '1']) {
    g.select(1, 'rating');
    g.key(v);
    g.key('Enter');
  }
  await wait(120);
  assert.match(g.row(1), /rating: 1 /);
  assert.equal(g.app.modals.length, 0);
});
test('a row added elsewhere while typing shows when the editor closes', async () => {
  const g = await start();
  g.select(1, 'title');
  g.key('N');
  const ed = g.box();
  await g.p.save('books', (d) => G.sdbInsertRow(d, 'books', { title: 'Added' }));
  await wait();
  assert.equal(g.box(), ed);
  assert.equal(findAll(g.el, 'tr.sdb-grid-row').length, 3);
  g.key('Enter');
  await wait();
  assert.equal(findAll(g.el, 'tr.sdb-grid-row').length, 4);
  assert.match(g.row(1), /title: "N",/);
  assert.match(g.app.vault.text(P), /Added/);
});
test('a row deleted elsewhere while typing', async () => {
  const g = await start();
  g.select(3, 'title');
  g.key('N');
  await g.p.save('books', (d) => { d.tables.get('books').rows.pop(); });
  await wait();
  const before = g.app.vault.text(P);
  g.key('Enter');
  await wait();
  assert.deepEqual(plain(notices), ["That row was deleted elsewhere, so the change wasn't saved"]);
  assert.equal(g.app.vault.text(P), before);
  assert.equal(findAll(g.el, 'tr.sdb-grid-row').length, 2);
});
test('the same cell changed elsewhere asks first', async () => {
  const button = (m, t) => findAll(m.contentEl, 'button').find((b) => textOf(b) === t);
  for (const choice of ['Overwrite', 'Reload']) {
    const g = await start();
    g.select(1, 'title');
    g.key('M');
    await g.p.save('books', (d) => { d.tables.get('books').rows[0].values.title = 'Theirs'; });
    g.key('Enter');
    await wait();
    const m = g.app.modals[0];
    assert.match(textOf(m.contentEl), /Someone else changed Title in this row/);
    click(button(m, choice));
    await wait();
    const want = choice === 'Overwrite' ? 'M' : 'Theirs';
    assert.ok(g.row(1).includes(`title: ${want},`));
    assert.equal(textOf(g.td(1, 'title')), want);
  }
});
test('a file changed on disk but not noticed yet asks too', async () => {
  const g = await start();
  g.app.vault.set(P, text.replace('Dune', 'Dune Messiah'));
  g.select(1, 'title');
  g.key('M');
  g.key('Enter');
  await wait();
  assert.match(textOf(g.app.modals[0].contentEl), /changed on disk/);
});
test('a value that is not valid', async () => {
  const g = await start();
  g.select(1, 'rating');
  g.key('7');
  g.key('Tab');
  assert.deepEqual(g.at(), [1, 'rating']);
  assert.equal(g.td(1, 'rating').getAttr('aria-invalid'), 'true');
  assert.equal(textOf(find(g.td(1, 'rating'), '.sdb-cell-error')), "Rating: must be at most 5. That cell isn't saved yet.");
  click(g.td(2, 'title'));
  g.key('Escape');
  assert.match(textOf(g.td(1, 'rating')), /^7 ?Rating: must be/);
  assert.equal(g.td(1, 'rating').getAttr('aria-invalid'), 'true');
  await wait();
  assert.equal(g.writes(), 0);
  g.select(1, 'rating');
  g.key('Enter');
  assert.equal(g.box().value, '7');
  g.type('4');
  g.key('Enter');
  await wait();
  assert.match(g.row(1), /rating: 4/);
  assert.equal(g.td(1, 'rating').getAttr('aria-invalid'), null);
  g.select(1, 'due');
  g.key('Enter');
  g.box().validity = { badInput: true };
  g.key('Enter');
  assert.match(textOf(g.td(1, 'due')), /Due: Finish the date, or clear it/);
});
test('a new row', async () => {
  const g = await start();
  g.select('new', 'title');
  g.key('U');
  g.type('Ulysses');
  g.key('Enter');
  assert.deepEqual(g.at(), ['new', 'title']);
  await wait();
  assert.equal(g.row(4), '- { id: 4, title: Ulysses, status: Want }');
  assert.equal(g.writes(), 1);
  assert.equal(textOf(g.td(4, 'title')), 'Ulysses');
  assert.equal(textOf(g.td('new', 'title')), 'New row');
  assert.equal(fakeDocument.activeElement, g.td('new', 'title'));
});
test('a new row missing something', async () => {
  const g = await start();
  g.select('new', 'rating');
  g.key('3');
  g.key('Enter');
  assert.deepEqual(g.at(), ['new', 'title']);
  assert.equal(textOf(find(g.td('new', 'title'), '.sdb-cell-error')), 'Title must be filled in');
  assert.equal(textOf(g.td('new', 'rating')), '3');
  await g.grid.flush();
  assert.equal(g.writes(), 0);
  g.key('X');
  for (let i = 0; i < 7; i++) g.key('Tab');
  await wait();
  assert.equal(g.row(4), '- { id: 4, title: X, status: Want, rating: 3 }');
  assert.deepEqual(g.at(), ['new', 'title']);
  g.key('ArrowRight');
  g.key('Enter');
  g.box().value = 'Sea';
  g.key('Tab');
  assert.equal(textOf(g.td('new', 'genre')), 'Sea', 'a tag without its Enter counts');
  click(find(g.td('new', 'title').parentNode, 'button.sdb-grid-menu'));
  assert.equal(g.grid.model.draftReady().state, 'empty');
});
test('a new row that is refused comes back', async () => {
  const g = await start();
  g.app.vault.fail = 'modify';
  g.select('new', 'title');
  g.key('U');
  g.key('Enter');
  await wait();
  assert.match(textOf(g.td('new', 'title')), /^U.*disk full\. This row isn't saved yet\./);
  g.app.vault.fail = null;
  await g.grid.flush();
  assert.match(g.row(4), /title: U/);
});
test('closing saves a new row that is ready, once', async () => {
  const g = await start({ late: true });
  g.select('new', 'title');
  g.key('U');
  g.grid.unload();
  await g.grid.flush();
  await wait(40);
  assert.equal(g.writes(), 1);
  assert.match(g.row(4), /title: U/);
  const h = await start();
  h.select('new', 'rating');
  h.key('3');
  h.grid.unload();
  await wait();
  assert.equal(h.writes(), 0);
  assert.deepEqual(plain(notices), ['Not everything typed in My books was saved. Title must be filled in']);
});
test('a read-only database shows its rows and nothing to type in', async () => {
  const g = await start({ file: text.replace('max: 5', 'max: 0') });
  assert.equal(findAll(g.el, 'tr.sdb-grid-row').length, 3);
  assert.equal(findAll(g.el, 'tr.sdb-grid-new').length, 0);
  assert.equal(findAll(g.el, 'button.sdb-grid-menu').length, 0);
  click(g.td(1, 'title'));
  g.key('x');
  click(g.td(1, 'kept'));
  assert.equal(g.grid.editor, null);
  assert.equal(g.writes(), 0);
});
test('500 rows', async () => {
  const db = G.sdbLoadDatabase(text, 'books', P);
  while (db.tables.get('books').rows.length < 500) G.sdbInsertRow(db, 'books', { title: 'x' });
  const g = await start({ file: G.sdbSerialize(db) });
  assert.equal(findAll(g.el, 'tr.sdb-grid-new').length, 0);
  assert.equal(textOf(find(g.el, '.sdb-grid-limit')), 'My books has 500 rows, the limit');
});
test('ticking, and images', async () => {
  const g = await start();
  g.select(1, 'kept');
  g.key(' ');
  await wait();
  assert.match(g.row(1), /kept: true/);
  click(g.td(1, 'kept'));
  await wait();
  assert.match(g.row(1), /kept: false/);
  assert.deepEqual(g.at(), [1, 'kept']);
  click(g.td(1, 'photo'));
  assert.equal(g.app.modals[0].pk, 1);
  g.app.modals.length = 0;
  g.select('new', 'title');
  g.key('Z');
  g.key('Tab');
  click(g.td('new', 'photo'));
  await g.app.modals[0].ready;
  assert.equal(g.app.modals[0].controls.get('title').getValue(), 'Z');
});
test('the row menu opens the form or deletes, and Undo brings the row back to its place', async () => {
  const g = await start();
  click(find(g.td(2, 'title').parentNode, 'button.sdb-grid-menu'));
  const menu = menus[menus.length - 1];
  assert.deepEqual(menu.items.map((i) => i.title), ['Open as form', 'Delete row']);
  await menu.items[1].click();
  await wait();
  assert.equal(findAll(g.el, 'tr.sdb-grid-row').length, 2);
  assert.deepEqual(plain(notices), ['Deleted Emma']);
});
test('leaving the grid altogether saves the cell', async () => {
  const g = await start();
  click(g.td(1, 'title'));
  g.type('Left');
  const b = g.box();
  b.blur();
  await wait(200);
  assert.equal(g.grid.editor, null);
  assert.match(g.row(1), /title: Left/);
});
test('a text key can be changed, and edited again at once', async () => {
  const keyed = 'version: 1\n\ntables:\n  books:\n    primary_key: code\n    fields:\n      code: { type: text, required: true, unique: true }\n      name: { type: text }\n    rows:\n      - { code: a, name: one }\n      - { code: b, name: two }\n';
  const g = await start({ file: keyed, late: true });
  g.select('a', 'code');
  g.key('Enter');
  g.type('z');
  g.key('Tab');
  g.key('N');
  g.key('Enter');
  await wait(80);
  assert.match(g.app.vault.text(P), /\{ code: z, name: "N" \}/);
  assert.deepEqual(plain(notices), []);
  assert.deepEqual(findAll(g.el, 'tr.sdb-grid-row').map((tr) => textOf(tr.children[0])), ['z', 'b'], 'the row keeps its place');
});
test('headings open their menu, and + is off at 15 columns', async () => {
  const seen = [];
  const g = await start({ opts: { onHeading: (f) => seen.push(f), onAddColumn: () => seen.push('+') } });
  click(findAll(g.el, 'button.sdb-grid-heading')[1]);
  click(find(g.el, 'button.sdb-grid-add'));
  assert.deepEqual(seen, ['genre', '+']);
  const more = Array.from({ length: 7 }, (_, i) => `      c${i}:\n        type: text\n`).join('');
  const full = await start({ file: text.replace('    rows:', `${more}    rows:`), opts: { onAddColumn: () => {} } });
  assert.equal(find(full.el, 'button.sdb-grid-add').disabled, true);
  assert.match(textOf(full.el), /15 columns, the limit/);
});

// What the review of 1 Jan 2027 found.
test('a refused new row never mixes with the next one, and comes back after it', async () => {
  const g = await start({ late: true });
  g.app.vault.fail = 'modify';
  g.select('new', 'rating');
  g.key('4');
  g.key('Enter');
  g.key('D');
  g.type('Dracula');
  g.key('Enter');
  g.key('N');
  g.type('Neuromancer');
  await wait(60);
  assert.deepEqual(plain(notices), ["The new row wasn't saved: books.sdb couldn't be saved: disk full. It comes back after this one"]);
  assert.equal(g.box().value, 'Neuromancer');
  g.app.vault.fail = null;
  g.key('Enter');
  await wait(60);
  assert.equal(g.row(4), '- { id: 4, title: Neuromancer, status: Want }');
  assert.match(textOf(g.td('new', 'title')), /^Dracula/);
  assert.match(textOf(g.td('new', 'rating')), /^4/);
  await g.grid.flush();
  assert.equal(g.row(5), '- { id: 5, title: Dracula, status: Want, rating: 4 }');
});
test('a refused new row comes back when the next one is given up', async () => {
  const g = await start({ late: true });
  g.app.vault.fail = 'modify';
  g.select('new', 'title');
  g.key('D');
  g.key('Enter');
  g.key('N');
  await wait(60);
  g.key('Escape');
  assert.match(textOf(g.td('new', 'title')), /^D.*disk full/);
  g.app.vault.fail = null;
  await g.grid.flush();
  g.grid.unload();
});
test('a save that fails after the grid has closed is said', async () => {
  for (const field of ['cell', 'row']) {
    const g = await start();
    g.app.vault.fail = 'modify';
    g.select(field === 'row' ? 'new' : 1, 'title');
    g.key('Enter');
    g.type('Lost');
    g.grid.unload();
    await wait(40);
    assert.equal(notices.length, 1, notices.join());
    assert.match(notices[0], /^Not everything typed in My books was saved/);
  }
});
test('a new row saves when focus leaves the grid from a cell not being edited', async () => {
  const g = await start();
  g.select('new', 'title');
  g.key('N');
  g.type('New');
  g.key('Tab');
  assert.equal(g.grid.editor, null);
  await wait(200);
  assert.equal(g.row(4), null);
  const note = new FakeElement('textarea');
  note.focus();
  await wait(200);
  assert.match(g.row(4), /title: New/);
});
test('the form for a new row: nothing is saved behind it, and a refused value goes with it', async () => {
  const g = await start();
  g.select('new', 'title');
  g.key('N');
  g.type('New');
  g.key('Tab');
  g.select('new', 'rating');
  g.key('9');
  g.type('9');
  g.grid.commit(false);
  g.select('new', 'photo');
  g.key('Enter');
  await wait();
  const m = g.app.modals[0];
  assert.equal(String(m.controls.get('rating').getValue()), '9');
  m.controls.get('rating').setValue('3');
  new FakeElement('input').focus();
  await wait(200);
  assert.equal(g.writes(), 0);
  m.close();
  new FakeElement('input').focus();
  await wait(200);
  assert.equal(textOf(g.td('new', 'title')), 'New', 'still there after Cancel');
});
test('focus that lands on the cell itself keeps the editor working', async () => {
  const g = await start();
  g.select(1, 'title');
  g.key('Enter');
  g.type('One');
  g.td(1, 'title').focus();
  await wait(200);
  assert.ok(g.grid.editor);
  g.key('Enter');
  assert.equal(g.grid.editor, null);
  await wait();
  assert.match(g.row(1), /title: One/);
  g.select(1, 'title');
  g.key('Enter');
  g.type('Two');
  g.td(1, 'title').focus();
  new FakeElement('input').focus();
  await wait(200);
  assert.match(g.row(1), /title: Two/);
  g.select(1, 'title');
  g.key('Enter');
  g.td(1, 'title').focus();
  g.key('Escape');
  assert.equal(g.grid.editor, null);
});
test('pressing on part of an editor leaves the typing box in charge', async () => {
  const g = await start();
  g.select(1, 'genre');
  g.key('Enter');
  const press = (target) => { let stopped = false; dispatch(target, 'mousedown', { preventDefault: () => { stopped = true; } }); return stopped; };
  assert.equal(press(g.td(1, 'genre')), true);
  assert.equal(press(g.box()), false);
  assert.equal(press(g.td(2, 'title')), false);
});
test('going back to a cell and out again while it saves is not someone else', async () => {
  const g = await start({ late: true });
  g.select(1, 'rating');
  g.key('4');
  g.key('Tab');
  g.select(1, 'rating');
  g.key('Enter');
  g.key('Escape');
  g.key('3');
  g.key('Tab');
  await wait(120);
  assert.equal(g.app.modals.length, 0);
  assert.match(g.row(1), /rating: 3/);
});
test('letters typed with AltGr or Option start a cell', async () => {
  const g = await start();
  g.select(1, 'title');
  g.key('ł', { altKey: true, ctrlKey: true });
  assert.equal(g.box().value, 'ł');
  g.key('Escape');
  g.key('f', { ctrlKey: true });
  assert.equal(g.grid.editor, null);
});
