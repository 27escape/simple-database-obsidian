import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, fakeApp, fakeDocument, find, findAll, textOf, click, dispatch } from './load.mjs';

const { SimpleDbPlugin, sdbResolveImage, sdbRenderImage } = load(['SimpleDbPlugin', 'sdbResolveImage', 'sdbRenderImage']);
const golden = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');
const files = { 'Attachments/covers/a b.png': 'png', 'Attachments/x.jpg': 'jpg', 'Attachments/x.txt': 'txt', 'Notes/n.md': 'n' };

/** The library fixture with books.cover: book 1 a vault image, book 2 a missing file, book 3 the given value. */
function libWithCovers(third = '"[[x.jpg]]"') {
  const i = golden.indexOf('    rows:', golden.indexOf('  books:'));
  let t = golden.slice(0, i) + '      cover:\n        type: image\n        label: Cover\n' + golden.slice(i);
  t = t.replace('{ id: 1, title:', '{ id: 1, cover: "[[covers/a b.png]]", title:');
  t = t.replace('{ id: 2, title:', '{ id: 2, cover: "[[gone.png]]", title:');
  t = t.replace('{ id: 3, title:', `{ id: 3, cover: ${third}, title:`);
  return t;
}

const settings = (extra = {}) => ({ blockWebImages: false, dateFormat: 'YYYY-MM-DD', ...extra });

test('vault links resolve', () => {
  const { app } = fakeApp(files);
  for (const [v, path] of [['[[covers/a b.png]]', 'Attachments/covers/a b.png'], ['[[a b.png]]', 'Attachments/covers/a b.png'], ['Attachments/x.jpg', 'Attachments/x.jpg']])
    assert.equal(sdbResolveImage(app, v, 'Notes/n.md', settings()).src, `app://local/${path}`, v);
});

test('missing and wrong files', () => {
  const { app } = fakeApp(files);
  assert.equal(sdbResolveImage(app, '[[gone.png]]', 'Notes/n.md', settings()).problem, 'File not found: gone.png');
  assert.equal(sdbResolveImage(app, '[[x.txt]]', 'Notes/n.md', settings()), null);
  assert.equal(sdbResolveImage(app, 'http://e.com/a.png', 'Notes/n.md', settings()), null);
});

test('web images and the block setting', () => {
  const { app } = fakeApp(files);
  assert.equal(sdbResolveImage(app, 'https://e.com/a.png', '', settings()).src, 'https://e.com/a.png');
  assert.equal(sdbResolveImage(app, 'https://e.com/a.png', '', settings({ blockWebImages: true })).problem, 'Web images are blocked in settings');
});

test('render: sizes and lazy loading', () => {
  const { app } = fakeApp(files);
  const env = { app, sourcePath: '', settings: settings() };
  const el = fakeDocument.createElement('div');
  const img = sdbRenderImage(el, '[[x.jpg]]', 'small', env, 'Cover');
  assert.equal(img.localName, 'img');
  assert.ok(img.hasClass('sdb-img') && img.hasClass('sdb-img-small'));
  assert.equal(img.getAttr('loading'), 'lazy');
  assert.equal(img.getAttr('decoding'), 'async');
  assert.equal(img.getAttr('alt'), 'Cover');
  assert.equal(img.getAttr('src'), 'app://local/Attachments/x.jpg');
  const big = sdbRenderImage(el, '[[x.jpg]]', 80, env, 'Cover');
  assert.equal(big.style.height, '80px');
  assert.ok(![...big.classes].some((c) => /^sdb-img-(small|medium|large)$/.test(c)));
});

test('render: placeholder and error', () => {
  const { app } = fakeApp(files);
  const env = { app, sourcePath: '', settings: settings() };
  const el = fakeDocument.createElement('div');
  const ph = sdbRenderImage(el, '[[gone.png]]', 'medium', env, 'Cover');
  assert.ok(ph.hasClass('sdb-img-missing') && ph.hasClass('sdb-img-medium'));
  assert.equal(ph.getAttr('title'), 'File not found: gone.png');
  assert.equal(ph.getAttr('aria-label'), 'File not found: gone.png');
  const img = sdbRenderImage(el, '[[x.jpg]]', 'small', env, 'Cover');
  dispatch(img, 'error');
  assert.equal(img.parentNode, null);
  const now = findAll(el, '.sdb-img-missing');
  assert.equal(now[now.length - 1].getAttr('title'), "Couldn't load the image");
});

async function block(body, extraFiles = {}, data) {
  const { app } = fakeApp({ ...files, 'Databases/library.yaml': libWithCovers(), ...extraFiles });
  if (data) app.pluginData = data;
  const p = new SimpleDbPlugin(app, { id: 'simple-db' });
  await p.onload();
  const el = fakeDocument.createElement('div');
  let b;
  p.processors.sdb(body, el, { sourcePath: 'Notes/n.md', getSectionInfo: () => null, addChild: (c) => { b = c; c.load(); } });
  await b.rendering;
  return { app, el };
}

test('block shows images', async () => {
  let { el } = await block('db: library\nsql: SELECT title, cover FROM books WHERE id < 3\n');
  assert.equal(findAll(el, 'img.sdb-img-small').length, 1);
  assert.equal(findAll(el, '.sdb-img-missing').length, 1);
  ({ el } = await block('db: library\nsql: SELECT title, cover FROM books WHERE id < 3\nview: cards\n'));
  assert.equal(findAll(el, 'img.sdb-img-large').length, 1);
  ({ el } = await block('db: library\nsql: SELECT title, cover FROM books WHERE id = 1\nimage_size: 60\n'));
  assert.equal(find(el, 'img.sdb-img').style.height, '60px');
});

test('blocked web images never reach src', async () => {
  const { app } = fakeApp({ ...files, 'Databases/library.yaml': libWithCovers('https://e.com/c.png') });
  app.pluginData = { blockWebImages: true };
  const p = new SimpleDbPlugin(app, { id: 'simple-db' });
  await p.onload();
  for (const view of ['table', 'list', 'cards']) {
    const el = fakeDocument.createElement('div');
    let b;
    p.processors.sdb(`db: library\nsql: SELECT title, cover FROM books\nview: ${view}\n`, el, { sourcePath: '', getSectionInfo: () => null, addChild: (c) => { b = c; c.load(); } });
    await b.rendering;
    assert.ok(findAll(el, 'img').every((i) => !String(i.getAttr('src')).startsWith('https:')), view);
    assert.ok(findAll(el, '.sdb-img-missing').some((s) => s.getAttr('title') === 'Web images are blocked in settings'), view);
  }
});

test('template images', async () => {
  const { el } = await block('db: library\nsql: SELECT cover FROM books WHERE id = 1\nview: template\ntemplate: "{{cover}} / {{cover.text}}"\n');
  assert.equal(findAll(el, 'img.sdb-img-medium').length, 1);
  // The fake renderer shows the Markdown it was given: {{cover.text}} is the stored link, escaped.
  assert.ok(textOf(el).includes('\\[\\[covers\\/a b\\.png\\]\\]'), textOf(el));
});

test('image cells open the row', async () => {
  const { app, el } = await block('db: library\nsql: SELECT title, cover FROM books WHERE id = 1\n');
  const td = find(el, 'img.sdb-img').parentNode;
  click(td);
  await new Promise((r) => setTimeout(r, 10));
  assert.equal((app.modals || []).filter((m) => m.constructor.name === 'SdbRowFormModal').length, 1);
  assert.equal(find(td, 'input'), null);
});
