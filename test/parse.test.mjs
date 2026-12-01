import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './load.mjs';

const { sdbParse, sdbHash } = load(['sdbParse', 'sdbHash']);
const P = (t) => sdbParse(t, 'test', 'Databases/test.yaml');
const lib = 'version: 1\ntables:\n  books:\n    next_id: 2\n    fields:\n      id: { type: autoindex }\n      title: { type: text, max_length: 120 }\n    rows:\n      - { id: 1, title: Dune, extra_key: x }\n';
const messages = (db) => plain(db.problems.map((p) => p.message));

test('model with positions', () => {
  const db = P(lib);
  const t = db.tables.get('books');
  assert.deepEqual(plain(t.fields.map((f) => [f.name, f.type, f.options])), [['id', 'autoindex', {}], ['title', 'text', { max_length: 120 }]]);
  assert.deepEqual(plain(t.rows[0].values), { id: 1, title: 'Dune', extra_key: 'x' });
  assert.deepEqual(plain(t.rows[0].pos), { line: 9, col: 9 });
  assert.equal(t.nextId, 2);
  assert.deepEqual(plain(db.problems), []);
});
test('CRLF and BOM load the same, with the same lines', () => {
  const a = P(lib), b = P('\uFEFF' + lib.replace(/\n/g, '\r\n'));
  assert.deepEqual(plain(b.tables.get('books').rows), plain(a.tables.get('books').rows));
});
test('parse errors have line and column', () => {
  const db = P('version: 1\ntables:\n  books:\n   fields: {}\n  rows: [\n');
  assert.ok(db.problems.length > 0);
  assert.equal(db.problems[0].kind, 'parse');
  assert.equal(typeof db.problems[0].line, 'number');
});
test('a key typed twice in a row is a parse error on that line', () => {
  const db = P(lib.replace('{ id: 1,', '{ id: 1, id: 2,'));
  assert.equal(db.problems[0].kind, 'parse');
  assert.equal(db.problems[0].line, 9);
});
test('aliases are refused, so an alias bomb cannot hang', () => {
  const bomb = 'a: &a [x, x, x, x, x, x, x, x, x]\nb: &b [*a, *a, *a, *a, *a, *a, *a, *a]\nc: &c [*b, *b, *b, *b, *b, *b, *b, *b]\nd: &d [*c, *c, *c, *c, *c, *c, *c, *c]\nversion: [*d, *d, *d, *d, *d, *d, *d, *d]\ntables: {}\n';
  const db = P(bomb);
  assert.ok(db.problems.some((p) => p.message === "Anchors and aliases (& and *) aren't supported"));
  assert.equal(db.version, undefined);
});
test('an alias under a single-value key is skipped, never expanded', () => {
  const text = 'a: &a [1, 2]\nversion: [*a]\ndefault_table: [*a]\ntables:\n  books:\n    label: [*a]\n    primary_key: [*a]\n    next_id: { n: *a }\n    fields: {}\n';
  let db;
  assert.doesNotThrow(() => { db = P(text); });
  assert.equal(db.problems.filter((p) => p.message === "Anchors and aliases (& and *) aren't supported").length, 5);
  assert.equal(db.version, undefined);
  assert.equal(db.defaultTable, undefined);
  const t = db.tables.get('books');
  assert.deepEqual([t.label, t.primaryKey, t.nextId], [undefined, null, undefined]);
  // An alias to an anchor defined later is refused too, rather than throwing.
  assert.doesNotThrow(() => P('version: [*z]\nz: &z 1\ntables: {}\n'));
});
test('wrong shapes are schema errors', () => {
  assert.equal(P('version: 1\ntables:\n  books:\n    fields: {}\n    rows: 3\n').problems[0].message, 'books: rows must be a list');
  assert.equal(P('- a\n').problems[0].message, 'The file must be a map, starting with version: 1');
});
test('saved query sql is trimmed', () => {
  const db = P('version: 1\ntables: {}\nqueries:\n  q:\n    sql: >\n      SELECT a\n      FROM b\n');
  assert.equal(db.queries.get('q').sql, 'SELECT a FROM b');
});

// Beyond the brief.

