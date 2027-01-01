// Editing in the grid (SPEC §14.3, DESIGN §8.6): the open cell editor, the new row, and what Enter, Tab and leaving do.
// The rest of SdbGrid is in grid.js.

Object.assign(SdbGrid.prototype, {
  toggle(pk, field) {
    this.accept(pk, field, this.model.valueAt(pk, field) !== true);
    this.renderRow(pk);
  },

  // Check a value, and save it if it is right. Returns the model's answer.
  accept(pk, field, raw) {
    const expected = pk === SDB_DRAFT ? [] : [this.model.storedAt(pk, field), this.model.valueAt(pk, field)];
    const r = this.model.edit(pk, field, raw);
    if (pk === SDB_DRAFT) this.draftNote = null;
    else if (r.ok) this.saver.cell(pk, field, r.value, expected);
    return r;
  },

  /** Open a cell's editor. With a typed character, it starts with that instead of the value. */
  edit(pk, field, typed, e) {
    if (this.kindOf(field) === 'image') {
      if (e) e.preventDefault();
      this.openForm(pk);
      return;
    }
    const m = this.model;
    const { td } = this.drawn.get(pk).cells.get(field);
    const waiting = m.pendingAt(pk, field);
    const info = m.info.get(field);
    td.empty();
    td.addClass('is-editing');
    const control = sdbCreateControl(td, info.field, waiting ? waiting.raw : m.valueAt(pk, field), { db: m.db, app: this.plugin.app, settings: this.plugin.settings, inline: true });
    const ed = { pk, field, td, control, waiting: !!waiting, start: JSON.stringify(control.getValue()) };
    this.editor = ed;
    if (waiting) this.showError(td, waiting.message);
    control.onSubmit(() => {
      if (this.editor === ed && this.commit(true)) this.afterEnter(pk);
    });
    control.onCancel(() => {
      if (this.editor !== ed) return;
      if (m.pendingAt(pk, field)) m.discard(pk, field); // a value on its way to the file goes on
      this.finishEditing();
      this.focusCell();
    });
    for (const input of ['input', 'select', 'textarea'].flatMap((t) => [...control.el.querySelectorAll(t)])) {
      if (!input.getAttr('aria-label')) input.setAttr('aria-label', info.label);
    }
    control.focus();
    if (typed !== undefined && control.typeOver) {
      e.preventDefault();
      control.typeOver(typed);
    }
  },

  // Focus has left a cell. Checked a moment later, so moving inside the editor (a date picker) or to the next cell
  // doesn't count as leaving.
  onFocusOut() {
    setTimeout(() => {
      const ed = this.editor;
      if (ed && !sdbInside(ed.td, ed.td.ownerDocument.activeElement)) this.commit(false);
      if (this.loaded && !this.editor && !this.hasFocus()) this.leaveDraft();
    }, 150);
  },

  // A press on a suggestion, a tag's × or the cell around the editor leaves the typing box focused; a click still counts.
  onPress(e) {
    const ed = this.editor;
    if (ed && sdbInside(ed.td, e.target) && !['INPUT', 'SELECT', 'OPTION', 'TEXTAREA'].includes(String(e.target.tagName).toUpperCase())) e.preventDefault();
  },

  // Enter saves and moves down; in the new row it finishes that row and starts another.
  afterEnter(pk) {
    if (pk !== SDB_DRAFT) {
      this.go('down');
      return;
    }
    this.leaveDraft();
    this.select(SDB_DRAFT, this.draftNote ? this.draftNote.field : this.model.columns[0].name);
    this.focusCell();
  },

  openForm(pk) {
    if (pk !== SDB_DRAFT) {
      this.plugin.openRowForm(this.dbName, this.tableName, pk);
      return;
    }
    // Until the form closes, the row is the form's: leaving the grid for it doesn't save the row too.
    this.inForm = true;
    const values = this.model.draftTyped();
    this.plugin.openRowForm(this.dbName, this.tableName, null, {
      values,
      onSaved: () => {
        this.draftNote = null;
        this.model.clearDraft();
        this.nextFailed();
        this.render();
      },
      onClosed: () => {
        this.inForm = false;
      },
    });
  },

  /**
   * Finish the open editor: an accepted value is saved and shown. A refused one keeps the editor open with the reason
   * when stay is true (Enter, Tab), and otherwise waits in its cell, marked. True when the editor has closed.
   */
  commit(stay) {
    const ed = this.editor;
    if (!ed) return true;
    const { pk, field, control } = ed;
    control.finish();
    const problem = control.problem();
    const raw = control.getValue();
    let message = null;
    if (problem) {
      this.model.refuse(pk, field, raw, problem);
      message = this.model.pendingAt(pk, field).message;
    } else if (ed.waiting || JSON.stringify(raw) !== ed.start) {
      const r = this.accept(pk, field, raw);
      if (!r.ok) message = r.message;
    }
    if (message && stay) {
      ed.waiting = true;
      this.showError(ed.td, message);
      return false;
    }
    this.finishEditing();
    return true;
  },

  // Put the cell back in place of its editor, without checking what was typed.
  closeEditor() {
    const ed = this.editor;
    if (!ed) return;
    this.editor = null;
    ed.control.dispose();
    ed.td.empty();
    ed.td.removeClass('is-editing');
    const r = this.drawn.get(ed.pk);
    if (r && r.cells.has(ed.field)) r.cells.get(ed.field).sign = null;
  },

  // Close the editor and draw: the row, or everything when the database changed while it was open.
  finishEditing() {
    const { pk } = this.editor;
    const had = this.hasFocus();
    this.closeEditor();
    if (pk === SDB_DRAFT) this.nextFailed();
    if (this.stale) this.draw(this.stale);
    else this.renderRow(pk);
    if (had) this.focusCell();
  },

  /** Save the new row if it is ready. If a cell is missing or wrong, the row stays and that cell says so. */
  leaveDraft() {
    if (this.inForm) return 'form';
    const ready = this.model.draftReady();
    this.draftNote = null;
    if (ready.state === 'blocked') this.draftNote = { field: ready.field, message: ready.message };
    if (ready.state === 'ready') {
      const typed = this.model.draftValues();
      this.model.clearDraft();
      this.saver.row(ready.values, (message) => this.rowFailed(typed, message));
    }
    this.nextFailed();
    if (this.drawn.has(SDB_DRAFT)) this.renderRow(SDB_DRAFT);
    return ready.state;
  },

  // A new row that couldn't be saved goes back into the empty row. When another has been started there, or is being
  // typed, it waits for that one to finish, so the two never mix.
  rowFailed(typed, message) {
    this.failed.push({ typed, message });
    if (!this.nextFailed() && this.loaded) new Notice(`The new row wasn't saved: ${message}. It comes back after this one`);
  },

  nextFailed() {
    const busy = this.editor && this.editor.pk === SDB_DRAFT;
    if (this.failed.length === 0 || busy || !this.model.canAdd || this.model.draftReady().state !== 'empty') return false;
    const { typed, message } = this.failed.shift();
    for (const [field, value] of Object.entries(typed)) this.model.draft.set(field, value);
    this.draftNote = { field: this.model.columns[0].name, message: `${message}. This row isn't saved yet.` };
    return true;
  },

  /** Finish what is being typed, save a new row that is ready, and wait for every save. */
  flush() {
    if (!this.model.db) return Promise.resolve();
    this.commit(false);
    this.leaveDraft();
    return this.saver.idle();
  },
});
