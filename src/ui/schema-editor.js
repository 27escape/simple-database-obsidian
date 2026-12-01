// The schema editor (SPEC §9, DESIGN §9.3): one database's tables as tabs, each table's fields, and changes staged as
// a list of operations. After every change the impact report says what it affects, and Apply saves them all in one
// save. A modal, like the other editing windows, full-screen on phones.

class SdbSchemaModal extends Modal {
  constructor(plugin, dbName, tableName) {
    super(plugin.app);
    this.plugin = plugin;
    this.dbName = dbName;
    this.current = tableName || null;
    this.ops = [];
    this.updateQueries = true;
    this.mode = null; // null: the table; 'field': the field editor; 'table': the new-table editor; 'renameTable'
    this.editing = null;
    this.scanItems = [];
    this.saving = Promise.resolve();
    this.scanning = Promise.resolve();
    this.ready = Promise.resolve();
  }

  onOpen() {
    this.modalEl.addClass('sdb-modal');
    this.ready = this.load();
  }

  async load() {
    const got = await this.plugin.registry.get(this.dbName);
    if (!got.ok) return this.message(got.message);
    this.file = got.path.split('/').pop();
    this.titleEl.setText(`Schema of ${this.file}`);
    if (got.db.status === 'readonly') {
      return this.message(`${this.file} has problems, so its schema can't be changed here; fix them in the file first (see Validate database)`);
    }
    this.db = got.db;
    if (!this.current || !this.db.tables.has(this.current)) this.current = this.db.tables.size ? [...this.db.tables.keys()][0] : null;
    if (!this.current) this.mode = 'table';
    this.analyse();
    this.draw();
    return undefined;
  }

  message(text) {
    this.contentEl.empty();
    this.contentEl.createEl('p', { text });
    this.contentEl.createDiv({ cls: 'modal-button-container' }).createEl('button', { text: 'Close' }).addEventListener('click', () => this.close());
  }

  analyse() {
    this.report = sdbAnalyseSchemaOps(this.db, this.ops, { now: new Date(), updateQueries: this.updateQueries });
    this.draft = this.report.db || this.db;
    if (this.current && !this.draft.tables.has(this.current)) this.current = this.draft.tables.size ? [...this.draft.tables.keys()][0] : null;
  }

  stage(ops) {
    for (const op of ops) {
      this.ops.push(op);
      if (op.op === 'renameTable' && op.table === this.current) this.current = op.to;
      if (op.op === 'addTable') this.current = op.table;
    }
    this.mode = null;
    this.editing = null;
    this.analyse();
    this.draw();
    this.scan();
  }

  unstage(i) {
    this.ops.splice(i, 1);
    this.analyse();
    this.draw();
    this.scan();
  }

  // Notes whose sdb blocks use a removed or renamed table or field (never rewritten; listed).
  scan() {
    const names = [];
    for (const op of this.ops) {
      if (op.op === 'removeTable' || op.op === 'renameTable') names.push({ table: op.table });
      if (op.op === 'removeField' || op.op === 'renameField') names.push({ table: op.table, field: op.field });
    }
    if (!names.length || typeof sdbFindBlocksUsing !== 'function') {
      this.scanItems = [];
      this.scanning = Promise.resolve();
      return this.scanning;
    }
    this.scanning = sdbFindBlocksUsing(this.app, this.dbName, this.db, names).then((hits) => {
      this.scanItems = hits.map((h) => ({
        level: 'warn', message: `${h.path} has an sdb block that uses ${h.field ? `${h.table}.${h.field}` : h.table}, which won't work after this change`,
      }));
      this.draw();
    });
    return this.scanning;
  }

  draw() {
    const el = this.contentEl;
    el.empty();
    const root = el.createDiv({ cls: 'sdb-schema' });
    this.errorEl = root.createDiv({ cls: 'sdb-form-error' });
    const tabs = root.createDiv({ cls: 'sdb-schema-tabs' });
    for (const name of this.draft.tables.keys()) {
      const tab = tabs.createEl('button', { cls: 'sdb-schema-tab', text: name });
      if (name === this.current && this.mode !== 'table') tab.addClass('is-active');
      tab.addEventListener('click', () => {
        this.current = name;
        this.mode = null;
        this.draw();
      });
    }
    tabs.createEl('button', { cls: 'sdb-schema-new-table', text: 'New table' }).addEventListener('click', () => {
      this.mode = 'table';
      this.draw();
    });
    if (this.mode === 'table' && typeof sdbRenderTableEditor === 'function') {
      sdbRenderTableEditor(root, this.draft, (ops) => this.stage(ops), () => this.cancelMode());
    } else if (this.mode === 'field' && this.current) {
      const t = this.draft.tables.get(this.current);
      sdbRenderFieldEditor(root, this.editing, this.draft, t, (ops) => this.stage(ops), () => this.cancelMode());
    } else if (this.current) {
      this.drawTable(root, this.draft.tables.get(this.current));
    }
    this.drawStaged(root);
    this.drawButtons(root);
  }

  cancelMode() {
    this.mode = this.current ? null : 'table';
    this.editing = null;
    this.draw();
  }

