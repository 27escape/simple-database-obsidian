// The bar above a database in its tab (SPEC §14.3): a table chooser when there are several, search, the three ways to
// show the rows, Add row where there is no empty last row to type in, Insert into note,
// and the ⋯ menu.

const SDB_MODES = [['grid', 'Grid', 'table'], ['list', 'List', 'list'], ['cards', 'Cards', 'layout-grid']];

/** Draw the bar for view (a SdbDatabaseView) showing db. Returns { search } (the search box). */
function sdbDrawDatabaseBar(parent, view, db) {
  const bar = parent.createDiv({ cls: 'sdb-bar sdb-database-bar' });
  const { plugin } = view;
  if (db.tables.size > 1) {
    const choose = bar.createEl('select', { cls: 'sdb-select dropdown sdb-table-choice', attr: { 'aria-label': 'Table' } });
    for (const t of db.tables.values()) choose.createEl('option', { text: sdbTableLabel(t), attr: { value: t.name } });
    choose.value = view.table;
    choose.addEventListener('change', () => view.chooseTable(choose.value));
  }
  const search = bar.createEl('input', { cls: 'sdb-input sdb-search', type: 'search', attr: { placeholder: 'Search', 'aria-label': 'Search' } });
  search.value = view.search;
  let timer = null;
  search.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => view.setSearch(search.value), 120);
  });
  search.addEventListener('keydown', (e) => {
    if (sdbComposing(e) || (e.key !== 'Enter' && e.key !== 'ArrowDown')) return;
    e.preventDefault();
    clearTimeout(timer);
    view.setSearch(search.value);
    if (view.grid) view.grid.focus();
  });
  const table = db.tables.get(view.table);
  if (view.mode !== 'grid' && db.status === 'ok') {
    const add = bar.createEl('button', { cls: 'sdb-add', text: '+', attr: { 'aria-label': 'Add a row', title: 'Add a row' } });
    add.disabled = table.rows.length >= SDB_MAX_ROWS;
    add.addEventListener('click', () => plugin.openRowForm(view.dbName, view.table, null));
    if (add.disabled) bar.createSpan({ cls: 'sdb-add-limit sdb-muted', text: `${sdbTableLabel(table)} has ${SDB_MAX_ROWS} rows, the limit` });
  }
  for (const [mode, label, icon] of SDB_MODES) {
    const b = bar.createEl('button', { cls: 'sdb-switch', attr: { 'aria-label': label, title: label, 'aria-pressed': mode === view.mode ? 'true' : 'false' } });
    setIcon(b, icon);
    if (mode === view.mode) b.addClass('is-active');
    b.addEventListener('click', () => view.show(mode));
  }
  const insert = bar.createEl('button', { cls: 'sdb-insert', text: 'Insert into note' });
  insert.addEventListener('click', async () => {
    await view.flush();
    new SdbInsertModal(plugin, { dbName: view.dbName, tableName: view.table, view: view.mode === 'grid' ? 'table' : view.mode }).open();
  });
  const more = bar.createEl('button', { cls: 'sdb-more', text: '⋯', attr: { 'aria-label': 'More', title: 'More' } });
  more.addEventListener('click', (e) => sdbOpenDatabaseMenu(e, view, db));
  return { search };
}

/** The ⋯ menu: Import CSV, Export CSV, Undo delete when there is one, and Edit schema with advanced features on. */
function sdbOpenDatabaseMenu(e, view, db) {
  const { plugin, dbName, table } = view;
  const menu = new Menu();
  // What is being typed is saved first, so an export has it and an import doesn't race it.
  const add = (title, icon, run) => menu.addItem((i) => i.setTitle(title).setIcon(icon).onClick(async () => {
    await view.flush();
    run();
  }));
  if (db.status === 'ok') add('Import CSV', 'upload', () => sdbImportCsvCommand(plugin, { dbName, tableName: table }));
  add('Export CSV', 'download', () => sdbExportTable(plugin, dbName, table));
  if (db.status === 'ok') sdbAddUndoItem(menu, plugin, dbName, () => view.flush());
  if (sdbAdvanced(plugin) && db.status === 'ok') add('Edit schema', 'table-properties', () => plugin.openSchema(dbName, table));
  menu.showAtMouseEvent(e);
  return menu;
}
