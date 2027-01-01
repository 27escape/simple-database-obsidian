// New database (SPEC §14.2): pick a template, blank, or a CSV file, then see its columns, name it and create it. The
// new database opens in its tab.

class SdbNewDatabaseModal extends Modal {
  constructor(plugin) {
    super(plugin.app);
    this.plugin = plugin;
  }

  onOpen() {
    this.modalEl.addClass('sdb-modal', 'sdb-new');
    this.showPicker();
  }

  onClose() {
    this.contentEl.empty();
  }

  /** Everything a database can start from. */
  showPicker() {
    this.titleEl.setText('New database');
    const el = this.contentEl;
    el.empty();
    const list = el.createDiv({ cls: 'sdb-new-choices' });
    const add = (title, detail, onPick) => {
      const b = list.createEl('button', { cls: 'sdb-new-choice' });
      b.createDiv({ cls: 'sdb-new-title', text: title });
      b.createDiv({ cls: 'sdb-new-detail', text: detail });
      b.addEventListener('click', onPick);
    };
    for (const t of SDB_TEMPLATES) {
      const table = [...sdbLoadDatabase(t.text, t.id, `${t.id}.sdb`).tables.values()][0];
      add(t.title, t.description, () => this.showDetails({
        title: t.title,
        name: t.title,
        columns: table.fields.filter((f) => f.type !== 'autoindex'),
        examples: true,
        text: (label, examples) => ({ ok: true, text: sdbTemplateText(t, { label, examples }) }),
      }));
    }
    add('Blank', 'One column, Name. Add the rest yourself.', () => this.showDetails({
      title: 'Blank database',
      name: '',
      columns: [{ name: 'name', label: 'Name', type: 'text' }],
      examples: false,
      text: (label) => ({ ok: true, text: sdbBlankText(label) }),
    }));
    add('Start from a CSV file', 'A spreadsheet saved as CSV, somewhere in this vault.', () => this.showCsvFiles());
  }

  /** The CSV files in the vault, newest first. */
  showCsvFiles() {
    this.titleEl.setText('Start from a CSV file');
    const el = this.contentEl;
    el.empty();
    const files = sdbCsvFiles(this.plugin);
    if (files.length === 0) el.createEl('p', { text: 'There are no CSV files in this vault. Copy one in, then try again.' });
    const list = el.createDiv({ cls: 'sdb-new-files' });
    const error = el.createDiv({ cls: 'sdb-form-error', attr: { role: 'alert' } });
    for (const path of files) {
      list.createEl('button', { cls: 'sdb-new-choice', text: path }).addEventListener('click', async () => {
        const message = await this.showCsv(path);
        if (message) error.setText(`${path}: ${message}`);
      });
    }
    const bar = el.createDiv({ cls: 'modal-button-container' });
    bar.createEl('button', { text: 'Back' }).addEventListener('click', () => this.showPicker());
  }

  /** A CSV file's details, or the message saying why it can't be used. */
  async showCsv(path) {
    const read = await sdbReadCsvFile(this.plugin, path);
    if (!read.ok) return read.message;
    const made = sdbDatabaseFromCsv('csv', read.rows, new Date());
    if (!made.ok) return made.message;
    this.showDetails({
      title: 'Start from a CSV file',
      name: path.split('/').pop().replace(/\.csv$/i, '').replace(/_+/g, ' ').trim(),
      columns: made.columns,
      examples: false,
      note: `${sdbCountWord(made.count, 'row')} from ${path}. The file itself stays as it is.`,
      text: (label) => sdbDatabaseFromCsv(label, read.rows, new Date()),
    });
    return null;
  }

  /**
   * The chosen start, to name and create. choice: { title, name (suggested), columns, examples (offer the example
   * rows), note?, text(label, examples) → { ok, text } | { ok: false, message } }.
   */
  showDetails(choice) {
    this.titleEl.setText(choice.title);
    const el = this.contentEl;
    el.empty();
    const columns = el.createDiv({ cls: 'sdb-new-columns' });
    for (const c of choice.columns) columns.createDiv({ cls: 'sdb-new-column', text: `${sdbColumnLabel(c)}: ${sdbTypeLabel(c)}` });
    if (choice.note) el.createEl('p', { cls: 'sdb-muted', text: choice.note });
    const form = el.createDiv({ cls: 'sdb-form' });
    const field = form.createDiv({ cls: 'sdb-field' });
    const id = sdbNextId('sdb-new-name');
    field.createEl('label', { text: 'Name', attr: { for: id } });
    const main = field.createDiv({ cls: 'sdb-field-main' });
    const input = main.createEl('input', { cls: 'sdb-input', type: 'text', attr: { id, placeholder: 'Such as My books' } });
    input.value = choice.name;
    const file = main.createDiv({ cls: 'sdb-new-file' });
    const fileName = () => sdbFileName(input.value.trim(), this.plugin.registry.names);
    const showFile = () => {
      const name = fileName();
      file.setText(name ? `Saved as ${name}.sdb` : '');
    };
    input.addEventListener('input', showFile);
    showFile();
    let examples = null;
    if (choice.examples) {
      const label = form.createEl('label', { cls: 'sdb-new-examples' });
      examples = label.createEl('input', { cls: 'sdb-check', type: 'checkbox' });
      examples.checked = true;
      label.createSpan({ text: ' Include the example rows' });
    }
    const error = el.createDiv({ cls: 'sdb-form-error', attr: { role: 'alert' } });
    const bar = el.createDiv({ cls: 'modal-button-container' });
    bar.createEl('button', { text: 'Back' }).addEventListener('click', () => this.showPicker());
    const create = bar.createEl('button', { cls: 'mod-cta', text: 'Create' });
    const submit = async () => {
      if (create.disabled) return;
      const name = fileName();
      if (!name) {
        error.setText('Use at least one letter');
        return;
      }
      create.disabled = true;
      const made = choice.text(input.value.trim(), !!examples && examples.checked);
      const r = made.ok ? await sdbCreateDatabase(this.plugin, name, made.text) : made;
      create.disabled = false;
      if (!r.ok) {
        error.setText(r.message);
        return;
      }
      this.close();
      await sdbOpenDatabase(this.plugin, name);
    };
    create.addEventListener('click', submit);
    input.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || sdbComposing(e)) return;
      e.preventDefault();
      submit();
    });
    input.focus();
    input.select();
  }
}
