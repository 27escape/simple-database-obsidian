// Opening a database from anywhere (SPEC §10, DESIGN §11): the database list, quick entry (the row form for the
// database's default table, or a table list), Browse table, and the default database, which a note's simpledb
// property overrides. Problems with the chosen database are one notice, never an exception.

/**
 * The database "Open default database" uses: the active note's simpledb property, else the default database setting.
 * { name } when it names an indexed database; { pick: true, message? } to open the list instead.
 */
function sdbTargetDatabase(app, registry, settings) {
  const file = app.workspace.getActiveFile ? app.workspace.getActiveFile() : null;
  const cache = file ? app.metadataCache.getFileCache(file) : null;
  const fm = cache && cache.frontmatter;
  const known = (v) => typeof v === 'string' && registry.names.has(v.trim());
  if (fm && fm.simpledb !== undefined && fm.simpledb !== null) {
    const v = fm.simpledb;
    return known(v) ? { name: v.trim() } : { pick: true, message: `No database named ${String(v)}` };
  }
  const def = settings.defaultDatabase;
  if (typeof def === 'string' && def !== '') return known(def) ? { name: def } : { pick: true, message: `No database named ${def}` };
  return { pick: true };
}

/** One pick-list item per indexed database; a duplicate name carries a warning. */
function sdbDatabaseItems(registry) {
  return registry.list().map((d) => {
    const item = { label: d.name, detail: d.paths[0], value: d.name };
    if (d.duplicate) item.warning = `${d.paths.length} files have this name`;
    return item;
  });
}

/** Open the pick list of databases. opts: { title, primaryHint, primary, open?, schema? }. */
function sdbChooseDatabase(plugin, opts) {
  const actions = { primary: opts.primary };
  if (opts.open) actions.open = opts.open;
  if (opts.schema) actions.schema = opts.schema;
  const m = new SdbPickModal(plugin.app, {
    title: opts.title,
    placeholder: 'Database name',
    items: sdbDatabaseItems(plugin.registry),
    actions,
    primaryHint: opts.primaryHint,
    empty: `No databases in ${sdbFolderOf(plugin.settings)}`,
  });
  m.open();
  return m;
}

/** The database, or null after showing why it can't be used. readable: a file that can't be parsed counts too. */
async function sdbGetOrNotice(plugin, dbName, options = {}) {
  const got = await plugin.registry.get(dbName);
  if (!got.ok) {
    new Notice(got.message);
    return null;
  }
  const parse = options.readable ? got.db.problems.find((p) => p.kind === 'parse') : null;
  if (parse) {
    new Notice(`${got.path.split('/').pop()} can't be read: ${sdbProblemText(parse)}`);
    return null;
  }
  return got.db;
}

/**
 * Find the table to work on and call then(table): the default table when preferDefault and it exists, the only
 * table, or one chosen from a list. A database that can't be loaded or has no tables gives a notice.
 */
async function sdbWithTable(plugin, dbName, options, then) {
  const db = await sdbGetOrNotice(plugin, dbName, { readable: true });
  if (!db) return;
  const names = [...db.tables.keys()];
  if (names.length === 0) {
    new Notice(sdbAdvanced(plugin) ? `${dbName} has no tables yet; add one with Edit schema` : `${dbName} has no columns yet; open it to add one`);
    return;
  }
  if (options.preferDefault && typeof db.defaultTable === 'string' && db.tables.has(db.defaultTable)) {
    then(db.defaultTable);
    return;
  }
  if (names.length === 1) {
    then(names[0]);
    return;
  }
  new SdbPickModal(plugin.app, {
    title: `Choose a table in ${dbName}`,
    placeholder: 'Table name',
    items: names.map((n) => ({ label: n, detail: `${db.tables.get(n).rows.length} rows`, value: n })),
    actions: { primary: then },
    empty: `${dbName} has no tables`,
  }).open();
}

/** Quick entry: the row form for a new row in the database's default table (or a chosen one). */
function sdbOpenEntry(plugin, dbName) {
  return sdbWithTable(plugin, dbName, { preferDefault: true }, (t) => plugin.openRowForm(dbName, t, null));
}

/** Edit schema for a database, on its default table. */
async function sdbOpenSchemaFor(plugin, dbName) {
  const db = await sdbGetOrNotice(plugin, dbName);
  if (db) plugin.openSchema(dbName, db.defaultTable);
}

/**
 * The database list: Enter opens the database. With advanced features on, Enter adds a row, Shift+Enter opens the
 * database and Mod+Enter edits the schema.
 */
function sdbOpenDatabaseList(plugin) {
  if (!sdbAdvanced(plugin)) {
    return sdbChooseDatabase(plugin, { title: 'Open database', primaryHint: 'open', primary: (name) => sdbOpenDatabase(plugin, name) });
  }
  return sdbChooseDatabase(plugin, {
    title: 'Open database',
    primaryHint: 'add a row',
    primary: (name) => sdbOpenEntry(plugin, name),
    open: (name) => sdbOpenDatabase(plugin, name),
    schema: (name) => sdbOpenSchemaFor(plugin, name),
  });
}

/** Open default database: the target database in its tab, else the list (after a notice, if it was wrong). */
async function sdbOpenDefault(plugin) {
  const target = sdbTargetDatabase(plugin.app, plugin.registry, plugin.settings);
  if (target.name) return sdbOpenDatabase(plugin, target.name);
  if (target.message) new Notice(target.message);
  sdbOpenDatabaseList(plugin);
  return undefined;
}
