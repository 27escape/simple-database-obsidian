import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, fakeApp, web } from './load.mjs';

const { sdbImageKind, sdbImageFileBase, sdbDownloadImage } = load(['sdbImageKind', 'sdbImageFileBase', 'sdbDownloadImage']);
const bytes = (...xs) => new Uint8Array(xs.flatMap((x) => (typeof x === 'string' ? [...Buffer.from(x, 'utf8')] : [x])));
const PNG = bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0);
const SVG = bytes('<?xml version="1.0"?>\n<!-- c -->\n<svg xmlns="http://www.w3.org/2000/svg"></svg>');

function plugin(settings = {}, files = {}) {
  const { app, log } = fakeApp(files);
  web.responses = {};
  web.fetched = [];
  web.before = null;
  return { app, log, p: { app, settings: { attachmentFolder: '', ...settings } } };
}

test('kinds from bytes', () => {
  assert.equal(sdbImageKind(PNG), 'png');
  assert.equal(sdbImageKind(bytes(0xff, 0xd8, 0xff, 0xe0)), 'jpg');
  assert.equal(sdbImageKind(bytes('GIF89a')), 'gif');
  assert.equal(sdbImageKind(bytes('RIFF', 1, 2, 3, 4, 'WEBPVP8 ')), 'webp');
  assert.equal(sdbImageKind(SVG), 'svg');
  assert.equal(sdbImageKind(bytes(0xef, 0xbb, 0xbf, '<svg/>')), 'svg');
  assert.equal(sdbImageKind(bytes('<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "x">\n<svg/>')), 'svg');
  assert.equal(sdbImageKind(bytes('<html><body>hi</body></html>')), null);
  assert.equal(sdbImageKind(bytes('GIF7')), null);
  assert.equal(sdbImageKind(bytes('RIFF', 1, 2, 3, 4, 'WAVE')), null);
  assert.equal(sdbImageKind(bytes()), null);
});

test('safe names', () => {
  assert.equal(sdbImageFileBase('library', 'books', 'a/../b', 'cover'), 'library-books-a____b-cover');
  assert.equal(sdbImageFileBase('library', 'books', '..', 'cover'), 'library-books-__-cover');
  assert.equal(sdbImageFileBase('library', 'books', 'é', 'cover'), 'library-books-_-cover');
  assert.equal(sdbImageFileBase('library', 'books', 3, 'cover'), 'library-books-3-cover');
  assert.equal(sdbImageFileBase('my db', 'books', '.hidden', 'cover'), 'my_db-books-_hidden-cover');
});

test('downloads into the attachment folder', async () => {
  let { app, p } = plugin();
  web.responses['https://e.com/a.png'] = { status: 200, bytes: PNG };
  assert.deepEqual({ ...(await sdbDownloadImage(p, 'https://e.com/a.png', 'library-books-1-cover', 'Databases/library.yaml')) }, { ok: true, path: 'Attachments/library-books-1-cover.png' });
  assert.deepEqual([...app.vault.text('Attachments/library-books-1-cover.png')], [...PNG]);
  ({ app, p } = plugin({ attachmentFolder: 'Pics' }));
  web.responses['https://e.com/a.png'] = { status: 200, bytes: PNG };
  assert.equal((await sdbDownloadImage(p, 'https://e.com/a.png', 'library-books-1-cover', 'Databases/library.yaml')).path, 'Pics/library-books-1-cover.png');
});

test('taken names get a number', async () => {
  const { p } = plugin({}, { 'Attachments/library-books-1-cover.png': 'old' });
  web.responses['https://e.com/a.png'] = { status: 200, bytes: PNG };
  assert.equal((await sdbDownloadImage(p, 'https://e.com/a.png', 'library-books-1-cover', 'Databases/library.yaml')).path, 'Attachments/library-books-1-cover-2.png');
  assert.equal((await sdbDownloadImage(p, 'https://e.com/a.png', 'library-books-1-cover', 'Databases/library.yaml')).path, 'Attachments/library-books-1-cover-3.png');
});

test('a server that lies', async () => {
  const { log, p } = plugin();
  web.responses['https://e.com/a.png'] = { status: 200, bytes: bytes('<html>not an image</html>') };
  assert.deepEqual({ ...(await sdbDownloadImage(p, 'https://e.com/a.png', 'b', 'Databases/library.yaml')) }, { ok: false, message: 'Not a png, jpg, gif, webp or svg image' });
  assert.equal(log.filter((l) => l.startsWith('createBinary')).length, 0);
  web.responses['https://e.com/x.php'] = { status: 200, bytes: SVG };
  assert.equal((await sdbDownloadImage(p, 'https://e.com/x.php', 'b', 'Databases/library.yaml')).path, 'Attachments/b.svg');
});

test('failures', async () => {
  const { p } = plugin();
  web.responses['https://e.com/404'] = { status: 404, bytes: bytes('nope') };
  web.responses['https://e.com/off'] = { error: 'offline' };
  web.responses['https://e.com/big'] = { status: 200, bytes: new Uint8Array(10 * 1024 * 1024 + 1) };
  assert.equal((await sdbDownloadImage(p, 'https://e.com/404', 'b', 'x.yaml')).message, 'Download failed (status 404)');
  assert.equal((await sdbDownloadImage(p, 'https://e.com/off', 'b', 'x.yaml')).message, 'Download failed: offline');
  assert.equal((await sdbDownloadImage(p, 'https://e.com/big', 'b', 'x.yaml')).message, 'The image is over 10 MB');
});
test('unclosed prologue parts are not svg', () => {
  assert.equal(sdbImageKind(bytes('<?xml version="1.0" <svg/>')), null);
  assert.equal(sdbImageKind(bytes('<!-- <svg/>')), null);
  assert.equal(sdbImageKind(bytes('<!-- x --<svg/>')), null);
});
