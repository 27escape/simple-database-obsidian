// The tab a .sdb file opens in (SPEC §10, §14.3; DESIGN §11): one table as a grid, a list or cards, under a bar with
// search. With advanced features on, a database whose file names a default_query opens on that query instead.

/** What a database opens on: { query } (default_query, advanced only), { table } or { empty: true }. */
function sdbOpeningChoice(db, advanced) {
  const q = advanced && typeof db.defaultQuery === 'string' ? db.queries.get(db.defaultQuery) : null;
  if (q && typeof q.sql === 'string' && q.sql.trim() !== '' && sdbQueryParams(q.sql).length === 0) return { query: q.name };
  if (typeof db.defaultTable === 'string' && db.tables.has(db.defaultTable)) return { table: db.defaultTable };
  const first = db.tables.keys().next();
  return first.done ? { empty: true } : { table: first.value };
}

const SDB_DATABASE_VIEW = 'sdb-database';

class SdbDatabaseView extends FileView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.title = null;
    this.drawing = 0;
    this.child = null; // the grid, or the block showing a query
    this.grid = null;
    this.reset();
  }

  // What the person has chosen, forgotten when another file opens.
  reset() {
    this.dbName = null;
    this.table = null;
    this.mode = Platform.isPhone ? 'list' : 'grid';
    this.search = '';
    this.sort = null; // { field, desc }
    this.allRows = false; // past the opening query, to the table
  }

  getViewType() {
    return SDB_DATABASE_VIEW;
  }

  getIcon() {
    return 'database';
  }

  getDisplayText() {
    if (this.title) return this.title;
    return this.file ? this.file.basename : 'Database';
  }

  canAcceptExtension(extension) {
    return extension === 'sdb';
  }

  onload() {
    if (super.onload) super.onload();
    this.register(this.plugin.registry.onChange((name) => {
      if (name === this.dbName) this.follow();
    }));
    // Quitting waits for what is being typed to be saved.
    this.registerEvent(this.app.workspace.on('quit', (tasks) => tasks.addPromise(this.flush())));
  }

  async onLoadFile() {
    this.clear();
    this.reset();
    await this.draw();
  }

  async onUnloadFile() {
    this.drawing++;
    this.clear();
  }

  async onRename() {
    await this.draw();
  }

  /** Finish what is being typed in the grid, and every save. */
  flush() {
    return this.grid ? this.grid.flush() : Promise.resolve();
  }

  // Unloading the grid saves what is being typed in it. keep: the grid stays, with what has been typed in it, and only
  // what is around it goes.
  clear(keep) {
    if (keep) {
      for (const el of [...this.contentEl.childNodes]) if (el !== this.gridEl) el.remove();
      this.model = null;
      this.title = null;
      return;
    }
    if (this.child) this.removeChild(this.child);
    this.child = null;
    this.grid = null;
    this.gridEl = null;
    this.model = null;
    this.title = null;
    this.contentEl.empty();
  }

  message(text) {
    return this.contentEl.createDiv({ cls: 'sdb-database-message', text });
  }

  // What the bar and banner are drawn from: when it changes, everything is drawn again.
  shell(db) {
    const t = db.tables.get(this.table);
    return JSON.stringify([db.status, db.problems.find((p) => p.severity === 'error') || null, [...db.tables.values()].map((x) => [x.name, x.label || null]),
      !!t && this.mode !== 'grid' && t.rows.length >= SDB_MAX_ROWS, sdbAdvanced(this.plugin)]);
  }

  // The database changed: the grid follows by itself, unless the tables or the file's state changed.
  async follow() {
    if (!this.shown) return this.draw();
    const got = await this.plugin.registry.get(this.dbName);
    if (!got.ok || this.shell(got.db) !== this.shown) return this.draw();
    if (this.model) this.drawRows(got.db);
    return undefined;
  }

  /** Draw the current file. A newer draw wins over one still waiting. */
  async draw() {
    const run = ++this.drawing;
    await this.plugin.whenReady;
    if (run !== this.drawing) return;
    const { file } = this;
    const { registry } = this.plugin;
    const inside = file && registry.isDatabasePath(file.path);
    const name = inside ? sdbDatabaseName(file.path) : null;
    const got = inside ? await registry.get(name) : null;
    if (run !== this.drawing) return;
    // A file renamed while its grid is open: what is being typed goes to it under its new name.
    if (this.grid && name && name !== this.dbName) this.grid.rename(name);
    const t = this.grid && got && got.ok && !got.db.problems.some((p) => p.kind === 'parse') ? got.db.tables.get(this.grid.tableName) : null;
    this.clear(!!t && this.grid.tableName === this.table);
    this.shown = null;
    this.dbName = name;
    this.contentEl.addClass('sdb-database');
    if (!file) return;
    if (!inside) this.message(`${file.name} is outside the database folder (${sdbFolderOf(this.plugin.settings)}/), so Simple DB doesn't read it`);
    else if (!got.ok) this.contentEl.createDiv({ cls: 'sdb-error', text: got.message });
    else this.drawDatabase(got.db);
    this.updateHeader();
  }

  drawDatabase(db) {
    const el = this.contentEl;
    const name = this.file.name;
    const parse = db.problems.find((p) => p.kind === 'parse');
    if (parse) {
      el.createDiv({ cls: 'sdb-error', text: `${name} can't be read: ${sdbProblemText(parse)}` });
      return;
    }
    const choice = sdbOpeningChoice(db, sdbAdvanced(this.plugin));
    // What goes above the grid is drawn before it, when the grid is already there.
    const top = el.createDiv({ cls: 'sdb-database-top' });
    if (this.gridEl) el.insertBefore(top, this.gridEl);
    if (db.status === 'readonly') sdbReadOnlyBanner(top, this.plugin, this.dbName, name, db);
    if (!this.grid && choice.empty) {
      this.drawEmpty(db);
      return;
    }
    if (!this.grid && choice.query && !this.allRows) {
      this.drawQuery(choice.query);
      return;
    }
    if (!db.tables.has(this.table)) {
      this.table = choice.table || sdbOpeningChoice(db, false).table;
      this.sort = null;
    }
    this.title = sdbTableLabel(db.tables.get(this.table));
    this.shown = this.shell(db);
    this.bar = sdbDrawDatabaseBar(top, this, db);
    if (this.gridEl) this.gridEl.toggleClass('sdb-hidden', this.mode !== 'grid');
    if (this.mode === 'grid') this.drawGrid(db);
    else {
      this.body = el.createDiv({ cls: 'sdb-database-body' });
      this.model = new SdbGridModel(this.table, { dateFormat: this.plugin.settings.dateFormat });
      this.drawRows(db);
    }
  }

  drawEmpty(db) {
    this.message('This database has no columns yet');
    if (db.status !== 'ok') return;
    const b = this.contentEl.createEl('button', { cls: 'mod-cta sdb-database-start', text: 'Add a column' });
    b.addEventListener('click', () => new SdbColumnModal(this.plugin, { dbName: this.dbName, tableName: null, field: null }).open());
  }

  // The default query, as a block in a note would show it, with a way on to the table itself.
  drawQuery(query) {
    this.title = `${query} (${this.dbName})`;
    const bar = this.contentEl.createDiv({ cls: 'sdb-bar' });
    bar.createEl('button', { cls: 'sdb-all-rows', text: 'All rows' }).addEventListener('click', () => {
      this.allRows = true;
      this.draw();
    });
    const source = `db: ${sdbYamlName(this.dbName)}\nquery: ${sdbYamlName(query)}\n`;
    this.child = this.addChild(new SdbBlock(this.plugin, source, this.contentEl.createDiv(), { sourcePath: '', getSectionInfo: () => null }));
  }

  drawGrid(db) {
    if (this.grid) {
      this.orderGrid();
      return;
    }
    this.gridEl = this.contentEl.createDiv({ cls: 'sdb-database-body sdb-database-grid' });
    const grid = new SdbGrid(this.plugin, this.gridEl, {
      dbName: this.dbName,
      tableName: this.table,
      onHeading: (field, e) => sdbOpenColumnMenu(this.plugin, e, { dbName: this.dbName, tableName: this.table, field, grid }),
      onAddColumn: () => this.addColumn(grid),
    });
    grid.onLeave = () => this.bar.search.focus();
    this.grid = grid;
    this.child = this.addChild(grid);
    grid.draw(db);
    this.orderGrid();
  }

  // The order and search chosen while the list or cards showed.
  orderGrid() {
    const { model } = this.grid;
    const s = this.sort;
    if (s && model.info.has(s.field) && JSON.stringify(s) !== JSON.stringify(model.sort)) this.grid.setSort(s.field, s.desc);
    if (this.search.trim().toLowerCase() !== model.search) this.grid.setSearch(this.search);
    this.sort = null;
  }

  async addColumn(grid) {
    await grid.flush();
    new SdbColumnModal(this.plugin, {
      dbName: this.dbName,
      tableName: this.table,
      field: null,
      onDone: async (name) => {
        await grid.refresh();
        grid.selectColumn(name);
      },
    }).open();
  }

  // The list or cards: the rows and order the grid's model gives, drawn as a block draws them.
  drawRows(db) {
    const { model, body } = this;
    model.load(db);
    if (this.sort && model.info.has(this.sort.field)) model.setSort(this.sort.field, this.sort.desc);
    model.setSearch(this.search);
    const key = sdbFocusKey(body);
    body.empty();
    const run = sdbRunQuery(db, `SELECT * FROM ${this.table}`, {});
    if (!run.ok) {
      body.createDiv({ cls: 'sdb-error', text: run.message });
      return;
    }
    // The query gives the rows in the order of the model's keys, so each key finds its row.
    const at = new Map([...model.byKey.keys()].map((pk, i) => [pk, run.result.rows[i]]));
    const rs = { ...run.result, rows: model.rows.map((pk) => at.get(pk)) };
    const { settings } = this.plugin;
    const info = sdbColumnInfo(db, rs, settings.dateFormat);
    const shaped = sdbShapeView(rs, info, {}, { view: this.mode, page: 1 }, { rowsPerPage: SDB_MAX_ROWS * 20, cardFallbackColumns: 0, isPhone: false });
    const env = {
      app: this.plugin.app, sourcePath: '', settings, imageSize: shaped.imageSize, edit: sdbEditContext(this.plugin, this.dbName, db, this.table, {}), onPage: () => {},
    };
    if (rs.rows.length === 0) body.createDiv({ cls: 'sdb-database-message', text: this.search.trim() === '' ? 'No rows yet' : 'No rows match the search' });
    else if (this.mode === 'list') sdbRenderList(body, rs, info, shaped, env);
    else sdbRenderCards(body, rs, info, shaped, env);
    sdbRestoreFocus(body, key);
  }

  /** Show the rows as a grid, list or cards. The search, the order and anything not saved yet in the grid stay. */
  async show(mode) {
    if (this.grid && this.mode === 'grid') {
      this.sort = this.grid.model.sort;
      await this.flush();
      const why = mode === 'grid' ? null : this.grid.unsaved();
      if (why) new Notice(`Something in the grid isn't saved yet, and waits there. ${why}`);
    }
    this.mode = mode;
    return this.draw();
  }

  async chooseTable(name) {
    await this.flush();
    this.clear();
    this.table = name;
    this.sort = null;
    this.search = '';
    return this.draw();
  }

  async setSearch(text) {
    if (text === this.search) return;
    this.search = text;
    if (this.grid && this.mode === 'grid') this.grid.setSearch(text);
    else if (this.model) {
      const got = await this.plugin.registry.get(this.dbName);
      if (got.ok && this.model) this.drawRows(got.db);
    }
  }

  updateHeader() {
    if (this.leaf && typeof this.leaf.updateHeader === 'function') this.leaf.updateHeader();
  }
}

