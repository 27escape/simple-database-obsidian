// Insert into note (SPEC §14.5): the block it writes, the dialog, and where the block goes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, fakeApp, find, findAll, textOf, click, dispatch, notices, clipboard, MarkdownView, TFile } from './load.mjs';

const names = ['SimpleDbPlugin', 'sdbFilterChoices', 'sdbBuildInsertBlock', 'sdbParseBlock', 'sdbResolveBlock', 'sdbRunQuery', 'sdbLoadDatabase', 'sdbSave'];
const N = load(names);
const books = `version: 1
tables:
  books:
    label: Books
    fields:
      id: { type: autoindex }
      title: { type: text, label: Title }
      status: { type: choice, label: Status, options: [Want to read, Reading, Read] }
      done: { type: boolean, label: Done }
      pages: { type: number, label: Pages }
      price: { type: float, label: Price }
      finished: { type: date, label: Finished }
      seen: { type: datetime, label: Seen }
      genre: { type: tags, label: Genre, options: [Crime] }
      moods: { type: multichoice, label: Moods, options: [Sad] }
      cover: { type: image, label: Cover }
      note: { type: link, label: Note }
      order: { type: text, label: Order }
    rows:
      - { id: 1, title: Emma, status: Read, done: true, pages: 300, price: 0.0000001, finished: 2026-01-05, genre: [Crime, Love], note: "[[Emma]]", order: b }
      - { id: 2, title: Dune, status: Reading, done: false, pages: -5, finished: 2026-02-05, genre: [Space], order: a }
      - { id: 3, title: Iliad }
`;
const db = () => N.sdbLoadDatabase(books, 'books', 'Databases/books.sdb');
const field = (d, name) => d.tables.get('books').fields.find((f) => f.name === name);
/** The titles the block shows, having read it as a note's block is read. */
function shown(d, text) {
  const body = text.match(/^```sdb\n([\s\S]*)\n```\n$/)[1];
  const parsed = N.sdbParseBlock(body);
  assert.ok(parsed.ok, parsed.message);
  const r = N.sdbResolveBlock(parsed.block, d);
  assert.ok(r.ok, r.message);
  const run = N.sdbRunQuery(d, r.sql, r.params);
  assert.ok(run.ok, run.message);
  const at = run.result.columns.findIndex((c) => c.key === 'title');
  return run.result.rows.map((x) => x.cells[at]);
}
const build = (d, filter, order = null, view = 'table') => N.sdbBuildInsertBlock({ dbName: 'books', tableName: 'books', view, filter, order });

