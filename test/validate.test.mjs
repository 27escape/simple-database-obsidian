import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain } from './load.mjs';

const { sdbParse, sdbValidateSchema } = load(['sdbParse', 'sdbValidateSchema']);
const S = (yaml) => { const db = sdbParse(yaml, 't', 't.sdb'); sdbValidateSchema(db); return db; };
const messages = (db) => plain(db.problems.map((p) => p.message));
// A table `books` with an autoindex id, plus the given extra field lines (indented 6 spaces) and table lines.
const T = (fields = '', extra = '') => `version: 1\ntables:\n  books:\n${extra}    fields:\n      id: { type: autoindex }\n${fields}`;
const one = (yaml, msg, severity = 'error') => {
  const db = S(yaml);
  assert.deepEqual(messages(db), [msg]);
  assert.equal(db.problems[0].severity, severity);
  assert.equal(db.problems[0].kind, 'schema');
};

test('invalid table name', () => {
  one("version: 1\ntables:\n  my table:\n    fields:\n      id: { type: autoindex }\n", "'my table' isn't a valid name: use letters, digits and _, starting with a letter");
});
test('invalid field name', () => {
  one(T('      1x: { type: text }\n'), "books.1x: '1x' isn't a valid name: use letters, digits and _, starting with a letter");
});
test('unknown top-level key', () => {
  one(T() + 'tabels: {}\n', "Unknown key 'tabels'; did you mean 'tables'?");
});
test('unknown table key', () => {
  one(T('', '    lable: x\n'), "books: Unknown key 'lable'; did you mean 'label'?");
});
test('unknown field option key', () => {
  one(T('      t: { type: text, max_lenght: 5 }\n'), "books.t: Unknown key 'max_lenght'; did you mean 'max_length'?");
});
test('missing type', () => { one(T('      t: { label: T }\n'), 'books.t: needs a type'); });
test('unknown type', () => { one(T('      t: { type: txt }\n'), "books.t: Unknown field type 'txt'; did you mean 'text'?"); });
test('unknown type without a hint', () => { one(T('      t: { type: zzzzzzzz }\n'), "books.t: Unknown field type 'zzzzzzzz'"); });
test('required not boolean', () => { one(T('      t: { type: text, required: yes please }\n'), 'books.t: required must be true or false'); });
test('unique not boolean', () => { one(T('      t: { type: text, unique: 1 }\n'), 'books.t: unique must be true or false'); });
test('label not a string', () => { one(T('      t: { type: text, label: 5 }\n'), 'books.t: label must be text'); });
test('checkDef messages pass through', () => {
  one(T('      n: { type: number, min: 5, max: 1 }\n'), 'books.n: min is more than max');
});
test('unique on tags', () => { one(T('      t: { type: tags, unique: true }\n'), "books.t: unique isn't supported on tags fields"); });
test('unique on boolean', () => { one(T('      t: { type: boolean, unique: true }\n'), "books.t: unique isn't supported on boolean fields"); });
test('unique on multichoice', () => {
  one(T('      t: { type: multichoice, options: [a], unique: true }\n'), "books.t: unique isn't supported on multichoice fields");
});
test('autoindex with options', () => {
  const y = 'version: 1\ntables:\n  books:\n    fields:\n      id: { type: autoindex, required: true }\n';
  one(y, 'books.id: an autoindex field takes no options except label');
  assert.deepEqual(messages(S(y.replace('required: true', 'default: 3'))), ['books.id: an autoindex field takes no options except label']);
  assert.deepEqual(messages(S(y.replace('required: true', 'label: ID'))), []);
});
test('default that fails check', () => {
  one(T('      n: { type: number, default: abc }\n'), 'books.n: default: must be a whole number');
});
test('default today and now are allowed', () => {
  assert.deepEqual(messages(S(T('      d: { type: date, default: today }\n      e: { type: datetime, default: now }\n'))), []);
});
test('default is not checked when the type is broken', () => {
  one(T('      n: { type: number, min: 5, max: 1, default: abc }\n'), 'books.n: min is more than max');
});
test('two autoindex fields', () => {
  one('version: 1\ntables:\n  books:\n    fields:\n      id: { type: autoindex }\n      num: { type: autoindex }\n', 'books: only one autoindex field per table (id, num)');
});
test('autoindex and primary_key', () => {
  one(T('      code: { type: text, required: true, unique: true }\n', '    primary_key: code\n'), "books: primary_key isn't used with an autoindex field");
});
test('no autoindex and no primary_key', () => {
  one('version: 1\ntables:\n  books:\n    fields:\n      t: { type: text }\n', 'books: needs an autoindex field or a primary_key');
});
const PK = (fields, pk = 'code') => `version: 1\ntables:\n  books:\n    primary_key: ${pk}\n    fields:\n${fields}`;
test('primary_key names a missing field', () => {
  one(PK('      t: { type: text }\n'), "books: primary_key names a missing field 'code'");
});
test('primary key of the wrong type', () => {
  one(PK('      code: { type: date, required: true, unique: true }\n'), 'books: the primary key must be a text or number field');
});
test('primary key not required and unique', () => {
  one(PK('      code: { type: text }\n'), "books: the primary key field 'code' must be required and unique");
  one(PK('      code: { type: text, required: true }\n'), "books: the primary key field 'code' must be required and unique");
});
test('next_id without autoindex is a warning', () => {
  one(PK('      code: { type: text, required: true, unique: true }\n').replace('    fields', '    next_id: 3\n    fields'),
    'books: next_id is only used with an autoindex field, and is dropped on the next save', 'warning');
});
test('saved query needs sql', () => {
  one(T() + 'queries:\n  q:\n    description: x\n', "Saved query 'q' needs sql");
  one(T() + "queries:\n  q:\n    sql: ''\n", "Saved query 'q' needs sql");
});
test('saved query view', () => {
  one(T() + 'queries:\n  q:\n    sql: SELECT 1\n    view: chart\n', "Saved query 'q': view must be table, list, cards or template");
});
test('saved view type', () => {
  one(T() + 'views:\n  v:\n    type: chart\n', "Saved view 'v' needs a type: table, list, cards or template");
  one(T() + 'views:\n  v:\n    fields: [a]\n', "Saved view 'v' needs a type: table, list, cards or template");
});
test('default_table missing is a warning', () => {
  one(T() + 'default_table: x\n', "default_table names a missing table 'x'", 'warning');
});
test('ref to a table defined later works, and primaryKey is set', () => {
  const db = S('version: 1\ntables:\n  a:\n    fields:\n      id: { type: autoindex }\n      b_id: { type: ref, table: b }\n  b:\n    fields:\n      id: { type: autoindex }\n');
  assert.deepEqual(messages(db), []);
  assert.equal(db.tables.get('a').primaryKey, 'id');
});
test('the SPEC example has no problems', () => {
  const db = S(fs.readFileSync(new URL('./fixtures/spec-example.yaml', import.meta.url), 'utf8'));
  assert.deepEqual(messages(db), []);
  assert.equal(db.tables.get('authors').primaryKey, 'id');
  assert.equal(db.tables.get('books').primaryKey, 'id');
});
test('a text-key table has no problems', () => {
  const db = S('version: 1\ntables:\n  tags:\n    primary_key: name\n    fields:\n      name: { type: text, required: true, unique: true }\n');
  assert.deepEqual(messages(db), []);
  assert.equal(db.tables.get('tags').primaryKey, 'name');
});

