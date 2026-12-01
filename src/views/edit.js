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
    // Check the one field against the row as it is now; save it, or return the message.
    async saveCell(pk, field, raw) {
      const got = await plugin.registry.get(dbName);
      if (!got.ok) return got.message;
      const t = got.db.tables.get(mainTable);
      const row = sdbFindRow(t, pk);
      if (!row) return 'That row no longer exists';
      const r = sdbCheckRowValues(got.db, mainTable, Object.assign({}, row.values, { [field]: raw }), pk);
      if (r.errors[field]) return r.errors[field];
      const res = await sdbSaveOrAsk(plugin, dbName, (d) => sdbUpdateRow(d, mainTable, pk, { [field]: r.values[field] }));
      return res.ok ? null : res.message;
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

/**
 * Swap a cell for its field's control. Enter or blur saves once (a second Enter while saving is ignored); an error
 * keeps the editor open with the message under it; Escape puts the cell back. Success leaves the re-render to the
 * database's change event.
 */
function sdbEditCell(td, info, value, row, column, env) {
  if (td.editing) return;
  td.editing = true;
  td.empty();
  const control = sdbCreateControl(td, info.field, value, { db: env.edit.db, app: env.app, settings: env.settings });
  const errEl = td.createDiv({ cls: 'sdb-cell-error' });
  let saving = false;
  let done = false;
  const restore = () => {
    td.editing = false;
    td.empty();
    sdbRenderCell(td, info, value, env);
  };
  const save = async () => {
    if (saving || done) return;
    saving = true;
    const message = await env.edit.saveCell(row.pk, column.source.field, control.getValue());
    saving = false;
    if (message) errEl.setText(message);
    else done = true;
  };
  control.onSubmit(save);
  control.onCancel(() => {
    if (saving) return;
    done = true;
    restore();
  });
  for (const input of control.el.querySelectorAll('input').concat(control.el.querySelectorAll('select'))) {
    input.addEventListener('blur', () => {
      if (!done) save();
    });
  }
  control.focus();
}

/** A checkbox for a boolean cell; when onToggle is given it is tickable, and ignores ticks while a save runs. */
function sdbRenderCheckbox(parent, value, onToggle) {
  const box = parent.createEl('input', { cls: 'sdb-check', attr: { type: 'checkbox' } });
  box.checked = value === true;
  box.disabled = !onToggle;
  if (!onToggle) return box;
  let busy = false;
  box.addEventListener('change', async () => {
    if (busy) return;
    busy = true;
    box.disabled = true;
    await onToggle(box.checked === true);
    busy = false;
    box.disabled = false;
  });
  return box;
}