test('database fields, hash of the original text and no status', () => {
  const text = '\uFEFF' + lib;
  const db = P(text);
  assert.equal(db.name, 'test');
  assert.equal(db.path, 'Databases/test.yaml');
  assert.equal(db.version, 1);
  assert.equal(db.sourceHash, sdbHash(text));
  assert.notEqual(db.sourceHash, sdbHash(lib));
  assert.equal(db.status, undefined);
});
test('parse errors stop: empty maps, positions from the line counter, no suffix', () => {
  const db = P(lib.replace('{ id: 1,', '{ id: 1, id: 2,'));
  assert.equal(db.tables.size, 0);
  assert.equal(db.queries.size, 0);
  assert.equal(db.views.size, 0);
  assert.deepEqual(plain(db.problems), [
    { severity: 'error', kind: 'parse', message: 'Map keys must be unique', line: 9, col: 18, path: [] },
  ]);
});
test('every wrong shape has its message, and the rest still loads', () => {
  const m = (t) => messages(P('version: 1\n' + t));
  assert.deepEqual(m('tables: 3\n'), ['tables must be a map of table names']);
  assert.deepEqual(m('tables:\n  books: 3\n  ok: { fields: {} }\n'), ['Table books must be a map with fields and rows']);
  assert.deepEqual(m('tables:\n  books: { fields: [a] }\n'), ['books: fields must be a map of field names']);
  assert.deepEqual(m('tables:\n  books: { fields: { title: text } }\n'), ['books.title: a field must be a map, such as { type: text }']);
  assert.deepEqual(m('tables:\n  books: { fields: {}, rows: [3, { id: 1 }] }\n'), ['books: each row must be a map, such as { id: 1 }']);
  assert.deepEqual(m('tables: {}\nqueries: [a]\nviews: 2\n'), ['queries must be a map of query names', 'views must be a map of view names']);
  const db = P('version: 1\ntables:\n  books: { fields: {}, rows: [3, { id: 1 }] }\n');
  assert.equal(db.tables.get('books').rows.length, 1);
  assert.deepEqual(plain(db.problems[0]), { severity: 'error', kind: 'schema', message: 'books: each row must be a map, such as { id: 1 }', line: 3, col: 31, path: ['tables', 'books', 'rows', 0] });
});
test('empty file and null sections', () => {
  assert.deepEqual(messages(P('')), ['The file must be a map, starting with version: 1']);
  const db = P('version: 1\ntables:\nqueries:\nviews:\n');
  assert.deepEqual(plain(db.problems), []);
  assert.equal(db.tables.size, 0);
});
test('field definitions: lifted keys, options and key positions', () => {
  const db = P('version: 1\ntables:\n  books:\n    primary_key: code\n    label: Books\n    fields:\n      code:\n        type: text\n        label: Code\n        required: true\n        unique: true\n        default: X\n        patterns: [a, b]\n');
  const t = db.tables.get('books');
  assert.equal(t.primaryKey, 'code');
  assert.equal(t.label, 'Books');
  assert.equal(t.nextId, undefined);
  const f = t.fields[0];
  assert.deepEqual(plain([f.name, f.type, f.label, f.required, f.unique, f.default, f.options]), ['code', 'text', 'Code', true, true, 'X', { patterns: ['a', 'b'] }]);
  assert.deepEqual(plain(f.pos), { line: 7, col: 7 });
  assert.deepEqual(plain(f.keyPos.patterns), { line: 13, col: 9 });
  assert.deepEqual(plain(f.keyPos.type), { line: 8, col: 9 });
  const g = P('version: 1\ntables:\n  t: { fields: { a: { type: text } } }\n').tables.get('t').fields[0];
  assert.deepEqual([g.label, g.required, g.unique, g.default], [undefined, false, false, undefined]);
});
test('rows keep raw values, with a position for each cell', () => {
  const db = P(lib);
  const r = db.tables.get('books').rows[0];
  assert.deepEqual(plain(r.cellPos), { id: { line: 9, col: 15 }, title: { line: 9, col: 25 }, extra_key: { line: 9, col: 42 } });
  assert.deepEqual(plain(r.extra), {});
  assert.deepEqual(plain(db.tables.get('books').pos), { line: 3, col: 3 });
});
test('unknown top-level and table keys are kept with positions', () => {
  const db = P('version: 1\ndefault_table: books\ncolour: red\ntables:\n  books:\n    fields: {}\n    sort: title\n');
  assert.equal(db.defaultTable, 'books');
  assert.deepEqual(plain(db.unknownKeys), [{ key: 'colour', pos: { line: 3, col: 1 } }]);
  assert.deepEqual(plain(db.tables.get('books').unknownKeys), [{ key: 'sort', pos: { line: 7, col: 5 } }]);
  assert.deepEqual(plain(db.problems), []);
});
test('a missing version is left undefined for validation', () => {
  assert.equal(P('tables: {}\n').version, undefined);
});
test('an alias in a row skips that row only, and nothing is expanded', () => {
  const db = P('version: 1\ntables:\n  books:\n    fields: {}\n    rows:\n      - { id: 1, title: &t Dune }\n      - { id: 2, title: *t }\n      - { id: 3 }\n');
  assert.deepEqual(plain(db.problems), [
    { severity: 'error', kind: 'schema', message: "Anchors and aliases (& and *) aren't supported", line: 7, col: 25, path: ['tables', 'books', 'rows', 1, 'title'] },
  ]);
  assert.deepEqual(plain(db.tables.get('books').rows.map((r) => r.values.id)), [1, 3]);
});
test('an alias in a field definition skips that field', () => {
  const db = P('version: 1\ntables:\n  t:\n    fields:\n      a: &d { type: text }\n      b: *d\n');
  assert.deepEqual(plain(db.tables.get('t').fields.map((f) => f.name)), ['a']);
  assert.equal(db.problems.length, 1);
});
test('saved queries and views', () => {
  const db = P('version: 1\ntables: {}\nqueries:\n  q:\n    description: All\n    sql: "  SELECT * FROM b  "\n    view: cards\n    colour: red\nviews:\n  v: { type: list, columns: [a] }\n');
  const q = db.queries.get('q');
  assert.deepEqual(plain([q.name, q.description, q.sql, q.view, q.pos, q.unknownKeys]), ['q', 'All', 'SELECT * FROM b', 'cards', { line: 4, col: 3 }, [{ key: 'colour', pos: { line: 8, col: 5 } }]]);
  const v = db.views.get('v');
  assert.deepEqual(plain([v.name, v.settings, v.pos]), ['v', { type: 'list', columns: ['a'] }, { line: 10, col: 3 }]);
});

