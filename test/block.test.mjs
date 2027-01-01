import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain, fakeApp, fakeDocument, find, findAll, textOf, click, menus, TFile, renderedChildren } from './load.mjs';

const { SimpleDbPlugin, SdbBlock } = load(['SimpleDbPlugin', 'SdbBlock']);
const lib = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');
const setup = async (body, files = {}, settings = {}) => {
  const note = `Intro\n\n\`\`\`sdb\n${body}\`\`\`\n`;
  const { app, log } = fakeApp({ 'Databases/library.sdb': lib, 'Notes/n.md': note, ...files });
  app.pluginData = settings;
  const p = new SimpleDbPlugin(app, { id: 'simple-db' });
  await p.onload();
  const el = fakeDocument.createElement('div');
  let block;
  const ctx = { sourcePath: 'Notes/n.md', getSectionInfo: () => ({ text: app.vault.text('Notes/n.md'), lineStart: 2, lineEnd: 2 + body.split('\n').length }), addChild: (c) => { block = c; c.load(); } };
  p.processors.sdb(body, el, ctx);
  await block.rendering;
  return { app, log, el, block, plugin: p };
};
test('renders a saved query in its default view', async () => {
  const { el } = await setup('db: library\nquery: unread_books\n');
  assert.equal(findAll(el, '.sdb-card').length, 2);
  assert.deepEqual(findAll(el, 'button.sdb-switch.is-active').map((b) => b.getAttr('aria-label')), ['Cards']);
});
test('errors stay inside the block', async () => {
  for (const [body, want] of [
    ['db: nope\nquery: x\n', 'No database named nope'],
    ['db: library\nsql: SELECT titel FROM books\n', "Unknown field 'titel' (did you mean 'title'?), at column 8"],
    ['db: library\nqeury: x\n', "Unknown key 'qeury' in the sdb block; did you mean 'query'?"],
    ['db: library\nsql: SELECT title FROM books\nview: template\ntemplate: "{{titel}}"\n', "Unknown field 'titel' in template; the query gives title"],
    ['db: library\nsql: SELECT title FROM books\nview: template\ntemplate_file: "[[Missing]]"\n', "Template note 'Missing' not found"],
  ]) {
    const { el } = await setup(body);
    assert.equal(textOf(find(el, '.sdb-error')), want, body);
  }
});
test('an unparseable database file shows the can\'t-be-read message', async () => {
  const { el } = await setup('db: broken\nsql: SELECT x FROM t\n', { 'Databases/broken.sdb': 'tables: [\n' });
  assert.match(textOf(find(el, '.sdb-error')), /^broken\.sdb can't be read: line \d+, column \d+: /);
});
test('a read-only database still renders, under a banner, and the switcher writes nothing', async () => {
  const { el, app } = await setup('db: library\nsql: SELECT title FROM books\n', { 'Databases/library.sdb': lib.replace('on_delete: restrict', 'on_delete: cascade') });
  assert.match(textOf(find(el, '.sdb-banner')), /^library\.sdb has problems, so it can't be changed: /);
  assert.equal(findAll(el, 'tr').length, 5);
  click(findAll(el, 'button.sdb-switch')[1]);
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(findAll(el, 'ul.sdb-list').length, 1);
  assert.equal(app.vault.text('Notes/n.md').includes('view: list'), false);
});
test('the switcher writes view: into the block', async () => {
  const { el, app } = await setup('db: library\nsql: SELECT title FROM books\n');
  click(findAll(el, 'button.sdb-switch')[2]);
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(findAll(el, '.sdb-card').length, 4);
  assert.equal(app.vault.text('Notes/n.md'), 'Intro\n\n```sdb\ndb: library\nview: cards\nsql: SELECT title FROM books\n```\n');
});
test('two quick switches: the note and the screen both end on the last one', async () => {
  const { el, app } = await setup('db: library\nsql: SELECT title FROM books\n');
  click(findAll(el, 'button.sdb-switch')[1]);
  click(findAll(el, 'button.sdb-switch')[2]);
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(findAll(el, '.sdb-card').length, 4);
  assert.equal(app.vault.text('Notes/n.md'), 'Intro\n\n```sdb\ndb: library\nview: cards\nsql: SELECT title FROM books\n```\n');
  click(findAll(el, 'button.sdb-switch')[0]);
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(app.vault.text('Notes/n.md'), 'Intro\n\n```sdb\ndb: library\nview: table\nsql: SELECT title FROM books\n```\n');
});
test('template without a template shows the hint and keeps the view', async () => {
  const { el } = await setup('db: library\nsql: SELECT title FROM books\n', {}, { showAdvanced: true });
  click(findAll(el, 'button.sdb-switch')[3]);
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(textOf(find(el, '.sdb-hint')), 'Add template: to this block to use the template view');
  assert.equal(findAll(el, 'table.sdb-table').length, 1);
});
const switches = (el) => findAll(el, 'button.sdb-switch').map((b) => b.getAttr('aria-label'));
const menuOf = (el) => {
  click(find(el, 'button.sdb-more'));
  return menus[menus.length - 1].items;
};
test('one menu on each block', async () => {
  const { el, app, plugin, block } = await setup('db: library\nsql: SELECT title FROM books\n');
  const buttons = () => findAll(find(el, '.sdb-bar'), 'button');
  assert.deepEqual(buttons().map((b) => textOf(b) || b.getAttr('aria-label')), ['Add row', 'Table', 'List', 'Cards', '⋯']);
  assert.equal(buttons().pop().getAttr('aria-label'), 'More');
  assert.deepEqual(menuOf(el).map((i) => i.title), ['Open database', 'Export CSV']);
  app.views = plugin.views;
  await menuOf(el)[0].click();
  assert.equal(app.leaves[0].view.file.path, 'Databases/library.sdb');
  await plugin.updateSettings({ showAdvanced: true });
  await block.rendering;
  assert.deepEqual(switches(el), ['Table', 'List', 'Cards', 'Template']);
  assert.deepEqual(menuOf(el).map((i) => i.title), ['Open database', 'Export CSV', 'Edit schema']);
  const ro = await setup('db: library\nsql: SELECT title FROM books\n', { 'Databases/library.sdb': lib.replace('on_delete: restrict', 'on_delete: cascade') }, { showAdvanced: true });
  assert.deepEqual(menuOf(ro.el).map((i) => i.title), ['Open database', 'Export CSV']);
});
test('a block that uses advanced features looks the same with the setting off', async () => {
  for (const body of ['db: library\nsql: SELECT title FROM books\nview: template\ntemplate: "- {{title}}"\n',
    'db: library\nsql: SELECT books.title, authors.name FROM books JOIN authors ON books.author_id = authors.id\n',
    'db: library\nquery: by_author\nparams:\n  author: "%Le Guin"\n']) {
    const shown = [];
    for (const showAdvanced of [false, true]) {
      const { el } = await setup(body, {}, { showAdvanced });
      assert.equal(find(el, '.sdb-error'), null, body);
      if (body.includes('template')) assert.ok(switches(el).includes('Template'));
      find(el, '.sdb-bar').remove();
      shown.push(textOf(el));
    }
    assert.ok(shown[0].length > 0);
    assert.equal(shown[0], shown[1]);
  }
});
test('an outside change to the database re-renders; unload stops listening', async () => {
  const { el, app, block } = await setup('db: library\nsql: SELECT title FROM books ORDER BY id\n');
  app.vault.set('Databases/library.sdb', lib.replace('Guards! Guards!', 'Mort'));
  await app.vault.trigger('modify', new TFile('Databases/library.sdb'));
  await block.rendering;
  assert.equal(textOf(findAll(findAll(el, 'tr')[3], 'td')[0]), 'Mort');
  block.unload();
  app.vault.set('Databases/library.sdb', lib);
  await app.vault.trigger('modify', new TFile('Databases/library.sdb'));
  assert.equal(textOf(findAll(findAll(el, 'tr')[3], 'td')[0]), 'Mort');
});
test('a template note is read and followed', async () => {
  const { el } = await setup('db: library\nsql: SELECT title FROM books ORDER BY id LIMIT 1\nview: template\ntemplate_file: "[[Row]]"\n', { 'Templates/Row.md': '* {{title}}' });
  assert.equal(find(el, '.markdown-rendered').childNodes[0].nodeValue, '* A Wizard of Earthsea\n');
});

test('a template link with a heading uses the whole note; a non-Markdown file is refused', async () => {
  const body = (link) => `db: library\nsql: SELECT title FROM books ORDER BY id LIMIT 1\nview: template\ntemplate_file: "${link}"\n`;
  const a = await setup(body('[[Row#Part|x]]'), { 'Templates/Row.md': '* {{title}}' });
  assert.equal(find(a.el, '.markdown-rendered').childNodes[0].nodeValue, '* A Wizard of Earthsea\n');
  const b = await setup(body('[[row.canvas]]'), { 'Templates/row.canvas': '{}' });
  assert.equal(textOf(find(b.el, '.sdb-error')), "Template note 'row.canvas' isn't a Markdown note");
});
test('a template note renamed, deleted or created re-renders the block', async () => {
  const { el, app, block } = await setup('db: library\nsql: SELECT title FROM books ORDER BY id LIMIT 1\nview: template\ntemplate_file: "[[Row]]"\n', { 'Templates/Row.md': '* {{title}}' });
  await app.vault.rename('Templates/Row.md', 'Templates/Line.md');
  await block.rendering;
  assert.equal(textOf(find(el, '.sdb-error')), "Template note 'Row' not found");
  await app.vault.rename('Templates/Line.md', 'Templates/Row.md');
  await block.rendering;
  assert.equal(find(el, '.sdb-error'), null);
  await app.vault.remove('Templates/Row.md');
  await block.rendering;
  assert.equal(textOf(find(el, '.sdb-error')), "Template note 'Row' not found");
  app.vault.set('Templates/Row.md', '- {{title}}');
  await app.vault.trigger('create', new TFile('Templates/Row.md'));
  await block.rendering;
  assert.equal(find(el, '.markdown-rendered').childNodes[0].nodeValue, '- A Wizard of Earthsea\n');
});

// Final review fixes.
test('each render\'s child components are unloaded when the next render replaces it, and on unload', async () => {
  renderedChildren.length = 0;
  const { block } = await setup('db: library\nsql: SELECT title FROM books ORDER BY id\nview: template\ntemplate: "{{title}}"\n');
  await block.rerender();
  await block.rerender();
  assert.equal(renderedChildren.length, 3);
  assert.equal(renderedChildren.filter((c) => c.loaded).length, 1);
  block.unload();
  assert.equal(renderedChildren.filter((c) => c.loaded).length, 0);
});
test('a header sort on a column that goes away is dropped, not an error', async () => {
  const { el, app, block } = await setup('db: library\nsql: SELECT * FROM books\n');
  click(findAll(el, 'th')[7]); // rating
  await block.rendering;
  app.vault.set('Databases/library.sdb', lib.replace(/rating/g, 'score'));
  await app.vault.trigger('modify', new TFile('Databases/library.sdb'));
  await block.rendering;
  assert.equal(findAll(el, '.sdb-error').length, 0);
  assert.equal(findAll(el, 'table.sdb-table').length, 1);
});
test('MIN and MAX of a date show in the date format, and aggregates are not editable', async () => {
  const { app } = fakeApp({ 'Databases/library.sdb': lib });
  const p = new SimpleDbPlugin(app, { id: 'simple-db' });
  await p.onload();
  p.settings.dateFormat = 'DD/MM/YYYY';
  const el = fakeDocument.createElement('div');
  let block;
  const body = 'db: library\nsql: SELECT MIN(born) AS first, MAX(born), COUNT(*) FROM authors\nview: table\n';
  p.processors.sdb(body, el, { sourcePath: 'Notes/n.md', getSectionInfo: () => null, addChild: (c) => { block = c; c.load(); } });
  await block.rendering;
  assert.deepEqual(findAll(el, 'tbody td').map(textOf), ['21/10/1929', '20/02/1991', '3']);
  assert.equal(findAll(el, 'td.sdb-editable').length, 0);
});
