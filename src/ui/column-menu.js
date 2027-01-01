// Changing columns from their headings (SPEC §14.4, DESIGN §9.4): the heading's menu, and the dialog for what a column
// holds, which also adds one. The schema operations do the work; what they would do is said here in the grid's words.

const SDB_COLUMN_CHANGED = 'The database changed while this was open; check again';

function sdbPlural(n, one, many) {
  return `${n} ${n === 1 ? one : many}`;
}

/** Open the menu under a column's heading. opts: { dbName, tableName, field, grid }. */
function sdbOpenColumnMenu(plugin, e, { dbName, tableName, field, grid }) {
  const { model } = grid;
  const info = model.info.get(field);
  if (!info) return null;
  const canEdit = model.db.status === 'ok';
  const isKey = model.table.primaryKey === field;
  const menu = new Menu();
  const add = (title, icon, run, warning = false) => menu.addItem((i) => i.setTitle(title).setIcon(icon).setWarning(warning).onClick(run));
  // What is being typed is saved first, so a change never works on values about to change.
  const after = (run) => async () => {
    await grid.flush();
    run();
  };
  const at = { dbName, tableName, field };
  if (canEdit) add('Rename', 'pencil', after(() => sdbRenameColumn(plugin, at)));
  if (canEdit && !isKey) add('What it holds', 'list-checks', after(() => new SdbColumnModal(plugin, at).open()));
  add('Sort A to Z', 'arrow-down-a-z', () => grid.setSort(field, false));
  add('Sort Z to A', 'arrow-up-a-z', () => grid.setSort(field, true));
  if (model.sort) add('Clear sort', 'x', () => grid.clearSort());
  if (canEdit && !isKey) add('Delete column', 'trash', after(() => sdbDeleteColumn(plugin, at)), true);
  menu.showAtMouseEvent(e);
  return menu;
}

/** The database, table and field named, as they are now; null after a notice when any has gone. */
async function sdbColumnNow(plugin, { dbName, tableName, field }) {
  const db = await sdbGetOrNotice(plugin, dbName, { readable: true });
  const table = db ? db.tables.get(tableName) : null;
  const f = table ? table.fields.find((x) => x.name === field) : null;
  if (db && !f) new Notice('That column no longer exists');
  return f ? { db, table, field: f } : null;
}

/** Rename: changes the label only, so its name in the file, and every note that uses it, stay as they are. */
async function sdbRenameColumn(plugin, at) {
  const now = await sdbColumnNow(plugin, at);
  if (!now) return;
  new SdbNameModal(plugin.app, {
    title: 'Rename column',
    value: sdbColumnLabel(now.field),
    action: 'Rename',
    onSubmit: async (text) => {
      const label = text.trim();
      const res = await sdbSaveOrAsk(plugin, at.dbName, (d) => {
        const t = sdbOpTable(d, at.tableName);
        const problem = sdbLabelProblem(t, label, { name: at.field });
        if (problem) throw new Error(problem);
        sdbApplySchemaOps(d, [{ op: 'changeField', table: t.name, field: at.field, set: { label } }]);
      });
      return res.ok ? null : sdbPlainReason(res);
    },
  }).open();
}

