// The grid (SPEC §14.3, DESIGN §8.6): every row of a table as cells to type in, with an empty last row for a new one.
// SdbGridModel holds what is shown and selected, SdbGridSaver saves; grid-edit.js has the open editor and
// this file draws and handles keys and taps. Drawing touches only the rows that changed, so the scroll position and the editor survive a save.

class SdbGrid extends Component {
  /** opts: { dbName, tableName, onHeading(field, event)?, onAddColumn(event)? }. Set onLeave for Escape on a cell. */
  constructor(plugin, el, opts) {
    super();
    this.plugin = plugin;
    this.el = el;
    this.opts = opts;
    this.dbName = opts.dbName;
    this.tableName = opts.tableName;
    this.model = new SdbGridModel(opts.tableName, { dateFormat: plugin.settings.dateFormat });
    this.saver = new SdbGridSaver(plugin, opts.dbName, this.model, () => this.settled());
    this.editor = null;
    this.stale = null;
    this.draftNote = null; // { field, message }: why the new row can't be saved yet
    this.failed = []; // new rows that couldn't be saved, waiting for the empty row: { typed, message }
    this.inForm = false; // the new row is open as a form
    this.drawn = new Map(); // key → { tr, cells: Map(field → { td, sign }) }
    this.onLeave = null;
  }

  onload() {
    this.register(this.plugin.registry.onChange((name) => {
      if (name === this.dbName) this.refresh();
    }));
  }

  onunload() {
    // Said once every save has finished, since one may fail with nobody left to see it in its cell.
    this.flush().then(() => {
      const why = this.unsaved();
      if (why) new Notice(`Not everything typed in ${sdbTableLabel(this.model.table)} was saved. ${why}`);
    });
  }

  /** Why something typed isn't saved, or null. */
  unsaved() {
    return this.model.unsaved() || (this.draftNote && this.draftNote.message) || (this.failed.length ? this.failed[0].message : null);
  }

  /** The database's file was renamed: everything from now on goes to it under its new name. */
  rename(dbName) {
    this.dbName = dbName;
    this.saver.dbName = dbName;
  }

  /** Draw the database as it is now in the registry. Resolves when drawn. */
  async refresh() {
    const got = await this.plugin.registry.get(this.dbName);
    if (got.ok && got.db.tables.has(this.tableName)) this.draw(got.db);
  }

  /** Draw db. While a cell is being edited it waits until the editor closes. */
  draw(db) {
    if (this.editor) {
      this.stale = db;
      return;
    }
    this.stale = null;
    const { lost } = this.model.load(db);
    if (lost.length) new Notice("Something typed here wasn't saved: its row or column was deleted");
    this.render();
  }

  // A save finished: show what it did. The registry's own change event usually has already.
  settled() {
    if (this.editor || !this.table) return;
    this.render();
  }

  // ---- Drawing

  render() {
    const m = this.model;
    const had = this.hasFocus();
    const columns = JSON.stringify([m.canAdd, m.db.status, m.columns.map((f) => [f.name, f.type, sdbColumnLabel(f), f.required === true])]);
    if (columns !== this.columnSign) {
      this.columnSign = columns;
      this.build();
    }
    this.markSort();
    const keep = new Set(m.allRows());
    for (const [pk, r] of [...this.drawn]) {
      if (keep.has(pk)) continue;
      r.tr.remove();
      this.drawn.delete(pk);
    }
    let i = 0;
    for (const pk of keep) {
      const tr = this.renderRow(pk);
      if (this.body.childNodes[i] !== tr) this.body.insertBefore(tr, this.body.childNodes[i] || null);
      i++;
    }
    this.foot.empty();
    if (m.search !== '' && m.rows.length === 0) this.foot.createDiv({ cls: 'sdb-grid-none sdb-muted', text: 'No rows match the search' });
    if (m.full) this.foot.createDiv({ cls: 'sdb-grid-limit sdb-muted', text: `${sdbTableLabel(m.table)} has ${SDB_MAX_ROWS} rows, the limit` });
    this.markSelected();
    if (had) this.focusCell();
  }

