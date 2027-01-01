// Settings (SPEC §10): the defaults, loading saved settings safely, and checking values typed in the settings tab
// (settings-tab.js). The keys are permanent once released.

const SDB_DEFAULT_SETTINGS = {
  databaseFolder: 'Databases/',
  showAdvanced: false,
  cardFallbackColumns: 5,
  rowsPerPage: 50,
  dateFormat: 'YYYY-MM-DD',
  downloadImages: false,
  attachmentFolder: '', // '' = Obsidian's attachment folder
  blockWebImages: false,
  defaultDatabase: '', // '' = none
  hiddenQuickEntry: [], // database names whose "Add row to" command is hidden
};

/** The defaults, overlaid with every known key in data whose type matches the default's. */
function sdbLoadSettings(data) {
  const out = {};
  const given = data && typeof data === 'object' ? data : {};
  for (const [key, def] of Object.entries(SDB_DEFAULT_SETTINGS)) {
    const v = given[key];
    if (Array.isArray(def)) out[key] = Array.isArray(v) ? v.filter((x) => typeof x === 'string') : def.slice();
    else if (typeof def === 'number') out[key] = sdbSettingInRange(key, v) ? v : def;
    else out[key] = typeof v === typeof def ? v : def;
  }
  return out;
}

/** Whole-number settings and their ranges, with the message shown when a value is out of range. */
const SDB_NUMBER_SETTINGS = {
  rowsPerPage: { max: 1000, message: 'Rows per page must be a whole number from 1 to 1000' },
  cardFallbackColumns: { max: 100, message: 'Columns must be a whole number from 1 to 100' },
};

function sdbSettingInRange(key, v) {
  const r = SDB_NUMBER_SETTINGS[key];
  return typeof v === 'number' && Number.isInteger(v) && v >= 1 && (!r || v <= r.max);
}

/** Cleans a typed folder: trims, '/' separators, no empty or '.' segments; '' means 'Databases'; '..' is refused. */
function sdbNormaliseFolder(raw) {
  const parts = String(raw == null ? '' : raw).trim().replace(/\\/g, '/').split('/').filter((p) => p !== '' && p !== '.');
  if (parts.includes('..')) return { ok: false, message: 'The folder must be inside the vault' };
  return { ok: true, folder: parts.length ? parts.join('/') : 'Databases' };
}

/** Checks a value typed in the settings tab; returns the value to store, or the message to show. */
function sdbCheckSetting(key, raw) {
  if (key === 'attachmentFolder') {
    if (String(raw == null ? '' : raw).trim() === '') return { ok: true, value: '' };
    const n = sdbNormaliseFolder(raw);
    return n.ok ? { ok: true, value: n.folder } : n;
  }
  if (key === 'databaseFolder') {
    const n = sdbNormaliseFolder(raw);
    return n.ok ? { ok: true, value: n.folder + '/' } : n;
  }
  if (SDB_NUMBER_SETTINGS[key]) {
    const t = String(raw).trim();
    const v = /^\d+$/.test(t) ? Number(t) : NaN;
    return sdbSettingInRange(key, v) ? { ok: true, value: v } : { ok: false, message: SDB_NUMBER_SETTINGS[key].message };
  }
  if (key === 'dateFormat') {
    const t = String(raw).trim();
    return t ? { ok: true, value: t } : { ok: false, message: 'Enter a date format, such as YYYY-MM-DD' };
  }
  return { ok: true, value: raw };
}

/** A copy of settings that shares no lists with them. */
function sdbCopySettings(settings) {
  return JSON.parse(JSON.stringify(settings));
}

/** The database folder as a vault path: no leading or trailing slash, '/' separators; empty means 'Databases'. */
function sdbFolderOf(settings) {
  const n = sdbNormaliseFolder(settings.databaseFolder);
  return n.ok ? n.folder : 'Databases';
}

/** Whether advanced features are shown (SPEC §14.1). It decides which buttons, commands and settings show, nothing else. */
function sdbAdvanced(plugin) {
  return plugin.settings.showAdvanced === true;
}