// ---- Task 10: rows, primary keys, repair, limits and status ----
const { sdbLoadDatabase } = load(['sdbLoadDatabase']);
const LD = (yaml) => sdbLoadDatabase(yaml, 't', 't.sdb');
// books: autoindex id, required title, year with min, unique isbn, ref to authors. Rows start on line 19.
const B = (rows, nextId = 'next_id: 10\n    ') => 'version: 1\ntables:\n  authors:\n    next_id: 3\n    fields:\n      id: { type: autoindex }\n    rows:\n      - { id: 1 }\n      - { id: 2 }\n  books:\n    '
  + nextId + 'fields:\n      id: { type: autoindex }\n      title: { type: text, required: true }\n      year: { type: number, min: 1000 }\n      isbn: { type: text, unique: true }\n      author_id: { type: ref, table: authors }\n    rows:\n'
  + rows.map((r) => `      - ${r}\n`).join('');
// recipes: text primary key name. Rows start on line 8.
const R = (rows) => 'version: 1\ntables:\n  recipes:\n    primary_key: name\n    fields:\n      name: { type: text, required: true, unique: true }\n    rows:\n'
  + rows.map((r) => `      - ${r}\n`).join('');
const only = (db, severity, kind, message) => {
  assert.deepEqual(plain(db.problems.map((p) => [p.severity, p.kind, p.message])), [[severity, kind, message]]);
};

