import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain } from './load.mjs';

const S = load(['sdbApplySchemaOps', 'sdbDescribeOp', 'sdbLoadDatabase', 'sdbSerialize']);
const lib = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');
const L = () => S.sdbLoadDatabase(lib, 'library', 'l.yaml');
const now = new Date(2026, 11, 1, 9, 0, 0);
const A = (ops, updateQueries = true, db = L()) => { const r = S.sdbApplySchemaOps(db, ops, { now, updateQueries }); return { db, r, text: S.sdbSerialize(db) }; };
test('rename a field: values, display, queries and views follow', () => {
  const { text } = A([{ op: 'renameField', table: 'authors', field: 'name', to: 'full_name' }]);
  assert.match(text, /- \{ id: 1, full_name: Ursula K\. Le Guin/);
  assert.match(text, /display: full_name/);
  assert.match(text, /SELECT b\.title, a\.full_name AS author/);
  assert.doesNotMatch(text, /a\.name/);
});
test('rename without updating queries leaves them', () => {
  assert.match(A([{ op: 'renameField', table: 'authors', field: 'name', to: 'full_name' }], false).text, /SELECT b\.title, a\.name AS author/);
});
test('rename a table: refs, default_table and queries follow; order kept', () => {
  const db = L();
  db.defaultTable = 'authors';
  const { text } = A([{ op: 'renameTable', table: 'authors', to: 'writers' }], true, db);
  assert.match(text, /default_table: writers/);
  assert.match(text, /tables:\n  writers:/);
  assert.match(text, /table: writers/);
  assert.match(text, /JOIN writers AS a/);
});
test('add, remove and retype fields; failures kept and listed', () => {
  const { text, r } = A([
    { op: 'addField', table: 'books', field: { name: 'shelf', type: 'text', default: 'A1' } },
    { op: 'removeField', table: 'books', field: 'rating' },
    { op: 'changeType', table: 'books', field: 'year', type: 'text', options: {} },
    { op: 'changeType', table: 'books', field: 'status', type: 'boolean', options: {} },
  ]);
  assert.match(text, /- \{ id: 1, title: A Wizard of Earthsea, author_id: 1, year: "1968", genre: \[fantasy\], status: read, owned: true, shelf: A1 \}/);
  assert.deepEqual(plain(r.failed), [{ table: 'books', field: 'status', keys: [1, 2, 3, 5] }]);
  assert.doesNotMatch(text, /rating:/); // saved queries keep naming it: the report says so (Task 4)
  assert.doesNotMatch(text, /default: unread/);
});
test('removing a display field clears display', () => {
  assert.doesNotMatch(A([{ op: 'removeField', table: 'authors', field: 'name' }]).text, /display: name/);
});
test('refusals', () => {
  const R = (ops) => { try { A(ops); } catch (e) { return e.message; } return null; };
  assert.equal(R([{ op: 'removeTable', table: 'authors' }]), 'authors can\'t be removed: books.author_id refers to it');
  assert.equal(R([{ op: 'removeField', table: 'books', field: 'id' }]), "books.id can't be removed: it is the table's key");
  assert.equal(R([{ op: 'changeType', table: 'books', field: 'id', type: 'number', options: {} }]), "books.id can't change type: it is the table's key");
  assert.equal(R([{ op: 'addField', table: 'books', field: { name: 'title', type: 'text' } }]), 'books already has a field called title');
  assert.equal(R([{ op: 'addField', table: 'books', field: { name: '1x', type: 'text' } }]), "'1x' isn't a valid name: use letters, digits and _, starting with a letter");
  assert.equal(R([{ op: 'addField', table: 'books', field: { name: 'n', type: 'autoindex' } }]), 'An autoindex field comes only with a new table');
  assert.equal(R([{ op: 'addTable', table: 'books', key: { name: 'id', type: 'autoindex' } }]), 'There is already a table called books');
  assert.equal(R(Array.from({ length: 8 }, (_, i) => ({ op: 'addField', table: 'books', field: { name: `f${i}`, type: 'text' } }))), "books can't have more than 15 fields");
});
test('staged changes interact in order', () => {
  const { text } = A([{ op: 'addField', table: 'books', field: { name: 'isbn', type: 'text' } }, { op: 'renameField', table: 'books', field: 'isbn', to: 'code' },
    { op: 'addTable', table: 'loans', key: { name: 'id', type: 'autoindex' } }, { op: 'addField', table: 'loans', field: { name: 'book', type: 'ref', options: { table: 'books' } } }]);
  assert.match(text, /      code:\n        type: text\n/);
  assert.match(text, /  loans:\n    next_id: 1\n    fields:\n      id:\n        type: autoindex\n      book:\n        type: ref\n        table: books\n    rows: \[\]/);
});
test('describe', () => {
  assert.deepEqual(plain([{ op: 'renameField', table: 'books', field: 'title', to: 'name' }, { op: 'addField', table: 'books', field: { name: 'isbn', type: 'text' } }, { op: 'changeType', table: 'books', field: 'year', type: 'float' }].map(S.sdbDescribeOp)),
    ['Rename field books.title to name', 'Add field books.isbn (text)', 'Change books.year to float']);
});