test('the block', () => {
  const d = db();
  assert.equal(build(d, { field: field(d, 'status'), op: 'is', value: 'Reading' }, { field: field(d, 'title'), desc: false }, 'list'),
    "```sdb\ndb: books\nsql: |-\n  SELECT * FROM books WHERE books.status = 'Reading' ORDER BY books.title\nview: list\n```\n");
  assert.match(build(d, null, { field: field(d, 'order'), desc: true }), /\n {2}SELECT \* FROM books ORDER BY books\.order DESC\n/);
  assert.deepEqual(plain(shown(d, build(d, null, { field: field(d, 'order'), desc: false }))), ['Dune', 'Emma', 'Iliad']);
});
test('awkward values are found, and only they', () => {
  const values = ["O'Brien", 'a: b # c', '50%', 'a_b', '[[Note]]', '"x"', '```', '--', ':p', '\\', "'", 'x\ty'];
  const d = db();
  const t = d.tables.get('books');
  t.rows = ['50 x', 'aXb', 'plain', ...values].map((title, i) => ({ pos: null, values: { ...t.rows[0].values, id: i + 1, title } }));
  for (const value of values) {
    for (const op of ['is', 'contains']) assert.deepEqual(plain(shown(d, build(d, { field: field(d, 'title'), op, value }))).filter((x) => op === 'is' || x === value), [value], `${op} ${value}`);
  }
  for (const value of values.slice(0, 7)) assert.deepEqual(plain(shown(d, build(d, { field: field(d, 'title'), op: 'contains', value }))), [value], value);
  assert.throws(() => build(d, { field: field(d, 'title'), op: 'is', value: 'a\nb' }), /^Error: Choose a value on one line$/);
});
test('each comparison', () => {
  const d = db();
  const rows = (name, op, value) => plain(shown(d, build(d, { field: field(d, name), op, value })));
  assert.match(build(d, { field: field(d, 'done'), op: 'no' }), /WHERE \(books\.done = FALSE OR books\.done IS NULL\)/);
  assert.match(build(d, { field: field(d, 'status'), op: 'isNot', value: 'Read' }), /WHERE \(books\.status != 'Read' OR books\.status IS NULL\)/);
  assert.deepEqual(rows('done', 'yes'), ['Emma']);
  assert.deepEqual(rows('done', 'no'), ['Dune', 'Iliad']);
  assert.deepEqual(rows('status', 'isNot', 'Read'), ['Dune', 'Iliad']);
  assert.deepEqual(rows('pages', 'atMost', -5), ['Dune']);
  assert.deepEqual(rows('pages', 'atLeast', '0'), ['Emma']);
  assert.deepEqual(rows('price', 'is', 1e-7), ['Emma']);
  assert.deepEqual(rows('finished', 'atLeast', '2026-02-01'), ['Dune']);
  assert.deepEqual(rows('genre', 'includes', 'Crime'), ['Emma']);
  assert.deepEqual(rows('note', 'is', 'Emma'), ['Emma']);
  assert.deepEqual(rows('note', 'contains', 'mm'), ['Emma']);
  for (const name of ['id', 'seen', 'moods', 'cover']) assert.deepEqual(plain(N.sdbFilterChoices(field(d, name))), []);
  assert.deepEqual(plain(N.sdbFilterChoices({ type: 'ref' })), []);
});

const wait = (ms = 20) => new Promise((r) => setTimeout(r, ms));
async function setup(files = { 'Databases/books.sdb': books }) {
  const { app } = fakeApp(files);
  const p = new N.SimpleDbPlugin(app, { id: 'simple-db' });
  await p.onload();
  app.views = p.views;
  app.modals = [];
  notices.length = 0;
  clipboard.text = null;
  clipboard.refuse = false;
  const fromTab = async () => {
    const leaf = app.workspace.getLeaf('tab');
    await leaf.openFile(new TFile('Databases/books.sdb'));
    click(find(leaf.view.contentEl, 'button.sdb-insert'));
    await wait();
    return app.modals[0];
  };
  const fromCommand = async (editor) => {
    p.commands.find((c) => c.id === 'insert-into-note').editorCallback(editor);
    const m = app.modals[0];
    await m.ready;
    return m;
  };
  return { app, p, fromTab, fromCommand };
}
const choose = (select, value) => { select.value = value; dispatch(select, 'change'); };

