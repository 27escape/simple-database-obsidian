// Table view (SPEC §8, DESIGN §8.2, §8.4): one row per record, one column per shown field. Tapping a header asks the
// block to sort (ascending, descending, then off). Scrolls sideways inside the block when wide. With env.edit able
// to edit: FROM-table cells edit in place, checkboxes tick, joined and ref cells open their own row, and each row
// has a menu with Edit and Delete.

/** Draw the table and its pager. onSort(key) is called when a header is tapped; env.onPage(p) by the pager. */
function sdbRenderTable(parent, rs, info, shaped, env, onSort) {
  const edit = env.edit && env.edit.canEdit ? env.edit : null;
  const wrap = parent.createDiv({ cls: 'sdb-table-wrap' });
  const table = wrap.createEl('table', { cls: 'sdb-table' });
  const head = table.createEl('thead').createEl('tr');
  for (const c of shaped.columns) {
    const key = rs.columns[c].key;
    const sorted = shaped.sort && shaped.sort.key === key;
    const th = head.createEl('th', { text: rs.columns[c].label + (sorted ? (shaped.sort.desc ? ' ▼' : ' ▲') : '') });
    th.addClass('sdb-sortable');
    if (sorted) th.setAttr('aria-sort', shaped.sort.desc ? 'descending' : 'ascending');
    const sort = () => onSort && onSort(key);
    th.addEventListener('click', sort);
    sdbActivatable(th, sort, undefined, `th:${key}`);
  }
  const withMenu = edit && shaped.rows.some((r) => r.pk !== null && r.pk !== undefined);
  if (withMenu) head.createEl('th', { cls: 'sdb-row-menu-head' });
  const body = table.createEl('tbody');
  for (const row of shaped.rows) {
    const tr = body.createEl('tr');
    for (const c of shaped.columns) sdbRenderTableCell(tr.createEl('td'), info[c], row, rs.columns[c], c, env, edit);
    if (withMenu && row.pk !== null && row.pk !== undefined) {
      const td = tr.createEl('td', { cls: 'sdb-row-menu' });
      const button = td.createEl('button', { text: '⋯', attr: { 'aria-label': 'Row menu' } });
      button.addEventListener('click', (e) => sdbOpenRowMenu(e, edit, rs.mainTable, row.pk));
    } else if (withMenu) {
      tr.createEl('td');
    }
  }
  sdbRenderPager(parent, shaped, env.onPage);
  return wrap;
}

function sdbRenderTableCell(td, info, row, column, c, env, edit) {
  const value = row.cells[c];
  const source = column.source;
  const inPlace = edit && column.editable && row.pk !== null && row.pk !== undefined;
  if (info.kind === 'bool' && (inPlace || value !== null)) {
    const toggle = inPlace ? (checked) => edit.saveCell(row.pk, source.field, checked) : null;
    if (sdbValueFits('bool', value) || value === null) sdbRenderCheckbox(td, value, toggle, true).setAttr('data-sdb-focus', `check:${row.pk}:${c}`);
    else sdbRenderCell(td, info, value, env);
    if (edit && !inPlace) sdbOpenJoinedRow(td, row, source, edit, c);
    return;
  }
  sdbRenderCell(td, info, value, env);
  if (!edit) return;
  // A joined cell opens its own row; a ref cell's text opens the row it points at.
  if (sdbOpenJoinedRow(td, row, source, edit, c)) return;
  if (info.field && info.field.type === 'ref' && value !== null && info.refDisplay && info.refDisplay.has(value)) {
    const span = td.querySelector('span');
    if (span) {
      span.addClass('sdb-open-row');
      span.addEventListener('click', (e) => {
        e.stopPropagation();
        edit.openRow(info.field.options.table, value);
      });
      sdbActivatable(span, () => edit.openRow(info.field.options.table, value), 'button', `ref:${row.pk}:${c}`);
    }
  }
  // An image isn't edited in place: the row form has the image chooser and preview.
  if (inPlace && info.field && info.field.type === 'image') {
    td.addClass('sdb-open-row');
    const open = () => edit.openRow(edit.table, row.pk);
    td.addEventListener('click', open);
    sdbActivatable(td, open, undefined, `cell:${row.pk}:${c}`);
    return;
  }
  if (inPlace) {
    td.addClass('sdb-editable');
    const start = () => sdbEditCell(td, info, value, row, column, env);
    td.addEventListener('click', start);
    sdbActivatable(td, start, undefined, `cell:${row.pk}:${c}`);
  }
}

/** A joined column's cell opens the joined row when tapped. True when source is a joined table. */
function sdbOpenJoinedRow(td, row, source, edit, c) {
  if (!source || !(source.index > 0)) return false;
  const key = row.keys[source.alias];
  if (key !== null && key !== undefined) {
    td.addClass('sdb-open-row');
    const open = () => edit.openRow(source.table, key);
    td.addEventListener('click', open);
    sdbActivatable(td, open, undefined, `cell:${row.pk}:${c}`);
  }
  return true;
}
