// The ref picker (SPEC §5, DESIGN §9.1): a search box over the target table's rows by display text, the rows as a
// list to tap, and "New <label>…" last when the form allows it. Two targets with the same display text both show
// their key, such as "John Smith (#2)".

/** The target rows as [{ key, text }], in key order, with ` (#key)` added to display texts that repeat. */
function sdbRefEntries(db, field, dateFormat = 'YYYY-MM-DD') {
  const o = field.options || {};
  const target = db.tables.get(o.table);
  const keyField = sdbRefKeyField(db, o.table);
  if (!target || !keyField) return [];
  const shown = typeof o.display === 'string' ? target.fields.find((f) => f.name === o.display) : null;
  const rows = sdbRowsByKey(db, { table: target, keyField });
  const entries = rows.map((r) => {
    const key = r.values[keyField.name];
    let text = '';
    if (shown) text = sdbCellText({ field: shown, kind: sdbKindOf(shown, db), refDisplay: null }, r.values[shown.name], dateFormat).text;
    return { key, text: text === '' ? String(key) : text };
  }).filter((e) => e.key !== null && e.key !== undefined);
  const counts = new Map();
  for (const e of entries) counts.set(e.text, (counts.get(e.text) || 0) + 1);
  for (const e of entries) if (counts.get(e.text) > 1) e.text = `${e.text} (#${e.key})`;
  return entries;
}

sdbControlFactories.ref = (wrap, field, value, ctx, api) => {
  const targetName = (field.options || {}).table;
  let selected = value === null || value === undefined ? '' : value;
  const search = wrap.createEl('input', { cls: 'sdb-ref-search sdb-input', attr: { type: 'text', placeholder: 'Search' } });
  const list = wrap.createDiv({ cls: 'sdb-ref-list' });
  const draw = () => {
    list.empty();
    const q = search.value.trim().toLowerCase();
    for (const e of sdbRefEntries(ctx.db, field, (ctx.settings && ctx.settings.dateFormat) || undefined)) {
      if (q && !e.text.toLowerCase().includes(q)) continue;
      const item = list.createDiv({ cls: 'sdb-ref-option', text: e.text });
      if (e.key === selected) item.addClass('is-selected');
      item.addEventListener('click', () => {
        selected = e.key;
        draw();
        api.fire('change');
      });
    }
    if (ctx.onNew) {
      const target = ctx.db.tables.get(targetName);
      const label = target && typeof target.label === 'string' && target.label ? target.label : targetName;
      const add = list.createDiv({ cls: 'sdb-ref-option sdb-ref-new', text: `New ${label}…` });
      add.addEventListener('click', () => ctx.onNew(targetName, (pk) => {
        selected = pk;
        draw();
        api.fire('change');
      }));
    }
  };
  search.addEventListener('input', draw);
  search.addEventListener('keydown', (e) => {
    if (sdbComposing(e)) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      api.fire('cancel');
    } else if (e.key === 'Enter') {
      e.preventDefault();
      api.fire('submit');
    }
  });
  draw();
  api.getValue = () => selected;
  api.setValue = (v) => {
    selected = v === null || v === undefined ? '' : v;
    draw();
  };
  api.refresh = (db) => {
    ctx.db = db;
    draw();
  };
  api.focus = () => search.focus();
};
