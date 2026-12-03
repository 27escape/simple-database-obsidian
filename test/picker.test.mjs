import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, fakeApp, find, findAll, textOf, click, dispatch } from './load.mjs';

const { SdbPickModal } = load(['SdbPickModal']);

const items = [
  { label: 'library', detail: 'Databases/library.yaml', value: 'v1' },
  { label: 'contacts', value: 'v2' },
];

function open(opts = {}) {
  const { app } = fakeApp();
  const calls = [];
  const rec = (name) => (v) => calls.push([name, v]);
  const actions = opts.actions || { primary: rec('primary'), browse: rec('browse'), schema: rec('schema') };
  const m = new SdbPickModal(app, { title: 'Open database', placeholder: 'Database', items: opts.items || items, actions, empty: 'No databases yet', primaryHint: 'add a row' });
  m.open();
  const input = find(m.contentEl, 'input');
  const type = (text) => {
    input.value = text;
    dispatch(input, 'input');
  };
  return { app, m, input, calls, type };
}

test('filters by label and detail, case-insensitive', () => {
  const { m, type } = open();
  type('LIB');
  assert.equal(m.shown.length, 1);
  assert.equal(findAll(m.contentEl, '.sdb-pick-row').length, 1);
  type('contacts.y');
  assert.equal(m.shown.length, 0);
  type('');
  assert.equal(m.shown.length, 2);
});

test('Enter, Shift+Enter and Mod+Enter run their actions on the highlighted item', () => {
  let t = open();
  dispatch(t.input, 'keydown', { key: 'ArrowDown' });
  assert.ok(findAll(t.m.contentEl, '.sdb-pick-row')[1].hasClass('is-selected'));
  dispatch(t.input, 'keydown', { key: 'Enter', shiftKey: true });
  assert.deepEqual(t.calls, [['browse', 'v2']]);
  assert.equal(t.app.modals.length, 0);

  t = open();
  dispatch(t.input, 'keydown', { key: 'Enter', metaKey: true });
  assert.deepEqual(t.calls, [['schema', 'v1']]);

  t = open();
  dispatch(t.input, 'keydown', { key: 'ArrowDown' });
  dispatch(t.input, 'keydown', { key: 'ArrowUp' });
  dispatch(t.input, 'keydown', { key: 'Enter' });
  assert.deepEqual(t.calls, [['primary', 'v1']]);
});

test('row buttons work on touch', () => {
  const t = open();
  const row = findAll(t.m.contentEl, '.sdb-pick-row')[0];
  const b = find(row, 'button.sdb-pick-schema');
  assert.equal(b.getAttr('aria-label'), 'Edit schema');
  assert.equal(find(row, 'button.sdb-pick-browse').getAttr('aria-label'), 'Browse table');
  click(b);
  assert.deepEqual(t.calls, [['schema', 'v1']]);
  assert.equal(t.app.modals.length, 0);
});

test('clicking a row runs primary', () => {
  const t = open();
  click(findAll(t.m.contentEl, '.sdb-pick-row')[1]);
  assert.deepEqual(t.calls, [['primary', 'v2']]);
});

test('actions not given have no buttons and no hint', () => {
  const calls = [];
  const t = open({ actions: { primary: (v) => calls.push(v) } });
  assert.equal(find(t.m.contentEl, '.sdb-pick-browse'), null);
  assert.equal(find(t.m.contentEl, '.sdb-pick-schema'), null);
  const help = textOf(find(t.m.contentEl, '.sdb-pick-help'));
  assert.ok(!help.includes('shift'), help);
  assert.ok(help.includes('add a row'), help);
  dispatch(t.input, 'keydown', { key: 'Enter', shiftKey: true });
  assert.deepEqual(calls, []);
});

test('the help lists the keys for every action given', () => {
  const t = open();
  assert.equal(textOf(find(t.m.contentEl, '.sdb-pick-help')), '↵ add a row · shift ↵ browse · ctrl/cmd ↵ edit schema');
});

test('detail and warning show in smaller text', () => {
  const t = open({ items: [{ label: 'library', detail: 'Databases/library.yaml', warning: 'Read-only', value: 1 }] });
  assert.equal(textOf(find(t.m.contentEl, '.sdb-pick-detail')), 'Databases/library.yaml');
  assert.equal(textOf(find(t.m.contentEl, '.sdb-pick-warning')), 'Read-only');
});

test('empty list shows its text', () => {
  const t = open({ items: [] });
  assert.ok(textOf(t.m.contentEl).includes('No databases yet'));
  dispatch(t.input, 'keydown', { key: 'Enter' });
  assert.deepEqual(t.calls, []);
  assert.equal(t.app.modals.length, 1);
});

test('the list is a listbox whose highlighted row is selected', () => {
  const { m, input } = open();
  assert.equal(m.listEl.getAttr('role'), 'listbox');
  const rows = findAll(m.listEl, '.sdb-pick-row');
  assert.ok(rows.every((r) => r.getAttr('role') === 'option'));
  assert.deepEqual(rows.map((r) => r.getAttr('aria-selected')), ['true', 'false']);
  dispatch(input, 'keydown', { key: 'ArrowDown' });
  assert.deepEqual(rows.map((r) => r.getAttr('aria-selected')), ['false', 'true']);
  assert.equal(input.getAttr('aria-activedescendant'), rows[1].getAttr('id'));
});