// Final review fixes: keys that aren't text, keys that read as the same text, tagged values.
const KEYS = "Keys must be text: put quotes round this one, such as 'null'";
test('a key that reads as null is a schema error, not dropped', () => {
  for (const t of [
    'version: 1\ntables:\n  t:\n    fields:\n      id: { type: autoindex }\n      null: { type: text }\n',
    'version: 1\ntables:\n  t:\n    fields:\n      id: { type: autoindex }\n    rows:\n      - { id: 1, ~: x }\n',
    'version: 1\ntables:\n  ~:\n    fields:\n      id: { type: autoindex }\n',
  ]) {
    const db = P(t);
    assert.ok(db.problems.some((p) => p.severity === 'error' && p.kind === 'schema' && p.message === KEYS), JSON.stringify(messages(db)));
  }
});
test('a key that is a list or map is a schema error', () => {
  const db = P('version: 1\ntables:\n  t:\n    fields:\n      id: { type: autoindex }\n    rows:\n      - { id: 1, [a]: x }\n');
  assert.ok(messages(db).includes(KEYS), JSON.stringify(messages(db)));
  assert.equal(db.problems.find((p) => p.message === KEYS).line, 7);
});
test('two keys that read as the same text are an error naming the line', () => {
  const db = P('version: 1\ntables:\n  t:\n    fields:\n      id: { type: autoindex }\n    rows:\n      - { id: 1, 1: a, "1": b }\n');
  const p = db.problems.find((x) => x.message === "The key '1' is used twice here");
  assert.ok(p, JSON.stringify(messages(db)));
  assert.equal(p.severity, 'error');
  assert.equal(p.line, 7);
});
test('tagged values such as !!timestamp or !!set are a schema error', () => {
  const TAG = 'Tagged values such as !!timestamp or !!set aren\'t supported; write the value as plain text';
  for (const t of [
    'version: 1\ntables:\n  t:\n    fields:\n      id: { type: autoindex }\n      d: { type: date }\n    rows:\n      - { id: 1, d: !!timestamp 2026-01-01 }\n',
    'version: 1\ntables:\n  t:\n    fields:\n      id: { type: autoindex }\n    rows:\n      - { id: 1, s: !!set { a, b } }\n',
    'version: 1\ntables: {}\nviews:\n  v:\n    type: table\n    when: !!timestamp 2026-01-01\n',
  ]) {
    const db = P(t);
    assert.ok(db.problems.some((p) => p.severity === 'error' && p.message === TAG), JSON.stringify(messages(db)));
  }
});
