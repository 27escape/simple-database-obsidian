// Insert into note (SPEC §14.5): choose a database, how to show it, which rows and in what order, see the result, and
// put an sdb block in a note: the one being edited, else the one last edited, else the clipboard.

const SDB_PREVIEW_ROWS = 5;

/** Remember the last note worked in, so a database's own tab can insert into it. */
function sdbFollowNotes(plugin) {
  const { workspace } = plugin.app;
  const see = (view) => {
    if (view instanceof MarkdownView) plugin.lastNote = view;
  };
  see(workspace.getActiveViewOfType(MarkdownView));
  plugin.registerEvent(workspace.on('active-leaf-change', (leaf) => see(leaf && leaf.view)));
}

/** The note last worked in, if it is still open for editing; else null. */
function sdbLastNote(plugin) {
  const view = plugin.lastNote;
  if (!view || !view.file || !plugin.app.workspace.getLeavesOfType('markdown').some((l) => l.view === view)) return null;
  return view.getMode() === 'source' ? view : null; // in reading view nobody can see where the cursor is
}

/**
 * Insert a block into a note nobody is looking at: after the line the cursor is on, replacing nothing that is selected,
 * and never inside the note's properties or another block.
 */
function sdbInsertAfterLine(editor, text) {
  const count = editor.lineCount();
  let { line } = editor.getCursor('to');
  let fence = null;
  for (let i = 0; i < count; i++) {
    const s = editor.getLine(i);
    if (i === 0 && /^---\s*$/.test(s)) fence = '---';
    else if (fence === '---') {
      if (/^(---|\.\.\.)\s*$/.test(s)) fence = null;
    } else {
      const m = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(s);
      if (m && !fence) fence = m[1];
      else if (m && m[1][0] === fence[0] && m[1].length >= fence.length && m[2].trim() === '') fence = null;
    }
    if (i < line) continue;
    if (fence === null) {
      line = i;
      break;
    }
    line = i;
  }
  const at = editor.getLine(line);
  const put = at === '' ? text : `\n${line === count - 1 ? text : text.replace(/\n$/, '')}`;
  editor.replaceRange(put, { line, ch: at.length });
  editor.setCursor({ line: Math.min(line + put.split('\n').length - 1, editor.lineCount() - 1), ch: 0 });
}

/** Put a block in the editor given, else the last note, else on the clipboard. False when it could go nowhere. */
async function sdbPlaceBlock(plugin, editor, text) {
  if (editor) {
    sdbInsertQueryBlock(editor, text);
    return true;
  }
  const note = sdbLastNote(plugin);
  if (note) {
    sdbInsertAfterLine(note.editor, text);
    new Notice(`Inserted into ${note.file.basename}`);
    return true;
  }
  try {
    await navigator.clipboard.writeText(text);
  } catch (e) {
    return false;
  }
  new Notice('Copied. Paste it into a note');
  return true;
}

/** opts: { dbName, tableName } when they are known, view ('table', 'list' or 'cards'), editor (from the command). */
class SdbInsertModal extends Modal {
  constructor(plugin, opts = {}) {
    super(plugin.app);
    this.plugin = plugin;
    this.opts = opts;
    this.ready = Promise.resolve();
  }

  onOpen() {
    this.modalEl.addClass('sdb-modal');
    this.contentEl.addClass('sdb-form');
    this.titleEl.setText('Insert into note');
    const names = [...this.plugin.registry.names.keys()].sort();
    if (!this.opts.dbName && names.length === 0) {
      this.contentEl.createEl('p', { text: 'There are no databases yet. Use New database to make one.' });
      return;
    }
    if (!this.opts.dbName) {
      this.database = this.select(this.contentEl, 'Database', names.map((n) => [n, n]));
      this.database.addEventListener('change', () => this.chooseDatabase(this.database.value));
    }
    this.rest = this.contentEl.createDiv();
    this.ready = this.chooseDatabase(this.opts.dbName || names[0]);
  }

  onClose() {
    this.closed = true;
    this.dropValue();
    this.contentEl.empty();
  }

  line(parent, label, id = null) {
    const box = parent.createDiv({ cls: 'sdb-field' });
    box.createEl('label', { text: label, attr: id ? { for: id } : {} });
    return box.createDiv({ cls: 'sdb-field-main' });
  }

