import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain, fakeApp, fakeDocument, find, findAll, textOf, click } from './load.mjs';

const N = ['sdbImageSize', 'sdbRenderTable', 'sdbRenderPager', 'sdbShapeView', 'sdbColumnInfo', 'sdbRunQuery', 'sdbLoadDatabase'];
const V = load(N);
const lib = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');
const db = V.sdbLoadDatabase(lib.replace('year: 1974', 'year: soon'), 'library', 'l.yaml');
const { app } = fakeApp({});
const env = { app, sourcePath: 'Notes/n.md', settings: { dateFormat: 'YYYY-MM-DD' }, isPhone: false };
const run = (sql) => { const rs = V.sdbRunQuery(db, sql).result; return { rs, info: V.sdbColumnInfo(db, rs) }; };
const table = (sql, settings = {}, state = { page: 1 }, rowsPerPage = 50) => {
  const { rs, info } = run(sql);
  const shaped = V.sdbShapeView(rs, info, { view: 'table', mobile_fallback: true, ...settings }, state, { rowsPerPage, cardFallbackColumns: 5, isPhone: false });
  const el = fakeDocument.createElement('div');
  const sorted = [];
  V.sdbRenderTable(el, rs, info, shaped, env, (k) => sorted.push(k));
  return { el, sorted };
};
test('table: headers, cells by type, bad values', () => {
  const { el } = table('SELECT b.title, b.year, b.genre, b.owned, a.note FROM books AS b JOIN authors AS a ON b.author_id = a.id ORDER BY b.id');
  assert.deepEqual(findAll(el, 'th').map(textOf), ['title', 'year', 'genre', 'owned', 'note']);
  const first = findAll(el, 'tr')[1];
  assert.deepEqual(findAll(first, 'span.sdb-chip').map(textOf), ['fantasy']);
  const box = find(first, 'input');
  assert.deepEqual([box.getAttr('type'), box.checked, box.disabled], ['checkbox', true, true]);
  const a = find(first, 'a.internal-link');
  assert.deepEqual([a.getAttr('data-href'), textOf(a)], ['Le Guin', 'Le Guin']);
  click(a);
  assert.deepEqual(plain(app.opened), [['Le Guin', 'Notes/n.md']]);
  const bad = findAll(el, '.sdb-bad');
  assert.deepEqual([bad.length, textOf(bad[0])], [1, 'soon']);
});
test('header click asks to sort; sorted header shows its arrow', () => {
  const { el, sorted } = table('SELECT title, year FROM books', {}, { page: 1, sort: { key: 'year', desc: true } });
  click(findAll(el, 'th')[0]);
  assert.deepEqual(plain(sorted), ['title']);
  assert.equal(textOf(findAll(el, 'th')[1]), 'year ▼');
});
test('pager only with more than one page', () => {
  assert.equal(findAll(table('SELECT title FROM books').el, '.sdb-pager').length, 0);
  const { el } = table('SELECT title FROM books', {}, { page: 1 }, 3);
  assert.equal(textOf(find(el, '.sdb-pager')).includes('Page 1 of 2'), true);
});
test('a value with HTML in it stays text', () => {
  const d = V.sdbLoadDatabase(lib.replace('title: Normal People', 'title: "<b>Normal</b>"'), 'l', 'l.yaml');
  const rs = V.sdbRunQuery(d, 'SELECT title FROM books WHERE id = 5').result;
  const info = V.sdbColumnInfo(d, rs);
  const el = fakeDocument.createElement('div');
  V.sdbRenderTable(el, rs, info, V.sdbShapeView(rs, info, { view: 'table' }, { page: 1 }, { rowsPerPage: 50, cardFallbackColumns: 5, isPhone: false }), env, () => {});
  assert.equal(findAll(el, 'b').length, 0);
  assert.equal(textOf(findAll(el, 'td')[0]), '<b>Normal</b>');
});

const V2 = load(['sdbRenderList', 'sdbRenderCards']);
const shapeOf = (rs, info, view, fields) => V.sdbShapeView(rs, info, { view, fields, mobile_fallback: true }, { page: 1 }, { rowsPerPage: 50, cardFallbackColumns: 5, isPhone: false });
test('list: title plus two secondary fields', () => {
  const { rs, info } = run('SELECT title, year, status, rating FROM books ORDER BY id');
  const el = fakeDocument.createElement('div');
  V2.sdbRenderList(el, rs, info, shapeOf(rs, info, 'list'), env);
  const items = findAll(el, 'li');
  assert.deepEqual([textOf(find(items[0], '.sdb-list-title')), textOf(find(items[0], '.sdb-list-sub'))], ['A Wizard of Earthsea', '1968 · read']);
});
test('cards: title, then label and value pairs, empty values left out', () => {
  const { rs, info } = run('SELECT title, year, rating FROM books ORDER BY id');
  const el = fakeDocument.createElement('div');
  V2.sdbRenderCards(el, rs, info, shapeOf(rs, info, 'cards'), env);
  const cards = findAll(el, '.sdb-card');
  assert.equal(cards.length, 4);
  assert.deepEqual(findAll(cards[1], '.sdb-card-label').map(textOf), ['year']); // The Dispossessed has no rating
  assert.equal(textOf(find(cards[0], '.sdb-card-title')), 'A Wizard of Earthsea');
});

