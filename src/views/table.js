// Table view (SPEC §8, DESIGN §8.2): one row per record, one column per shown field. Tapping a header asks the block
// to sort (ascending, descending, then off). Scrolls sideways inside the block when wide.

/** Draw the table and its pager. onSort(key) is called when a header is tapped; env.onPage(p) by the pager. */
function sdbRenderTable(parent, rs, info, shaped, env, onSort) {
  const wrap = parent.createDiv({ cls: 'sdb-table-wrap' });
  const table = wrap.createEl('table', { cls: 'sdb-table' });
  const head = table.createEl('thead').createEl('tr');
  for (const c of shaped.columns) {
    const key = rs.columns[c].key;
    const sorted = shaped.sort && shaped.sort.key === key;
    const th = head.createEl('th', { text: rs.columns[c].label + (sorted ? (shaped.sort.desc ? ' ▼' : ' ▲') : '') });
    th.addClass('sdb-sortable');
    th.addEventListener('click', () => onSort && onSort(key));
  }
  const body = table.createEl('tbody');
  for (const row of shaped.rows) {
    const tr = body.createEl('tr');
    for (const c of shaped.columns) sdbRenderCell(tr.createEl('td'), info[c], row.cells[c], env);
  }
  sdbRenderPager(parent, shaped, env.onPage);
  return wrap;
}
