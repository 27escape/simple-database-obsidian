import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './load.mjs';

const { SDB_DEFAULT_SETTINGS, sdbLoadSettings, sdbFolderOf } = load(['SDB_DEFAULT_SETTINGS', 'sdbLoadSettings', 'sdbFolderOf']);
test('defaults', () => {
  assert.deepEqual(plain(sdbLoadSettings(null)), plain(SDB_DEFAULT_SETTINGS));
  assert.equal(SDB_DEFAULT_SETTINGS.databaseFolder, 'Databases/');
  assert.equal(SDB_DEFAULT_SETTINGS.keepBackup, true);
  assert.equal(SDB_DEFAULT_SETTINGS.rowsPerPage, 50);
});
test('known keys of the right type are kept; others dropped', () => {
  const s = sdbLoadSettings({ keepBackup: false, rowsPerPage: '10', colour: 'red', hiddenQuickEntry: ['library'] });
  assert.equal(s.keepBackup, false);
  assert.equal(s.rowsPerPage, 50);
  assert.equal('colour' in s, false);
  assert.deepEqual(plain(s.hiddenQuickEntry), ['library']);
});
test('lists are not shared with the defaults', () => {
  sdbLoadSettings(null).hiddenQuickEntry.push('x');
  assert.deepEqual(plain(SDB_DEFAULT_SETTINGS.hiddenQuickEntry), []);
});
test('folder normalised', () => {
  for (const [given, want] of [['Databases/', 'Databases'], ['/Work/DBs/', 'Work/DBs'], ['Work\\DBs', 'Work/DBs'], ['', 'Databases'], ['/', 'Databases']])
    assert.equal(sdbFolderOf({ databaseFolder: given }), want, given);
});