  // The table and its headings; the rows are added by render.
  build() {
    const m = this.model;
    this.el.empty();
    this.drawn.clear();
    this.canEdit = m.db.status === 'ok';
    const wrap = this.el.createDiv({ cls: 'sdb-grid-wrap' });
    this.table = wrap.createEl('table', { cls: 'sdb-grid', attr: { role: 'grid', 'aria-label': sdbTableLabel(m.table) } });
    const tr = this.table.createEl('thead').createEl('tr', { attr: { role: 'row' } });
    this.headings = new Map();
    m.columns.forEach((f, i) => {
      const th = tr.createEl('th', { attr: { role: 'columnheader', scope: 'col' } });
      const b = th.createEl('button', { cls: 'sdb-grid-heading', attr: { tabindex: i === 0 ? '0' : '-1' } });
      const open = (e) => this.opts.onHeading && this.opts.onHeading(f.name, e);
      b.addEventListener('click', open);
      b.addEventListener('keydown', (e) => this.onHeadingKey(e, f.name));
      this.headings.set(f.name, { th, b });
    });
    const end = tr.createEl('th', { cls: 'sdb-grid-end' });
    if (this.canEdit && this.opts.onAddColumn) {
      const full = m.table.fields.length >= SDB_MAX_FIELDS;
      const add = end.createEl('button', { cls: 'sdb-grid-add', text: '+', attr: { 'aria-label': 'Add a column', title: full ? `A database can have ${SDB_MAX_FIELDS} columns, counting one hidden id` : 'Add a column' } });
      add.disabled = full;
      add.addEventListener('click', (e) => this.opts.onAddColumn(e));
      if (full) end.createDiv({ cls: 'sdb-grid-limit sdb-muted', text: `${SDB_MAX_FIELDS} columns, the limit, counting one hidden id` });
    }
    this.body = this.table.createEl('tbody');
    this.body.addEventListener('focusout', () => this.onFocusOut());
    this.body.addEventListener('mousedown', (e) => this.onPress(e));
    this.foot = this.el.createDiv({ cls: 'sdb-grid-foot' });
  }

  markSort() {
    const s = this.model.sort;
    for (const [field, { th, b }] of this.headings) {
      const on = s && s.field === field;
      b.setText(this.model.info.get(field).label + (on ? (s.desc ? ' ▼' : ' ▲') : ''));
      th.setAttr('aria-sort', on ? (s.desc ? 'descending' : 'ascending') : null);
    }
  }

  renderRow(pk) {
    let r = this.drawn.get(pk);
    if (!r) {
      const draft = pk === SDB_DRAFT;
      const tr = this.el.ownerDocument.createElement('tr');
      tr.setAttr('role', 'row');
      tr.addClass(draft ? 'sdb-grid-new' : 'sdb-grid-row');
      r = { tr, cells: new Map() };
      for (const f of this.model.columns) {
        const td = tr.createEl('td', { attr: { role: 'gridcell', tabindex: '-1' } });
        td.addEventListener('click', (e) => this.onClick(e, pk, f.name));
        td.addEventListener('keydown', (e) => this.onKey(e, pk, f.name));
        r.cells.set(f.name, { td, sign: null });
      }
      r.end = tr.createEl('td', { cls: 'sdb-grid-end' });
      if (this.canEdit && !draft) {
        const b = r.end.createEl('button', { cls: 'sdb-grid-menu', text: '⋯', attr: { 'aria-label': 'Row menu', tabindex: '-1' } });
        b.addEventListener('click', (e) => this.openMenu(e, pk));
        tr.addEventListener('contextmenu', (e) => {
          if (this.editor) return;
          e.preventDefault();
          this.openMenu(e, pk);
        });
      }
      this.drawn.set(pk, r);
    }
    for (const f of this.model.columns) this.renderCell(pk, f.name);
    if (pk === SDB_DRAFT) this.renderClear(r);
    return r.tr;
  }

  // The button that empties a new row someone has started, for changing their mind.
  renderClear(r) {
    const started = this.model.draftReady().state !== 'empty';
    if (started === !!r.end.childNodes.length) return;
    r.end.empty();
    if (!started) return;
    r.end.createEl('button', { cls: 'sdb-grid-menu', text: '×', attr: { 'aria-label': 'Clear the new row', title: 'Clear the new row', tabindex: '-1' } })
      .addEventListener('click', () => {
        this.closeEditor();
        this.draftNote = null;
        this.model.clearDraft();
        this.nextFailed();
        this.render();
      });
  }

