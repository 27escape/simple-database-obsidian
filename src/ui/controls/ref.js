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
  // The highlighted option, moved with Up and Down while typing in the box; -1 is none, so Enter saves the form.
  let active = -1;
  // Whether the text in the box still has to lead to a choice, and whether leaving with it was tried.
  let typing = false;
  let unmatched = false;
  let options = [];
  const search = wrap.createEl('input', { cls: 'sdb-ref-search sdb-input', attr: { type: 'text', placeholder: 'Search' } });
  const list = wrap.createDiv({ cls: 'sdb-ref-list', attr: { id: sdbNextId('sdb-ref-list'), role: 'listbox', 'aria-label': field.name } });
  search.setAttr('role', 'combobox');
  search.setAttr('aria-controls', list.getAttr('id'));
  search.setAttr('aria-autocomplete', 'list');
  const mark = () => {
    options.forEach((o, i) => o.el.toggleClass('is-active', i === active));
    search.setAttr('aria-activedescendant', active >= 0 ? options[active].el.getAttr('id') : null);
    if (active >= 0 && options[active].el.scrollIntoView) options[active].el.scrollIntoView({ block: 'nearest' });
  };
  const option = (text, cls, pick) => {
    const el = list.createDiv({ cls, text, attr: { id: sdbNextId('sdb-ref-option'), role: 'option' } });
    el.addEventListener('click', pick);
    options.push({ el, pick });
    return el;
  };
  const draw = () => {
    list.empty();
    options = [];
    active = -1;
    const q = search.value.trim().toLowerCase();
    for (const e of sdbRefEntries(ctx.db, field, (ctx.settings && ctx.settings.dateFormat) || undefined)) {
      if (q && !e.text.toLowerCase().includes(q)) continue;
      const item = option(e.text, 'sdb-ref-option', () => {
        typing = false;
        selected = e.key;
        draw();
        api.fire('change');
      });
      item.setAttr('aria-selected', e.key === selected ? 'true' : 'false');
      if (e.key === selected) item.addClass('is-selected');
    }
    if (ctx.onNew) {
      const target = ctx.db.tables.get(targetName);
      const label = target && typeof target.label === 'string' && target.label ? target.label : targetName;
      option(`New ${label}…`, 'sdb-ref-option sdb-ref-new', () => ctx.onNew(targetName, (pk) => {
        selected = pk;
        draw();
        api.fire('change');
      }));
    }
    search.setAttr('aria-expanded', options.length > 0 ? 'true' : 'false');
    mark();
  };
  search.addEventListener('input', () => {
    typing = true;
    unmatched = false;
    draw();
  });
  search.addEventListener('keydown', (e) => {
    if (sdbComposing(e)) return;
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && options.length > 0) {
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      active = active < 0 ? (step > 0 ? 0 : options.length - 1) : (active + step + options.length) % options.length;
      mark();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      api.fire('cancel');
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (active >= 0) options[active].pick();
      else api.fire('submit');
    }
  });
  draw();
  api.getValue = () => selected;
  api.setValue = (v) => {
    selected = v === null || v === undefined ? '' : v;
    draw();
  };
  api.typeOver = (text) => {
    search.value = text;
    typing = true;
    draw();
  };
  // Leaving a cell with text in the box: the one row it matches is the choice; otherwise one has to be picked.
  api.finish = () => {
    const q = search.value.trim().toLowerCase();
    if (!typing || q === '') return;
    const all = sdbRefEntries(ctx.db, field, (ctx.settings && ctx.settings.dateFormat) || undefined).filter((e) => e.text.toLowerCase().includes(q));
    const exact = all.filter((e) => e.text.toLowerCase() === q);
    const hit = exact.length === 1 ? exact[0] : all.length === 1 ? all[0] : null;
    if (hit) {
      selected = hit.key;
      typing = false;
    } else unmatched = true;
  };
  api.problem = () => (unmatched && typing ? 'choose one from the list' : null);
  api.refresh = (db) => {
    ctx.db = db;
    draw();
  };
  api.focus = () => search.focus();
};
