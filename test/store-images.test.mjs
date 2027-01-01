import { test } from 'node:test';
import assert from 'node:assert/strict';
import { libWithCovers } from './covers.mjs';
import { load, plain, fakeApp, find, findAll, textOf, click, dispatch, notices, web } from './load.mjs';

const { SimpleDbPlugin, sdbDownloadRowImages } = load(['SimpleDbPlugin', 'sdbDownloadRowImages']);
const P = 'Databases/library.sdb';
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const settle = () => new Promise((r) => setTimeout(r, 20));

async function start(covers, data) {
  const { app, log } = fakeApp({ [P]: libWithCovers(covers) });
  app.pluginData = { showAdvanced: true, ...data };
  app.modals = [];
  web.responses = { 'https://e.com/a.png': { status: 200, bytes: PNG }, 'https://e.com/b.png': { status: 200, bytes: PNG } };
  web.fetched = [];
  web.before = null;
  notices.length = 0;
  const p = new SimpleDbPlugin(app, { id: 'simple-db' });
  await p.onload();
  return { app, log, p };
}
const coverOf = async (p, id) => (await p.registry.get('library')).db.tables.get('books').rows.find((r) => r.values.id === id).values.cover;

test('stores every URL in one save', async () => {
  const { app, log, p } = await start({ 1: 'https://e.com/a.png', 2: 'https://e.com/b.png', 3: '"[[kept.png]]"' });
  log.length = 0;
  const r = await sdbDownloadRowImages(p, 'library', null, null);
  assert.equal(r.done, 2);
  assert.deepEqual(plain(r.failed), []);
  assert.equal(await coverOf(p, 1), '[[Attachments/library-books-1-cover.png]]');
  assert.equal(await coverOf(p, 2), '[[Attachments/library-books-2-cover.png]]');
  assert.equal(await coverOf(p, 3), '[[kept.png]]');
  assert.equal(log.filter((l) => l === `modify:${P}`).length, 1);
  assert.ok(app.vault.text('Attachments/library-books-1-cover.png'));
});

test('a field changed meanwhile is kept', async () => {
  const { app, p } = await start({ 1: 'https://e.com/a.png' });
  web.before = async () => {
    web.before = null;
    await p.save('library', (d) => { d.tables.get('books').rows.find((r) => r.values.id === 1).values.cover = '[[mine.png]]'; });
  };
  const r = await sdbDownloadRowImages(p, 'library', 'books', [1]);
  assert.equal(r.done, 0);
  assert.equal(await coverOf(p, 1), '[[mine.png]]');
  assert.ok(app.vault.text('Attachments/library-books-1-cover.png'));
  const row = (await p.registry.get('library')).db.tables.get('books').rows.find((x) => x.values.id === 1);
  assert.equal(row.values.title, 'A Wizard of Earthsea');
});

test('failures keep the URL', async () => {
  const { p } = await start({ 1: 'https://e.com/404.png' });
  web.responses['https://e.com/404.png'] = { status: 404, bytes: PNG };
  const r = await sdbDownloadRowImages(p, 'library', 'books', [1]);
  assert.deepEqual(plain(r.failed), [{ table: 'books', pk: 1, message: 'Download failed (status 404)' }]);
  assert.equal(await coverOf(p, 1), 'https://e.com/404.png');
});

async function saveCoverInForm(p, url) {
  const m = p.openRowForm('library', 'books', 1);
  await m.ready;
  const field = findAll(m.contentEl, '.sdb-field').find((f) => f.getAttr('data-field') === 'cover');
  const input = find(field, 'input');
  input.value = url;
  dispatch(input, 'input');
  click(findAll(m.contentEl, 'button').find((b) => textOf(b) === 'Save'));
  await m.saving;
  await settle();
}

test('after a form save', async () => {
  let { app, p } = await start({}, { downloadImages: true });
  await saveCoverInForm(p, 'https://e.com/a.png');
  assert.equal(await coverOf(p, 1), '[[Attachments/library-books-1-cover.png]]');
  ({ app, p } = await start({}));
  await saveCoverInForm(p, 'https://e.com/a.png');
  assert.equal(await coverOf(p, 1), 'https://e.com/a.png');
  assert.deepEqual(web.fetched, []);
});

test('after a form save that fails to download', async () => {
  const { p } = await start({}, { downloadImages: true });
  web.responses['https://e.com/a.png'] = { error: 'offline' };
  await saveCoverInForm(p, 'https://e.com/a.png');
  assert.deepEqual(notices, ["Couldn't store the image for books 1: Download failed: offline"]);
  assert.equal(await coverOf(p, 1), 'https://e.com/a.png');
});

const cmd = (p) => p.commands.find((c) => c.id === 'download-web-images');
const choose = async (app, label) => {
  const m = app.modals.find((x) => x.constructor.name === 'SdbPickModal');
  m.input.value = label;
  dispatch(m.input, 'input');
  dispatch(m.input, 'keydown', { key: 'Enter' });
  await settle();
};

test('command', async () => {
  let { app, p } = await start({});
  assert.equal(cmd(p).name, 'Download web images');
  cmd(p).checkCallback(false);
  await choose(app, 'library');
  assert.deepEqual(notices, ['No web images in library']);

  ({ app, p } = await start({ 1: 'https://e.com/a.png', 2: 'https://e.com/b.png' }, { blockWebImages: true }));
  cmd(p).checkCallback(false);
  await choose(app, 'library');
  const confirm = app.modals[app.modals.length - 1];
  assert.equal(textOf(find(confirm.contentEl, 'p')), 'Download 2 web images from library into Attachments?');
  click(findAll(confirm.contentEl, 'button').find((b) => textOf(b) === 'Download'));
  await settle();
  assert.deepEqual(notices, ['Stored 2 images']);
  assert.equal(await coverOf(p, 2), '[[Attachments/library-books-2-cover.png]]');
});

test('command reports failures', async () => {
  const { app, p } = await start({ 1: 'https://e.com/a.png', 2: 'https://e.com/gone.png' });
  web.responses['https://e.com/gone.png'] = { status: 404, bytes: PNG };
  cmd(p).checkCallback(false);
  await choose(app, 'library');
  click(findAll(app.modals[app.modals.length - 1].contentEl, 'button').find((b) => textOf(b) === 'Download'));
  await settle();
  assert.deepEqual(notices, ['Stored 1 image; 1 failed: Download failed (status 404)']);
});

test('command on a read-only database', async () => {
  const { app } = fakeApp({ [P]: libWithCovers({ 1: 'https://e.com/a.png' }).replace('on_delete: restrict', 'on_delete: cascade') });
  app.pluginData = { showAdvanced: true };
  app.modals = [];
  notices.length = 0;
  const p = new SimpleDbPlugin(app, { id: 'simple-db' });
  await p.onload();
  cmd(p).checkCallback(false);
  await choose(app, 'library');
  assert.match(notices[0], /^library\.sdb has problems, so it can't be changed/);
});
