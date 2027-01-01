// Editing from views (SPEC §8 "Editing in the view", §9; DESIGN §8.4): the EditContext a block gives its views, the
// row menu, and the inline cell editor. Only FROM-table columns edit in place; saves go through sdbSaveOrAsk.

/** What a view may do. canEdit is false for a read-only database or a block with editable: false. */
function sdbEditContext(plugin, dbName, db, mainTable, settings) {
  return {
    canEdit: db.status === 'ok' && settings.editable !== false,
    dbName,
    db,
    table: mainTable,
    plugin,
    openRow: (tableName, pk) => plugin.openRowForm(dbName, tableName, pk),
    deleteRow: (tableName, pk) => plugin.openDelete(dbName, tableName, pk),
    addRow: () => plugin.openRowForm(dbName, mainTable, null),
    // Check the one field against the row as it is now, and again inside the save against the latest data.
    // Returns { ok: true, value } or { ok: false, message }.
    async saveCell(pk, field, raw) {
      const got = await plugin.registry.get(dbName);
      if (!got.ok) return { ok: false, message: got.message };
      const row = sdbFindRow(got.db.tables.get(mainTable), pk);
      if (!row) return { ok: false, message: 'That row no longer exists' };
      const first = sdbCheckRowValues(got.db, mainTable, Object.assign({}, row.values, { [field]: raw }), pk);
      if (first.errors[field]) return { ok: false, message: first.errors[field] };
      const res = await sdbSaveOrAsk(plugin, dbName, (d) => {
        const now = sdbFindRow(d.tables.get(mainTable), pk);
        if (!now) throw new Error('That row no longer exists');
        const r = sdbCheckRowValues(d, mainTable, Object.assign({}, now.values, { [field]: raw }), pk);
        if (r.errors[field]) throw new Error(r.errors[field]);
        sdbUpdateRow(d, mainTable, pk, { [field]: r.values[field] });
      });
      // A reload re-renders the block, which drops the cell and its message, so the message is a notice instead.
      if (res.reason === 'reloaded') new Notice(res.message);
      return res.ok ? { ok: true, value: first.values[field] } : { ok: false, message: res.message };
    },
  };
}

/** The row menu: Edit row, Delete row. */
function sdbOpenRowMenu(e, edit, tableName, pk) {
  const menu = new Menu();
  menu.addItem((i) => i.setTitle('Edit row').setIcon('pencil').onClick(() => edit.openRow(tableName, pk)));
  menu.addItem((i) => i.setTitle('Delete row').setIcon('trash').setWarning(true).onClick(() => edit.deleteRow(tableName, pk)));
  menu.showAtMouseEvent(e);
  return menu;
}

// Whether node is el or inside it.
function sdbInside(el, node) {
  for (let n = node; n; n = n.parentNode) if (n === el) return true;
  return false;
}

/**
 * Swap a cell for its field's control. Enter saves once (a second Enter while saving is ignored); leaving the
 * control saves, checked a moment later so a click inside it (a tag's remove button, a date picker) doesn't count; a
 * ref or a choice saves as soon as one is picked. An error keeps the editor open with the message under it; Escape
 * puts the cell back. Once saved the cell shows the new value (a re-render follows when the file changed).
 */
function sdbEditCell(td, info, value, row, column, env) {
  if (td.editing) return;
  td.editing = true;
  td.empty();
  const control = sdbCreateControl(td, info.field, value, { db: env.edit.db, app: env.app, settings: env.settings, inline: true });
  const errEl = td.createDiv({ cls: 'sdb-cell-error' });
  let saving = false;
  let done = false;
  // Back to showing the value. Focus inside the editor goes back to the cell, so the keyboard doesn't lose its place.
  const show = (v) => {
    const hadFocus = sdbInside(td, td.ownerDocument.activeElement);
    control.dispose();
    td.editing = false;
    td.empty();
    sdbRenderCell(td, info, v, env);
    if (hadFocus) td.focus();
  };
  const save = async () => {
    if (saving || done) return;
    const problem = control.problem();
    if (problem) {
      errEl.setText(problem);
      return;
    }
    saving = true;
    const res = await env.edit.saveCell(row.pk, column.source.field, control.getValue());
    saving = false;
    if (!res.ok) {
      errEl.setText(res.message);
      return;
    }
    done = true;
    show(res.value);
  };
  control.onSubmit(save);
  control.onCancel(() => {
    if (saving) return;
    done = true;
    show(value);
  });
  const type = info.field.type;
  if (type === 'ref' || type === 'choice') control.onChange(save);
  if (type !== 'ref') {
    for (const input of ['input', 'select', 'textarea'].flatMap((t) => [...control.el.querySelectorAll(t)])) {
      input.addEventListener('blur', () => setTimeout(() => {
        if (done || saving || sdbInside(control.el, control.el.ownerDocument.activeElement)) return;
        save();
      }, 150));
    }
  }
  control.focus();
}

/**
 * A checkbox for a boolean cell. With onToggle (checked → Promise<{ ok, message }>) it is tickable, ignores ticks
 * while a save runs, and undoes a tick that couldn't be saved, saying why. Its clicks stay its own. With wholeCell,
 * a tap anywhere in parent ticks it too, so a table cell is the touch target, not just the small box.
 */
function sdbRenderCheckbox(parent, value, onToggle, wholeCell = false) {
  const box = parent.createEl('input', { cls: 'sdb-check', attr: { type: 'checkbox' } });
  box.checked = value === true;
  box.disabled = !onToggle;
  if (!onToggle) return box;
  box.addEventListener('click', (e) => e.stopPropagation());
  let busy = false;
  const changed = async () => {
    if (busy) return;
    busy = true;
    box.disabled = true;
    const checked = box.checked === true;
    const res = await onToggle(checked);
    busy = false;
    box.disabled = false;
    const old = parent.querySelector('.sdb-cell-error');
    if (old) old.remove();
    if (!res.ok) {
      box.checked = !checked;
      parent.createDiv({ cls: 'sdb-cell-error', text: res.message });
    }
  };
  box.addEventListener('change', changed);
  if (wholeCell) {
    parent.addClass('sdb-tick-cell');
    parent.addEventListener('click', () => {
      if (busy) return;
      box.checked = !box.checked;
      changed();
    });
  }
  return box;
}

/** A value in a list line or card: a boolean of an editable column is a tickable checkbox (SPEC §8). */
function sdbRenderViewCell(parent, rs, info, row, c, env) {
  const edit = env.edit && env.edit.canEdit ? env.edit : null;
  const column = rs.columns[c];
  const value = row.cells[c];
  if (edit && info[c].kind === 'bool' && column.editable && row.pk !== null && row.pk !== undefined && (value === null || value === true || value === false)) {
    sdbRenderCheckbox(parent, value, (checked) => edit.saveCell(row.pk, column.source.field, checked));
    return;
  }
  sdbRenderCell(parent, info[c], value, env);
}
