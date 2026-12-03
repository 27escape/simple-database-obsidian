// Cards view (SPEC §8): one card per record, the first shown field as the title, then a label and value for each
// other shown field that has a value.

/** Draw the cards and their pager. */
function sdbRenderCards(parent, rs, info, shaped, env) {
  const grid = parent.createDiv({ cls: 'sdb-cards' });
  const [first, ...rest] = shaped.columns;
  for (const row of shaped.rows) {
    const card = grid.createDiv({ cls: 'sdb-card' });
    if (env.edit && env.edit.canEdit && row.pk !== null && row.pk !== undefined) {
      card.addClass('sdb-open-row');
      const open = () => env.edit.openRow(rs.mainTable, row.pk);
      card.addEventListener('click', open);
      sdbActivatable(card, open, undefined, `row:${row.pk}`);
      const menu = card.createEl('button', { cls: 'sdb-card-menu', text: '⋯', attr: { 'aria-label': 'Row menu' } });
      menu.addEventListener('click', (e) => {
        e.stopPropagation();
        sdbOpenRowMenu(e, env.edit, rs.mainTable, row.pk);
      });
    }
    if (first !== undefined) sdbRenderViewCell(card.createDiv({ cls: 'sdb-card-title' }), rs, info, row, first, env);
    for (const c of rest) {
      const v = row.cells[c];
      if (!sdbHasValue(v) && v !== false) continue;
      const field = card.createDiv({ cls: 'sdb-card-field' });
      field.createSpan({ cls: 'sdb-card-label', text: rs.columns[c].label });
      sdbRenderViewCell(field.createSpan({ cls: 'sdb-card-value' }), rs, info, row, c, env);
    }
  }
  sdbRenderPager(parent, shaped, env.onPage);
  return grid;
}
