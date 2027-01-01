// Commands (SPEC §10, DESIGN §11): New database, Edit schema, Browse table, Validate database, Insert query block,
// Open database list, Open default database, and one "Add row to <name>" per database. None has a default hotkey.
// Creating a database file is one of the few writes allowed outside the save pipeline (check.mjs); inserting a
// block goes through the editor, not the vault.

const SDB_NEW_DATABASE_TEXT = 'version: 1\n\ntables: {}\n';

/** Create <folder>/<name>.sdb with version 1 and no tables (SPEC §10): { ok, path } or { ok: false, message }. */
async function sdbCreateDatabase(plugin, name) {
  const n = String(name === undefined || name === null ? '' : name).trim();
  if (!SDB_NAME_RE.test(n)) return { ok: false, message: sdbSchemaBadName(n) };
  plugin.registry.index();
  if (plugin.registry.names.has(n)) return { ok: false, message: `There is already a database called ${n}` };
  const folder = sdbFolderOf(plugin.settings);
  const path = `${folder}/${n}.sdb`;
  const vault = plugin.app.vault;
  try {
    if (!vault.getAbstractFileByPath(folder)) await vault.createFolder(folder);
  } catch (e) {
    // The folder may exist already; creating the file below says if it can't be written.
  }
  try {
    await vault.create(path, SDB_NEW_DATABASE_TEXT);
  } catch (e) {
    return { ok: false, message: `${path} couldn't be created: ${e && e.message ? e.message : e}` };
  }
  plugin.registry.index();
  return { ok: true, path };
}

/** A small modal asking for a name. onSubmit(name) returns a message to show, or null to close. */
class SdbNameModal extends Modal {
  constructor(app, title, label, onSubmit) {
    super(app);
    this.title = title;
    this.label = label;
    this.onSubmit = onSubmit;
  }

  onOpen() {
    this.modalEl.addClass('sdb-modal');
    this.titleEl.setText(this.title);
    const field = this.contentEl.createDiv({ cls: 'sdb-field' });
    field.createEl('label', { text: this.label });
    const input = field.createEl('input', { cls: 'sdb-input', attr: { type: 'text' } });
    const error = this.contentEl.createDiv({ cls: 'sdb-form-error', attr: { role: 'alert' } });
    const bar = this.contentEl.createDiv({ cls: 'modal-button-container' });
    bar.createEl('button', { text: 'Cancel' }).addEventListener('click', () => this.close());
    const create = bar.createEl('button', { cls: 'mod-cta', text: 'Create' });
    const submit = async () => {
      if (create.disabled) return;
      create.disabled = true;
      const message = await this.onSubmit(input.value);
      create.disabled = false;
      if (message) error.setText(message);
      else this.close();
    };
    create.addEventListener('click', submit);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !sdbComposing(e)) {
        e.preventDefault();
        submit();
      }
    });
    input.focus();
  }

  onClose() {
    this.contentEl.empty();
  }
}

/** The sdb block for a saved query ({ query }) or a whole table ({ table }), with its fences. */
function sdbQueryBlockText(dbName, choice) {
  const body = choice.query !== undefined ? `query: ${sdbYamlName(choice.query)}` : `sql: SELECT * FROM ${choice.table}`;
  return `\`\`\`sdb\ndb: ${sdbYamlName(dbName)}\n${body}\n\`\`\`\n`;
}

/** Insert a block at the cursor, replacing any selection; on a line with text before the cursor, on a new line. */
function sdbInsertQueryBlock(editor, text) {
  const at = editor.getCursor('from');
  const before = editor.getLine(at.line).slice(0, at.ch);
  editor.replaceSelection((before.trim() !== '' ? '\n' : '') + text);
}

/** Insert query block: choose a database, then one of its saved queries or tables. */
function sdbInsertQueryCommand(plugin, editor) {
  sdbChooseDatabase(plugin, {
    title: 'Insert query block',
    primaryHint: 'choose',
    primary: async (name) => {
      const db = await sdbGetOrNotice(plugin, name, { readable: true });
      if (!db) return;
      const items = [];
      for (const q of db.queries.values()) items.push({ label: q.name, detail: String(q.sql || '').split('\n')[0], value: { query: q.name } });
      for (const t of db.tables.keys()) items.push({ label: `All rows of ${t}`, value: { table: t } });
      if (items.length === 0) {
        new Notice(`${name} has no tables yet`);
        return;
      }
      new SdbPickModal(plugin.app, {
        title: `Insert a query from ${name}`,
        placeholder: 'Saved query or table',
        items,
        actions: { primary: (choice) => sdbInsertQueryBlock(editor, sdbQueryBlockText(name, choice)) },
        empty: `${name} has no tables yet`,
      }).open();
    },
  });
}

/**
 * Register "Add row to <name>" for each indexed database not yet registered and not hidden. Commands can't be
 * removed on every Obsidian version, so one whose database is hidden later drops out of the palette through
 * checkCallback, and one whose file has gone says so when run.
 */
function sdbSyncQuickEntry(plugin) {
  if (!plugin.quickEntry) plugin.quickEntry = new Set();
  const hidden = () => plugin.settings.hiddenQuickEntry || [];
  for (const name of plugin.registry.names.keys()) {
    if (plugin.quickEntry.has(name) || hidden().includes(name)) continue;
    plugin.quickEntry.add(name);
    plugin.addCommand({
      id: `add-row-${name}`,
      name: `Add row to ${name}`,
      checkCallback: (checking) => {
        if (!sdbAdvanced(plugin) || hidden().includes(name)) return false;
        if (!checking) sdbOpenEntry(plugin, name);
        return true;
      },
    });
  }
}