  select(parent, label, options) {
    const id = sdbNextId('sdb-insert');
    const s = this.line(parent, label, id).createEl('select', { cls: 'sdb-select dropdown', attr: { id } });
    this.fill(s, options);
    return s;
  }

  fill(select, options) {
    select.empty();
    for (const [value, text] of options) select.createEl('option', { text, attr: { value } });
    select.value = options.length ? options[0][0] : '';
  }

  async chooseDatabase(name) {
    this.asked = name;
    const got = await this.plugin.registry.get(name);
    if (this.closed || this.asked !== name) return;
    this.dropValue();
    this.rest.empty();
    const parse = got.ok ? got.db.problems.find((p) => p.kind === 'parse') : null;
    if (!got.ok || parse || got.db.tables.size === 0) {
      const message = !got.ok ? got.message : parse ? `${name}.sdb can't be read: ${sdbProblemText(parse)}` : `${name} has no columns yet`;
      this.rest.createDiv({ cls: 'sdb-error', text: message });
      return;
    }
    this.dbName = name;
    this.db = got.db;
    this.build();
  }

  build() {
    const { db, rest, opts } = this;
    const tables = [...db.tables.values()];
    const wanted = opts.tableName || db.defaultTable;
    this.table = db.tables.get(wanted) || tables[0];
    if (tables.length > 1) {
      const choose = this.select(rest, 'Table', tables.map((t) => [t.name, sdbTableLabel(t)]));
      choose.value = this.table.name;
      choose.addEventListener('change', () => {
        this.table = db.tables.get(choose.value);
        this.fillColumns();
      });
    }
    this.view = this.select(rest, 'Show as', [['table', 'Table'], ['list', 'List'], ['cards', 'Cards']]);
    this.view.value = opts.view || 'table';
    this.view.addEventListener('change', () => this.look());
    this.column = this.select(rest, 'Only some rows', []);
    this.column.addEventListener('change', () => this.chooseColumn());
    this.filterEl = rest.createDiv({ cls: 'sdb-insert-filter' });
    this.orderBy = this.select(rest, 'In order of', []);
    this.orderBy.addEventListener('change', () => this.look());
    const id = sdbNextId('sdb-insert');
    this.desc = this.line(rest, 'Highest or latest first', id).createEl('input', { cls: 'sdb-check', type: 'checkbox', attr: { id } });
    this.desc.addEventListener('change', () => this.look());
    this.countEl = rest.createDiv({ cls: 'sdb-insert-count', attr: { role: 'status' } });
    this.previewEl = rest.createDiv({ cls: 'sdb-insert-preview' });
    this.errorEl = rest.createDiv({ cls: 'sdb-form-error', attr: { role: 'alert' } });
    const bar = rest.createDiv({ cls: 'modal-button-container' });
    bar.createEl('button', { text: 'Cancel' }).addEventListener('click', () => this.close());
    this.go = bar.createEl('button', { cls: 'mod-cta', text: 'Insert' });
    this.go.addEventListener('click', () => this.submit());
    this.fillColumns();
  }

  field(select) {
    return this.table.fields.find((f) => f.name === select.value) || null;
  }

  fillColumns() {
    const names = (fields) => fields.map((f) => [f.name, sdbColumnLabel(f)]);
    this.fill(this.column, [['', 'All rows'], ...names(this.table.fields.filter((f) => sdbFilterChoices(f).length > 0))]);
    this.fill(this.orderBy, [['', 'As in the database'], ...names(this.table.fields.filter(sdbCanOrderBy))]);
    this.chooseColumn();
  }

  dropValue() {
    if (this.value && this.value.dispose) this.value.dispose();
    this.value = null;
  }

  chooseColumn() {
    this.dropValue();
    this.filterEl.empty();
    this.op = null;
    const f = this.field(this.column);
    if (f) {
      const choices = sdbFilterChoices(f);
      this.op = this.filterEl.createEl('select', { cls: 'sdb-select dropdown sdb-insert-op', attr: { 'aria-label': 'Comparison' } });
      this.fill(this.op, choices.map((c) => [c.id, c.label]));
      this.op.addEventListener('change', () => this.look());
      if (choices[0].needsValue) this.value = this.valueControl(f);
    }
    this.look();
  }

