// The grid's model (SPEC §14.3): order, search, moving, and cells typed but not saved.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain } from './load.mjs';

const G = load(['SdbGridModel', 'SDB_DRAFT', 'sdbLoadDatabase', 'sdbInsertRow', 'sdbDeleteRow', 'sdbRestoreRow', 'sdbUpdateRow', 'sdbSerialize', 'SDB_TEMPLATES', 'sdbTemplateText']);
const D = G.SDB_DRAFT;
const text = `version: 1
tables:
  books:
    fields:
      id: { type: autoindex }
      title: { type: text, label: Title, required: true }
      genre: { type: tags, label: Genre }
      status: { type: choice, label: Status, options: [Want, Read], default: Want }
      finished: { type: date, label: Finished }
      rating: { type: number, label: Rating, min: 1, max: 5 }
      kept: { type: boolean, label: Kept }
    rows:
      - { id: 1, title: War and Peace, status: Read, finished: 2026-03-04, rating: 5 }
      - { id: 2, title: Emma, genre: [Warm, Fiction], rating: 2 }
      - { id: 3, title: Dune, status: Want }
      - { id: 4, title: Arthur, rating: 4 }
`;
const L = (t = text) => G.sdbLoadDatabase(t, 'books', 'books.sdb');
const model = (db = L(), dateFormat = 'DD/MM/YYYY') => {
  const m = new G.SdbGridModel('books', { dateFormat });
  m.load(db);
  return m;
};
const at = (m) => [m.cell.pk === D ? 'draft' : m.cell.pk, m.cell.field];
const go = (m, pk, field, key) => {
  m.select(pk, field);
  return m.move(key) === null ? null : at(m);
};

