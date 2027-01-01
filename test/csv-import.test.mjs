import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain } from './load.mjs';

const { sdbParseCsv, sdbLoadDatabase, sdbCsvImportInto, sdbCsvPreview, sdbCsvSameOutcome, sdbInsertRow } = load(['sdbParseCsv', 'sdbLoadDatabase', 'sdbCsvImportInto', 'sdbCsvPreview', 'sdbCsvSameOutcome', 'sdbInsertRow']);
const lib = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');
const now = new Date(2026, 11, 2, 9, 30);
const fresh = (text = lib) => sdbLoadDatabase(text, 'library', 'Databases/library.sdb');
const csv = (t) => sdbParseCsv(t).rows;
const books = (db) => db.tables.get('books');
const row = (db, id) => plain(books(db).rows.find((r) => r.values.id === id).values);
const imp = (db, text, table = 'books') => plain(sdbCsvImportInto(db, table, csv(text), now));

test('mapping', () => {
  const r = imp(fresh(), 'Title, year,Author_ID,notes\nDune,1965,1,x\n');
  assert.deepEqual(r.mapping, [{ column: 'Title', field: 'title' }, { column: 'year', field: 'year' }, { column: 'Author_ID', field: 'author_id' }, { column: 'notes', field: null }]);
  assert.deepEqual(imp(fresh(), 'title,title\nx,y\n'), { ok: false, message: "Column 'title' appears twice" });
  assert.deepEqual(imp(fresh(), 'foo;bar\n1;2\n'), { ok: false, message: "No columns match the columns of books; the file may use semicolons, which Simple DB doesn't read" });
  assert.deepEqual(imp(fresh(), 'foo,bar\n1,2\n'), { ok: false, message: 'No columns match the columns of books' });
  const labelled = fresh(lib.replace('      year:\n        type: number', '      year:\n        label: Published\n        type: number'));
  assert.equal(imp(labelled, 'title,author_id,published\nDune,1,1965\n').mapping[2].field, 'year');
});

test('cells convert like the form', () => {
  const db = fresh();
  const r = imp(db, 'title,author_id,year,owned,genre,rating,status\nA,1, 1 987 ,yes,fantasy; new-tag;,"4,5",\nB,1,2000,0,,,\n');
  assert.equal(r.valid, 2, JSON.stringify(r.rows));
  assert.deepEqual(row(db, 6), { id: 6, title: 'A', author_id: 1, year: 1987, owned: true, genre: ['fantasy', 'new-tag'], rating: 4.5, status: 'unread' });
  assert.equal(row(db, 7).owned, false);
  assert.ok(books(db).fields.find((f) => f.name === 'genre').options.options.includes('new-tag'));
});

test('refs by key then name', () => {
  let r = imp(fresh(), 'title,author_id\nA,2\nB,Sally Rooney\nC,Nobody\n');
  assert.deepEqual(r.rows[0].resolved, ['author_id 2 → Terry Pratchett']);
  assert.deepEqual(r.rows[1].resolved, ['author_id 3 → Sally Rooney']);
  assert.deepEqual(r.rows[2].errors, ["author_id: no authors row has key or name 'Nobody'"]);
  assert.deepEqual(r.warnings, ['Numbers in author_id are matched as ids of rows already in authors']);
  const two = fresh(lib.replace('      - { id: 3, name: Sally Rooney', '      - { id: 9, name: Sally Rooney }\n      - { id: 3, name: Sally Rooney').replace('next_id: 4', 'next_id: 10'));
  r = imp(two, 'title,author_id\nB,Sally Rooney\n');
  assert.deepEqual(r.rows[0].errors, ['author_id: matches 2 authors: ids 3, 9']);
  assert.equal(r.valid, 0);
});

test('ids kept, renumbered and next_id', () => {
  const db = fresh();
  const r = imp(db, 'id,title,author_id\n7,A,1\n2,B,1\n7,C,1\n,D,1\n12,E,1\n');
  assert.deepEqual(r.rows.map((x) => x.key), [7, 8, 9, 10, 12]);
  assert.deepEqual(r.rows.map((x) => x.note), [null, 'Row 2: id 2 is taken, so it gets 8', 'Row 3: id 7 is taken, so it gets 9', 'Row 4: no id, so it gets 10', null]);
  assert.equal(books(db).nextId, 13);
  assert.equal(row(db, 8).title, 'B');
  assert.equal(row(db, 12).title, 'E');
});

