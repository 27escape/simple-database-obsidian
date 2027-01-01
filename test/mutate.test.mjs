import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain } from './load.mjs';

const M = load(['sdbFindRow', 'sdbKeyIsReferenced', 'sdbDefaultValues', 'sdbInsertRow', 'sdbUpdateRow', 'sdbPlanDelete', 'sdbDeleteRow', 'sdbRestoreRow', 'sdbApplySchemaOps', 'sdbLoadDatabase', 'sdbSerialize']);
const lib = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');
const L = (t = lib) => M.sdbLoadDatabase(t, 'library', 'l.sdb');
const books = (db) => db.tables.get('books');
test('insert gives the next id and moves next_id; tags grow', () => {
  const db = L();
  assert.equal(M.sdbInsertRow(db, 'books', { id: 99, title: 'Mort', author_id: 2, genre: ['comedy', 'satire'], rating: null }), 6);
  assert.equal(books(db).nextId, 7);
  assert.deepEqual(plain(M.sdbFindRow(books(db), 6).values), { id: 6, title: 'Mort', author_id: 2, genre: ['comedy', 'satire'] });
  assert.deepEqual(plain(books(db).fields.find((f) => f.name === 'genre').options.options), ['fantasy', 'sci-fi', 'literary', 'comedy', 'satire']);
  assert.match(M.sdbSerialize(db), /- \{ id: 6, title: Mort, author_id: 2, genre: \[comedy, satire\] \}/);
});
test('a tags field without options starts its list from the tags already used, then the new ones', () => {
  const db = L(lib.replace('        type: tags\n        options: [fantasy, sci-fi, literary, comedy]\n', '        type: tags\n'));
  assert.equal(books(db).fields.find((f) => f.name === 'genre').options.options, undefined);
  M.sdbUpdateRow(db, 'books', 2, { genre: ['fantasy', 'horror'] });
  assert.deepEqual(plain(books(db).fields.find((f) => f.name === 'genre').options.options), ['fantasy', 'horror', 'comedy', 'literary']);
});
test('update sets, clears and refuses', () => {
  const db = L();
  M.sdbUpdateRow(db, 'books', 1, { title: 'Earthsea', rating: null });
  assert.deepEqual(plain(M.sdbFindRow(books(db), 1).values).title, 'Earthsea');
  assert.equal('rating' in M.sdbFindRow(books(db), 1).values, false);
  assert.throws(() => M.sdbUpdateRow(db, 'books', 4, { title: 'x' }), { message: 'That row no longer exists' });
  assert.throws(() => M.sdbUpdateRow(db, 'books', 1, { id: 50 }), { message: "The key can't change: other rows refer to this row" });
});
test('text keys: editable until referenced', () => {
  const t = 'version: 1\ntables:\n  c:\n    primary_key: code\n    fields:\n      code: { type: text, required: true, unique: true }\n    rows:\n      - { code: UK }\n      - { code: US }\n  p:\n    next_id: 2\n    fields:\n      id: { type: autoindex }\n      c: { type: ref, table: c }\n    rows:\n      - { id: 1, c: UK }\n';
  const db = L(t);
  assert.equal(M.sdbKeyIsReferenced(db, 'c', 'UK'), true);
  assert.throws(() => M.sdbUpdateRow(db, 'c', 'UK', { code: 'GB' }), { message: "The key can't change: other rows refer to this row" });
  M.sdbUpdateRow(db, 'c', 'US', { code: 'USA' });
  assert.ok(M.sdbFindRow(db.tables.get('c'), 'USA'));
});
test('plan delete: restrict blockers named', () => {
  const db = L();
  const plan = M.sdbPlanDelete(db, 'authors', 1);
  assert.deepEqual(plain(plan.blockers), [{ table: 'books', field: 'author_id', keys: [1, 2] }]);
  assert.equal(plan.message, '2 rows in books refer to this row in authors. Delete or reassign them first.');
  assert.equal(M.sdbPlanDelete(db, 'authors', 3).message, '1 row in books refers to this row in authors. Delete or reassign them first.');
  assert.throws(() => M.sdbDeleteRow(db, 'authors', 1), { message: plan.message });
  M.sdbDeleteRow(db, 'books', 5);
  assert.equal(M.sdbFindRow(books(db), 5), null);
  assert.equal(M.sdbPlanDelete(db, 'authors', 3).message, null);
});
test('defaults: fixed values, today, now, next id', () => {
  const db = L(lib.replace('      born:\n        type: date\n', '      born:\n        type: date\n        default: today\n'));
  const now = new Date(2026, 11, 1, 9, 30, 0);
  assert.deepEqual(plain(M.sdbDefaultValues(db, 'books', now)), { id: 6, status: 'unread', owned: true });
  assert.deepEqual(plain(M.sdbDefaultValues(db, 'authors', now)), { id: 4, born: '2026-12-01' });
});
test('a full table takes no new row', () => {
  const rows = Array.from({ length: 500 }, (_, i) => `      - { id: ${i + 1} }`).join('\n');
  const db = L(`version: 1\ntables:\n  t:\n    next_id: 501\n    fields:\n      id: { type: autoindex }\n    rows:\n${rows}\n`);
  assert.throws(() => M.sdbInsertRow(db, 't', {}), { message: 't has 500 rows, the limit' });
});