test('columns and rows', () => {
  const m = model();
  assert.deepEqual(plain(m.columns.map((f) => f.name)), ['title', 'genre', 'status', 'finished', 'rating', 'kept']);
  assert.deepEqual(plain(m.rows), [1, 2, 3, 4]);
  assert.equal(m.canAdd, true);
  assert.equal(m.full, false);
  assert.deepEqual(at(m), [1, 'title']);
});
test('moving', () => {
  const m = model();
  for (const [pk, field, key, want] of [
    [1, 'kept', 'next', [2, 'title']], [4, 'kept', 'next', ['draft', 'title']], [D, 'kept', 'next', ['draft', 'title']],
    [1, 'title', 'previous', null], [2, 'title', 'previous', [1, 'kept']], [D, 'title', 'previous', [4, 'kept']],
    [4, 'status', 'down', ['draft', 'status']], [D, 'status', 'down', ['draft', 'status']], [1, 'status', 'up', [1, 'status']],
    [D, 'status', 'up', [4, 'status']], [1, 'title', 'left', [1, 'title']], [1, 'kept', 'right', [1, 'kept']], [1, 'title', 'right', [1, 'genre']],
  ]) assert.deepEqual(go(m, pk, field, key), want, `${String(pk)} ${field} ${key}`);
  const ro = model(L(text.replace('max: 5', 'max: 0')));
  assert.equal(ro.canAdd, false);
  assert.equal(go(ro, 4, 'kept', 'next'), null);
  assert.deepEqual(go(ro, 4, 'kept', 'down'), [4, 'kept']);
});
test('search looks in every column as it is shown', () => {
  const m = model();
  for (const [q, want] of [['war', [1, 2]], ['WANT', [3]], ['04/03', [1]], ['fiction', [2]], ['', [1, 2, 3, 4]], ['  emma ', [2]], ['✓', []]]) {
    m.setSearch(q);
    assert.deepEqual(plain(m.rows), want, q);
  }
});
test('sorting puts empty values last both ways', () => {
  const m = model();
  m.setSort('rating', false);
  assert.deepEqual(plain(m.rows), [2, 4, 1, 3]);
  m.setSort('rating', true);
  assert.deepEqual(plain(m.rows), [1, 4, 2, 3]);
  assert.deepEqual(plain(m.sort), { field: 'rating', desc: true });
  m.clearSort();
  assert.deepEqual(plain(m.rows), [1, 2, 3, 4]);
});
test('rows stay put until the sort or search changes', () => {
  const db = L();
  const m = model(db);
  m.setSort('title', false);
  assert.deepEqual(plain(m.rows), [4, 3, 2, 1]);
  G.sdbUpdateRow(db, 'books', 4, { title: 'Zorba' });
  G.sdbInsertRow(db, 'books', { title: 'Aaa' });
  m.load(db);
  assert.deepEqual(plain(m.rows), [4, 3, 2, 1, 5]);
  m.setSort('title', false);
  assert.deepEqual(plain(m.rows), [5, 3, 2, 1, 4]);
  m.setSearch('war');
  G.sdbUpdateRow(db, 'books', 1, { title: 'Peace' });
  m.load(db);
  assert.deepEqual(plain(m.rows), [2, 1]);
  m.setSearch('war ');
  assert.deepEqual(plain(m.rows), [2]);
});
test('a deleted row that comes back goes back to its place', () => {
  const db = L();
  const m = model(db);
  m.setSort('title', false);
  m.select(2, 'genre');
  const removed = G.sdbDeleteRow(db, 'books', 2);
  m.load(db);
  assert.deepEqual(plain(m.rows), [4, 3, 1]);
  assert.deepEqual(at(m), [1, 'genre'], 'the row now in its place is selected');
  G.sdbRestoreRow(db, 'books', removed);
  m.load(db);
  assert.deepEqual(plain(m.rows), [4, 3, 2, 1]);
});
test('a value that is not valid waits in its cell', () => {
  const db = L();
  const m = model(db);
  const r = m.edit(1, 'rating', 7);
  assert.deepEqual(plain(r), { ok: false, message: "Rating: must be at most 5. That cell isn't saved yet." });
  assert.deepEqual(plain(m.pendingAt(1, 'rating')), { raw: 7, message: r.message });
  assert.equal(m.valueAt(1, 'rating'), 5);
  assert.equal(m.edit(1, 'title', ' ').message, "Title must be filled in. That cell isn't saved yet.");
  m.discard(1, 'title');
  assert.equal(m.pendingAt(1, 'title'), null);
  assert.deepEqual(plain(m.load(db).lost), []);
  db.tables.get('books').rows.shift();
  assert.deepEqual(plain(m.load(db).lost), [{ pk: 1, field: 'rating' }]);
  assert.equal(m.pendingAt(1, 'rating'), null);
});
test('a checked value shows at once, and a save that fails marks it', () => {
  const db = L();
  const m = model(db);
  assert.deepEqual(plain(m.edit(1, 'rating', 3)), { ok: true, value: 3 });
  assert.equal(m.valueAt(1, 'rating'), 3);
  m.load(db);
  assert.equal(m.valueAt(1, 'rating'), 3, 'still on its way to the file');
  m.edit(1, 'rating', 4);
  m.saved(1, 'rating', 3);
  assert.equal(m.valueAt(1, 'rating'), 4, 'an older save finishing leaves the newer value');
  m.failed(1, 'rating', 4, 'disk full');
  assert.deepEqual(plain(m.pendingAt(1, 'rating')), { raw: 4, message: 'disk full' });
});
test('the empty last row', () => {
  const m = model();
  assert.equal(m.draftReady().state, 'empty');
  m.edit(D, 'kept', true);
  m.edit(D, 'kept', false);
  assert.equal(m.draftReady().state, 'empty');
  m.edit(D, 'rating', 3);
  assert.deepEqual(plain(m.draftReady()), { state: 'blocked', field: 'title', message: 'Title must be filled in' });
  m.edit(D, 'title', 'Ulysses');
  const r = plain(m.draftReady());
  assert.equal(r.state, 'ready');
  assert.deepEqual(r.values, { title: 'Ulysses', status: 'Want', rating: 3 });
  m.edit(D, 'rating', 9);
  assert.equal(m.draftReady().field, 'rating');
  assert.equal(m.draftReady().state, 'blocked');
  assert.deepEqual(plain(m.draftValues()), { rating: 3, title: 'Ulysses' }, 'the last value accepted');
  m.clearDraft();
  assert.equal(m.draftReady().state, 'empty');
});
test('500 rows is full', () => {
  const db = L();
  while (db.tables.get('books').rows.length < 500) G.sdbInsertRow(db, 'books', { title: 'x' });
  const m = model(db);
  assert.equal(m.full, true);
  assert.equal(m.canAdd, false);
});
test('a read-only file with repeated or missing ids still shows every row', () => {
  const db = L(text.replace('id: 2,', 'id: 1,').replace('id: 3, ', ''));
  assert.equal(db.status, 'readonly');
  const m = model(db);
  assert.deepEqual(plain(m.rows.map((pk) => m.valueAt(pk, 'title'))).sort(), ['Arthur', 'Dune', 'Emma', 'War and Peace']);
});
test('a column removed elsewhere', () => {
  const m = model();
  m.select(2, 'genre');
  m.edit(1, 'rating', 9);
  m.setSort('rating', false);
  m.load(L(text.replace(/ {6}(genre|rating): .*\n/g, '').replace(/, rating: \d|genre: \[.*?\], ?/g, '').replace(/, genre: \[.*?\]/, '')));
  assert.deepEqual(at(m), [2, 'title']);
  assert.equal(m.sort, null);
  assert.equal(m.pendingAt(1, 'rating'), null);
});
test('big tables are quick', () => {
  const fields = Array.from({ length: 14 }, (_, i) => `      f${i}: { type: text }`).join('\n');
  const row = (id) => `      - { id: ${id}, ${Array.from({ length: 14 }, (_, i) => `f${i}: value ${id} ${i}`).join(', ')} }`;
  const db = L(`version: 1\ntables:\n  books:\n    fields:\n      id: { type: autoindex }\n${fields}\n    rows:\n${Array.from({ length: 500 }, (_, i) => row(i + 1)).join('\n')}\n`);
  assert.equal(db.status, 'ok');
  const m = new G.SdbGridModel('books', { dateFormat: 'YYYY-MM-DD' });
  const time = (fn) => { const t = performance.now(); fn(); return performance.now() - t; };
  assert.ok(time(() => m.load(db)) < 100);
  assert.ok(time(() => m.setSearch('value 49')) < 100);
  assert.equal(m.rows.length, 11);
});
