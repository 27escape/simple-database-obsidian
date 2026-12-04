import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain, fakeApp } from './load.mjs';

const { sdbSetBlockView, sdbWriteBlockView } = load(['sdbSetBlockView', 'sdbWriteBlockView']);
test('set view: replace, add after db, or add at top; nested keys untouched', () => {
  assert.deepEqual(plain(sdbSetBlockView(['db: library', 'view: table', 'query: q'], 'cards')), ['db: library', 'view: cards', 'query: q']);
  assert.deepEqual(plain(sdbSetBlockView(['query: q', 'db: library', 'params:', '  view: x'], 'list')), ['query: q', 'db: library', 'view: list', 'params:', '  view: x']);
  assert.deepEqual(plain(sdbSetBlockView(['query: q'], 'list')), ['view: list', 'query: q']);
});
const note = 'Intro\n\n```sdb\ndb: library\nquery: unread_books\n```\n\nEnd\n';
const section = { lineStart: 2, lineEnd: 5 };
test('writes into the block when it still holds what was rendered', async () => {
  const { app, log } = fakeApp({ 'Notes/n.md': note });
  assert.equal(await sdbWriteBlockView(app, 'Notes/n.md', section, 'db: library\nquery: unread_books\n', 'cards'), true);
  assert.equal(app.vault.text('Notes/n.md'), 'Intro\n\n```sdb\ndb: library\nview: cards\nquery: unread_books\n```\n\nEnd\n');
  assert.deepEqual(plain(log), ['process:Notes/n.md']);
});
test('skips the write when the block changed or moved', async () => {
  const { app } = fakeApp({ 'Notes/n.md': 'New line\n' + note });
  assert.equal(await sdbWriteBlockView(app, 'Notes/n.md', section, 'db: library\nquery: unread_books', 'cards'), false);
  assert.equal(app.vault.text('Notes/n.md'), 'New line\n' + note);
});
test('keeps CRLF', async () => {
  const crlf = note.replace(/\n/g, '\r\n');
  const { app } = fakeApp({ 'Notes/n.md': crlf });
  assert.equal(await sdbWriteBlockView(app, 'Notes/n.md', section, 'db: library\nquery: unread_books', 'list'), true);
  assert.equal(app.vault.text('Notes/n.md'), crlf.replace('db: library\r\n', 'db: library\r\nview: list\r\n'));
});
test('a missing note is no write, not an error', async () => {
  const { app } = fakeApp({});
  assert.equal(await sdbWriteBlockView(app, 'Notes/gone.md', section, 'x', 'list'), false);
});

// Final review fix: never write a block that no longer reads the same.
test('a block the line edit would break is left alone', async () => {
  for (const body of ['{db: library, query: unread_books}', 'db: >\n  library\nquery: unread_books', '"db": library\nquery: unread_books\n"view": cards']) {
    const text = `\`\`\`sdb\n${body}\n\`\`\`\n`;
    const { app } = fakeApp({ 'Notes/n.md': text });
    const sec = { lineStart: 0, lineEnd: body.split('\n').length + 1 };
    assert.equal(await sdbWriteBlockView(app, 'Notes/n.md', sec, body, 'list'), false, body);
    assert.equal(app.vault.text('Notes/n.md'), text, body);
  }
});
