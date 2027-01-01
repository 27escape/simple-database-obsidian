// The plugin: wires the settings (and their tab), the database registry, the save pipeline, the sdb code block, the
// Browse table view, the commands and the ribbon button together, and applies settings as they change.

class SimpleDbPlugin extends Plugin {
  async onload() {
    this.settings = sdbLoadSettings(await this.loadData());
    this.applied = sdbCopySettings(this.settings);
    this.registry = new SdbRegistry(this.app, () => this.settings);
    // Indexed once the layout is ready, so the start-up flood of create events isn't taken for new files. Blocks
    // drawn before then wait for it.
    let ready;
    this.whenReady = new Promise((r) => {
      ready = r;
    });
    this.app.workspace.onLayoutReady(() => {
      this.registry.index();
      this.registry.listen(this);
      // After the registry's own handlers, so the index is already up to date.
      this.registerEvent(this.app.vault.on('rename', (f, oldPath) => this.followRename(f, oldPath)));
      this.registerEvent(this.app.vault.on('delete', () => this.followDelete()));
      sdbSyncQuickEntry(this);
      this.register(this.registry.onChange(() => sdbSyncQuickEntry(this)));
      ready();
    });
    this.registerMarkdownCodeBlockProcessor('sdb', (source, el, ctx) => ctx.addChild(new SdbBlock(this, source, el, ctx)));
    this.registerView(SDB_BROWSE_VIEW, (leaf) => new SdbBrowseView(leaf, this));
    this.registerView(SDB_DATABASE_VIEW, (leaf) => new SdbDatabaseView(leaf, this));
    this.registerExtensions(['sdb'], SDB_DATABASE_VIEW);
    sdbRegisterCommands(this);
    this.addRibbonIcon('database', 'Simple DB', () => (sdbAdvanced(this) ? sdbOpenDefault(this) : sdbOpenDatabaseList(this)));
    this.addSettingTab(new SdbSettingTab(this.app, this));
  }

  async saveSettings() {
    await this.updateSettings({});
  }

  /**
   * Change settings, save them, and apply what changed (compared with the settings last applied): a new folder
   * re-indexes and re-renders the databases that came or went; display settings re-render every block; the hidden
   * list re-registers Add row commands.
   */
  async updateSettings(patch) {
    Object.assign(this.settings, patch);
    await this.saveData(this.settings);
    const old = this.applied;
    const now = this.settings;
    this.applied = sdbCopySettings(now);
    if (sdbFolderOf(old) !== sdbFolderOf(now)) {
      const before = [...this.registry.names.keys()];
      for (const path of [...this.registry.cache.keys()]) this.registry.forget(path);
      this.registry.index();
      sdbSyncQuickEntry(this);
      for (const name of new Set(before.concat([...this.registry.names.keys()]))) this.registry.emit(name);
    } else if (['rowsPerPage', 'dateFormat', 'cardFallbackColumns', 'blockWebImages'].some((k) => old[k] !== now[k])) {
      for (const name of this.registry.names.keys()) this.registry.emit(name);
    }
    if (JSON.stringify(old.hiddenQuickEntry) !== JSON.stringify(now.hiddenQuickEntry)) sdbSyncQuickEntry(this);
  }

  /** The default database and the hidden list follow a database file's rename; leaving the folder is a delete. */
  async followRename(file, oldPath) {
    if (!this.registry.isDatabasePath(oldPath)) return;
    if (!this.registry.isDatabasePath(file.path)) return this.followDelete();
    const from = sdbDatabaseName(oldPath);
    const to = sdbDatabaseName(file.path);
    if (from === to || this.registry.names.has(from)) return undefined;
    const patch = {};
    if (this.settings.defaultDatabase === from) patch.defaultDatabase = to;
    if (this.settings.hiddenQuickEntry.includes(from)) patch.hiddenQuickEntry = this.settings.hiddenQuickEntry.map((n) => (n === from ? to : n));
    if (Object.keys(patch).length) await this.updateSettings(patch);
    return undefined;
  }

  /** A default database whose file has gone falls back to none. */
  async followDelete() {
    const d = this.settings.defaultDatabase;
    if (d !== '' && !this.registry.names.has(d)) await this.updateSettings({ defaultDatabase: '' });
  }

  /** Open the row form: pk null for a new row. Returns the modal. */
  openRowForm(dbName, tableName, pk, options = {}) {
    const m = new SdbRowFormModal(this, dbName, tableName, pk, options);
    m.open();
    return m;
  }

  /** Open the delete prompt for a row. Returns the modal. */
  openDelete(dbName, tableName, pk) {
    const m = new SdbDeleteModal(this, dbName, tableName, pk);
    m.open();
    return m;
  }

  /** Open the Validate panel for a database. Returns the modal. */
  openValidate(dbName) {
    const m = new SdbValidateModal(this, dbName);
    m.open();
    return m;
  }

  /** Open the schema editor for a database, on a table. Returns the modal. */
  openSchema(dbName, tableName) {
    const m = new SdbSchemaModal(this, dbName, tableName);
    m.open();
    return m;
  }

  /** Open Browse table for a table in a new tab. Returns the view. */
  async openBrowse(dbName, tableName) {
    const leaf = this.app.workspace.getLeaf('tab');
    await leaf.setViewState({ type: SDB_BROWSE_VIEW, active: true, state: { db: dbName, table: tableName } });
    return leaf.view;
  }

  /** The one entry point for changing a database: see sdbSave. */
  save(name, mutate, options) {
    return sdbSave(this.registry, this.settings, name, mutate, options);
  }
}
