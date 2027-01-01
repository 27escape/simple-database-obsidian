import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './load.mjs';

const { SDB_DEFAULT_SETTINGS, sdbLoadSettings, sdbFolderOf, sdbNormaliseFolder, sdbCheckSetting } = load(['SDB_DEFAULT_SETTINGS', 'sdbLoadSettings', 'sdbFolderOf', 'sdbNormaliseFolder', 'sdbCheckSetting']);
test('defaults', () => {
  assert.deepEqual(plain(sdbLoadSettings(null)), plain(SDB_DEFAULT_SETTINGS));
  assert.equal(SDB_DEFAULT_SETTINGS.databaseFolder, 'Databases/');
  assert.equal(SDB_DEFAULT_SETTINGS.showAdvanced, false);
  assert.equal(SDB_DEFAULT_SETTINGS.rowsPerPage, 50);
});
test('known keys of the right type are kept; others dropped', () => {
  const s = sdbLoadSettings({ blockWebImages: true, keepBackup: false, warnOnConflict: false, rowsPerPage: '10', colour: 'red', hiddenQuickEntry: ['library'] });
  assert.equal(s.blockWebImages, true);
  assert.equal('keepBackup' in s, false, 'the .bak is always kept');
  assert.equal('warnOnConflict' in s, false, 'the conflict check is always on');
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
test('folder clean-up', () => {
  for (const [given, want] of [[' Work/DBs ', 'Work/DBs'], ['./Work//DBs/', 'Work/DBs'], ['Work\\DBs', 'Work/DBs'], ['', 'Databases'], ['/', 'Databases'], ['.', 'Databases']])
    assert.equal(sdbNormaliseFolder(given).folder, want, given);
  assert.deepEqual(plain(sdbNormaliseFolder('../Outside')), { ok: false, message: 'The folder must be inside the vault' });
  assert.equal(sdbNormaliseFolder('a/../b').ok, false);
});
test('setting checks', () => {
  assert.deepEqual(plain(sdbCheckSetting('rowsPerPage', ' 25 ')), { ok: true, value: 25 });
  for (const bad of ['0', '-3', '2.5', 'ten', '', '1001'])
    assert.deepEqual(plain(sdbCheckSetting('rowsPerPage', bad)), { ok: false, message: 'Rows per page must be a whole number from 1 to 1000' }, bad);
  assert.equal(sdbCheckSetting('cardFallbackColumns', '101').message, 'Columns must be a whole number from 1 to 100');
  assert.equal(sdbCheckSetting('dateFormat', '  ').message, 'Enter a date format, such as YYYY-MM-DD');
  assert.deepEqual(plain(sdbCheckSetting('databaseFolder', './Work//')), { ok: true, value: 'Work/' });
  assert.deepEqual(plain(sdbCheckSetting('blockWebImages', false)), { ok: true, value: false });
});
test('out-of-range saved numbers fall back to defaults', () => {
  const s = sdbLoadSettings({ rowsPerPage: 0, cardFallbackColumns: 2.5 });
  assert.equal(s.rowsPerPage, 50);
  assert.equal(s.cardFallbackColumns, 5);
});
test('attachment folder check', () => {
  assert.deepEqual(plain(sdbCheckSetting('attachmentFolder', '')), { ok: true, value: '' });
  assert.deepEqual(plain(sdbCheckSetting('attachmentFolder', '  ')), { ok: true, value: '' });
  assert.deepEqual(plain(sdbCheckSetting('attachmentFolder', ' ./Pics//covers/ ')), { ok: true, value: 'Pics/covers' });
  assert.equal(sdbCheckSetting('attachmentFolder', '../x').message, 'The folder must be inside the vault');
});