const T = load(['sdbRenderTemplateView']);
const tview = async (sql, texts, rowsPerPage = 50) => {
  const { rs, info } = run(sql);
  const shaped = V.sdbShapeView(rs, info, { view: 'template', mobile_fallback: true }, { page: 1 }, { rowsPerPage, cardFallbackColumns: 5, isPhone: false });
  const el = fakeDocument.createElement('div');
  await T.sdbRenderTemplateView(el, rs, info, shaped, env, texts, null);
  return el;
};
test('template view: before, rows joined by newlines, after with count', async () => {
  const el = await tview('SELECT b.title, a.name AS author FROM books AS b JOIN authors AS a ON b.author_id = a.id ORDER BY b.id',
    { template_before: '| Title | Author |\n| --- | --- |\n', template: '| {{title}} | {{author}} |', template_after: '\n*{{count}} books*\n' });
  assert.equal(find(el, '.markdown-rendered').childNodes[0].nodeValue,
    '| Title | Author |\n| --- | --- |\n| A Wizard of Earthsea | Ursula K\\. Le Guin |\n| The Dispossessed | Ursula K\\. Le Guin |\n| Guards\\! Guards\\! | Terry Pratchett |\n| Normal People | Sally Rooney |\n\n*4 books*\n');
});
test('template view: empty result uses template_empty, else "No rows"', async () => {
  assert.equal(textOf(await tview("SELECT title FROM books WHERE title = 'none'", { template: '{{title}}', template_before: 'B' })), 'No rows');
  assert.equal(textOf(await tview("SELECT title FROM books WHERE title = 'none'", { template: '{{title}}', template_empty: 'Nothing yet' })), 'Nothing yet');
});
test('template view: link values become real links after rendering', async () => {
  const el = await tview('SELECT name, note FROM authors WHERE id = 1', { template: '{{name}}: {{note}} ({{note.text}})' });
  const a = find(el, 'a.internal-link');
  assert.equal(a.getAttr('data-href'), 'Le Guin');
  assert.equal(textOf(el).includes('\\[\\[Le Guin\\]\\]'), true);
  assert.equal(/sdbm[a-z]+n\d+z/.test(textOf(el)), false);
});
test('template view pages: the pager sits outside the rendered Markdown', async () => {
  const el = await tview('SELECT title FROM books', { template: '{{title}}', template_after: '{{page_count}} of {{count}}' }, 3);
  assert.equal(find(el, '.markdown-rendered').childNodes[0].nodeValue.endsWith('3 of 4'), true);
  assert.equal(findAll(find(el, '.sdb-template'), '.sdb-pager').length, 0);
  assert.equal(findAll(el, '.sdb-pager').length, 1);
});
test('template errors propagate', async () => {
  await assert.rejects(tview('SELECT title FROM books', { template: '{{titel}}' }), { message: "Unknown field 'titel' in template; the query gives title" });
});

test('a link to a note that does not exist shows as unresolved, and still opens', () => {
  const { app: withNote } = fakeApp({ 'People/Le Guin.md': '' });
  const make = (a) => {
    const { rs, info } = run('SELECT name, note FROM authors WHERE id = 1');
    const el = fakeDocument.createElement('div');
    V.sdbRenderTable(el, rs, info, V.sdbShapeView(rs, info, { view: 'table' }, { page: 1 }, { rowsPerPage: 50, cardFallbackColumns: 5, isPhone: false }), { ...env, app: a }, () => {});
    return find(el, 'a.internal-link');
  };
  assert.equal(make(withNote).hasClass('is-unresolved'), false);
  const missing = make(app);
  assert.equal(missing.hasClass('is-unresolved'), true);
});

test('image size defaults per view', () => {
  assert.deepEqual(['table', 'list', 'cards', 'template'].map((v) => V.sdbImageSize({}, v)), ['small', 'small', 'large', 'medium']);
  assert.equal(V.sdbImageSize({ image_size: 80 }, 'cards'), 80);
});
test('shaped view carries the size', () => {
  const { rs, info } = run('SELECT * FROM books');
  const shape = (settings, isPhone) => V.sdbShapeView(rs, info, settings, { page: 1 }, { rowsPerPage: 50, cardFallbackColumns: 5, isPhone });
  assert.equal(shape({ view: 'table', image_size: 'large' }, false).imageSize, 'large');
  const fell = shape({ view: 'table' }, true);
  assert.equal(fell.view, 'cards');
  assert.equal(fell.imageSize, 'large');
});