  // What to compare with: a list of what the column has for a list, its own control for a number or date, else text.
  valueControl(f) {
    const type = sdbSimpleType(f);
    if (type === 'number' || type === 'date') {
      const c = sdbCreateControl(this.filterEl, { ...f, options: {} }, null, { db: this.db, app: this.app, settings: this.plugin.settings });
      c.onChange(() => this.look());
      return { get: c.getValue, problem: c.problem, dispose: c.dispose };
    }
    if (type === 'choice' || type === 'tags') {
      const s = this.filterEl.createEl('select', { cls: 'sdb-select dropdown', attr: { 'aria-label': 'Value' } });
      const all = new Set([...((f.options || {}).options || []), ...sdbDistinctValues(this.table, f)]);
      this.fill(s, [['', 'Choose one'], ...[...all].map((v) => [v, v])]);
      s.addEventListener('change', () => this.look());
      return { get: () => s.value };
    }
    const input = this.filterEl.createEl('input', { cls: 'sdb-input', type: 'text', attr: { 'aria-label': 'Value' } });
    input.addEventListener('input', () => this.look());
    return { get: () => input.value };
  }

  /** What is chosen, or null while the filter still needs a value. Throws an Error to show when the value can't be used. */
  choice() {
    const f = this.field(this.column);
    let filter = null;
    if (f) {
      filter = { field: f, op: this.op.value, value: null };
      if (this.value) {
        const problem = this.value.problem ? this.value.problem() : null;
        if (problem) throw new Error(problem);
        filter.value = this.value.get();
        if (sdbIsEmpty(filter.value) || String(filter.value).trim() === '') return null;
      }
    }
    const by = this.field(this.orderBy);
    return { dbName: this.dbName, tableName: this.table.name, view: this.view.value, filter, order: by ? { field: by, desc: this.desc.checked } : null };
  }

  // Show the first rows of what would be inserted, and whether it can be.
  look() {
    this.desc.disabled = this.orderBy.value === '';
    this.errorEl.setText('');
    this.countEl.setText('');
    this.previewEl.empty();
    this.text = null;
    try {
      const choice = this.choice();
      if (choice) {
        this.preview(choice);
        this.text = sdbBuildInsertBlock(choice);
      } else this.countEl.setText('Choose a value to compare with');
    } catch (e) {
      this.errorEl.setText(e.message);
    }
    this.go.disabled = this.text === null;
  }

  preview(choice) {
    const run = sdbRunQuery(this.db, sdbInsertSql(choice.tableName, choice.filter, choice.order), {});
    if (!run.ok) throw new Error(run.message);
    const n = run.result.rows.length;
    this.countEl.setText(n === 0 ? 'No rows match' : sdbCountWord(n, 'row'));
    if (n === 0) return;
    const rs = { ...run.result, rows: run.result.rows.slice(0, SDB_PREVIEW_ROWS) };
    const { settings } = this.plugin;
    const info = sdbColumnInfo(this.db, rs, settings.dateFormat);
    const shaped = sdbShapeView(rs, info, {}, { view: choice.view, page: 1 }, { rowsPerPage: SDB_PREVIEW_ROWS, cardFallbackColumns: 0, isPhone: false });
    const env = { app: this.app, sourcePath: '', settings, imageSize: shaped.imageSize, edit: null, onPage: () => {} };
    if (choice.view === 'list') sdbRenderList(this.previewEl, rs, info, shaped, env);
    else if (choice.view === 'cards') sdbRenderCards(this.previewEl, rs, info, shaped, env);
    else sdbRenderTable(this.previewEl, rs, info, shaped, env, () => {});
  }

  async submit() {
    const { text } = this;
    if (!text) return;
    if (await sdbPlaceBlock(this.plugin, this.opts.editor, text)) this.close();
    else this.showText(text);
  }

  // The clipboard was refused: the block in a box, selected, to copy by hand.
  showText(text) {
    this.dropValue();
    this.contentEl.empty();
    this.contentEl.createEl('p', { text: "This couldn't be copied for you. Copy it, then paste it into a note." });
    const box = this.contentEl.createEl('textarea', { cls: 'sdb-input sdb-insert-text', attr: { rows: 7, readonly: 'true', 'aria-label': 'The block' } });
    box.value = text;
    this.contentEl.createDiv({ cls: 'modal-button-container' }).createEl('button', { text: 'Close' }).addEventListener('click', () => this.close());
    box.focus();
    box.select();
  }
}
