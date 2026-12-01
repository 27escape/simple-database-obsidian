import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain } from './load.mjs';

const { sdbParse, sdbValidateSchema } = load(['sdbParse', 'sdbValidateSchema']);
const S = (yaml) => { const db = sdbParse(yaml, 't', 't.yaml'); sdbValidateSchema(db); return db; };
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