test('B and R are clean on their own', () => {
  assert.deepEqual(plain(LD(B(['{ id: 1, title: X }'])).problems), []);
  assert.deepEqual(plain(LD(R(['{ name: Soup }'])).problems), []);
});
test('no version: warning, read as 1', () => {
  const db = LD(B(['{ id: 1, title: X }']).replace('version: 1\n', ''));
  only(db, 'warning', 'version', 'No version key: read as version 1, and version: 1 is written on the next save');
  assert.equal(db.version, 1);
  assert.equal(db.status, 'ok');
});
test('version not a whole number', () => {
  for (const v of ['0', '1.5', 'one', '']) {
    const db = LD(B(['{ id: 1, title: X }']).replace('version: 1', `version: ${v}`));
    only(db, 'error', 'version', 'version must be a whole number, such as 1');
    assert.equal(db.status, 'readonly');
  }
});
test('version above 1', () => {
  only(LD(B(['{ id: 1, title: X }']).replace('version: 1', 'version: 2')), 'error', 'version', 'This file is version 2; update Simple DB to open it');
});
test('a parse error stops validation and skips the version check', () => {
  const db = LD('tables:\n  books: [\n');
  assert.ok(db.problems.length > 0);
  assert.ok(db.problems.every((p) => p.kind === 'parse'));
  assert.equal(db.status, 'readonly');
});
test('unknown row key is kept in extra', () => {
  const db = LD(B(['{ id: 3, title: X, colour: red }']));
  only(db, 'warning', 'data', "books row 3: 'colour' isn't a field; it is kept as it is");
  const row = db.tables.get('books').rows[0];
  assert.equal(row.extra.colour, 'red');
  assert.equal('colour' in row.values, false);
});
test('value fails check: warning, raw kept', () => {
  const db = LD(B(['{ id: 3, title: X, year: 99 }']));
  only(db, 'warning', 'data', 'books row 3, year: must be at least 1000');
  assert.equal(db.tables.get('books').rows[0].values.year, 99);
  assert.equal(db.problems[0].line, 19);
});
test('required and empty', () => {
  only(LD(B(['{ id: 3 }'])), 'warning', 'data', 'books row 3, title: is required');
  only(LD(B(["{ id: 3, title: '' }"])), 'warning', 'data', 'books row 3, title: is required');
});
test('empty values become null', () => {
  const row = LD(B(["{ id: 3, title: X, isbn: '' }"])).tables.get('books').rows[0];
  assert.equal(row.values.isbn, null);
  assert.equal(row.values.year, null);
});
test('text primary key empty or not valid', () => {
  only(LD(R(['{ name: Soup }', "{ name: '' }"])), 'error', 'schema', "recipes row at line 9: the primary key 'name' is empty or not valid");
  only(LD(R(['{ name: [a] }'])), 'error', 'schema', "recipes row at line 8: the primary key 'name' is empty or not valid");
  assert.equal(LD(R(['{ name: [a] }'])).status, 'readonly');
});
test('number primary key not valid', () => {
  const yaml = R(['{ name: 1.5 }']).replace('name: { type: text,', 'name: { type: number,');
  only(LD(yaml), 'error', 'schema', "recipes row at line 8: the primary key 'name' is empty or not valid");
});
test('two rows with the same primary key', () => {
  only(LD(B(['{ id: 3, title: X }', '{ id: 3, title: Y }'])), 'error', 'schema', 'books: two rows have id 3 (lines 19 and 20)');
  only(LD(R(['{ name: Soup }', '{ name: Soup }'])), 'error', 'schema', 'recipes: two rows have name Soup (lines 8 and 9)');
});
test('autoindex value empty is given an id', () => {
  const db = LD(B(['{ id: 3, title: X }', '{ title: Y }']));
  only(db, 'warning', 'repair', 'books row at line 20 has no id; it gets id 10 on the next save');
  const t = db.tables.get('books');
  assert.equal(t.rows[1].values.id, 10);
  assert.equal(t.nextId, 11);
  assert.equal(db.status, 'ok');
});
test('autoindex value not valid is an error', () => {
  only(LD(B(['{ id: 1.5, title: X }'])), 'error', 'schema', "books row at line 19: the primary key 'id' is empty or not valid");
});
test('duplicate ids are found before missing ids are given', () => {
  const db = LD(B(['{ id: 12, title: X }', '{ title: Y }', '{ id: 12, title: Z }']));
  assert.deepEqual(plain(db.problems.map((p) => p.message)), [
    'books: two rows have id 12 (lines 19 and 21)',
    'books row at line 20 has no id; it gets id 13 on the next save',
    'books: next_id raised to 14 on the next save',
  ]);
  assert.equal(db.tables.get('books').nextId, 14);
});
test('next_id missing, or not above the largest id', () => {
  only(LD(B(['{ id: 5, title: X }'], '')), 'warning', 'repair', 'books: next_id raised to 6 on the next save');
  only(LD(B(['{ id: 5, title: X }'], 'next_id: 5\n    ')), 'warning', 'repair', 'books: next_id raised to 6 on the next save');
  const db = LD(B([], ''));
  only(db, 'warning', 'repair', 'books: next_id raised to 1 on the next save');
  assert.equal(db.tables.get('books').nextId, 1);
});
test('unique clash, empty values never clash', () => {
  only(LD(B(['{ id: 2, title: X, isbn: a1 }', '{ id: 5, title: Y, isbn: a1 }'])), 'warning', 'data', 'books row 5, isbn: same value as row 2');
  assert.deepEqual(plain(LD(B(['{ id: 2, title: X }', '{ id: 5, title: Y }'])).problems), []);
});
test('dangling ref', () => {
  only(LD(B(['{ id: 3, title: X, author_id: 9 }'])), 'warning', 'data', "books row 3, author_id: refers to authors 9, which doesn't exist");
});
test('more than 15 fields', () => {
  const extra = Array.from({ length: 12 }, (_, i) => `      f${i}: { type: text }\n`).join('');
  const db = LD(B(['{ id: 1, title: X }']).replace('    rows:\n      - { id: 1, title', extra + '    rows:\n      - { id: 1, title'));
  only(db, 'warning', 'limit', 'books has 17 fields; the limit is 15, so no more can be added');
  assert.equal(db.status, 'ok');
});
test('more than 500 rows', () => {
  const rows = Array.from({ length: 501 }, (_, i) => `{ id: ${i + 1}, title: X }`);
  only(LD(B(rows, 'next_id: 502\n    ')), 'warning', 'limit', 'books has 501 rows; the limit is 500, so no more can be added');
});
test('a field with a broken definition is not checked', () => {
  const db = LD(B(['{ id: 3, title: X, year: 5 }']).replace('min: 1000', 'min: lots'));
  assert.ok(db.problems.every((p) => p.kind === 'schema'), JSON.stringify(plain(db.problems)));
});