/** Delete column: says what goes with it, then asks. */
async function sdbDeleteColumn(plugin, at, note) {
  const now = await sdbColumnNow(plugin, at);
  if (!now) return;
  const { db, table, field } = now;
  const label = sdbColumnLabel(field);
  const filled = (t) => t.rows.filter((r) => !sdbIsEmpty(r.values[field.name])).length;
  const n = filled(table);
  const lines = [n ? `${sdbPlural(n, 'row has', 'rows have')} something in it, and it will be gone for good.` : 'It is empty.'];
  if (note) lines.unshift(note);
  const queries = [...db.queries.values()].filter((q) => typeof q.sql === 'string'
    && (sdbQueryRefs(db, q.sql) || []).some((r) => r.kind === 'field' && r.table === table.name && r.field === field.name)).map((q) => q.name);
  if (queries.length) lines.push(`${queries.length === 1 ? 'A saved query uses it and' : 'Saved queries use it and'} will stop working: ${queries.join(', ')}.`);
  for (const ref of sdbOpRefsTo(db, table.name)) {
    if (ref.field.options.display === field.name) lines.push(`${sdbTableLabel(ref.table)} shows it in ${sdbColumnLabel(ref.field)}, which will show row numbers instead.`);
  }
  const notes = [...new Set((await sdbFindBlocksUsing(plugin.app, at.dbName, db, [{ table: table.name, field: field.name }])).map((x) => x.path.replace(/\.md$/, '')))];
  if (notes.length) lines.push(`${notes.length === 1 ? 'A note uses it and' : 'Notes use it and'} will show an error until you change ${notes.length === 1 ? 'it' : 'them'}: ${notes.join(', ')}.`);
  new SdbConfirmModal(plugin.app, `Delete ${label}?`, lines, 'Delete', async () => {
    let changed = false;
    const res = await sdbSaveOrAsk(plugin, at.dbName, (d) => {
      const t = sdbOpTable(d, at.tableName);
      changed = filled(t) !== n;
      if (changed) throw new Error(SDB_COLUMN_CHANGED);
      sdbApplySchemaOps(d, [{ op: 'removeField', table: t.name, field: field.name }]);
    });
    if (res.ok) return;
    if (changed) sdbDeleteColumn(plugin, at, `${SDB_COLUMN_CHANGED}.`);
    else new Notice(`${label} wasn't deleted: ${sdbPlainReason(res)}`);
  }).open();
}