test('a deleted row can be put back exactly where it was', () => {
  const db = L(lib.replace('title: The Dispossessed,', 'title: The Dispossessed, shelf: 3,'));
  const before = M.sdbSerialize(db);
  const removed = M.sdbDeleteRow(db, 'books', 2);
  assert.notEqual(M.sdbSerialize(db), before);
  M.sdbRestoreRow(db, 'books', removed);
  assert.equal(M.sdbSerialize(db), before);
  assert.equal(books(db).rows[removed.index].values.id, 2);
});
test('a row with a bad value from the file can still be put back', () => {
  const db = L(lib.replace('status: unread, owned: true }', 'status: finished, owned: "yes" }'));
  const before = M.sdbSerialize(db);
  M.sdbRestoreRow(db, 'books', M.sdbDeleteRow(db, 'books', 5));
  assert.equal(M.sdbSerialize(db), before);
});
test('a row goes back after the columns have changed', () => {
  const t = 'version: 1\ntables:\n  t:\n    fields:\n      id: { type: autoindex }\n      a: { type: text, label: A }\n      b: { type: text, label: B }\n      c: { type: text }\n    rows:\n      - { id: 1, a: "5", b: lots, c: x }\n';
  const change = (ops) => {
    const db = L(t);
    const removed = M.sdbDeleteRow(db, 't', 1);
    M.sdbApplySchemaOps(db, ops);
    const lost = plain(M.sdbRestoreRow(db, 't', removed));
    return { lost, values: plain(db.tables.get('t').rows[0].values) };
  };
  const number = (field) => ({ op: 'changeType', table: 't', field, type: 'number', options: {} });
  assert.deepEqual(change([number('a'), number('b')]), { lost: [], values: { id: 1, a: 5, b: 'lots', c: 'x' } });
  assert.deepEqual(change([{ op: 'removeField', table: 't', field: 'b' }]), { lost: ['B'], values: { id: 1, a: '5', c: 'x' } });
  assert.deepEqual(change([{ op: 'addField', table: 't', field: { name: 'd', type: 'text', default: 'new', options: {} } }]).values, { id: 1, a: '5', b: 'lots', c: 'x', d: 'new' });
});
test('a row that no longer fits is not put back', () => {
  const t = 'version: 1\ntables:\n  t:\n    fields:\n      id: { type: autoindex }\n      code: { type: text, label: Code, unique: true }\n    rows:\n      - { id: 1, code: a }\n      - { id: 2, code: b }\n';
  const gone = () => { const db = L(t); return { db, removed: M.sdbDeleteRow(db, 't', 1) }; };
  let { db, removed } = gone();
  M.sdbUpdateRow(db, 't', 2, { code: 'a' });
  assert.throws(() => M.sdbRestoreRow(db, 't', removed), { message: /^Code: / });
  ({ db, removed } = gone());
  db.tables.get('t').rows[0].values.id = 1;
  assert.throws(() => M.sdbRestoreRow(db, 't', removed), { message: 'another row now has its place' });
  ({ db, removed } = gone());
  while (db.tables.get('t').rows.length < 500) M.sdbInsertRow(db, 't', {});
  assert.throws(() => M.sdbRestoreRow(db, 't', removed), { message: 't has 500 rows, the limit' });
  ({ db, removed } = gone());
  db.tables.delete('t');
  assert.throws(() => M.sdbRestoreRow(db, 't', removed), { message: "No table 't'" });
});