const specText = fs.readFileSync('test/fixtures/spec-example.yaml', 'utf8');
test('the spec example loads clean and editable', () => {
  const db = sdbLoadDatabase(specText, 'library', 'Databases/library.sdb');
  assert.deepEqual(plain(db.problems), []);
  assert.equal(db.status, 'ok');
  assert.equal(db.tables.get('books').rows.find((r) => r.values.id === 3).values.rating, 5);
});
test('schema errors make it read-only; warnings do not', () => {
  assert.equal(sdbLoadDatabase(specText.replace('on_delete: restrict', 'on_delete: cascade'), 'l', 'l.sdb').status, 'readonly');
  assert.equal(sdbLoadDatabase(specText.replace('year: 1968', 'year: 99'), 'l', 'l.sdb').status, 'ok');
});
test('a bad value is kept raw', () => {
  const db = sdbLoadDatabase(specText.replace('year: 1968', 'year: soon'), 'l', 'l.sdb');
  assert.equal(db.tables.get('books').rows[0].values.year, 'soon');
});
test('hand-added row without id is repaired in memory', () => {
  const db = sdbLoadDatabase(specText.replace('- { id: 5, title: Normal People', '- { title: Normal People'), 'l', 'l.sdb');
  const t = db.tables.get('books');
  assert.equal(t.rows.find((r) => r.values.title === 'Normal People').values.id, 6);
  assert.equal(t.nextId, 7);
  assert.equal(db.status, 'ok');
});

// Final review fixes: default_table, table label and query description must be text.
test('default_table that is not text is a schema error', () => {
  for (const v of ['[books]', '{ a: 1 }', '5']) {
    const db = S(T() + `default_table: ${v}\n`);
    assert.deepEqual(messages(db), ['default_table must be the name of a table']);
    assert.equal(db.problems[0].severity, 'error');
  }
});
test('table label must be text', () => {
  one(T('', '    label: { a: 1 }\n'), 'books: label must be text');
  one(T('', '    label: [x, y]\n'), 'books: label must be text');
});
test('saved query description must be text', () => {
  one(T() + 'queries:\n  q:\n    sql: SELECT 1\n    description: [a, b]\n', "Saved query 'q': description must be text");
});

// M3: saved queries are checked on load.
test('a broken saved query is a warning, not read-only', () => {
  const db = sdbLoadDatabase(specText.replace('SELECT title, year, status FROM books', 'SELECT titel, year, status FROM books'), 'l', 'l.sdb');
  assert.deepEqual(plain(db.problems.map((p) => [p.severity, p.kind, p.message])),
    [['warning', 'query', "Saved query 'unread_books': Unknown field 'titel' (did you mean 'title'?), at column 8"]]);
  assert.equal(db.status, 'ok');
});
test('default_query must be a name', () => {
  one(T() + 'default_query: [a]\n', 'default_query must be the name of a saved query');
});
