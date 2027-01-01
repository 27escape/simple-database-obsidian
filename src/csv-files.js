// CSV export (SPEC §9): a table to <db>-<table>.csv next to the database, and a block's whole result to
// <note>-<db>.csv next to the note. Values are written as stored. A taken name gets -2, -3, …; nothing is overwritten.

/** Write header and rows to <folder>/<base>.csv (or the next free name), then say so. Returns { ok, path }. */
async function sdbExportRows(plugin, folder, base, header, rows) {
  const vault = plugin.app.vault;
  const at = (suffix) => `${folder ? `${folder}/` : ''}${base}${suffix}.csv`;
  let path = at('');
  for (let n = 2; vault.getAbstractFileByPath(path); n++) path = at(`-${n}`);
  try {
    await vault.create(path, sdbWriteCsv([header, ...rows]));
  } catch (e) {
    const message = `Couldn't write ${path}: ${e && e.message ? e.message : e}`;
    new Notice(message);
    return { ok: false, message };
  }
  new Notice(`Exported ${sdbCountWord(rows.length, 'row')} to ${path}`);
  return { ok: true, path };
}

/** The folder part of a vault path ('' at the root). */
function sdbParentFolder(path) {
  const i = String(path).lastIndexOf('/');
  return i < 0 ? '' : path.slice(0, i);
}

/** Export table to CSV: field names in schema order, one line per row in key order. Works on read-only databases. */
async function sdbExportTable(plugin, dbName, tableName) {
  const db = await sdbGetOrNotice(plugin, dbName, { readable: true });
  if (!db) return { ok: false, message: `Couldn't read ${dbName}` };
  const t = db.tables.get(tableName);
  if (!t) {
    new Notice(`No table named ${tableName} in ${dbName}`);
    return { ok: false, message: `No table named ${tableName} in ${dbName}` };
  }
  const got = await plugin.registry.get(dbName);
  const keyField = t.fields.find((f) => f.name === t.primaryKey) || null;
  const rows = sdbSerSortRows(t, keyField).map((r) => t.fields.map((f) => sdbCsvValue(f, r.values[f.name])));
  return sdbExportRows(plugin, sdbParentFolder(got.path), `${dbName}-${tableName}`, t.fields.map((f) => f.name), rows);
}

/**
 * Export CSV from a block: its columns (fields order if set) and every row in the order it shows them. Next to the
 * note; a database's tab, with no note, writes next to the database as Export table to CSV does.
 */
async function sdbExportBlock(plugin, block) {
  const data = block.exportData;
  if (!data) return { ok: false, message: 'Nothing to export' };
  const { info, shaped, dbName, mainTable } = data;
  const header = shaped.columns.map((i) => info[i].label);
  const rows = shaped.rows.map((r) => shaped.columns.map((i) => sdbCsvValue(info[i].field, r.cells[i])));
  const source = block.ctx.sourcePath || '';
  if (source === '') {
    const got = await plugin.registry.get(dbName);
    return sdbExportRows(plugin, got.ok ? sdbParentFolder(got.path) : '', `${dbName}-${mainTable}`, header, rows);
  }
  const name = source.split('/').pop().replace(/\.md$/, '');
  return sdbExportRows(plugin, sdbParentFolder(source), `${name}-${dbName}`, header, rows);
}
