// The row form (SPEC §9, DESIGN §9.1): one control per field in schema order, checked as you type with the same
// rules as the save; Save stays disabled until the changed fields are valid and while a save runs. An edit writes
// only the fields that were changed, so a change made elsewhere to another field is kept; one made to the same field
// asks Reload or Overwrite, and the save re-checks the values against the latest data. "New <label>…" in a ref picker
// opens a nested form (one level) that saves at once.

class SdbRowFormModal extends Modal {
  /** pk: the row to edit, or null for a new row. options: { nested, values (to start a new row with), onSaved(pk) }. */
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
    this.disposeControls();
    if (this.options.onClosed) this.options.onClosed();
    if (!this.saved) for (const t of this.keptNested) new Notice(`The new row in ${t} was kept`);
  }

  // A message with only a Close button.
  showOnly(message) {
    this.contentEl.empty();
    this.contentEl.createEl('p', { cls: 'sdb-form-error', text: message, attr: { role: 'alert' } });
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
    let title = `New row in ${sdbTableLabel(this.table)}`;
    if (this.pk === null) {
      values = Object.assign(sdbDefaultValues(this.db, this.tableName, new Date()), this.options.values);
    } else {
      const row = sdbFindRow(this.table, this.pk);
      if (!row) return this.showOnly('That row no longer exists');
      values = Object.assign({}, row.values);
      title = sdbRowTitle(this.table, row);
    }
    this.titleEl.setText(title);
    this.build(values);
    return undefined;
  }

  // The form, filled from values. For an edit, values is also the snapshot a save compares the file with.
  build(values) {
    this.snapshot = Object.assign({}, values);
    this.disposeControls();
    const el = this.contentEl;
    el.empty();
    this.errorEl = el.createDiv({ cls: 'sdb-form-error', attr: { role: 'alert' } });
    this.controls = new Map();
    this.errorEls = new Map();
    this.inputs = new Map();
    const keyName = this.table.primaryKey;
    for (const f of this.table.fields) {
      if (f.type === 'autoindex') continue; // ids are given at the save and not shown (SPEC §14.3)
      const wide = f.type === 'text' && (f.options || {}).multiline === true;
      const box = el.createDiv({ cls: `sdb-field${wide ? ' sdb-field-wide' : ''}`, attr: { 'data-field': f.name } });
      const name = sdbColumnLabel(f);
      const label = box.createEl('label', { text: f.type === 'link' ? `${name} (link to a note)` : name, attr: { id: sdbNextId('sdb-label') } });
      const main = box.createDiv({ cls: 'sdb-field-main' });
      const errorId = sdbNextId('sdb-field-error');
      if (f.required === true || f.name === keyName) label.addClass('sdb-required');
      const locked = this.pk !== null && f.name === keyName && sdbKeyIsReferenced(this.db, this.tableName, this.pk);
      if (locked) {
        main.createSpan({ cls: 'sdb-readonly', text: String(this.pk) });
        main.createDiv({ cls: 'sdb-field-note', text: "The key can't change: other rows refer to this row" });
      } else {
        const ctx = { db: this.db, app: this.app, settings: this.plugin.settings };
        if (f.type === 'ref' && !this.options.nested) ctx.onNew = (table, select) => this.openNested(table, select);
        const control = sdbCreateControl(main, f, values[f.name], ctx);
        control.onChange(() => this.check());
        control.onSubmit(() => this.submit(false));
        control.onCancel(() => this.close());
        this.controls.set(f.name, control);
        this.labelControl(f.name, label, control.el, errorId);
      }
      this.errorEls.set(f.name, main.createDiv({ cls: 'sdb-field-error', attr: { id: errorId } }));
    }
    const buttons = el.createDiv({ cls: 'modal-button-container' });
    if (this.pk !== null) {
      const del = buttons.createEl('button', { cls: 'mod-warning sdb-form-delete', text: 'Delete' });
      del.addEventListener('click', async () => {
        if (this.busy || del.disabled) return;
        del.disabled = true;
        if (await this.plugin.deleteRow(this.dbName, this.tableName, this.pk)) this.close();
        else del.disabled = false;
      });
    }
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
    this.initial = new Map([...this.controls].map(([name, c]) => [name, JSON.stringify(c.getValue())]));
    this.check();
  }

  // Fields the user changed (every field of a new row).
  changedFields() {
    const all = [...this.controls.keys()];
    if (this.pk === null) return all;
    return all.filter((name) => JSON.stringify(this.controls.get(name).getValue()) !== this.initial.get(name));
  }

  labels(names) {
    return names.map((n) => sdbColumnLabel(this.table.fields.find((f) => f.name === n) || { name: n })).join(', ');
  }

  collect() {
    const values = {};
    for (const [name, control] of this.controls) values[name] = control.getValue();
    const keyName = this.table.primaryKey;
    if (this.pk !== null && keyName && !this.controls.has(keyName)) values[keyName] = this.pk;
    return values;
  }

  disposeControls() {
    if (this.controls) for (const c of this.controls.values()) c.dispose();
  }

  // Screen readers: the label names the control's first input (or, for a multichoice, its group of boxes), and the
  // input is described by the field's error line.
  labelControl(name, label, controlEl, errorId) {
    const group = controlEl.querySelector('.sdb-multi');
    if (group) {
      group.setAttr('role', 'group');
      group.setAttr('aria-labelledby', label.getAttr('id'));
      return;
    }
    const input = controlEl.querySelector('input') || controlEl.querySelector('select') || controlEl.querySelector('textarea');
    if (!input) return;
    if (!input.getAttr('id')) input.setAttr('id', sdbNextId('sdb-input'));
    label.setAttr('for', input.getAttr('id'));
    input.setAttr('aria-describedby', errorId);
    this.inputs.set(name, input);
  }

  // Every field's problem shows; only the changed fields' problems (all, for a new row) block Save, so a bad value
  // kept from the file doesn't stop an unrelated edit.
  // A control's own problem (a half-typed date) always blocks, changed or not.
  check() {
    const r = sdbCheckRowValues(this.db, this.tableName, this.collect(), this.pk);
    const own = [];
    for (const [name, c] of this.controls) {
      const problem = c.problem();
      if (problem) {
        r.errors[name] = problem;
        own.push(name);
      }
    }
    for (const [name, errEl] of this.errorEls) {
      errEl.setText(r.errors[name] || '');
      const input = this.inputs.get(name);
      if (input) input.setAttr('aria-invalid', r.errors[name] ? 'true' : null);
    }
    const blocking = this.pk === null ? Object.keys(r.errors) : this.changedFields().filter((f) => r.errors[f]).concat(own);
    this.valid = blocking.length === 0;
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
    this.saving = this.save(r.values, again).finally(() => {
      this.busy = false;
      if (this.controls) this.check();
    });
    return this.saving;
  }

  async save(values, again) {
    const changed = this.changedFields();
    const changes = {};
    for (const f of changed) changes[f] = values[f];
    let force = false;
    if (this.pk !== null) {
      const clash = await this.changedElsewhere(changed);
      if (clash === null) return this.errorEl.setText("The change wasn't saved: That row no longer exists");
      if (clash.length) {
        const choice = await new Promise((resolve) => new SdbConflictModal(this.app,
          `Someone else changed ${this.labels(clash)} in this row since the form opened`, resolve).open());
        if (choice === 'reload') return this.refill("Reloaded the row; your change wasn't saved");
        if (choice !== 'overwrite') return this.errorEl.setText("The change wasn't saved");
        force = true;
      }
    }
    let savedKey = this.pk;
    const mutate = this.pk === null
      ? (d) => {
        sdbThrowRowErrors(sdbCheckRowValues(d, this.tableName, values, null), Object.keys(values), this.table);
        savedKey = sdbInsertRow(d, this.tableName, values);
      }
      : (d) => {
        const row = sdbFindRow(d.tables.get(this.tableName), this.pk);
        if (!row) throw new Error('That row no longer exists');
        const moved = changed.filter((f) => JSON.stringify(sdbNullish(row.values[f])) !== JSON.stringify(sdbNullish(this.snapshot[f])));
        if (moved.length && !force) throw new Error(`Someone else changed ${this.labels(moved)} in this row; reload the form`);
        sdbThrowRowErrors(sdbCheckRowValues(d, this.tableName, Object.assign({}, row.values, changes), this.pk), changed, this.table);
        sdbUpdateRow(d, this.tableName, this.pk, changes);
        const keyName = this.table.primaryKey;
        if (keyName && changes[keyName] !== null && changes[keyName] !== undefined) savedKey = changes[keyName];
      };
    const res = await sdbSaveOrAsk(this.plugin, this.dbName, mutate);
    if (!res.ok) {
      if (res.reason === 'reloaded') return this.refill(res.message);
      return this.errorEl.setText(res.message);
    }
    this.saved = true;
    sdbStoreAfterSave(this.plugin, this.dbName, this.tableName, savedKey);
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
    return undefined;
  }

  // The changed fields that someone else changed since the form opened ([] when none), or null if the row is gone.
  async changedElsewhere(changed) {
    const got = await this.plugin.registry.get(this.dbName);
    if (!got.ok) return [];
    const row = sdbFindRow(got.db.tables.get(this.tableName), this.pk);
    if (!row) return null;
    return changed.filter((f) => JSON.stringify(sdbNullish(row.values[f])) !== JSON.stringify(sdbNullish(this.snapshot[f])));
  }

  // Fill the form again from the row as it is in the file now, and say why.
  async refill(message) {
    const got = await this.plugin.registry.get(this.dbName);
    if (got.ok) {
      this.db = got.db;
      this.table = this.db.tables.get(this.tableName);
      const row = this.pk === null ? null : sdbFindRow(this.table, this.pk);
      if (this.pk !== null && !row) return this.showOnly('That row no longer exists');
      this.build(row ? Object.assign({}, row.values) : sdbDefaultValues(this.db, this.tableName, new Date()));
    }
    this.errorEl.setText(message);
    return undefined;
  }

  // "New <label>…": a nested form for the target table; its save happens at once, then the picker selects the key.
  // One nested form at a time, so a double tap on "New …" doesn't open two.
  openNested(targetTable, select) {
    if (this.nestedForm) return this.nestedForm;
    const form = new SdbRowFormModal(this.plugin, this.dbName, targetTable, null, {
      nested: true,
      onClosed: () => {
        this.nestedForm = null;
      },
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
    this.nestedForm = form;
    form.open();
    return form;
  }
}

/** Inside a save: throw the first problem among the named fields, with the column's label, so the save is refused. */
function sdbThrowRowErrors(check, names, table) {
  for (const n of names) {
    if (check.errors[n]) throw new Error(`${sdbColumnLabel(table.fields.find((f) => f.name === n) || { name: n })}: ${check.errors[n]}`);
  }
}
