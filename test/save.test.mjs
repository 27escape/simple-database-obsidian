import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain, fakeApp, TFile } from './load.mjs';

const { SdbRegistry, sdbLoadSettings, sdbSave } = load(['SdbRegistry', 'sdbLoadSettings', 'sdbSave']);
const lib = fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8');
const P = 'Databases/library.yaml';
const setup = (text = lib, settings = {}) => {
  const { app, log } = fakeApp({ [P]: text });
  const s = sdbLoadSettings(settings);
  const reg = new SdbRegistry(app, () => s);
  reg.index();
  reg.listen({ registerEvent() {} });
  const events = [];
  reg.onChange((n) => events.push(n));
  return { app, log, reg, s, events, save: (fn, o) => sdbSave(reg, s, 'library', fn, o) };
};
const rename = (title) => (db) => { db.tables.get('books').rows.find((r) => r.values.id === 1).values.title = title; };
const addBook = (id) => (db) => { db.tables.get('books').rows.push({ values: { id, title: `B${id}`, author_id: 1 }, extra: {}, pos: null, cellPos: {} }); };

test('a save writes the .bak first, then the file, once', async () => {
  const { app, log, events, save } = setup();
  const r = await save(rename('Earthsea'));
  assert.equal(r.ok, true);
  assert.deepEqual(plain(log), [`write:${P}.bak`, `modify:${P}`]);
  assert.equal(app.vault.text(`${P}.bak`), lib);
  assert.match(app.vault.text(P), /title: Earthsea/);
  assert.deepEqual(plain(events), ['library']); // own modify event ignored
});
test('the cached model is untouched when a save is refused', async () => {
  const { reg, log, save } = setup();
  const before = (await reg.get('library')).db;
  const r = await save((db) => { rename('X')(db); throw new Error('boom'); });
  assert.deepEqual(plain([r.ok, r.reason, r.message]), [false, 'error', "The change wasn't saved: boom"]);
  assert.equal((await reg.get('library')).db, before);
  assert.equal(before.tables.get('books').rows[0].values.title, 'A Wizard of Earthsea');
  assert.deepEqual(plain(log), []);
});
test('a change that makes an error is refused', async () => {
  const { log, save } = setup();
  const r = await save(addBook(1)); // id 1 is taken
  assert.equal(r.reason, 'invalid');
  assert.match(r.message, /^The change wasn't saved: line \d+, column \d+: books: two rows have id 1/);
  assert.deepEqual(plain(log), []);
});
test('existing data warnings do not block an unrelated save', async () => {
  const { save } = setup(lib.replace('author_id: 3, year: 2018', 'author_id: 9, year: 2018'));
  assert.equal((await save(rename('Earthsea'))).ok, true);
});
test('a read-only file is refused', async () => {
  const r = await setup('tables: [\n').save(rename('x'));
  assert.equal(r.reason, 'readonly');
  assert.match(r.message, /^library\.yaml can't be changed until its problems are fixed: line \d+, column \d+: /);
});
test('an unknown name is refused', async () => {
  const { reg, s } = setup();
  assert.equal((await sdbSave(reg, s, 'nope', () => {})).reason, 'unknown');
});
test('a conflict writes nothing; force overwrites', async () => {
  const { app, log, save } = setup();
  await save(rename('First'));
  log.length = 0;
  app.vault.set(P, app.vault.text(P).replace('Guards! Guards!', 'Mort')); // sync, no event yet
  const r = await save(rename('Second'));
  assert.deepEqual(plain([r.reason, r.message]), ['conflict', 'library.yaml changed on disk since it was loaded']);
  assert.deepEqual(plain(log), []);
  assert.equal((await save(rename('Second'), { force: true })).ok, true);
  assert.match(app.vault.text(P), /title: Second/);
});
test('with the conflict warning off, a changed file is overwritten', async () => {
  const { app, save } = setup(lib, { warnOnConflict: false });
  app.vault.set(P, lib.replace('Guards! Guards!', 'Mort'));
  assert.equal((await save(rename('X'))).ok, true);
});
test('with .bak off, no .bak is written', async () => {
  const { log, save } = setup(lib, { keepBackup: false });
  await save(rename('X'));
  assert.deepEqual(plain(log), [`modify:${P}`]);
});
test('two saves started together both apply, in order', async () => {
  const { app, save } = setup();
  const [a, b] = await Promise.all([save(addBook(10)), save(addBook(11))]);
  assert.equal(a.ok && b.ok, true);
  assert.match(app.vault.text(P), /id: 10, title: B10.*\n.*id: 11, title: B11/);
});
test('repairs reach the file on the next save', async () => {
  const { app, save } = setup(lib.replace('- { id: 5, title: Normal People', '- { title: Normal People'));
  await save(() => {});
  assert.match(app.vault.text(P), /next_id: 7\n/);
  assert.match(app.vault.text(P), /- \{ id: 6, title: Normal People/);
});
test('an unchanged file is not written', async () => {
  const { log, save } = setup();
  assert.equal((await save(() => {})).ok, true);
  assert.deepEqual(plain(log), []);
});
const many = (n) => `version: 1\ntables:\n  books:\n    next_id: ${n + 1}\n    fields:\n      id:\n        type: autoindex\n      title:\n        type: text\n    rows:\n`
  + Array.from({ length: n }, (_, i) => `      - { id: ${i + 1}, title: T }\n`).join('');
const addRow = (db) => { db.tables.get('books').rows.push({ values: { id: 900, title: 'N' }, extra: {}, pos: null, cellPos: {} }); };
const addFields = (k) => (db) => { for (let i = 0; i < k; i++) db.tables.get('books').fields.push({ name: `f${i}`, type: 'text', required: false, unique: false, options: {}, pos: null, keyPos: {} }); };
test('adding past the row limit is refused', async () => {
  const r = await setup(many(500)).save(addRow);
  assert.deepEqual(plain([r.reason, r.message]), ['limit', "books can't have more than 500 rows"]);
});
test('adding past the field limit is refused', async () => {
  const r = await setup(many(1)).save(addFields(14)); // 2 + 14 = 16
  assert.deepEqual(plain([r.reason, r.message]), ['limit', "books can't have more than 15 fields"]);
  assert.equal((await setup(many(1)).save(addFields(13))).ok, true);
});
test('a file already over the row limit can still be edited', async () => {
  const r = await setup(many(501)).save((db) => { db.tables.get('books').rows[0].values.title = 'U'; });
  assert.equal(r.ok, true);
});
test('a failed write keeps the old cache and says why', async () => {
  const { app, reg, save } = setup();
  const before = (await reg.get('library')).db;
  app.vault.fail = 'modify';
  const r = await save(rename('X'));
  assert.deepEqual(plain([r.reason, r.message]), ['write', "library.yaml couldn't be saved: disk full"]);
  assert.equal((await reg.get('library')).db, before);
});

// Final review fixes.
const lateSetup = () => {
  const { app, log } = fakeApp({ [P]: lib }, { late: true });
  const s = sdbLoadSettings({});
  const reg = new SdbRegistry(app, () => s);
  reg.index();
  reg.listen({ registerEvent() {} });
  const events = [];
  reg.onChange((n) => events.push(n));
  return { app, log, reg, events, save: (fn, o) => sdbSave(reg, s, 'library', fn, o) };
};
test('with real event timing, two quick saves are not taken for outside edits', async () => {
  const { app, reg, events, save } = lateSetup();
  const [a, b] = await Promise.all([save(rename('One')), save(rename('Two'))]);
  assert.equal(a.ok && b.ok, true);
  await app.settle();
  assert.deepEqual(plain(events), ['library', 'library']);
  assert.ok(reg.entry(P), 'the cache is kept');
});
test('with real event timing, an outside edit after a save is still noticed', async () => {
  const { app, reg, events, save } = lateSetup();
  await save(rename('One'));
  await app.settle();
  app.vault.set(P, app.vault.text(P).replace('Guards! Guards!', 'Mort'));
  await app.vault.trigger('modify', new TFile(P));
  assert.deepEqual(plain(events), ['library', 'library']);
  assert.equal(reg.entry(P), undefined);
});
test('a listener that throws does not fail the save or stop other listeners', async () => {
  const { reg, save } = setup();
  const seen = [];
  const orig = console.error;
  console.error = () => {};
  reg.onChange(() => { throw new Error('render bug'); });
  reg.onChange((n) => seen.push(n));
  try {
    assert.equal((await save(rename('Z'))).ok, true);
  } finally {
    console.error = orig;
  }
  assert.deepEqual(plain(seen), ['library']);
});
test('a read failure is a refused save, not a rejected promise', async () => {
  const { app, save } = setup();
  app.vault.cachedReadImpl = async () => { throw new Error('ENOENT'); };
  const r = await save(rename('Z'));
  assert.deepEqual(plain([r.ok, r.reason, r.message]), [false, 'read', "library.yaml couldn't be read: ENOENT"]);
});

test('a file that can no longer be read on disk is never overwritten, even with force', async () => {
  const { app, log, save } = setup();
  await save(rename('First'));
  log.length = 0;
  app.vault.set(P, 'tables: [\n');
  for (const o of [{}, { force: true }]) {
    const r = await save(rename('Second'), o);
    assert.equal(r.reason, 'unreadable');
    assert.match(r.message, /^library\.yaml can't be read on disk, so it wasn't overwritten: line \d+/);
  }
  assert.deepEqual(plain(log), []);
  assert.equal(app.vault.text(P), 'tables: [\n');
});
test('a file renamed during a save: the save is refused, with no stray .bak or cache entry', async () => {
  const { app, reg, save } = setup();
  const Q = 'Databases/books.yaml';
  const read = app.vault.read;
  app.vault.read = async (f) => {
    const text = await read(f);
    if (f.path === P) {
      await app.vault.rename(P, Q);
      Object.assign(f, new TFile(Q)); // Obsidian moves the same TFile object
    }
    return text;
  };
  const r = await save(rename('Earthsea'));
  app.vault.read = read;
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'moved');
  assert.equal(app.vault.text(`${P}.bak`), undefined);
  assert.equal(reg.cache.has(P), false);
  assert.doesNotMatch(app.vault.text(Q), /title: Earthsea/);
});
