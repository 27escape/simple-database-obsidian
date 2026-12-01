// Settings (SPEC §10): the defaults, and loading saved settings safely. The keys are permanent once released.
// The settings tab comes in M7.

const SDB_DEFAULT_SETTINGS = {
  databaseFolder: 'Databases/',
  keepBackup: true,
  warnOnConflict: true,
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
    else out[key] = typeof v === typeof def && !(typeof v === 'number' && !Number.isFinite(v)) ? v : def;
  }
  return out;
}

/** The database folder as a vault path: no leading or trailing slash, '/' separators; empty means 'Databases'. */
function sdbFolderOf(settings) {
  const f = String(settings.databaseFolder || '').replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
  return f === '' ? 'Databases' : f;
}
