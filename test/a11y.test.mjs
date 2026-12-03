// Keyboard and screen-reader reach in the views (SPEC §9 "Keyboard, screen readers and touch").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain, fakeApp, fakeDocument, find, findAll, textOf, dispatch } from './load.mjs';

const V = load(['SimpleDbPlugin', 'sdbRenderTable', 'sdbShapeView', 'sdbColumnInfo', 'sdbRunQuery', 'sdbLoadDatabase', 'sdbImagePlaceholder', 'sdbNextId']);
const lib = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');
const P = 'Databases/library.yaml';
const settle = () => new Promise((r) => setTimeout(r, 15));
const show = async (body) => {
  const { app } = fakeApp({ [P]: lib, 'Notes/n.md': `\`\`\`sdb\n${body}\`\`\`\n` });
  app.modals = [];
  const p = new V.SimpleDbPlugin(app, { id: 'simple-db' });
  await p.onload();
  const el = fakeDocument.createElement('div');
  let block;
  p.processors.sdb(body, el, { sourcePath: 'Notes/n.md', getSectionInfo: () => null, addChild: (c) => { block = c; c.load(); } });
  await block.rendering;
  return { app, el, block };
};
const lastTitle = (app) => textOf(app.modals[app.modals.length - 1].titleEl);
const key = (el, k, extra = {}) => dispatch(el, 'keydown', { key: k, target: el, ...extra });

test('sortable headers take Enter and say their order', () => {
  const db = V.sdbLoadDatabase(lib, 'library', 'l.yaml');
  const draw = (sort) => {
    const rs = V.sdbRunQuery(db, 'SELECT title, year FROM books').result;
    const info = V.sdbColumnInfo(db, rs);
    const shaped = V.sdbShapeView(rs, info, { view: 'table', mobile_fallback: true }, { page: 1, sort }, { rowsPerPage: 50, cardFallbackColumns: 5, isPhone: false });
    const el = fakeDocument.createElement('div');
    const sorted = [];
    V.sdbRenderTable(el, rs, info, shaped, { app: fakeApp({}).app, sourcePath: 'n.md', settings: {} }, (k) => sorted.push(k));
    return { ths: findAll(el, 'th'), sorted };
  };
  const plainView = draw(undefined);
  for (const th of plainView.ths) {
    assert.equal(th.getAttr('tabindex'), '0');
    assert.equal(th.getAttr('aria-sort'), null);
  }
  key(plainView.ths[1], 'Enter');
  key(plainView.ths[0], ' ');
  assert.deepEqual(plain(plainView.sorted), ['year', 'title']);
  assert.equal(draw({ key: 'year', desc: false }).ths[1].getAttr('aria-sort'), 'ascending');
  assert.equal(draw({ key: 'year', desc: true }).ths[1].getAttr('aria-sort'), 'descending');
});

test('an editable cell opens its editor on Enter', async () => {
  const { el } = await show('db: library\nsql: SELECT id, title FROM books ORDER BY id\n');
  const cell = findAll(el, 'td.sdb-editable')[0];
  assert.equal(cell.getAttr('tabindex'), '0');
  key(cell, 'Enter');
  assert.ok(find(cell, 'input'), 'the editor opened');
});

test('keys from inside a cell are ignored by the cell', async () => {
  const { el } = await show('db: library\nsql: SELECT id, title FROM books ORDER BY id\n');
  const cell = findAll(el, 'td.sdb-editable')[0];
  dispatch(cell, 'keydown', { key: 'Enter', target: fakeDocument.createElement('input') });
  assert.equal(find(cell, 'input'), null);
});

