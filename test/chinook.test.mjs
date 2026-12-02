// The Chinook conversion (tools/chinook, DESIGN §14.2) on a small real-shaped extract: clean, written-form output.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain } from './load.mjs';
import { sdbChinookConvert } from '../tools/chinook/convert.mjs';

const { sdbLoadDatabase, sdbSerialize } = load(['sdbLoadDatabase', 'sdbSerialize']);
const mini = JSON.parse(fs.readFileSync('test/fixtures/chinook-mini.json', 'utf8'));

test('mini Chinook converts to two clean databases in written form', () => {
  const r = sdbChinookConvert(mini);
  for (const [name, text] of [['store', r.store], ['music', r.music]]) {
    const db = sdbLoadDatabase(text, name, `Databases/${name}.yaml`);
    assert.deepEqual(plain(db.problems), [], name);
    assert.equal(sdbSerialize(db), text, name);
  }
  const music = sdbLoadDatabase(r.music, 'music', 'm.yaml');
  assert.deepEqual(plain(music.tables.get('tracks').rows.find((x) => x.values.id === 1).values.playlists), ['Music']);
  assert.equal(music.tables.get('artists').rows.some((x) => x.values.name === 'AC/DC'), true);
  assert.equal(music.tables.get('genres').rows.some((x) => x.values.name === 'Rock & Roll'), true);
  assert.equal(music.tables.get('albums').rows.some((x) => x.values.title === 'Live: In Concert'), true);
  assert.equal(r.counts.artists, 2); // the artist with no tracks is skipped
  const store = sdbLoadDatabase(r.store, 'store', 's.yaml');
  assert.equal(store.tables.get('employees').fields.length, 14);
  assert.match(String(store.tables.get('employees').rows[0].values.birth_date), /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(store.tables.get('employees').rows.find((x) => x.values.id === 2).values.reports_to, 1);
});

test('a value that fails its field stops the conversion, naming it', () => {
  const bad = structuredClone(mini);
  bad.Customer[0].Email = 'not an email';
  assert.throws(() => sdbChinookConvert(bad), /customers row 1, email/);
});