test('from the command, into the editor', async () => {
  const g = await setup({ 'Databases/books.sdb': books, 'Databases/other.sdb': 'version: 1\ntables: {}\n' });
  const note = new MarkdownView('Mine.md');
  const m = await g.fromCommand(note.editor);
  choose(m.database, 'other');
  await wait();
  assert.equal(textOf(m.rest), 'other has no columns yet');
  choose(m.database, 'books');
  await wait();
  assert.equal(textOf(m.countEl), '3 rows');
  assert.equal(m.desc.disabled, true);
  choose(m.column, 'status');
  assert.equal(m.go.disabled, true);
  assert.equal(textOf(m.countEl), 'Choose a value to compare with');
  click(m.go);
  const value = findAll(m.filterEl, 'select')[1];
  assert.deepEqual(findAll(value, 'option').map(textOf), ['Choose one', 'Want to read', 'Reading', 'Read']);
  choose(value, 'Want to read');
  assert.equal(textOf(m.countEl), 'No rows match');
  choose(value, 'Reading');
  assert.equal(textOf(m.countEl), '1 row');
  choose(m.orderBy, 'title');
  choose(m.view, 'list');
  assert.match(textOf(m.previewEl), /^Dune/);
  click(m.go);
  await wait();
  assert.deepEqual(note.inserted, ["```sdb\ndb: books\nsql: |-\n  SELECT * FROM books WHERE books.status = 'Reading' ORDER BY books.title\nview: list\n```\n"]);
  assert.equal(g.app.modals.length, 0);
  assert.equal(notices.length, 0);
});
test('the preview has five rows', async () => {
  const rows = Array.from({ length: 12 }, (_, i) => `      - { id: ${i + 1}, title: T${i} }\n`).join('');
  const g = await setup({ 'Databases/books.sdb': `version: 1\ntables:\n  t:\n    fields:\n      id: { type: autoindex }\n      title: { type: text }\n    rows:\n${rows}` });
  const m = await g.fromTab();
  assert.equal(m.database, undefined);
  assert.equal(textOf(m.countEl), '12 rows');
  assert.equal(findAll(m.previewEl, 'tbody tr').length, 5);
});
test('from a tab, into the last note still open', async () => {
  const g = await setup();
  const note = new MarkdownView('Notes/Mine.md');
  g.app.openNote(note);
  const m = await g.fromTab();
  choose(m.column, 'title');
  const box = find(m.filterEl, 'input');
  box.value = 'Emma';
  dispatch(box, 'input');
  click(m.go);
  await wait();
  assert.match(note.inserted[0], /books\.title = 'Emma'/);
  assert.deepEqual(notices, ['Inserted into Mine']);
  assert.equal(clipboard.text, null);
});
test('into the last note, nothing selected is replaced, and properties and other blocks stay whole', async () => {
  const at = async (lines, line, ch, selected) => {
    const g = await setup();
    const note = new MarkdownView('Mine.md');
    note.lines = lines;
    note.at = { line, ch };
    note.selected = selected;
    g.app.openNote(note);
    click((await g.fromTab()).go);
    await wait();
    return note.lines.join('\n').replace(/```sdb[^`]*```/g, 'BLOCK');
  };
  assert.equal(await at(['---', 'a: 1', '---', 'Text'], 0, 0), '---\na: 1\n---\nBLOCK\nText');
  assert.equal(await at(['one two', 'three'], 0, 3, true), 'one two\nBLOCK\nthree');
  assert.equal(await at(['', 'x'], 0, 0), 'BLOCK\n\nx');
  assert.equal(await at(['~~~js', 'code', '~~~', 'x'], 1, 2), '~~~js\ncode\n~~~\nBLOCK\nx');
  assert.equal(await at(['last'], 0, 4), 'last\nBLOCK\n');
});
test('with no note open to edit, to the clipboard', async () => {
  for (const prepare of [() => {}, (app) => app.openNote(new MarkdownView('A.md', 'preview')), (app) => { app.openNote(new MarkdownView('A.md')); app.leaves.length = 0; }]) {
    const g = await setup();
    prepare(g.app);
    const m = await g.fromTab();
    click(m.go);
    await wait();
    assert.match(clipboard.text, /^```sdb\ndb: books\n/);
    assert.deepEqual(notices, ['Copied. Paste it into a note']);
    assert.equal(g.app.modals.length, 0);
  }
});
test('a refused clipboard shows the block to copy', async () => {
  const g = await setup();
  clipboard.refuse = true;
  const m = await g.fromTab();
  click(m.go);
  await wait();
  assert.equal(g.app.modals.length, 1);
  assert.match(find(m.contentEl, 'textarea').value, /^```sdb\ndb: books\n/);
  assert.equal(notices.length, 0);
});
test('no databases', async () => {
  const g = await setup({});
  const m = await g.fromCommand(new MarkdownView('A.md').editor);
  assert.match(textOf(m.contentEl), /^There are no databases yet/);
});