  // One cell, when what it shows has changed.
  renderCell(pk, field) {
    const m = this.model;
    const cell = this.drawn.get(pk).cells.get(field);
    const info = m.info.get(field);
    const waiting = m.pendingAt(pk, field);
    const note = pk === SDB_DRAFT && this.draftNote && this.draftNote.field === field ? this.draftNote.message : null;
    const message = waiting ? waiting.message : note;
    const value = waiting ? waiting.raw : m.valueAt(pk, field);
    const hint = pk === SDB_DRAFT && field === m.columns[0].name && m.draftReady().state === 'empty';
    const shown = sdbCellText(info, value, m.dateFormat);
    const sign = JSON.stringify([value, shown, message, hint]);
    if (sign === cell.sign) return;
    cell.sign = sign;
    const { td } = cell;
    td.empty();
    td.setAttr('aria-invalid', message ? 'true' : null);
    td.setAttr('aria-describedby', null);
    if (waiting) td.createSpan({ cls: 'sdb-bad', text: Array.isArray(value) ? value.join(', ') : sdbAsText(value) });
    else if (info.kind === 'bool' && (value === null || typeof value === 'boolean')) {
      const box = td.createEl('input', { cls: 'sdb-check', type: 'checkbox', attr: { tabindex: '-1', 'aria-label': info.label } });
      box.checked = value === true;
      box.disabled = !this.canEdit;
    } else {
      sdbRenderCell(td, info, value, { app: this.plugin.app, sourcePath: '', settings: this.plugin.settings, imageSize: 'small' });
      for (const a of td.querySelectorAll('a')) a.setAttr('tabindex', '-1');
    }
    if (hint) td.createSpan({ cls: 'sdb-grid-hint sdb-muted', text: 'New row' });
    if (message) this.showError(td, message);
  }

  showError(td, message) {
    const old = td.querySelector('.sdb-cell-error');
    if (old) old.remove();
    const id = sdbNextId('sdb-grid-error');
    td.createDiv({ cls: 'sdb-cell-error', text: message, attr: { id, role: 'alert' } });
    td.setAttr('aria-invalid', 'true');
    td.setAttr('aria-describedby', id);
  }

  // ---- Selection and focus

  tdOf(cell) {
    const r = cell ? this.drawn.get(cell.pk) : null;
    return r && r.cells.has(cell.field) ? r.cells.get(cell.field).td : null;
  }

  hasFocus() {
    return !!this.body && sdbInside(this.body, this.el.ownerDocument.activeElement);
  }

  markSelected() {
    const td = this.tdOf(this.model.cell);
    if (this.selectedTd && this.selectedTd !== td) {
      this.selectedTd.setAttr('tabindex', '-1');
      this.selectedTd.removeClass('is-selected');
    }
    this.selectedTd = td;
    if (!td) return;
    td.setAttr('tabindex', '0');
    td.addClass('is-selected');
  }

  focusCell() {
    const td = this.tdOf(this.model.cell);
    if (td) td.focus();
  }

  select(pk, field) {
    this.model.select(pk, field);
    this.markSelected();
  }

  /** Select the first row's cell in a column and go there. */
  selectColumn(field) {
    const pk = this.model.allRows()[0];
    if (pk === undefined || !this.model.info.has(field)) return;
    this.select(pk, field);
    this.focusCell();
  }

  /** Go to the selected cell, from the search box for instance. */
  focus() {
    this.focusCell();
  }

  setSearch(text) {
    this.commit(false);
    this.model.setSearch(text);
    this.render();
  }

  setSort(field, desc) {
    this.commit(false);
    this.model.setSort(field, desc);
    this.render();
  }

  clearSort() {
    this.commit(false);
    this.model.clearSort();
    this.render();
  }

  // ---- Keys and taps