/** Why a save failed, without the words that say it did. */
function sdbPlainReason(res) {
  return String(res.message).replace(/^The change wasn't saved: /, '');
}

/**
 * What ops would do to a column: { ok, misfits (values that won't fit it), broken (saved queries that stop working) },
 * or { ok: false, message }.
 */
function sdbColumnImpact(db, tableName, fieldName, ops) {
  const r = sdbAnalyseSchemaOps(db, ops);
  if (!r.ok) return { ok: false, message: r.items[0].message };
  const table = r.db.tables.get(tableName);
  const f = table.fields.find((x) => x.name === fieldName);
  const type = sdbFieldTypes[f.type];
  const misfits = table.rows.filter((row) => !sdbIsEmpty(row.values[fieldName]) && !type.check(row.values[fieldName], f, r.db).ok).length;
  const broken = [...db.queries.values()].filter((q) => typeof q.sql === 'string' && !sdbCheckQuery(db, q.sql) && sdbCheckQuery(r.db, q.sql)).map((q) => q.name);
  return { ok: true, misfits, broken };
}

/** What a column holds; with field null, a new column. opts: { dbName, tableName (null: make the table too), field, onDone(name)? }. */
class SdbColumnModal extends Modal {
  constructor(plugin, opts) {
    super(plugin.app);
    this.plugin = plugin;
    this.opts = opts;
    this.adding = opts.field === null;
    this.shownImpact = null;
    this.ready = Promise.resolve();
  }

  onOpen() {
    this.modalEl.addClass('sdb-modal');
    this.contentEl.addClass('sdb-form');
    this.ready = this.load();
  }

  onClose() {
    this.contentEl.empty();
  }

  async load() {
    const { dbName, tableName, field } = this.opts;
    const db = await sdbGetOrNotice(this.plugin, dbName, { readable: true });
    const table = db && tableName !== null ? db.tables.get(tableName) : null;
    const f = table && !this.adding ? table.fields.find((x) => x.name === field) : null;
    if (!db || (tableName !== null && !table) || (!this.adding && !f)) {
      if (db) new Notice('That column no longer exists');
      this.close();
      return;
    }
    this.table = table;
    this.field = f;
    this.titleEl.setText(this.adding ? 'Add a column' : `What ${sdbColumnLabel(f)} holds`);
    if (f && !SDB_SIMPLE_TYPES.some((t) => t.id === sdbSimpleType(f))) this.drawFixed(f);
    else this.build();
  }

  // A type the simple path doesn't offer: named, and changed elsewhere.
  drawFixed(f) {
    const el = this.contentEl;
    const more = sdbAdvanced(this.plugin) ? 'Change it in Edit schema, in the ⋯ menu.' : 'To change it, turn on Show advanced features in the settings, then use Edit schema.';
    el.createEl('p', { text: `${sdbTypeLabel(f)}. ${more}` });
    el.createDiv({ cls: 'modal-button-container' }).createEl('button', { text: 'Close' }).addEventListener('click', () => this.close());
  }

  line(label, make) {
    const box = this.contentEl.createDiv({ cls: 'sdb-field' });
    const id = sdbNextId('sdb-column');
    box.createEl('label', { text: label, attr: { for: id } });
    const input = make(box.createDiv({ cls: 'sdb-field-main' }));
    input.setAttr('id', id);
    return { box, input };
  }

  build() {
    const f = this.field;
    if (this.adding) {
      this.name = this.line('Name', (el) => el.createEl('input', { cls: 'sdb-input', type: 'text' })).input;
      this.name.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' || sdbComposing(e)) return;
        e.preventDefault();
        this.submit();
      });
    }
    this.type = this.line('What it holds', (el) => el.createEl('select', { cls: 'sdb-select dropdown' })).input;
    for (const t of SDB_SIMPLE_TYPES) this.type.createEl('option', { text: t.label, attr: { value: t.id } });
    this.type.value = f ? sdbSimpleType(f) : 'text';
    const tick = (label, on) => {
      const { box, input } = this.line(label, (el) => el.createEl('input', { cls: 'sdb-check', type: 'checkbox' }));
      input.checked = on;
      input.addEventListener('change', () => this.look());
      return { box, input };
    };
    this.multiline = tick('Several lines', !!f && (f.options || {}).multiline === true);
    this.decimals = tick('Decimal places', !!f && f.type === 'float');
    this.choices = this.line('Choices, one on each line', (el) => el.createEl('textarea', { cls: 'sdb-input sdb-multiline', attr: { rows: 5 } }));
    this.choices.input.value = (f ? (f.type === 'choice' ? f.options.options || [] : sdbDistinctValues(this.table, f)) : []).join('\n');
    this.type.addEventListener('change', () => this.look());
    this.choices.input.addEventListener('change', () => this.look());
    this.impactEl = this.contentEl.createDiv({ cls: 'sdb-column-impact' });
    this.errorEl = this.contentEl.createDiv({ cls: 'sdb-form-error', attr: { role: 'alert' } });
    const bar = this.contentEl.createDiv({ cls: 'modal-button-container' });
    bar.createEl('button', { text: 'Cancel' }).addEventListener('click', () => this.close());
    this.go = bar.createEl('button', { cls: 'mod-cta', text: this.adding ? 'Add' : 'Change' });
    this.go.addEventListener('click', () => this.submit());
    this.looking = this.look();
    (this.name || this.type).focus();
  }

  // What is chosen, for sdbSimpleTypeOps.
  choice() {
    const choices = [...new Set(this.choices.input.value.split('\n').map((s) => s.trim()).filter((s) => s !== ''))];
    return { type: this.type.value, multiline: this.multiline.input.checked, decimals: this.decimals.input.checked, choices };
  }

  // The operations for the choice on db. For a new column its name is worked out on db, so a name taken meanwhile isn't used twice.
  ops(db) {
    const choice = this.choice();
    if (!this.adding) {
      const t = sdbOpTable(db, this.opts.tableName);
      return { table: t.name, name: this.field.name, ops: sdbSimpleTypeOps(t, sdbOpField(t, this.field.name), choice) };
    }
    const label = this.name.value.trim();
    const ops = [];
    let table = this.opts.tableName;
    if (table === null) {
      table = sdbColumnName(this.opts.dbName, [...db.tables.keys()], 'table');
      ops.push({ op: 'addTable', table });
    }
    const t = db.tables.get(table) || { fields: [] };
    const problem = sdbLabelProblem(t, label, null);
    if (problem) throw new Error(problem);
    if (t.fields.length >= SDB_MAX_FIELDS) throw new Error(`A database can have ${SDB_MAX_FIELDS} columns, counting one hidden id`);
    const name = sdbColumnName(label, t.fields.length ? t.fields.map((x) => x.name) : ['id']);
    const field = { name, label, type: 'text', options: {} };
    const made = sdbSimpleTypeOps({ name: table, rows: [] }, field, choice)[0];
    if (made) Object.assign(field, { type: made.type || field.type, options: made.options || made.set.options });
    ops.push({ op: 'addField', table, field });
    return { table, name, ops };
  }

  // Show the options for the type chosen, and what changing to it would do.
  async look() {
    const { type, choices } = this.choice();
    const hide = (x, on) => x.box.toggleClass('sdb-hidden', on);
    hide(this.multiline, type !== 'text');
    hide(this.decimals, type !== 'number');
    hide(this.choices, type !== 'choice');
    this.errorEl.setText('');
    if (this.adding || (type === 'choice' && choices.length === 0)) {
      this.impactEl.setText('');
      return;
    }
    const got = await this.plugin.registry.get(this.opts.dbName);
    if (!got.ok) return;
    try {
      this.show(this.impact(got.db));
    } catch (e) {
      this.errorEl.setText(e.message);
    }
  }

  impact(db) {
    const { table, name, ops } = this.ops(db);
    return ops.length ? sdbColumnImpact(db, table, name, ops) : { ok: true, misfits: 0, broken: [] };
  }

  show(impact) {
    this.shownImpact = JSON.stringify(impact);
    const lines = [];
    if (!impact.ok) lines.push(impact.message);
    else {
      if (impact.misfits) {
        const what = this.type.value === 'choice' ? sdbPlural(impact.misfits, "value isn't one of the choices", "values aren't among the choices")
          : sdbPlural(impact.misfits, `value doesn't fit ${sdbTypeLabel({ type: this.type.value })}`, `values don't fit ${sdbTypeLabel({ type: this.type.value })}`);
        lines.push(`${what} and will be kept as ${impact.misfits === 1 ? 'it is' : 'they are'}, marked as wrong.`);
      }
      if (impact.broken.length) lines.push(`${impact.broken.length === 1 ? 'A saved query' : 'Saved queries'} will stop working: ${impact.broken.join(', ')}.`);
    }
    this.impactEl.empty();
    for (const text of lines) this.impactEl.createEl('p', { text });
    this.go.disabled = !impact.ok;
  }

  submit() {
    if (this.go.disabled) return this.saving;
    this.go.disabled = true;
    this.saving = this.save().catch((e) => this.errorEl.setText(e && e.message ? e.message : String(e))).finally(() => {
      this.go.disabled = false;
    });
    return this.saving;
  }

  async save() {
    this.errorEl.setText('');
    const { type, choices } = this.choice();
    if (type === 'choice' && choices.length === 0) {
      this.errorEl.setText('Give at least one choice');
      return;
    }
    let made = null;
    let seen = null;
    const res = await sdbSaveOrAsk(this.plugin, this.opts.dbName, (d) => {
      made = this.ops(d);
      if (!this.adding) {
        // What was shown has to be what happens: the values, or the choices typed, may have changed since.
        seen = this.impact(d);
        if (JSON.stringify(seen) !== this.shownImpact) throw new Error(SDB_COLUMN_CHANGED);
        seen = null;
      }
      sdbApplySchemaOps(d, made.ops);
    });
    if (res.ok) {
      this.close();
      if (this.opts.onDone) await this.opts.onDone(made.name);
      return;
    }
    if (seen) this.show(seen);
    this.errorEl.setText(seen ? 'Check what this does, then choose Change again' : sdbPlainReason(res));
  }
}

