import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { libWithCovers } from './covers.mjs';
import { load, plain, fakeApp, fakeDocument, find, findAll, textOf, click, dispatch, notices, menus, noticeObjects, TFile } from './load.mjs';

const { SimpleDbPlugin, SdbRowFormModal, sdbAddUndoItem } = load(['SimpleDbPlugin', 'SdbRowFormModal', 'sdbAddUndoItem']);
const lib = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');
const P = 'Databases/library.sdb';
const start = async (files = {}) => {
  const { app } = fakeApp({ [P]: lib, ...files });
  app.modals = [];
  const p = new SimpleDbPlugin(app, { id: 'simple-db' });
  await p.onload();
  return { app, p };
};
const openForm = async (p, table, pk, options = {}) => { const m = p.openRowForm('library', table, pk, options); await m.ready; return m; };
const fieldEl = (m, name) => findAll(m.contentEl, '.sdb-field').find((f) => f.getAttr('data-field') === name);
const setText = (m, name, v) => { const i = find(fieldEl(m, name), 'input'); i.value = v; dispatch(i, 'input'); };
const button = (m, text) => findAll(m.contentEl, 'button').find((b) => textOf(b) === text);
test('a new row: defaults, live checks, Save disabled until valid, then saved', async () => {
  const { app, p } = await start();
  const m = await openForm(p, 'books', null);
  assert.equal(textOf(m.titleEl), 'New row in books');
  assert.equal(fieldEl(m, 'id'), undefined, 'ids are not shown');
  assert.equal(find(fieldEl(m, 'status'), 'select').value, 'unread');
  assert.equal(button(m, 'Save').disabled, true);
  setText(m, 'title', 'Mort');
  assert.equal(textOf(find(fieldEl(m, 'author_id'), '.sdb-field-error')), 'is required');
  click(findAll(fieldEl(m, 'author_id'), '.sdb-ref-option').find((o) => textOf(o) === 'Terry Pratchett'));
  setText(m, 'year', '99');
  assert.equal(textOf(find(fieldEl(m, 'year'), '.sdb-field-error')), 'must be at least 1000');
  setText(m, 'year', '1987');
  assert.equal(button(m, 'Save').disabled, false);
  click(button(m, 'Save'));
  click(button(m, 'Save'));
  await m.saving;
  assert.match(app.vault.text(P), /- \{ id: 6, title: Mort, author_id: 2, year: 1987, status: unread, owned: true \}/);
  assert.doesNotMatch(app.vault.text(P), /- \{ id: 7/);
  assert.equal(app.modals.includes(m), false);
});
test('editing a row; a referenced text key is read-only', async () => {
  const { app, p } = await start();
  const m = await openForm(p, 'books', 3);
  assert.equal(textOf(m.titleEl), 'Guards! Guards!');
  setText(m, 'title', 'Guards! Guards! (2)');
  click(button(m, 'Save'));
  await m.saving;
  assert.match(app.vault.text(P), /title: "?Guards! Guards! \(2\)"?/);
});
test('a change on disk meanwhile asks; Reload keeps the form open and says so', async () => {
  const { app, p } = await start();
  const m = await openForm(p, 'books', 1);
  app.vault.set(P, lib.replace('Guards! Guards!', 'Mort'));
  setText(m, 'title', 'Earthsea');
  click(button(m, 'Save'));
  await new Promise((r) => setTimeout(r, 10));
  const ask = app.modals[app.modals.length - 1];
  assert.equal(textOf(find(ask.contentEl, 'p')), 'library.sdb changed on disk since it was loaded');
  click(findAll(ask.contentEl, 'button').find((b) => textOf(b) === 'Reload'));
  await m.saving;
  assert.equal(textOf(find(m.contentEl, '.sdb-form-error')), "Reloaded from the file; your change wasn't saved");
  assert.match(app.vault.text(P), /Mort/);
  assert.doesNotMatch(app.vault.text(P), /title: Earthsea/);
});
test('Overwrite saves anyway', async () => {
  const { app, p } = await start();
  const m = await openForm(p, 'books', 1);
  app.vault.set(P, lib.replace('Guards! Guards!', 'Mort'));
  setText(m, 'title', 'Earthsea');
  click(button(m, 'Save'));
  await new Promise((r) => setTimeout(r, 10));
  click(findAll(app.modals[app.modals.length - 1].contentEl, 'button').find((b) => textOf(b) === 'Overwrite'));
  await m.saving;
  assert.match(app.vault.text(P), /title: Earthsea/);
});
test('a new row gets the next free id at the save, and nothing is said about it', async () => {
  const { app, p } = await start();
  const m = await openForm(p, 'books', null);
  await p.save('library', (d) => { d.tables.get('books').rows.push({ values: { id: null, title: 'Other', author_id: 1, status: 'read' }, extra: {}, cellPos: {} }); });
  setText(m, 'title', 'Mort');
  click(find(fieldEl(m, 'author_id'), '.sdb-ref-option'));
  notices.length = 0;
  click(button(m, 'Save'));
  await m.saving;
  assert.match(app.vault.text(P), /id: 7, title: Mort/);
  assert.deepEqual(plain(notices), []);
});

test('a row deleted meanwhile says so', async () => {
  const { app, p } = await start();
  const m = await openForm(p, 'books', 5);
  await p.save('library', (d) => { d.tables.get('books').rows = d.tables.get('books').rows.filter((r) => r.values.id !== 5); });
  setText(m, 'title', 'X');
  click(button(m, 'Save'));
  await m.saving;
  assert.equal(textOf(find(m.contentEl, '.sdb-form-error')), "The change wasn't saved: That row no longer exists");
});
test('ref picker: duplicate display text gets the key', async () => {
  const { p } = await start({ [P]: lib.replace('name: Sally Rooney', 'name: Terry Pratchett') });
  const m = await openForm(p, 'books', null);
  assert.deepEqual(findAll(fieldEl(m, 'author_id'), '.sdb-ref-option').map(textOf), ['Ursula K. Le Guin', 'Terry Pratchett (#2)', 'Terry Pratchett (#3)', 'New authors…']);
});

test('a double tap on New authors… opens one form; after it closes, another may open', async () => {
  const { app, p } = await start();
  const m = await openForm(p, 'books', null);
  const before = app.modals.length;
  click(find(fieldEl(m, 'author_id'), '.sdb-ref-new'));
  click(find(fieldEl(m, 'author_id'), '.sdb-ref-new'));
  assert.equal(app.modals.length, before + 1);
  app.modals[app.modals.length - 1].close();
  click(find(fieldEl(m, 'author_id'), '.sdb-ref-new'));
  assert.equal(app.modals.length, before + 1);
});

test('New authors… saves the author at once and selects it; cancelling the book keeps the author', async () => {
  const { app, p } = await start();
  const m = await openForm(p, 'books', null);
  click(find(fieldEl(m, 'author_id'), '.sdb-ref-new'));
  await new Promise((r) => setTimeout(r, 10));
  const inner = app.modals[app.modals.length - 1];
  await inner.ready;
  assert.equal(findAll(inner.contentEl, '.sdb-ref-new').length, 0);
  setText(inner, 'name', 'Iain Banks');
  click(button(inner, 'Save'));
  await inner.saving;
  await new Promise((r) => setTimeout(r, 10));
  assert.match(app.vault.text(P), /- \{ id: 4, name: Iain Banks \}/);
  assert.equal(textOf(find(fieldEl(m, 'author_id'), '.sdb-ref-option.is-selected')), 'Iain Banks');
  notices.length = 0;
  click(button(m, 'Cancel'));
  assert.deepEqual(plain(notices), ['The new row in authors was kept']);
});

test('deleting a referenced author is refused, with the rows named', async () => {
  const { app, p } = await start();
  assert.equal(await p.deleteRow('library', 'authors', 1), false);
  const m = app.modals[0];
  assert.equal(textOf(find(m.contentEl, 'p')), '2 rows in books refer to this row in authors. Delete or reassign them first.');
  assert.deepEqual(findAll(m.contentEl, 'li').map(textOf), ['books: A Wizard of Earthsea', 'books: The Dispossessed']);
  assert.deepEqual(findAll(m.contentEl, 'button').map(textOf), ['Close']);
  assert.match(app.vault.text(P), /Ursula/);
});
test('deleting a free row happens at once, and Undo puts it back once', async () => {
  const { app, p } = await start();
  const before = app.vault.text(P);
  noticeObjects.length = 0;
  assert.equal(await p.deleteRow('library', 'books', 5), true);
  assert.equal(app.modals.length, 0);
  const deleted = app.vault.text(P);
  assert.doesNotMatch(deleted, /Normal People/);
  const n = noticeObjects[0];
  assert.equal(n.message, 'Deleted Normal People');
  assert.equal(n.duration, 8000);
  const undo = find(n.noticeEl, 'button');
  assert.equal(textOf(undo), 'Undo');
  click(undo);
  click(undo);
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(n.hidden, true);
  assert.equal(app.vault.text(P), before);
  assert.equal(noticeObjects.length, 1);
});
test("an Undo that can't be done says why", async () => {
  const { p } = await start();
  await p.deleteRow('library', 'books', 5);
  const n = noticeObjects[noticeObjects.length - 1];
  await p.save('library', (d) => { d.tables.get('authors').rows = d.tables.get('authors').rows.filter((r) => r.values.id !== 3); });
  notices.length = 0;
  click(find(n.noticeEl, 'button'));
  await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(plain(notices), ["Couldn't undo: author_id: no row in authors has this key"]);
});
const undoItem = (p, db = 'library') => {
  const menu = { items: [], addItem(cb) { const i = { setTitle(t) { this.title = t; return this; }, setIcon() { return this; }, onClick(f) { this.run = f; return this; } }; cb(i); this.items.push(i); } };
  sdbAddUndoItem(menu, p, db);
  return menu.items[0];
};
test('Undo delete goes on, row after row, and follows a renamed file', async () => {
  const { app, p } = await start();
  const before = app.vault.text(P);
  assert.equal(undoItem(p), undefined);
  await p.deleteRow('library', 'books', 5);
  await p.deleteRow('library', 'books', 1);
  await app.vault.rename(P, 'Databases/shelf.sdb');
  assert.equal(undoItem(p), undefined);
  assert.equal(undoItem(p, 'shelf').title, 'Undo delete: A Wizard of Earthsea');
  const first = undoItem(p, 'shelf');
  notices.length = 0;
  await first.run();
  await first.run();
  assert.deepEqual(plain(notices), ['Put back A Wizard of Earthsea']);
  assert.equal(undoItem(p, 'shelf').title, 'Undo delete: Normal People');
  await undoItem(p, 'shelf').run();
  assert.equal(app.vault.text('Databases/shelf.sdb'), before);
  assert.equal(undoItem(p, 'shelf'), undefined);
});
test("a row that can't go back doesn't keep the others", async () => {
  const { p } = await start();
  await p.deleteRow('library', 'books', 1);
  await p.deleteRow('library', 'books', 5);
  await p.save('library', (d) => { d.tables.get('authors').rows = d.tables.get('authors').rows.filter((r) => r.values.id !== 3); });
  notices.length = 0;
  await undoItem(p).run();
  assert.match(notices[0], /^Couldn't undo: /);
  assert.equal(undoItem(p).title, 'Undo delete: A Wizard of Earthsea');
  await undoItem(p).run();
  assert.equal(undoItem(p).title, 'Undo delete: Normal People');
});
test('a delete that cannot happen says why', async () => {
  const { p } = await start();
  notices.length = 0;
  assert.equal(await p.deleteRow('library', 'books', 99), false);
  assert.deepEqual(plain(notices), ['That row no longer exists']);
  const ro = await start({ [P]: lib.replace('on_delete: restrict', 'on_delete: cascade') });
  notices.length = 0;
  assert.equal(await ro.p.deleteRow('library', 'books', 5), false);
  assert.deepEqual(plain(notices), ["library.sdb has problems, so it can't be changed"]);
});
test("an existing row's form can delete it; a new row's can't", async () => {
  const { app, p } = await start();
  assert.equal(button(await openForm(p, 'books', null), 'Delete'), undefined);
  let m = await openForm(p, 'authors', 1);
  click(button(m, 'Delete'));
  await new Promise((r) => setTimeout(r, 10));
  assert.ok(app.modals.includes(m), 'refused, so the form stays');
  m = await openForm(p, 'books', 5);
  click(button(m, 'Delete'));
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(app.modals.includes(m), false);
  assert.doesNotMatch(app.vault.text(P), /Normal People/);
});

test('validate lists errors then warnings, with lines', async () => {
  const { p } = await start({ [P]: lib.replace('on_delete: restrict', 'on_delete: cascade').replace('author_id: 3, year: 2018', 'author_id: 3, year: 99') });
  const m = p.openValidate('library');
  await m.ready;
  assert.equal(textOf(m.titleEl), 'Problems in library.sdb');
  const items = findAll(m.contentEl, '.sdb-problem');
  assert.equal(items[0].hasClass('sdb-problem-error'), true);
  assert.match(textOf(items[0]), /^line \d+, column \d+: books\.author_id: on_delete: cascade isn't supported yet; only restrict is$/);
  assert.equal(items[1].hasClass('sdb-problem-warning'), true);
  assert.match(textOf(items[1]), /books row 5, year: must be at least 1000/);
});
test('no problems', async () => {
  const { p } = await start();
  const m = p.openValidate('library');
  await m.ready;
  assert.equal(textOf(find(m.contentEl, '.sdb-no-problems')), 'No problems found');
});

// Final review fixes: the form writes only what was changed, and never over a change made elsewhere.
test('a change synced to another field while the form is open is kept', async () => {
  const { app, p } = await start();
  const m = await openForm(p, 'books', 1);
  app.vault.set(P, lib.replace('owned: true, rating: 4.5', 'owned: true, rating: 2.0'));
  await app.vault.trigger('modify', new TFile(P));
  setText(m, 'title', 'Earthsea');
  click(button(m, 'Save'));
  await m.saving;
  assert.match(app.vault.text(P), /title: Earthsea, author_id: 1, year: 1968, genre: \[fantasy\], status: read, owned: true, rating: 2\.0/);
});
test('the same field changed elsewhere asks; Reload shows the new value and writes nothing', async () => {
  const { app, p } = await start();
  const m = await openForm(p, 'books', 1);
  await p.save('library', (d) => { d.tables.get('books').rows[0].values.title = 'Theirs'; });
  setText(m, 'title', 'Mine');
  click(button(m, 'Save'));
  await new Promise((r) => setTimeout(r, 10));
  const ask = app.modals[app.modals.length - 1];
  assert.match(textOf(find(ask.contentEl, 'p')), /changed title in this row since the form opened/);
  click(findAll(ask.contentEl, 'button').find((b) => textOf(b) === 'Reload'));
  await m.saving;
  assert.equal(find(fieldEl(m, 'title'), 'input').value, 'Theirs');
  assert.match(app.vault.text(P), /title: Theirs/);
  assert.doesNotMatch(app.vault.text(P), /Mine/);
});
test('Reload after a file conflict refills the form from the file', async () => {
  const { app, p } = await start();
  const m = await openForm(p, 'books', 1);
  app.vault.set(P, lib.replace('A Wizard of Earthsea', 'From Sync'));
  setText(m, 'title', 'Mine');
  click(button(m, 'Save'));
  await new Promise((r) => setTimeout(r, 10));
  click(findAll(app.modals[app.modals.length - 1].contentEl, 'button').find((b) => textOf(b) === 'Reload'));
  await m.saving;
  assert.equal(find(fieldEl(m, 'title'), 'input').value, 'From Sync');
});
test('values the user never touched are written back as they were, even bad ones', async () => {
  const { app, p } = await start({ [P]: lib.replace('status: unread, owned: true }', 'status: finished, owned: "yes" }') });
  const m = await openForm(p, 'books', 5);
  setText(m, 'title', 'Normal People 2');
  assert.equal(button(m, 'Save').disabled, false);
  click(button(m, 'Save'));
  await m.saving;
  assert.match(app.vault.text(P), /title: Normal People 2, author_id: 3, year: 2018, genre: \[literary\], status: finished, owned: "yes" \}/);
});
test('a ref to a row deleted meanwhile is refused at save', async () => {
  const { app, p } = await start();
  await p.save('library', (d) => { sdbInsertRowFn(d); });
  const m = await openForm(p, 'books', null);
  setText(m, 'title', 'X');
  click(findAll(fieldEl(m, 'author_id'), '.sdb-ref-option').find((o) => textOf(o) === 'Iain Banks'));
  await p.save('library', (d) => { d.tables.get('authors').rows = d.tables.get('authors').rows.filter((r) => r.values.id !== 4); });
  click(button(m, 'Save'));
  await m.saving;
  assert.equal(textOf(find(m.contentEl, '.sdb-form-error')), "The change wasn't saved: author_id: no row in authors has this key");
  assert.doesNotMatch(app.vault.text(P), /title: X/);
});
function sdbInsertRowFn(d) {
  const a = d.tables.get('authors');
  a.rows.push({ values: { id: 4, name: 'Iain Banks' }, extra: {}, pos: null, cellPos: {} });
  a.nextId = 5;
}

test('a link field\'s label says it links to a note', async () => {
  const { p } = await start();
  const m = await openForm(p, 'authors', 1);
  assert.equal(textOf(find(fieldEl(m, 'note'), 'label')), 'note (link to a note)');
});

test('a half-typed date blocks Save, even on an optional field that was empty', async () => {
  const { app, p } = await start({ [P]: lib.replace(', born: "1948-04-28" }', ' }') });
  const m = await openForm(p, 'authors', 2);
  const date = find(fieldEl(m, 'born'), 'input');
  date.validity = { badInput: true };
  dispatch(date, 'input');
  assert.equal(textOf(find(fieldEl(m, 'born'), '.sdb-field-error')), 'Finish the date, or clear it');
  assert.equal(button(m, 'Save').disabled, true);
  date.validity = { badInput: false };
  date.value = '1948-04-28';
  dispatch(date, 'input');
  assert.equal(button(m, 'Save').disabled, false);
  click(button(m, 'Save'));
  await m.saving;
  assert.match(app.vault.text(P), /id: 2, name: Terry Pratchett, country: UK, born: "1948-04-28"/);
});

async function coverForm(data) {
  const { app } = fakeApp({ [P]: libWithCovers({}), 'Attachments/covers/a b.png': 'png', 'Attachments/x.jpg': 'jpg', 'Notes/n.md': 'n' });
  if (data) app.pluginData = data;
  app.modals = [];
  const p = new SimpleDbPlugin(app, { id: 'simple-db' });
  await p.onload();
  const m = await openForm(p, 'books', 1);
  return { app, m, field: fieldEl(m, 'cover') };
}
test('choose an image file', async () => {
  const { app, field } = await coverForm();
  const choose = find(field, 'button.sdb-image-choose');
  assert.equal(textOf(choose), 'Choose…');
  click(choose);
  const pick = app.modals.find((x) => x.constructor.name === 'SdbPickModal');
  assert.deepEqual(plain(pick.shown.map((i) => i.label)).sort(), ['a b.png', 'x.jpg']);
  pick.input.value = 'a b';
  dispatch(pick.input, 'input');
  dispatch(pick.input, 'keydown', { key: 'Enter' });
  assert.equal(find(field, 'input').value, '[[Attachments/covers/a b.png]]');
  assert.equal(find(find(field, '.sdb-image-preview'), 'img').getAttr('src'), 'app://local/Attachments/covers/a b.png');
});
test('preview says what is wrong', async () => {
  let { m, field } = await coverForm();
  setText(m, 'cover', '[[gone.png]]');
  assert.equal(textOf(find(field, '.sdb-image-problem')), 'File not found: gone.png');
  ({ m, field } = await coverForm({ blockWebImages: true }));
  setText(m, 'cover', 'https://e.com/a.png');
  assert.equal(textOf(find(field, '.sdb-image-problem')), 'Web images are blocked in settings');
  assert.ok(findAll(m.contentEl, 'img').every((i) => !String(i.getAttr('src')).startsWith('https:')));
  setText(m, 'cover', 'not an image');
  assert.equal(find(find(field, '.sdb-image-preview'), 'img'), null);
  assert.equal(find(field, '.sdb-image-problem'), null);
});

// Screen readers (SPEC §9 "Keyboard, screen readers and touch").
const firstInput = (f) => find(f, 'input') || find(f, 'select') || find(f, 'textarea');
test('each field\'s label names its input', async () => {
  // genre as multichoice here, to see the group of boxes labelled too
  const { p } = await start({ [P]: lib.replace('type: tags', 'type: multichoice') });
  const m = await openForm(p, 'books', null);
  let tied = 0;
  for (const f of findAll(m.contentEl, '.sdb-field')) {
    const label = find(f, 'label');
    if (f.getAttr('data-field') === 'genre') {
      const group = find(f, '.sdb-multi');
      assert.deepEqual([group.getAttr('role'), group.getAttr('aria-labelledby')], ['group', label.getAttr('id')]);
      assert.ok(label.getAttr('id'));
      continue;
    }
    const input = firstInput(f);
    if (!input) continue;
    assert.ok(input.getAttr('id'), f.getAttr('data-field'));
    assert.equal(label.getAttr('for'), input.getAttr('id'), f.getAttr('data-field'));
    tied += 1;
  }
  assert.ok(tied >= 5, `${tied} fields tied`);
});
test('errors are tied to their field', async () => {
  const { p } = await start();
  const m = await openForm(p, 'books', null);
  const year = find(fieldEl(m, 'year'), 'input');
  const err = find(fieldEl(m, 'year'), '.sdb-field-error');
  assert.ok(err.getAttr('id'));
  assert.equal(year.getAttr('aria-describedby'), err.getAttr('id'));
  setText(m, 'year', '99');
  assert.equal(year.getAttr('aria-invalid'), 'true');
  setText(m, 'year', '1999');
  assert.equal(year.getAttr('aria-invalid'), null);
});
test('every error line is announced (role alert)', () => {
  const o = JSON.parse(fs.readFileSync('tools/files.json', 'utf8'));
  const bad = [];
  for (const f of o.js) {
    fs.readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
      if (line.includes("cls: 'sdb-form-error'") && !line.includes("role: 'alert'")) bad.push(`${f}:${i + 1}`);
    });
  }
  assert.deepEqual(bad, []);
});

