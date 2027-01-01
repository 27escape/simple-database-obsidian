import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain, fakeApp, fakeDocument, find, findAll, textOf, click, dispatch } from './load.mjs';

const { sdbCreateControl, sdbLoadDatabase } = load(['sdbCreateControl', 'sdbLoadDatabase']);
const db = sdbLoadDatabase(fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8'), 'library', 'l.sdb');
const field = (t, f) => db.tables.get(t).fields.find((x) => x.name === f);
const ctl = (t, f, v) => { const el = fakeDocument.createElement('div'); return { el, c: sdbCreateControl(el, field(t, f), v, { db, app: fakeApp({}).app, settings: { dateFormat: 'YYYY-MM-DD' } }) }; };
test('text and number read what is typed', () => {
  const { el, c } = ctl('books', 'year', 1968);
  const input = find(el, 'input');
  assert.equal(input.value, '1968');
  for (const [typed, want] of [['1 974', 1974], ['', ''], ['soon', 'soon'], ['1974', 1974]]) {
    input.value = typed;
    dispatch(input, 'input');
    assert.equal(c.getValue(), want, typed);
  }
  const r = ctl('books', 'rating', null);
  find(r.el, 'input').value = '4,5';
  assert.equal(r.c.getValue(), 4.5);
});
test('choice, boolean and date', () => {
  const s = ctl('books', 'status', 'read');
  assert.deepEqual(findAll(s.el, 'option').map((o) => o.getAttr('value')), ['', 'unread', 'reading', 'read']);
  assert.equal(s.c.getValue(), 'read');
  const b = ctl('books', 'owned', true);
  assert.equal(b.c.getValue(), true);
  const d = ctl('authors', 'born', '1929-10-21');
  assert.equal(findAll(d.el, 'input').length, 1);
  const date = find(d.el, 'input.sdb-date');
  assert.deepEqual([date.getAttr('type'), date.value], ['date', '1929-10-21']);
  date.value = '1930-01-02';
  dispatch(date, 'change');
  assert.equal(d.c.getValue(), '1930-01-02');
});
test('change, submit and cancel callbacks', () => {
  const { el, c } = ctl('books', 'title', 'x');
  const seen = [];
  c.onChange(() => seen.push('change'));
  c.onSubmit(() => seen.push('submit'));
  c.onCancel(() => seen.push('cancel'));
  const input = find(el, 'input');
  dispatch(input, 'input');
  dispatch(input, 'keydown', { key: 'Enter' });
  dispatch(input, 'keydown', { key: 'Escape' });
  assert.deepEqual(seen, ['change', 'submit', 'cancel']);
});
test('autoindex is read-only', () => {
  const { el, c } = ctl('books', 'id', 6);
  assert.equal(findAll(el, 'input').length, 0);
  assert.equal(textOf(find(el, '.sdb-readonly')), '6');
  assert.equal(c.getValue(), 6);
});

test('tags: add trimmed, match an option\'s case, ignore duplicates, remove', () => {
  const { el, c } = ctl('books', 'genre', ['fantasy']);
  const input = find(el, 'input.sdb-tag-input');
  for (const typed of ['  Comedy ', 'fantasy', '', 'satire']) {
    input.value = typed;
    dispatch(input, 'keydown', { key: 'Enter' });
  }
  assert.deepEqual(plain(c.getValue()), ['fantasy', 'comedy', 'satire']);
  click(findAll(el, 'button.sdb-chip-remove')[0]);
  assert.deepEqual(plain(c.getValue()), ['comedy', 'satire']);
});
test('tags: a comma typed where keydown has no key (Android) still adds the tag', () => {
  const { el, c } = ctl('books', 'genre', []);
  const input = find(el, 'input.sdb-tag-input');
  input.value = 'comedy,';
  dispatch(input, 'keydown', { key: 'Unidentified' });
  dispatch(input, 'input');
  assert.deepEqual([plain(c.getValue()), input.value], [['comedy'], '']);
  input.value = 'a, b,sat';
  dispatch(input, 'input');
  assert.deepEqual([plain(c.getValue()), input.value], [['comedy', 'a', 'b'], 'sat']);
});
test('tags: Enter while an input method is composing is left to it', () => {
  const { el, c } = ctl('books', 'genre', []);
  const input = find(el, 'input.sdb-tag-input');
  let submitted = 0;
  c.onSubmit(() => submitted++);
  input.value = 'にほ';
  const e = dispatch(input, 'keydown', { key: 'Enter', isComposing: true });
  assert.deepEqual([plain(c.getValue()), input.value, submitted], [[], 'にほ', 0]);
  input.value = '';
  dispatch(input, 'keydown', { key: 'Enter', keyCode: 229 });
  assert.equal(submitted, 0);
  for (const f of ['title', 'author_id']) {
    const t = ctl('books', f, null);
    let n = 0;
    t.c.onSubmit(() => n++);
    dispatch(find(t.el, 'input'), 'keydown', { key: 'Enter', isComposing: true });
    assert.equal(n, 0, f);
  }
});
test('multichoice: ticked options in options order', () => {
  const d = sdbLoadDatabase('version: 1\ntables:\n  t:\n    next_id: 1\n    fields:\n      id: { type: autoindex }\n      m: { type: multichoice, options: [a, b, c] }\n    rows: []\n', 't', 't.sdb');
  const el = fakeDocument.createElement('div');
  const c = sdbCreateControl(el, d.tables.get('t').fields[1], ['c'], { db: d, app: fakeApp({}).app, settings: {} });
  const boxes = findAll(el, 'input');
  boxes[0].checked = true;
  dispatch(boxes[0], 'change');
  assert.deepEqual(plain(c.getValue()), ['a', 'c']);
});

test('a number with a thousands comma is kept as typed, not read as a decimal', () => {
  const { el, c } = ctl('books', 'year', null);
  const input = find(el, 'input');
  input.value = '1,000';
  assert.equal(c.getValue(), '1,000');
});

// SPEC §4, 1 Dec 2026: one date input; link fields suggest notes.
test('a datetime is one input, stored with a space', () => {
  const d = sdbLoadDatabase('version: 1\ntables:\n  t:\n    next_id: 1\n    fields:\n      id: { type: autoindex }\n      at: { type: datetime }\n    rows: []\n', 't', 't.sdb');
  const el = fakeDocument.createElement('div');
  const c = sdbCreateControl(el, d.tables.get('t').fields[1], '2026-12-01 09:30', { db: d, app: fakeApp({}).app, settings: {} });
  const input = find(el, 'input.sdb-date');
  assert.deepEqual([findAll(el, 'input').length, input.getAttr('type'), input.value], [1, 'datetime-local', '2026-12-01T09:30']);
  input.value = '2026-12-02T18:05';
  assert.equal(c.getValue(), '2026-12-02 18:05');
  input.value = '';
  assert.equal(c.getValue(), '');
});
test('a link field suggests notes, stores [[Note]], and allows notes that don\'t exist', () => {
  const { app } = fakeApp({ 'People/Le Guin.md': '', 'People/Pratchett.md': '', 'Databases/library.sdb': '' });
  const el = fakeDocument.createElement('div');
  const c = sdbCreateControl(el, field('authors', 'note'), '[[Le Guin]]', { db, app, settings: {} });
  const input = find(el, 'input.sdb-link-input');
  assert.equal(input.value, 'Le Guin');
  assert.equal(c.getValue(), '[[Le Guin]]');
  input.value = 'prat';
  dispatch(input, 'input');
  assert.deepEqual(findAll(el, '.sdb-link-option').map(textOf), ['Pratchett']);
  click(find(el, '.sdb-link-option'));
  assert.equal(c.getValue(), '[[Pratchett]]');
  input.value = 'Someone New';
  assert.equal(c.getValue(), '[[Someone New]]');
  input.value = '[[Le Guin|Ursula]]';
  assert.equal(c.getValue(), '[[Le Guin|Ursula]]');
  input.value = '  ';
  assert.equal(c.getValue(), '');
});

// A half-typed date (16/mm/yyyy) reads as '' from a native input, so the control reports it instead.
test('a half-typed date or datetime is a problem, not an empty value', () => {
  const { el, c } = ctl('authors', 'born', null);
  const input = find(el, 'input.sdb-date');
  assert.equal(c.problem(), null);
  input.value = '';
  input.validity = { badInput: true };
  assert.equal(c.problem(), 'Finish the date, or clear it');
  input.validity = { badInput: false };
  input.value = '1930-01-02';
  assert.equal(c.problem(), null);
  const d = sdbLoadDatabase('version: 1\ntables:\n  t:\n    next_id: 1\n    fields:\n      id: { type: autoindex }\n      at: { type: datetime }\n    rows: []\n', 't', 't.sdb');
  const el2 = fakeDocument.createElement('div');
  const c2 = sdbCreateControl(el2, d.tables.get('t').fields[1], null, { db: d, app: fakeApp({}).app, settings: {} });
  find(el2, 'input.sdb-date').validity = { badInput: true };
  assert.equal(c2.problem(), 'Finish the date and time, or clear them');
});
test('ref picker: a date display field uses the date format', () => {
  const d = sdbLoadDatabase(fs.readFileSync('test/fixtures/library.golden.yaml', 'utf8').replace('display: name', 'display: born'), 'library', 'l.sdb');
  const el = fakeDocument.createElement('div');
  sdbCreateControl(el, d.tables.get('books').fields.find((f) => f.name === 'author_id'), 1, { db: d, app: fakeApp({}).app, settings: { dateFormat: 'DD/MM/YYYY' } });
  assert.equal(textOf(findAll(el, '.sdb-ref-option')[0]), '21/10/1929');
});

// Keyboard in the ref picker and link box (SPEC §9 "Keyboard, screen readers and touch").
const refCtl = (extra = {}) => {
  const el = fakeDocument.createElement('div');
  const c = sdbCreateControl(el, field('books', 'author_id'), 1, { db, app: fakeApp({}).app, settings: {}, ...extra });
  const fired = [];
  c.onSubmit(() => fired.push('submit'));
  c.onCancel(() => fired.push('cancel'));
  const box = find(el, 'input.sdb-ref-search');
  const key = (k, more = {}) => dispatch(box, 'keydown', { key: k, ...more });
  return { el, c, box, key, fired };
};
test('ref picker: arrows and Enter choose a row', () => {
  const { el, c, box, key, fired } = refCtl();
  const list = find(el, '.sdb-ref-list');
  assert.deepEqual([box.getAttr('role'), list.getAttr('role'), box.getAttr('aria-controls')], ['combobox', 'listbox', list.getAttr('id')]);
  const options = findAll(el, '.sdb-ref-option');
  assert.ok(options.every((o) => o.getAttr('role') === 'option' && o.getAttr('id')));
  assert.equal(options[0].getAttr('aria-selected'), 'true');
  key('ArrowDown');
  key('ArrowDown');
  const active = find(el, '.sdb-ref-option.is-active');
  assert.equal(box.getAttr('aria-activedescendant'), active.getAttr('id'));
  key('Enter');
  assert.equal(c.getValue(), 2);
  assert.deepEqual(fired, []);
  assert.equal(find(el, '.sdb-ref-option.is-selected').getAttr('aria-selected'), 'true');
});
test('ref picker: Enter with nothing highlighted submits', () => {
  const { c, key, fired } = refCtl();
  key('Enter');
  assert.deepEqual([fired, c.getValue()], [['submit'], 1]);
});
test('ref picker: typing clears the highlight', () => {
  const { c, box, key, fired } = refCtl();
  key('ArrowDown');
  key('ArrowDown');
  box.value = 'e';
  dispatch(box, 'input');
  key('Enter');
  assert.deepEqual([fired, c.getValue()], [['submit'], 1]);
});
test('ref picker: keys while composing are left alone', () => {
  const { el, key, fired } = refCtl();
  key('ArrowDown', { isComposing: true });
  key('Enter', { isComposing: true });
  assert.deepEqual([findAll(el, '.sdb-ref-option.is-active').length, fired], [0, []]);
});
test('ref picker: ArrowUp from nothing goes to New…, and Enter opens it', () => {
  const asked = [];
  const { el, key, fired } = refCtl({ onNew: (t) => asked.push(t) });
  key('ArrowUp');
  assert.ok(find(el, '.sdb-ref-new').hasClass('is-active'));
  key('Enter');
  assert.deepEqual([asked, fired], [['authors'], []]);
});
test('link box: arrows and Enter pick a note; Escape closes the list first', () => {
  const { app } = fakeApp({ 'People/Le Guin.md': '', 'People/Leckie.md': '' });
  const el = fakeDocument.createElement('div');
  const c = sdbCreateControl(el, field('authors', 'note'), '', { db, app, settings: {} });
  const fired = [];
  c.onSubmit(() => fired.push('submit'));
  c.onCancel(() => fired.push('cancel'));
  const input = find(el, 'input.sdb-link-input');
  const key = (k) => dispatch(input, 'keydown', { key: k });
  const type = (t) => { input.value = t; dispatch(input, 'input'); };
  type('le');
  assert.equal(find(el, '.sdb-link-list').getAttr('role'), 'listbox');
  assert.equal(input.getAttr('aria-expanded'), 'true');
  key('ArrowDown');
  key('ArrowDown');
  key('Enter');
  assert.deepEqual([c.getValue(), findAll(el, '.sdb-link-option').length, fired], ['[[Leckie]]', 0, []]);
  assert.equal(input.getAttr('aria-expanded'), 'false');
  type('le');
  key('Escape');
  assert.deepEqual([findAll(el, '.sdb-link-option').length, fired], [0, []]);
  key('Escape');
  assert.deepEqual(fired, ['cancel']);
});

// Escape in Obsidian (final review, Important 2): while suggestions show, a pushed keymap scope takes Escape, so the
// modal's own Escape doesn't close the form; the input's handler then leaves that same key alone.
test('link box: open suggestions push a scope that takes Escape', () => {
  const { app } = fakeApp({ 'People/Le Guin.md': '', 'People/Leckie.md': '' });
  const el = fakeDocument.createElement('div');
  const c = sdbCreateControl(el, field('authors', 'note'), '', { db, app, settings: {} });
  const fired = [];
  c.onCancel(() => fired.push('cancel'));
  const input = find(el, 'input.sdb-link-input');
  input.value = 'le';
  dispatch(input, 'input');
  assert.equal(app.keymap.scopes.length, 1);
  const evt = { key: 'Escape', preventDefault() {}, stopPropagation() {} };
  assert.equal(app.keymap.scopes[0].press('Escape', evt), false);
  assert.deepEqual([findAll(el, '.sdb-link-option').length, app.keymap.scopes.length], [0, 0]);
  dispatch(input, 'keydown', evt);
  assert.deepEqual(fired, [], "the same Escape reaching the input doesn't cancel");
  dispatch(input, 'keydown', { key: 'Escape' });
  assert.deepEqual(fired, ['cancel']);
});
test('link box: picking a note or closing the form pops the scope', () => {
  const { app } = fakeApp({ 'People/Le Guin.md': '' });
  const el = fakeDocument.createElement('div');
  const c = sdbCreateControl(el, field('authors', 'note'), '', { db, app, settings: {} });
  const input = find(el, 'input.sdb-link-input');
  input.value = 'le';
  dispatch(input, 'input');
  click(find(el, '.sdb-link-option'));
  assert.equal(app.keymap.scopes.length, 0);
  input.value = 'le';
  dispatch(input, 'input');
  c.dispose();
  assert.equal(app.keymap.scopes.length, 0);
});

test('ref: leaving with text in the box picks the one row it matches, or asks for a choice', () => {
  const tried = (text) => {
    const { c } = ctl('books', 'author_id', 1);
    c.typeOver(text);
    c.finish();
    return [c.getValue(), c.problem()];
  };
  assert.deepEqual(tried('rooney'), [3, null]);
  assert.deepEqual(tried('zzz'), [1, 'choose one from the list']);
  assert.deepEqual(tried(''), [1, null]);
});
