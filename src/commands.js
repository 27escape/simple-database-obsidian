// Commands (SPEC §10, DESIGN §11). M6 adds "New database"; the others (Edit schema, Browse table, Validate database,
// Add row to <name>, Open database list, Open default database) arrive in M7. Creating a database file is one of the
// few writes allowed outside the save pipeline (check.mjs).

const SDB_NEW_DATABASE_TEXT = 'version: 1\n\ntables: {}\n';

/** Create <folder>/<name>.yaml with version 1 and no tables (SPEC §10): { ok, path } or { ok: false, message }. */
async function sdbCreateDatabase(plugin, name) {
  const n = String(name === undefined || name === null ? '' : name).trim();
  if (!SDB_NAME_RE.test(n)) return { ok: false, message: sdbSchemaBadName(n) };
  plugin.registry.index();
  if (plugin.registry.names.has(n)) return { ok: false, message: `There is already a database called ${n}` };
  const folder = sdbFolderOf(plugin.settings);
  const path = `${folder}/${n}.yaml`;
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
    const error = this.contentEl.createDiv({ cls: 'sdb-form-error' });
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
      if (e.key === 'Enter') {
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

/** Register the plugin's commands. */
function sdbRegisterCommands(plugin) {
  plugin.addCommand({
    id: 'new-database',
    name: 'New database',
    callback: () => new SdbNameModal(plugin.app, 'New database', 'Name, such as recipes (the file is <name>.yaml)', async (name) => {
      const r = await sdbCreateDatabase(plugin, name);
      if (!r.ok) return r.message;
      new Notice(`Created ${r.path}`);
      plugin.openSchema(String(name).trim());
      return null;
    }).open(),
  });
}