/** Ask for a name. opts: { title, value, action, onSubmit(text) → a message to show, or null to close }. */
class SdbNameModal extends Modal {
  constructor(app, opts) {
    super(app);
    this.opts = opts;
  }

  onOpen() {
    this.modalEl.addClass('sdb-modal');
    this.contentEl.addClass('sdb-form');
    this.titleEl.setText(this.opts.title);
    const field = this.contentEl.createDiv({ cls: 'sdb-field' });
    const id = sdbNextId('sdb-name');
    field.createEl('label', { text: 'Name', attr: { for: id } });
    const main = field.createDiv({ cls: 'sdb-field-main' });
    const input = main.createEl('input', { cls: 'sdb-input', type: 'text', attr: { id } });
    input.value = this.opts.value;
    const error = main.createDiv({ cls: 'sdb-field-error', attr: { role: 'alert' } });
    const bar = this.contentEl.createDiv({ cls: 'modal-button-container' });
    bar.createEl('button', { text: 'Cancel' }).addEventListener('click', () => this.close());
    const go = bar.createEl('button', { cls: 'mod-cta', text: this.opts.action });
    const submit = async () => {
      if (go.disabled) return;
      go.disabled = true;
      const message = await this.opts.onSubmit(input.value);
      go.disabled = false;
      if (message) error.setText(message);
      else this.close();
    };
    go.addEventListener('click', submit);
    input.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || sdbComposing(e)) return;
      e.preventDefault();
      submit();
    });
    input.focus();
    input.select();
  }

  onClose() {
    this.contentEl.empty();
  }
}
