import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './load.mjs';

const { sdbFieldTypes } = load(['sdbFieldTypes']);
const f = (name, type) => ({ name, type, options: {} });
const db = {
  tables: new Map([
    ['authors', { name: 'authors', primaryKey: 'id', fields: [f('id', 'autoindex'), f('name', 'text')] }],
    ['recipes', { name: 'recipes', primaryKey: 'slug', fields: [f('slug', 'text'), f('title', 'text')] }],
    ['counts', { name: 'counts', primaryKey: 'n', fields: [f('n', 'number')] }],
    ['nokey', { name: 'nokey', primaryKey: null, fields: [f('a', 'text')] }],
    ['badkey', { name: 'badkey', primaryKey: 'zzz', fields: [f('a', 'text')] }],
  ]),
};
const def = (type, options = {}) => ({ name: 'f', type, options });
const run = (type, raw, options) => plain(sdbFieldTypes[type].check(raw, def(type, options), db));
const defs = (type, options) => plain(sdbFieldTypes[type].checkDef(def(type, options), db));
const ok = (value) => ({ ok: true, value });
const bad = (message) => ({ ok: false, message });

test('option lists', () => {
  assert.deepEqual(plain(sdbFieldTypes.ref.options), ['table', 'display', 'on_delete']);
  assert.deepEqual(plain(sdbFieldTypes.link.options), []);
  assert.deepEqual(plain(sdbFieldTypes.image.options), []);
});

test('ref checkDef', () => {
  assert.deepEqual(defs('ref', {}), ['needs a table']);
  assert.deepEqual(defs('ref', { table: 'x' }), ["refers to a missing table 'x'"]);
  assert.deepEqual(defs('ref', { table: 'authors' }), []);
  assert.deepEqual(defs('ref', { table: 'authors', on_delete: 'restrict' }), []);
  assert.deepEqual(defs('ref', { table: 'authors', on_delete: 'cascade' }), ["on_delete: cascade isn't supported yet; only restrict is"]);
  assert.deepEqual(defs('ref', { table: 'authors', display: 'name' }), []);
  assert.deepEqual(defs('ref', { table: 'authors', display: 'nope' }), ["display names a missing field 'nope' in authors"]);
});

test('ref check', () => {
  assert.deepEqual(run('ref', 3, { table: 'authors' }), ok(3));
  assert.deepEqual(run('ref', 1.5, { table: 'authors' }), bad('must be the id of a row in authors'));
  assert.deepEqual(run('ref', '3', { table: 'authors' }), bad('must be the id of a row in authors'));
  assert.deepEqual(run('ref', 7, { table: 'counts' }), ok(7));
  assert.deepEqual(run('ref', true, { table: 'counts' }), bad('must be the id of a row in counts'));
  assert.deepEqual(run('ref', 'pie', { table: 'recipes' }), ok('pie'));
  assert.deepEqual(run('ref', 42, { table: 'recipes' }), ok('42'));
  assert.deepEqual(run('ref', true, { table: 'recipes' }), bad('must be the id of a row in recipes'));
  assert.deepEqual(run('ref', 1, { table: 'nokey' }), bad('must be the id of a row in nokey'));
  assert.deepEqual(run('ref', 1, { table: 'badkey' }), bad('must be the id of a row in badkey'));
  assert.deepEqual(run('ref', 1, { table: 'missing' }), bad('must be the id of a row in missing'));
});

test('link', () => {
  for (const v of ['[[Le Guin]]', '[[Note#Heading|text]]', '[[a|b]]']) assert.deepEqual(run('link', v), ok(v));
  const msg = 'must be a link to a note, such as [[Note]] or [[Note|text]]';
  for (const v of ['[[a]] ![](x)', '[[a|b|c]]', 'Note', '[[]]', '[[a\nb]]', '[[a]]x', 5, true]) assert.deepEqual(run('link', v), bad(msg), String(v));
});

test('image', () => {
  for (const v of ['[[cover.jpg]]', '[[img/a.PNG]]', 'covers/a.jpeg', 'a.webp', 'https://example.com/a', 'https://example.com/a.svg', '[[a.gif]]', '[[covers/a.png]]']) {
    assert.deepEqual(run('image', v), ok(v), v);
  }
  assert.deepEqual(run('image', 'http://example.com/a.png'), bad('web images must use https'));
  const ext = 'must be a png, jpg, gif, webp or svg image';
  for (const v of ['[[doc.pdf]]', 'covers/a.txt', 'noext', '[[noext]]']) assert.deepEqual(run('image', v), bad(ext), v);
  const other = 'must be a vault link such as [[cover.jpg]], a vault path, or an https URL';
  for (const v of ['[[a.png|alt]]', '/abs/a.png', 'covers/../x.png', '../x.png', 'a/[[b.png', 'ftp://x/a.png', '[[../x.png]]', '[[/etc/a.png]]', '[[..\\x.png]]', '..\\x.png', '\\abs\\a.png', 'C:\\a.png', '[[C:/a.png]]', 'C:/a.png', '', 7, true]) {
    assert.deepEqual(run('image', v), bad(other), String(v));
  }
});