/** "1 web image", "2 web images". */
function sdbCountWord(n, word) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

/** A question with Cancel and one action button; onConfirm runs after the modal closes. */
class SdbConfirmModal extends Modal {
  constructor(app, title, text, action, onConfirm) {
    super(app);
    this.title = title;
    this.text = text;
    this.action = action;
    this.onConfirm = onConfirm;
  }

  onOpen() {
    this.modalEl.addClass('sdb-modal');
    this.titleEl.setText(this.title);
    this.contentEl.createEl('p', { text: this.text });
    const bar = this.contentEl.createDiv({ cls: 'modal-button-container' });
    bar.createEl('button', { text: 'Cancel' }).addEventListener('click', () => this.close());
    bar.createEl('button', { cls: 'mod-cta', text: this.action }).addEventListener('click', () => {
      this.close();
      this.onConfirm();
    });
  }
}

/** Download web images: store every web image in a database, after asking. It runs even with web images blocked. */
async function sdbDownloadWebImagesFor(plugin, name) {
  const db = await sdbGetOrNotice(plugin, name);
  if (!db) return;
  const got = await plugin.registry.get(name);
  if (db.status !== 'ok') {
    new Notice(`${got.path.split('/').pop()} has problems, so it can't be changed; see Validate database`);
    return;
  }
  const n = sdbWebImageJobs(db, null, null).length;
  if (n === 0) {
    new Notice(`No web images in ${name}`);
    return;
  }
  const folder = (await sdbAttachmentFolder(plugin, got.path, `${name}.png`)) || 'the vault folder';
  new SdbConfirmModal(plugin.app, 'Download web images', `Download ${sdbCountWord(n, 'web image')} from ${name} into ${folder}?`, 'Download', async () => {
    const r = await sdbDownloadRowImages(plugin, name, null, null);
    const failed = r.failed.length ? `; ${r.failed.length} failed: ${r.failed[0].message}` : '';
    new Notice(`Stored ${sdbCountWord(r.done, 'image')}${failed}`);
  }).open();
}

/** Register a command that shows only with advanced features on (SPEC §14.1), without needing a reload. */
function sdbAdvancedCommand(plugin, { id, name, run }) {
  plugin.addCommand({
    id,
    name,
    checkCallback: (checking) => {
      if (!sdbAdvanced(plugin)) return false;
      if (!checking) run();
      return true;
    },
  });
}

/** Register the plugin's commands. */
function sdbRegisterCommands(plugin) {
  plugin.addCommand({
    id: 'new-database',
    name: 'New database',
    callback: () => new SdbNameModal(plugin.app, 'New database', 'Name, such as recipes (the file is <name>.sdb)', async (name) => {
      const r = await sdbCreateDatabase(plugin, name);
      if (!r.ok) return r.message;
      new Notice(`Created ${r.path}`);
      plugin.openSchema(String(name).trim());
      return null;
    }).open(),
  });
  sdbAdvancedCommand(plugin, {
    id: 'edit-schema',
    name: 'Edit schema',
    run: () => sdbChooseDatabase(plugin, { title: 'Edit schema', primaryHint: 'edit schema', primary: (name) => sdbOpenSchemaFor(plugin, name) }),
  });
  plugin.addCommand({
    id: 'browse-table',
    name: 'Browse table',
    callback: () => sdbChooseDatabase(plugin, {
      title: 'Browse table',
      primaryHint: 'browse',
      primary: (name) => sdbWithTable(plugin, name, { preferDefault: false }, (t) => plugin.openBrowse(name, t)),
    }),
  });
  plugin.addCommand({
    id: 'validate-database',
    name: 'Validate database',
    callback: () => sdbChooseDatabase(plugin, { title: 'Validate database', primaryHint: 'validate', primary: (name) => plugin.openValidate(name) }),
  });
  plugin.addCommand({
    id: 'insert-query-block',
    name: 'Insert query block',
    editorCheckCallback: (checking, editor) => {
      if (!sdbAdvanced(plugin)) return false;
      if (!checking) sdbInsertQueryCommand(plugin, editor);
      return true;
    },
  });
  sdbAdvancedCommand(plugin, {
    id: 'download-web-images',
    name: 'Download web images',
    run: () => sdbChooseDatabase(plugin, { title: 'Download web images', primaryHint: 'download', primary: (name) => sdbDownloadWebImagesFor(plugin, name) }),
  });
  plugin.addCommand({
    id: 'export-table-csv',
    name: 'Export table to CSV',
    callback: () => sdbChooseDatabase(plugin, {
      title: 'Export table to CSV',
      primaryHint: 'export',
      primary: (name) => sdbWithTable(plugin, name, { preferDefault: false }, (t) => sdbExportTable(plugin, name, t)),
    }),
  });
  plugin.addCommand({ id: 'import-csv', name: 'Import CSV into table', callback: () => sdbImportCsvCommand(plugin) });
  plugin.addCommand({ id: 'open-database-list', name: 'Open database list', callback: () => sdbOpenDatabaseList(plugin) });
  sdbAdvancedCommand(plugin, { id: 'open-default-database', name: 'Open default database', run: () => sdbOpenDefault(plugin) });
}