test('joined cells, ref links, list rows and cards take Enter or Space', async () => {
  const j = await show('db: library\nsql: SELECT b.title, a.name AS author FROM books AS b JOIN authors AS a ON b.author_id = a.id ORDER BY b.id\n');
  const joined = findAll(findAll(j.el, 'tr')[1], 'td')[1];
  assert.equal(joined.getAttr('tabindex'), '0');
  key(joined, 'Enter');
  await settle();
  assert.equal(lastTitle(j.app), 'Edit row 1 in authors');

  const r = await show('db: library\nsql: SELECT title, author_id FROM books ORDER BY id\n');
  const span = find(r.el, 'span.sdb-open-row');
  assert.deepEqual([span.getAttr('tabindex'), span.getAttr('role')], ['0', 'button']);
  key(span, ' ');
  await settle();
  assert.equal(lastTitle(r.app), 'Edit row 1 in authors');

  const l = await show('db: library\nsql: SELECT title, year FROM books ORDER BY id\nview: list\n');
  const li = findAll(l.el, 'li')[2];
  assert.deepEqual([li.getAttr('tabindex'), li.getAttr('role')], ['0', null]);
  key(li, ' ');
  await settle();
  assert.equal(lastTitle(l.app), 'Edit row 3 in books');

  const c = await show('db: library\nsql: SELECT title, year FROM books ORDER BY id\nview: cards\n');
  const card = findAll(c.el, '.sdb-card')[1];
  assert.equal(card.getAttr('tabindex'), '0');
  key(card, 'Enter');
  await settle();
  assert.equal(lastTitle(c.app), 'Edit row 2 in books');
});

test('keys while an input method composes are left alone', async () => {
  const { el } = await show('db: library\nsql: SELECT id, title FROM books ORDER BY id\n');
  const cell = findAll(el, 'td.sdb-editable')[0];
  key(cell, 'Enter', { isComposing: true });
  assert.equal(find(cell, 'input'), null);
});

test('tick cells are left to their checkbox', async () => {
  const { el } = await show('db: library\nsql: SELECT id, owned FROM books ORDER BY id\n');
  const tick = find(el, 'td.sdb-tick-cell');
  assert.ok(tick);
  assert.equal(tick.getAttr('tabindex'), null);
});

test('the image placeholder is an image', () => {
  const parent = fakeDocument.createElement('div');
  const span = V.sdbImagePlaceholder(parent, 'small', 'File not found: x.png');
  assert.deepEqual([span.getAttr('role'), span.getAttr('aria-label')], ['img', 'File not found: x.png']);
});

test('sdbNextId gives a new id each time', () => {
  const a = V.sdbNextId('sdb-field');
  const b = V.sdbNextId('sdb-field');
  assert.match(a, /^sdb-field-\d+$/);
  assert.notEqual(a, b);
});

// Focus after a redraw (final review, Important 1): the element with the same meaning gets focus back.
test('focus stays on the header after sorting by keyboard', async () => {
  const { el, block } = await show('db: library\nsql: SELECT title, year FROM books ORDER BY id\n');
  const th = findAll(el, 'th')[1];
  th.focus();
  key(th, 'Enter');
  await block.rendering;
  const now = fakeDocument.activeElement;
  assert.notEqual(now, th, 'a new header');
  assert.equal(textOf(now), 'year ▲');
  key(now, 'Enter');
  await block.rendering;
  assert.equal(textOf(fakeDocument.activeElement), 'year ▼');
});
test('focus comes back to the cell after an inline save', async () => {
  const { el, block } = await show('db: library\nsql: SELECT id, title FROM books ORDER BY id\n');
  const cell = findAll(el, 'td.sdb-editable')[1];
  key(cell, 'Enter');
  const input = find(cell, 'input');
  input.focus();
  input.value = 'Earthsea';
  dispatch(input, 'keydown', { key: 'Enter', target: input });
  await settle();
  await block.rendering;
  const now = fakeDocument.activeElement;
  assert.ok(now && now.hasClass('sdb-editable'), 'an editable cell has focus');
  assert.equal(textOf(now), 'Earthsea');
});
test('focus comes back to a cell after Escape', async () => {
  const { el } = await show('db: library\nsql: SELECT id, title FROM books ORDER BY id\n');
  const cell = findAll(el, 'td.sdb-editable')[1];
  key(cell, 'Enter');
  const input = find(cell, 'input');
  input.focus();
  dispatch(input, 'keydown', { key: 'Escape', target: input });
  assert.equal(fakeDocument.activeElement, cell);
});