  onHeadingKey(e, field) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    const names = [...this.headings.keys()];
    if (step) {
      const to = names[names.indexOf(field) + step];
      if (to === undefined) return;
      e.preventDefault();
      this.focusHeading(to);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      this.selectColumn(field);
    }
  }

  focusHeading(field) {
    for (const [name, { b }] of this.headings) b.setAttr('tabindex', name === field ? '0' : '-1');
    this.headings.get(field).b.focus();
  }

  onClick(e, pk, field) {
    const ed = this.editor;
    if (ed && ed.pk === pk && ed.field === field) return;
    this.commit(false);
    if (!this.tdOf({ pk, field })) return; // what was being edited elsewhere took this row away
    this.goTo(pk, field);
    if (!this.canEdit) return;
    if (this.kindOf(field) === 'bool') this.toggle(pk, field);
    else this.edit(pk, field);
  }

  kindOf(field) {
    const { type } = this.model.info.get(field).field;
    return type === 'boolean' ? 'bool' : type === 'image' ? 'image' : 'cell';
  }

  onKey(e, pk, field) {
    // AltGr and Option type letters such as ł; any other key with Alt is someone else's.
    const letter = e.altKey && e.key.length === 1 && e.key !== ' ';
    if (sdbComposing(e) || (e.altKey && !letter)) return;
    if (this.editor) {
      // The focus can land on the cell around the typing box: the keys still belong to the editor.
      if (e.target === this.editor.td) this.editor.control.focus();
      if (e.target === this.editor.td && e.key === 'Escape') {
        e.preventDefault();
        this.editor.control.fire('cancel');
        return;
      }
      if (e.target === this.editor.td && e.key === 'Enter') {
        e.preventDefault();
        this.editor.control.fire('submit');
        return;
      }
      if (e.key !== 'Tab') return; // the control's own keys; it reports Enter and Escape itself
      e.preventDefault();
      if (this.commit(true)) this.go(e.shiftKey ? 'previous' : 'next');
      return;
    }
    // A key that has just closed the editor (Enter, Escape) still passes through its cell; it isn't for the grid too.
    if (e.target !== this.tdOf({ pk, field })) return;
    const { key } = e;
    const arrow = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }[key];
    if (key === 'Tab') {
      if (this.go(e.shiftKey ? 'previous' : 'next')) e.preventDefault();
    } else if ((e.ctrlKey && !letter) || e.metaKey) {
      // Obsidian's shortcuts, and the system's.
    } else if (arrow) {
      e.preventDefault();
      if (arrow === 'up' && pk === this.model.allRows()[0]) this.focusHeading(field);
      else this.go(arrow);
    } else if (key === 'Escape') {
      e.preventDefault();
      if (this.onLeave) this.onLeave();
    } else if (!this.canEdit) {
      // Nothing to type in.
    } else if (key === ' ' || key === 'Enter') {
      e.preventDefault();
      if (this.kindOf(field) === 'bool') this.toggle(pk, field);
      else if (key === 'Enter') this.edit(pk, field);
    } else if (key.length === 1 && this.kindOf(field) !== 'bool') {
      this.edit(pk, field, key, e);
    }
  }

  /** Move the selection; false when that leaves the grid. */
  go(move) {
    const from = this.model.cell;
    const wrapped = move === 'next' && from && from.pk === SDB_DRAFT && from.field === this.model.columns[this.model.columns.length - 1].name;
    if (wrapped) this.leaveDraft();
    const to = this.model.move(move);
    if (!to) {
      this.leaveDraft();
      return false;
    }
    if (from.pk === SDB_DRAFT && to.pk !== SDB_DRAFT) this.leaveDraft();
    // A new row that can't be saved yet, with Tab at its end: go to the cell that needs filling in.
    if (wrapped && this.draftNote) this.model.select(SDB_DRAFT, this.draftNote.field);
    this.markSelected();
    this.focusCell();
    return true;
  }

  goTo(pk, field) {
    const from = this.model.cell;
    this.select(pk, field);
    if (from && from.pk === SDB_DRAFT && pk !== SDB_DRAFT) this.leaveDraft();
    this.focusCell();
  }

  openMenu(e, pk) {
    this.commit(false);
    const row = this.model.byKey.get(pk);
    if (!row) return;
    this.goTo(pk, this.model.cell.field);
    const menu = new Menu();
    menu.addItem((i) => i.setTitle('Open as form').setIcon('pencil').onClick(() => this.plugin.openRowForm(this.dbName, this.tableName, pk)));
    menu.addItem((i) => i.setTitle('Delete row').setIcon('trash').setWarning(true).onClick(async () => {
      await this.saver.idle();
      await this.plugin.deleteRow(this.dbName, this.tableName, pk);
    }));
    menu.showAtMouseEvent(e);
  }
}