/** The banner over a database that can't be changed, with the first problem and a way to see them all. */
function sdbReadOnlyBanner(parent, plugin, dbName, file, db) {
  const first = db.problems.find((p) => p.severity === 'error');
  const banner = parent.createDiv({ cls: 'sdb-banner' });
  banner.createSpan({ text: `${file} has problems, so it can't be changed: ${first ? sdbProblemText(first) : 'see Validate database'}` });
  banner.createEl('button', { cls: 'sdb-validate', text: 'Validate database' }).addEventListener('click', () => plugin.openValidate(dbName));
}

/** Open a database in its tab, or bring forward the tab already showing it. null (after a notice) if it can't. */
async function sdbOpenDatabase(plugin, name) {
  const paths = plugin.registry.names.get(name);
  if (!paths || paths.length !== 1) {
    const got = await plugin.registry.get(name);
    new Notice(got.ok ? `No database named ${name}` : got.message);
    return null;
  }
  const path = paths[0];
  const ws = plugin.app.workspace;
  const open = ws.getLeavesOfType(SDB_DATABASE_VIEW).find((l) => l.view && l.view.file && l.view.file.path === path);
  if (open) {
    ws.revealLeaf(open);
    return open.view;
  }
  const file = plugin.app.vault.getAbstractFileByPath(path);
  if (!(file instanceof TFile)) {
    new Notice(`No database named ${name}`);
    return null;
  }
  const leaf = ws.getLeaf('tab');
  await leaf.openFile(file);
  return leaf.view;
}
