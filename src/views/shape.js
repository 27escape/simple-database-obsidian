// View shaping: which result columns show, in what order the rows sort, which page shows, and which view draws it
// (with the phone fallback from table to cards, SPEC §8). Pure.

/**
 * Shape a ResultSet for a view. settings: the block's merged settings; state: { view?, sort?: { key, desc }, page };
 * env: { rowsPerPage, cardFallbackColumns, isPhone }. Throws SdbTemplateError for an unknown field or sort field.
 */
function sdbShapeView(rs, info, settings, state, env) {
  const keys = rs.columns.map((c) => c.key);
  const indexOf = (name, where) => {
    const i = keys.indexOf(name);
    if (i < 0) throw new SdbTemplateError(`Unknown field '${name}' in ${where}; the query gives ${keys.join(', ')}`);
    return i;
  };
  let columns = keys.map((_, i) => i);
  if (Array.isArray(settings.fields)) columns = settings.fields.map((f) => indexOf(f, 'fields'));
  else if (rs.columns.some((c) => !c.hidden)) columns = columns.filter((i) => !rs.columns[i].hidden);
  let order = [];
  if (state.sort) order = [{ index: indexOf(state.sort.key, 'sort'), desc: !!state.sort.desc }];
  else if (Array.isArray(settings.sort)) order = settings.sort.map((s) => ({ index: indexOf(s.field, 'sort'), desc: s.order === 'desc' }));
  let rows = rs.rows;
  if (order.length) {
    rows = rows.slice().sort((a, b) => {
      for (const o of order) {
        const kind = info[o.index].kind;
        const x = a.cells[o.index];
        const y = b.cells[o.index];
        let c = sdbSortCompare(kind, x, y);
        if (c && o.desc && sdbSortGroup(kind, x) === 0 && sdbSortGroup(kind, y) === 0) c = -c;
        if (c) return c;
      }
      return 0;
    });
  }
  const total = rows.length;
  const per = Math.max(1, env.rowsPerPage || 50);
  const pageCount = Math.max(1, Math.ceil(total / per));
  const page = Math.min(Math.max(1, Math.floor(state.page || 1)), pageCount);
  let view = state.view || settings.view || 'table';
  let fellBack = false;
  if (view === 'table' && env.isPhone && settings.mobile_fallback !== false && columns.length > env.cardFallbackColumns) {
    view = 'cards';
    fellBack = true;
  }
  return { view, fellBack, imageSize: sdbImageSize(settings, view), columns, rows: rows.slice((page - 1) * per, page * per), page, pageCount, total, sort: state.sort || null };
}

/** The image size a view uses: the block's image_size, else small in tables and lists, large on cards, medium in templates. */
function sdbImageSize(settings, view) {
  if (settings.image_size !== undefined) return settings.image_size;
  return { cards: 'large', template: 'medium' }[view] || 'small';
}
