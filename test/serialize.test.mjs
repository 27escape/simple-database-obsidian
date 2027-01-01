import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain } from './load.mjs';

const { sdbLoadDatabase, sdbSerialize } = load(['sdbLoadDatabase', 'sdbSerialize']);
const L = (t) => sdbLoadDatabase(t, 'library', 'Databases/library.sdb');
const golden = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');
const spec = fs.readFileSync('test/fixtures/spec-example.yaml', 'utf8');
const mini = (title) => `version: 1\ntables:\n  t:\n    next_id: 2\n    fields:\n      id:\n        type: autoindex\n      title:\n        type: text\n    rows:\n      - { id: 1, title: ${JSON.stringify(title)} }\n`;

test('the spec example writes the golden file', () => assert.equal(sdbSerialize(L(spec)), golden));
test('writing is idempotent', () => assert.equal(sdbSerialize(L(golden)), golden));
test('tricky strings survive a round trip unchanged', () => {
  for (const s of ['007', 'yes', 'No', 'null', '~', '1e3', '-1', '.5', '2026-01-01', '# x', 'a # b', 'a, b', 'key: v', '{x}', '[x]', '- dash',
    ' lead', 'trail ', 'it\'s', 'say "hi"', 'back\\slash', 'two\nlines', 'tab\there', '😀 émoji', '!tag', '&anchor', '*alias', '@at', '`tick', '%pc', '|pipe', '>gt'])
    assert.equal(L(sdbSerialize(L(mini(s)))).tables.get('t').rows[0].values.title, s, JSON.stringify(s));
});
test('hand-typed block rows are normalised, extra keys kept last', () => {
  const t = 'version: 1\ntables:\n  t:\n    next_id: 3\n    fields:\n      id: { type: autoindex }\n      a: { type: text }\n      b: { type: number }\n    rows:\n      - b: 2\n        zz: kept\n        a: x\n        id: 2\n      - { id: 1 }\n';
  assert.match(sdbSerialize(L(t)), /    rows:\n      - \{ id: 1 \}\n      - \{ id: 2, a: x, b: 2, zz: kept \}\n$/);
});
test('text keys in code point order', () => {
  const t = 'version: 1\ntables:\n  t:\n    primary_key: k\n    fields:\n      k: { type: text, required: true, unique: true }\n    rows:\n      - { k: "😀" }\n      - { k: "\uFF5E" }\n      - { k: a }\n      - { k: B }\n';
  const back = L(sdbSerialize(L(t))); // the parser keeps file order
  assert.deepEqual(plain(back.tables.get('t').rows.map((r) => r.values.k)), ['B', 'a', '\uFF5E', '😀']);
});
test('a long row stays on one line', () => {
  const out = sdbSerialize(L(mini('x'.repeat(1000))));
  assert.equal(out.split('\n').filter((l) => l.startsWith('      - {')).length, 1);
});
test('missing version and empty tables', () => {
  assert.equal(sdbSerialize(L('tables:\n')), 'version: 1\n\ntables: {}\n');
});
test('multi-line sql is a literal block', () => {
  assert.match(sdbSerialize(L('version: 1\ntables: {}\nqueries:\n  q:\n    sql: |\n      SELECT a\n      FROM b\n')), /    sql: \|-\n      SELECT a\n      FROM b\n/);
});
test('default_query round-trips after default_table', () => {
  const text = golden.replace('version: 1\n', 'version: 1\n\ndefault_query: unread_books\n');
  const db = L(text);
  assert.equal(db.defaultQuery, 'unread_books');
  const out = sdbSerialize(db);
  assert.match(out, /^version: 1\n\ndefault_query: unread_books\n/);
  assert.equal(sdbSerialize(L(out.replace('version: 1\n', 'version: 1\n\ndefault_table: books\n'))).split('\n').slice(0, 5).join('|'), 'version: 1||default_table: books||default_query: unread_books');
});

test('text of several lines reads back exactly as it was', () => {
  const S = load(['sdbLoadDatabase', 'sdbSerialize']);
  const head = 'version: 1\ntables:\n  t:\n    fields:\n      id: { type: autoindex }\n      a: { type: text, multiline: true }\n      b: { type: tags }\n    rows:\n      - { id: 1 }\nviews:\n  v: { type: template, template: x }\n';
  const db = S.sdbLoadDatabase(head, 't', 't.sdb');
  const row = db.tables.get('t').rows[0];
  const check = (s) => {
    row.values.a = s;
    row.values.b = [s];
    db.views.get('v').settings.template = s;
    db.queries.set('q', { name: 'q', sql: `SELECT${s}`, description: s });
    const back = S.sdbLoadDatabase(S.sdbSerialize(db), 't', 't.sdb');
    assert.equal(back.problems.filter((p) => p.severity === 'error').length, 0, JSON.stringify(s));
    assert.equal(back.tables.get('t').rows[0].values.a, s, JSON.stringify(s));
    assert.equal(back.tables.get('t').rows[0].values.b[0], s, JSON.stringify(s));
    assert.equal(back.views.get('v').settings.template, s, JSON.stringify(s));
    assert.equal(back.queries.get('q').sql.trim(), `SELECT${s}`.trim(), JSON.stringify(s));
    assert.equal(back.queries.get('q').description, s, JSON.stringify(s));
  };
  check('Recommended by Sam, who read it on holiday last year.\n \nLend it to Alex next.');
  check('?\nx');
  const bits = [' ', '  ', '\n', '\n', '\n\n', '\t', '?', '- ', ': ', '#', '"', "'", '\\', '|', '>', '---', '...', '{{x}}', ',', '[', '}', '%', '&', '*', '!', '@', '`', 'word', 'some longer text here', 'é', '🙂'];
  let seed = 7;
  const next = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
  for (let i = 0; i < 1500; i++) check(Array.from({ length: 1 + next(14) }, () => bits[next(bits.length)]).join(''));
});
