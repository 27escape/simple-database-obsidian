// The row form (SPEC §9, DESIGN §9.1): one control per field in schema order, checked as you type with the same
// rules as the save; Save stays disabled until the row is valid and while a save runs. Saves go through
// sdbSaveOrAsk, so a change on disk asks Reload or Overwrite. "New <label>…" in a ref picker opens a nested form
// (one level) that saves at once.

class SdbRowFormModal extends Modal {
  /** pk: the row to edit, or null for a new row. options: { nested, onSaved(pk) }. */
  constructor(plugin, dbName, tableName, pk, options = {}) {
    super(plugin.app);
    this.plugin = plugin;
    this.dbName = dbName;
    this.tableName = tableName;
    this.pk = pk === undefined ? null : pk;
    this.options = options;
    this.busy = false;
    this.valid = false;
    this.saved = false;
    this.keptNested = [];
    this.saving = Promise.resolve();
    this.ready = new Promise((r) => {
      this.markReady = r;
    });
  }

  onOpen() {
    this.modalEl.addClass('sdb-modal');
    this.contentEl.addClass('sdb-form');
    this.load().catch((e) => this.showOnly(`Simple DB couldn't open this form: ${e && e.message ? e.message : e}`)).finally(() => this.markReady());
  }

  onClose() {
    if (!this.saved) for (const t of this.keptNested) new Notice(`The new row in ${t} was kept`);
  }

  // A message with only a Close button.
  showOnly(message) {
    this.contentEl.empty();
    this.contentEl.createEl('p', { cls: 'sdb-form-error', text: message });
    const buttons = this.contentEl.createDiv({ cls: 'modal-button-container' });
    buttons.createEl('button', { text: 'Close' }).addEventListener('click', () => this.close());
  }

  async load() {
    const got = await this.plugin.registry.get(this.dbName);
    if (!got.ok) return this.showOnly(got.message);
    this.db = got.db;
    const file = got.path.split('/').pop();
    if (this.db.status === 'readonly') return this.showOnly(`${file} has problems, so it can't be changed`);
    this.table = this.db.tables.get(this.tableName);
    if (!this.table) return this.showOnly(`No table '${this.tableName}' in ${this.dbName}`);
    let values;
    if (this.pk === null) {
      values = sdbDefaultValues(this.db, this.tableName, new Date());
    } else {
      const row = sdbFindRow(this.table, this.pk);
      if (!row) return this.showOnly('That row no longer exists');
      values = Object.assign({}, row.values);
    }
    const label = typeof this.table.label === 'string' && this.table.label ? this.table.label : this.table.name;
    this.titleEl.setText(this.pk === null ? `New row in ${label}` : `Edit row ${this.pk} in ${label}`);
    this.build(values);
    return undefined;
  }

  build(values) {
    const el = this.contentEl;
    el.empty();
    this.errorEl = el.createDiv({ cls: 'sdb-form-error' });
    this.controls = new Map();
    this.errorEls = new Map();
    const keyName = this.table.primaryKey;
    for (const f of this.table.fields) {
      const box = el.createDiv({ cls: 'sdb-field', attr: { 'data-field': f.name } });
      const label = box.createEl('label', { text: typeof f.label === 'string' && f.label ? f.label : f.name });
      if (f.required === true || (f.name === keyName && f.type !== 'autoindex')) label.addClass('sdb-required');
      const locked = this.pk !== null && f.name === keyName && f.type !== 'autoindex' && sdbKeyIsReferenced(this.db, this.tableName, this.pk);
      if (locked) {
        box.createSpan({ cls: 'sdb-readonly', text: String(this.pk) });
        box.createDiv({ cls: 'sdb-field-note', text: "The key can't change: other rows refer to this row" });
      } else {
        const ctx = { db: this.db, app: this.app, settings: this.plugin.settings };
        if (f.type === 'ref' && !this.options.nested) ctx.onNew = (table, select) => this.openNested(table, select);
        const control = sdbCreateControl(box, f, values[f.name], ctx);
        control.onChange(() => this.check());
        control.onSubmit(() => this.submit(false));
        control.onCancel(() => this.close());
        this.controls.set(f.name, control);
      }
      this.errorEls.set(f.name, box.createDiv({ cls: 'sdb-field-error' }));
    }
    const buttons = el.createDiv({ cls: 'modal-button-container' });
    buttons.createEl('button', { text: 'Cancel' }).addEventListener('click', () => this.close());
    this.saveButtons = [];
    if (this.pk === null) {
      const again = buttons.createEl('button', { text: 'Save and add another' });
      again.addEventListener('click', () => this.submit(true));
      this.saveButtons.push(again);
    }
    const save = buttons.createEl('button', { cls: 'mod-cta', text: 'Save' });
    save.addEventListener('click', () => this.submit(false));
    this.saveButtons.push(save);
    this.check();
  }

  collect() {
    const values = {};
    for (const [name, control] of this.controls) values[name] = control.getValue();
    const keyName = this.table.primaryKey;
    if (this.pk !== null && keyName && !this.controls.has(keyName)) values[keyName] = this.pk;
    return values;
  }

  check() {
    const r = sdbCheckRowValues(this.db, this.tableName, this.collect(), this.pk);
    for (const [name, errEl] of this.errorEls) errEl.setText(r.errors[name] || '');
    this.valid = Object.keys(r.errors).length === 0;
    for (const b of this.saveButtons) b.disabled = !this.valid || this.busy;
    return r;
  }

  // One save at a time: a second click while saving does nothing.
  submit(again) {
    if (this.busy) return this.saving;
    const r = this.check();
    if (!this.valid) return this.saving;
    this.busy = true;
    for (const b of this.saveButtons) b.disabled = true;
    this.errorEl.setText('');
    const values = r.values;
    let savedKey = this.pk;
    const mutate = this.pk === null
      ? (d) => {
        savedKey = sdbInsertRow(d, this.tableName, values);
      }
      : (d) => {
        sdbUpdateRow(d, this.tableName, this.pk, values);
        const keyName = this.table.primaryKey;
        if (keyName && values[keyName] !== null && values[keyName] !== undefined) savedKey = values[keyName];
      };
    this.saving = (async () => {
      const res = await sdbSaveOrAsk(this.plugin, this.dbName, mutate);
      this.busy = false;
      if (!res.ok) {
        this.errorEl.setText(res.message);
        this.check();
        return;
      }
      this.saved = true;
      if (this.options.onSaved) this.options.onSaved(savedKey);
      if (again) {
        this.saved = false;
        this.keptNested = [];
        this.db = res.db;
        this.table = this.db.tables.get(this.tableName);
        this.build(sdbDefaultValues(this.db, this.tableName, new Date()));
      } else {
        this.close();
      }
    })();
    return this.saving;
  }

  // "New <label>…": a nested form for the target table; its save happens at once, then the picker selects the key.
  openNested(targetTable, select) {
    const form = new SdbRowFormModal(this.plugin, this.dbName, targetTable, null, {
      nested: true,
      onSaved: async (pk) => {
        this.keptNested.push(targetTable);
        const got = await this.plugin.registry.get(this.dbName);
        if (got.ok) {
          this.db = got.db;
          this.table = this.db.tables.get(this.tableName);
          for (const c of this.controls.values()) if (c.refresh) c.refresh(this.db);
        }
        select(pk);
      },
    });
    form.open();
    return form;
  }
}