test('a kept id after a renumbered row still raises next_id', () => {
  const db = fresh();
  const r = imp(db, 'id,title,author_id\n2,B,1\n9,C,1\n');
  assert.deepEqual(r.rows.map((x) => x.key), [6, 9]);
  assert.equal(books(db).nextId, 10);
});

test('failing rows don\'t stop the others', () => {
  const db = fresh();
  const r = imp(db, 'title,author_id,year\nA,1,99\nB,1,2001\n');
  assert.deepEqual(r.rows[0].errors, ['year: must be at least 1000']);
  assert.equal(r.rows[0].ok, false);
  assert.equal(r.rows[1].ok, true);
  assert.deepEqual([r.valid, r.failed], [1, 1]);
  assert.equal(books(db).rows.length, 5);
  assert.equal(books(db).nextId, 7);
});

test('text keys must be new', () => {
  const y = 'version: 1\ntables:\n  codes:\n    primary_key: code\n    fields:\n      code: { type: text }\n      name: { type: text }\n    rows:\n      - { code: A1, name: x }\n';
  const db = sdbLoadDatabase(y, 'c', 'c.sdb');
  const r = plain(sdbCsvImportInto(db, 'codes', csv('code,name\nA1,y\nB2,z\nB2,w\n'), now));
  assert.deepEqual(r.rows.map((x) => x.errors), [['code: A1 is already used'], [], ['code: B2 is already used']]);
  assert.deepEqual(r.rows.map((x) => x.key), [null, 'B2', null]);
});

test('ragged rows', () => {
  const db = fresh();
  const r = imp(db, 'title,author_id,year\nShort,1\nLong,1,1999,extra,more\n');
  assert.equal(r.valid, 2);
  assert.equal(row(db, 6).year, undefined);
  assert.equal(row(db, 7).year, 1999);
});

test('limit', () => {
  const db = fresh();
  while (books(db).rows.length < 498) sdbInsertRow(db, 'books', { title: 'x', author_id: 1 });
  const next = books(db).nextId;
  const r = imp(db, 'title,author_id\nA,1\nB,1\nC,1\nD,Nobody\n');
  assert.equal(r.limit, 'books has 498 rows; only 2 more fit, and the file has 3 valid rows');
  assert.equal(books(db).rows.length, 498);
  assert.equal(books(db).nextId, next);
});

test('preview leaves the database alone', () => {
  const db = fresh();
  const before = plain(books(db).rows.map((r) => r.values));
  const p = plain(sdbCsvPreview(db, 'books', csv('id,title,author_id,genre\n2,A,1,brand-new\n'), now));
  assert.equal(p.valid, 1);
  assert.deepEqual(plain(books(db).rows.map((r) => r.values)), before);
  assert.equal(books(db).nextId, 6);
  assert.ok(!books(db).fields.find((f) => f.name === 'genre').options.options.includes('brand-new'));
});

test('same outcome', () => {
  const rows = csv('id,title,author_id\n7,A,1\n');
  const a = sdbCsvPreview(fresh(), 'books', rows, now);
  assert.equal(sdbCsvSameOutcome(a, sdbCsvPreview(fresh(), 'books', rows, now)), true);
  const moved = fresh();
  sdbInsertRow(moved, 'books', { title: 'x', author_id: 1 });
  sdbInsertRow(moved, 'books', { title: 'y', author_id: 1 });
  assert.equal(sdbCsvSameOutcome(a, sdbCsvPreview(moved, 'books', rows, now)), false);
});

test('labels on screen, not the names in the file', () => {
  const db = fresh(lib.replace('  books:\n', '  books:\n    label: My books\n').replace('  authors:\n', '  authors:\n    label: Writers\n')
    .replace('      year:\n', '      year:\n        label: Published\n').replace('      author_id:\n', '      author_id:\n        label: Author\n'));
  const r = imp(db, 'title,author,published\nA,Nobody,2000\nB,1,99\nC,2,2000\n');
  assert.deepEqual(r.rows.map((x) => x.errors), [["Author: no Writers row has key or name 'Nobody'"], ['Published: must be at least 1000'], []]);
  assert.deepEqual(r.rows[2].resolved, ['Author 2 → Terry Pratchett']);
  assert.deepEqual(r.warnings, ['Numbers in author are matched as ids of rows already in Writers']);
  assert.equal(imp(db, 'foo\n1\n').message, 'No columns match the columns of My books');
  while (books(db).rows.length < 500) sdbInsertRow(db, 'books', { title: 'x', author_id: 1 });
  assert.match(imp(db, 'title,author\nA,1\n').limit, /^My books has 500 rows/);
});
