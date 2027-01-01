import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './load.mjs';

const S = load(['SDB_SIMPLE_TYPES', 'sdbTypeLabel', 'sdbSimpleType', 'sdbColumnLabel', 'sdbSlug', 'sdbColumnName', 'sdbLabelProblem', 'sdbSimpleTypeOps', 'sdbDistinctValues',
  'sdbApplySchemaOps', 'sdbAnalyseSchemaOps', 'sdbLoadDatabase', 'sdbSerialize']);
const text = `version: 1
tables:
  t:
    fields:
      id: { type: autoindex }
      title: { type: text, label: Title, max_length: 50 }
      n: { type: float, label: N }
      status: { type: choice, label: Status, options: [a, b], default: a }
    rows:
      - { id: 1, title: x, n: 1.5, status: a }
      - { id: 2, title: y, n: 2, status: b }
      - { id: 3, title: x }
`;
const L = () => S.sdbLoadDatabase(text, 't', 't.sdb');
const T = (db) => db.tables.get('t');
const F = (db, n) => T(db).fields.find((f) => f.name === n);

test('slugs', () => {
  for (const [given, want] of [['My books', 'my_books'], ['Café', 'cafe'], ['Rating (1-5)', 'rating_1_5'], ['2026 trips', 'n_2026_trips'], ['日本', 'x'], ['', 'x'], [' __ ', 'x']]) {
    assert.equal(S.sdbSlug(given, 'x'), want, given);
  }
});
test('names in the file avoid query words and names in use', () => {
  for (const [label, taken, want] of [['Order', [], 'order_2'], ['Group', [], 'group_2'], ['Title', ['title'], 'title_2'], ['Title', ['TITLE', 'title_2'], 'title_3'],
    ['★★', [], 'column'], ['★★', ['column'], 'column_2']]) assert.equal(S.sdbColumnName(label, taken), want, label);
});
test('type names on screen', () => {
  assert.deepEqual(plain(S.SDB_SIMPLE_TYPES.map((t) => t.label)), ['Text', 'Number', 'Yes or no', 'Date', 'Pick one', 'Tags', 'Image', 'Link to a note']);
  const named = { float: 'Number', datetime: 'Date and time', multichoice: 'Several from a list', ref: 'Link to another table', link: 'Link to a note', autoindex: 'Row number' };
  for (const [type, want] of Object.entries(named)) assert.equal(S.sdbTypeLabel({ type }), want);
});
test('label problems', () => {
  const t = T(L());
  assert.equal(S.sdbLabelProblem(t, ' title ', null), 'There is already a column called Title');
  assert.equal(S.sdbLabelProblem(t, '  ', null), 'Give the column a name');
  assert.equal(S.sdbLabelProblem(t, 'Title', F(L(), 'title')), null);
  assert.equal(S.sdbLabelProblem(t, 'ID', null), null, 'the hidden id is not in the way');
});
test('distinct values, in row order', () => {
  const db = L();
  assert.deepEqual(plain(S.sdbDistinctValues(T(db), F(db, 'title'))), ['x', 'y']);
  assert.deepEqual(plain(S.sdbDistinctValues(T(db), F(db, 'n'))), ['1.5', '2']);
});
const apply = (name, choice) => {
  const db = L();
  const ops = S.sdbSimpleTypeOps(T(db), F(db, name), choice);
  const report = S.sdbAnalyseSchemaOps(db, ops);
  S.sdbApplySchemaOps(db, ops, {});
  return { ops: plain(ops), f: F(db, name), t: T(db), report };
};
test('number and decimals', () => {
  assert.equal(apply('title', { type: 'number' }).f.type, 'number');
  const d = apply('title', { type: 'number', decimals: true });
  assert.equal(d.f.type, 'float');
  assert.equal('decimals' in d.f.options, false);
  const whole = apply('n', { type: 'number', decimals: false });
  assert.equal(whole.f.type, 'number');
  assert.ok(whole.report.items.some((i) => /1 row couldn't be converted/.test(i.message)));
  assert.deepEqual(apply('n', { type: 'number', decimals: true }).ops, []);
});
test('pick one: every value fits its own list; the other options are kept', () => {
  const p = apply('title', { type: 'choice', choices: ['x', 'y'] });
  assert.deepEqual(plain(p.f.options), { options: ['x', 'y'] });
  assert.equal(p.report.items.filter((i) => /converted/.test(i.message)).length, 0);
  const cut = apply('status', { type: 'choice', choices: ['b'] });
  assert.equal(cut.report.ok, true, 'a default no longer in the list goes too');
  assert.equal(cut.f.default, undefined);
  assert.ok(cut.report.items.length > 0, 'a choice in use warns');
  const m = apply('title', { type: 'text', multiline: true });
  assert.deepEqual(m.ops, [{ op: 'changeField', table: 't', field: 'title', set: { options: { max_length: 50, multiline: true } } }]);
});
