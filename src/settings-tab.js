// The settings tab (SPEC §10). Typed values are checked with sdbCheckSetting and saved on change (blur or Enter), not
// per keystroke, so a half-typed folder is never indexed; only the found-file count follows the typing. The image
// settings come after the display ones.

/** How many .sdb files are in the folder or below it. */
function sdbCountDatabaseFiles(app, folder) {
  const prefix = folder + '/';
  return app.vault.getFiles().filter((f) => f.path.startsWith(prefix) && /\.sdb$/.test(f.path)).length;
}

function sdbFileCountText(n) {
  if (n === 0) return 'No database files found';
  return n === 1 ? '1 database file found' : `${n} database files found`;
}

class SdbSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const el = this.containerEl;
    el.empty();
    const plugin = this.plugin;
    const s = plugin.settings;

    // A text setting checked and saved on change, with its error under it.
    const checked = (setting, key, shown, after) => {
      const error = setting.descEl.parentNode.createDiv({ cls: 'sdb-setting-error' });
      setting.addText((t) => {
        t.setValue(shown);
        t.inputEl.addEventListener('change', async () => {
          const r = sdbCheckSetting(key, t.inputEl.value);
          if (!r.ok) {
            error.setText(r.message);
            return;
          }
          error.setText('');
          await plugin.updateSettings({ [key]: r.value });
          if (after) after();
        });
      });
      return setting;
    };

    const folder = new Setting(el).setName('Database folder');
    const count = folder.descEl.createDiv({ cls: 'sdb-folder-count', text: sdbFileCountText(sdbCountDatabaseFiles(this.app, sdbFolderOf(s))) });
    checked(folder, 'databaseFolder', sdbFolderOf(s), () => this.display());
    folder.components[0].inputEl.addEventListener('input', (e) => {
      const n = sdbNormaliseFolder(e.target.value);
      count.setText(n.ok ? sdbFileCountText(sdbCountDatabaseFiles(this.app, n.folder)) : n.message);
    });

    checked(new Setting(el).setName('Date display format').setDesc('Such as YYYY-MM-DD or DD/MM/YYYY.'), 'dateFormat', s.dateFormat);
    new Setting(el).setName('Block images from the web')
      .setDesc('Each web image tells its website when the note is opened.')
      .addToggle((t) => t.setValue(s.blockWebImages).onChange((v) => plugin.updateSettings({ blockWebImages: v })));
    new Setting(el).setName('Show advanced features')
      .setDesc('Show the schema editor, several tables, saved queries, templates and more. These are experimental.')
      .addToggle((t) => t.setValue(s.showAdvanced).onChange(async (v) => {
        await plugin.updateSettings({ showAdvanced: v });
        this.display();
      }));
    if (sdbAdvanced(plugin)) this.displayAdvanced(el, checked);

    el.createEl('p', { cls: 'setting-item-description sdb-setting-note', text: 'Comments in database files are not kept when Simple DB saves them.' });
  }

  // The settings shown only with advanced features on (SPEC §10).
  displayAdvanced(el, checked) {
    const plugin = this.plugin;
    const s = plugin.settings;
    checked(new Setting(el).setName('Mobile card fallback above N columns').setDesc('On a phone, a table with more columns shows as cards.'),
      'cardFallbackColumns', String(s.cardFallbackColumns));
    checked(new Setting(el).setName('Rows per page'), 'rowsPerPage', String(s.rowsPerPage));

    new Setting(el).setName('Download and store images from URLs')
      .setDesc('After a row is saved, its web images are saved in the vault and the field links to the file.')
      .addToggle((t) => t.setValue(s.downloadImages).onChange((v) => plugin.updateSettings({ downloadImages: v })));
    checked(new Setting(el).setName('Attachments folder for stored images').setDesc("Empty means Obsidian's attachment folder."),
      'attachmentFolder', s.attachmentFolder);

    const names = plugin.registry.list().map((d) => d.name);
    new Setting(el).setName('Default database').setDesc('Open default database and the sidebar button use it; a note\'s simpledb property overrides it.')
      .addDropdown((d) => {
        d.addOption('', 'None');
        for (const n of names) d.addOption(n, n);
        if (s.defaultDatabase && !names.includes(s.defaultDatabase)) d.addOption(s.defaultDatabase, `${s.defaultDatabase} (not found)`);
        d.setValue(s.defaultDatabase);
        d.onChange((v) => plugin.updateSettings({ defaultDatabase: v }));
      });

    new Setting(el).setName('Add row commands').setHeading()
      .setDesc('Turning one on adds it to the command palette straight away.');
    for (const n of names) {
      new Setting(el).setName(n).addToggle((t) => t.setValue(!s.hiddenQuickEntry.includes(n)).onChange((on) => {
        const hidden = plugin.settings.hiddenQuickEntry.filter((x) => x !== n);
        if (!on) hidden.push(n);
        return plugin.updateSettings({ hiddenQuickEntry: hidden });
      }));
    }
  }
}