  drawTable(root, t) {
    const head = root.createDiv({ cls: 'sdb-schema-head' });
    head.createDiv({ cls: 'sdb-field-meter', text: `${t.fields.length} of ${SDB_MAX_FIELDS} fields` });
    this.drawTableActions(head, t);
    const list = root.createDiv({ cls: 'sdb-schema-fields' });
    const names = t.fields.map((f) => f.name);
    t.fields.forEach((f, i) => {
      const isKey = f.name === t.primaryKey;
      const row = list.createDiv({ cls: 'sdb-schema-field', attr: { 'data-field': f.name } });
      row.createSpan({ cls: 'sdb-schema-name', text: f.label ? `${f.name} (${f.label})` : f.name });
      row.createSpan({ cls: 'sdb-schema-type', text: isKey ? `${f.type} · key` : f.type });
      const actions = row.createDiv({ cls: 'sdb-schema-actions' });
      actions.createEl('button', { text: 'Edit' }).addEventListener('click', () => {
        this.editing = f;
        this.mode = 'field';
        this.draw();
      });
      const move = (to) => {
        const order = names.slice();
        [order[i], order[to]] = [order[to], order[i]];
        this.stage([{ op: 'reorder', table: t.name, order }]);
      };
      const up = actions.createEl('button', { text: '↑', attr: { 'aria-label': 'Move up' } });
      up.disabled = i === 0;
      up.addEventListener('click', () => i > 0 && move(i - 1));
      const down = actions.createEl('button', { text: '↓', attr: { 'aria-label': 'Move down' } });
      down.disabled = i === names.length - 1;
      down.addEventListener('click', () => i < names.length - 1 && move(i + 1));
      if (!isKey) {
        actions.createEl('button', { cls: 'mod-warning', text: 'Remove' })
          .addEventListener('click', () => this.stage([{ op: 'removeField', table: t.name, field: f.name }]));
      }
    });
    const add = root.createEl('button', { cls: 'sdb-schema-add-field', text: 'Add field' });
    add.disabled = t.fields.length >= SDB_MAX_FIELDS;
    add.addEventListener('click', () => {
      this.editing = null;
      this.mode = 'field';
      this.draw();
    });
  }

  // Rename and remove the current table (the rename asks for the new name in place).
  drawTableActions(head, t) {
    if (this.mode === 'renameTable') {
      const box = head.createEl('input', { cls: 'sdb-input sdb-rename-table', attr: { type: 'text' } });
      box.value = t.name;
      head.createEl('button', { cls: 'mod-cta', text: 'Stage rename' }).addEventListener('click', () => {
        const to = box.value.trim();
        if (!SDB_NAME_RE.test(to)) return this.errorEl.setText(sdbSchemaBadName(to));
        return this.stage([{ op: 'renameTable', table: t.name, to }]);
      });
      head.createEl('button', { text: 'Cancel' }).addEventListener('click', () => this.cancelMode());
      return;
    }
    head.createEl('button', { text: 'Rename table' }).addEventListener('click', () => {
      this.mode = 'renameTable';
      this.draw();
    });
    head.createEl('button', { cls: 'mod-warning', text: 'Remove table' })
      .addEventListener('click', () => this.stage([{ op: 'removeTable', table: t.name }]));
  }

  drawStaged(root) {
    const staged = root.createDiv({ cls: 'sdb-staged' });
    staged.createEl('h4', { text: 'Changes' });
    if (!this.ops.length) staged.createDiv({ cls: 'sdb-muted', text: 'No changes yet' });
    this.ops.forEach((op, i) => {
      const line = staged.createDiv({ cls: 'sdb-staged-op' });
      line.createSpan({ text: sdbDescribeOp(op) });
      line.createEl('button', { cls: 'sdb-unstage', text: '×', attr: { 'aria-label': 'Undo this change' } })
        .addEventListener('click', () => this.unstage(i));
    });
    if (this.ops.some((op) => op.op === 'renameField' || op.op === 'renameTable')) {
      const label = staged.createEl('label', { cls: 'sdb-update-queries' });
      const box = label.createEl('input', { attr: { type: 'checkbox' } });
      box.checked = this.updateQueries;
      label.createSpan({ text: 'Also update saved queries and views' });
      box.addEventListener('change', () => {
        this.updateQueries = box.checked === true;
        this.analyse();
        this.draw();
      });
    }
    const impact = root.createDiv({ cls: 'sdb-impact' });
    for (const item of this.report.items.concat(this.scanItems)) {
      impact.createDiv({ cls: `sdb-impact-item sdb-impact-${item.level}`, text: item.message });
    }
  }

  drawButtons(root) {
    const bar = root.createDiv({ cls: 'modal-button-container' });
    bar.createEl('button', { text: 'Cancel' }).addEventListener('click', () => this.close());
    const apply = bar.createEl('button', { cls: 'mod-cta', text: 'Apply' });
    apply.disabled = this.ops.length === 0 || !this.report.ok;
    apply.addEventListener('click', () => {
      if (apply.disabled) return;
      apply.disabled = true;
      const ops = this.ops.slice();
      const ctx = { now: new Date(), updateQueries: this.updateQueries };
      this.saving = sdbSaveOrAsk(this.plugin, this.dbName, (d) => {
        sdbApplySchemaOps(d, ops, ctx);
      }).then((res) => {
        if (res.ok) {
          new Notice('Schema saved');
          this.close();
        } else {
          this.errorEl.setText(res.message);
          apply.disabled = false;
        }
      });
    });
  }
}
