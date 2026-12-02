// The plugin: wires the settings, the database registry, the save pipeline and the sdb code block together. Forms,
// commands and the settings tab arrive milestone by milestone (DESIGN.md §15).

class SimpleDbPlugin extends Plugin {
  async onload() {
    this.settings = sdbLoadSettings(await this.loadData());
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
      sdbSyncQuickEntry(this);
      this.register(this.registry.onChange(() => sdbSyncQuickEntry(this)));
      ready();
    });
    this.registerMarkdownCodeBlockProcessor('sdb', (source, el, ctx) => ctx.addChild(new SdbBlock(this, source, el, ctx)));
    this.registerView(SDB_BROWSE_VIEW, (leaf) => new SdbBrowseView(leaf, this));
    sdbRegisterCommands(this);
    this.addRibbonIcon('database', 'Open default database', () => sdbOpenDefault(this));
  }

  async saveSettings() {
    await this.saveData(this.settings);
    this.registry.index(); // the folder may have changed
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