// The simple form (SPEC §14.6).
const notesDb = `version: 1
tables:
  books:
    label: Books
    fields:
      id: { type: autoindex }
      title: { type: text, label: Title, required: true }
      notes: { type: text, label: Notes, multiline: true }
    rows:
      - { id: 1, title: The Moonstone, notes: "one\\ntwo" }
      - { id: 2, notes: no title }
`;
const startNotes = async () => {
  const t = await start({ 'Databases/mine.sdb': notesDb });
  t.open = async (pk) => { const m = t.p.openRowForm('mine', 'books', pk); await m.ready; return m; };
  return t;
};
test('names sit beside their inputs; a multi-line box is wide; titles name the row', async () => {
  const { open } = await startNotes();
  const m = await open(1);
  assert.equal(textOf(m.titleEl), 'The Moonstone');
  for (const f of findAll(m.contentEl, '.sdb-field')) {
    assert.deepEqual(f.children.map((c) => c.localName + (c.hasClass('sdb-field-main') ? '.main' : '')), ['label', 'div.main']);
    assert.ok(find(find(f, '.sdb-field-main'), '.sdb-field-error'));
  }
  assert.equal(fieldEl(m, 'notes').hasClass('sdb-field-wide'), true);
  assert.equal(fieldEl(m, 'title').hasClass('sdb-field-wide'), false);
  assert.equal(textOf((await open(2)).titleEl), 'no title');
  assert.equal(textOf((await open(null)).titleEl), 'New row in Books');
});
test('a multi-line box keeps Enter; Mod+Enter saves; line breaks survive', async () => {
  const { app, p, open } = await startNotes();
  const m = await open(1);
  const box = find(fieldEl(m, 'notes'), 'textarea');
  assert.equal(box.value, 'one\ntwo');
  box.value = 'one\ntwo: #3';
  dispatch(box, 'input');
  dispatch(box, 'keydown', { key: 'Enter' });
  await m.saving;
  assert.ok(app.modals.includes(m), 'Enter starts a new line');
  dispatch(box, 'keydown', { key: 'Enter', ctrlKey: true });
  await m.saving;
  assert.equal(app.modals.includes(m), false);
  assert.equal((await p.registry.get('mine')).db.tables.get('books').rows[0].values.notes, 'one\ntwo: #3');
});
test('a save that fails names the column by its label', async () => {
  const { p, open } = await startNotes();
  const m = await open(1);
  await p.save('mine', (d) => { d.tables.get('books').fields[1].options.max_length = 3; });
  const t = find(fieldEl(m, 'title'), 'input');
  t.value = 'Longer';
  dispatch(t, 'input');
  click(button(m, 'Save'));
  await m.saving;
  assert.equal(textOf(find(m.contentEl, '.sdb-form-error')), "The change wasn't saved: Title: must be at most 3 characters");
});
