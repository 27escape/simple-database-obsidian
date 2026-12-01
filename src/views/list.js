// List view (SPEC §8): one line per record, the first shown field as the title, then up to two secondary fields.

/** Draw the list and its pager. */
function sdbRenderList(parent, rs, info, shaped, env) {
  const ul = parent.createEl('ul', { cls: 'sdb-list' });
  const [first, ...rest] = shaped.columns;
  const secondary = rest.slice(0, 2);
  for (const row of shaped.rows) {
    const li = ul.createEl('li', { cls: 'sdb-list-item' });
    if (env.edit && env.edit.canEdit && row.pk !== null && row.pk !== undefined) {
      li.addClass('sdb-open-row');
      li.addEventListener('click', () => env.edit.openRow(rs.mainTable, row.pk));
    }
    if (first !== undefined) sdbRenderCell(li.createSpan({ cls: 'sdb-list-title' }), info[first], row.cells[first], env);
    const shown = secondary.filter((c) => sdbHasValue(row.cells[c]) || row.cells[c] === false);
    if (shown.length === 0) continue;
    const sub = li.createSpan({ cls: 'sdb-list-sub' });
    shown.forEach((c, i) => {
      if (i > 0) sub.createSpan({ cls: 'sdb-list-sep', text: ' · ' });
      sdbRenderCell(sub.createSpan(), info[c], row.cells[c], env);
    });
  }
  sdbRenderPager(parent, shaped, env.onPage);
  return ul;
}
