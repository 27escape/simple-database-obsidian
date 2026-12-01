// The plugin: wires the settings, the database registry and the save pipeline together. Views, forms, commands and
// the settings tab arrive milestone by milestone (DESIGN.md §15).

class SimpleDbPlugin extends Plugin {
  async onload() {
    this.settings = sdbLoadSettings(await this.loadData());
    this.registry = new SdbRegistry(this.app, () => this.settings);
    // Indexed once the layout is ready, so the start-up flood of create events isn't taken for new files.
    this.app.workspace.onLayoutReady(() => {
      this.registry.index();
      this.registry.listen(this);
    });
  }

  async saveSettings() {
    await this.saveData(this.settings);
    this.registry.index(); // the folder may have changed
  }

  /** The one entry point for changing a database: see sdbSave. */
  save(name, mutate, options) {
    return sdbSave(this.registry, this.settings, name, mutate, options);
  }
}
