// CSV import rules (SPEC §9, the M9 design): map the header to fields, convert each cell as the form would, resolve
// refs by key then by display text, keep free autoindex ids, check each row like the form, and insert the valid rows.
// The preview runs this on a copy; the save runs it again on its own copy, so the two can't disagree. Pure.

const SDB_CSV_TRUE = ['true', 'yes', '1'];
const SDB_CSV_FALSE = ['false', 'no', '0'];

/** Each header's field: exact name, then name ignoring case, then label ignoring case. { mapping } or { message }. */
function sdbCsvMapping(t, header) {
  const low = (s) => String(s).toLowerCase();
  const find = (h) => t.fields.find((f) => f.name === h)
    || t.fields.find((f) => low(f.name) === low(h))
    || t.fields.find((f) => typeof f.label === 'string' && low(f.label) === low(h));
  const used = new Set();
  const mapping = [];
  for (const raw of header) {
    const column = String(raw).trim();
    const f = column === '' ? null : find(column);
    if (f && used.has(f.name)) return { message: `Column '${column}' appears twice` };
    if (f) used.add(f.name);
    mapping.push({ column, field: f ? f.name : null });
  }
  if (used.size === 0) {
    const semi = header.length === 1 && String(header[0]).includes(';') ? "; the file may use semicolons, which Simple DB doesn't read" : '';
    return { message: `No columns match the columns of ${sdbTableLabel(t)}${semi}` };
  }
  return { mapping };
}

/** A trimmed, non-empty cell as the value the form would read for this field type. */
function sdbCsvCell(field, cell) {
  if (field.type === 'number' || field.type === 'float') return sdbReadNumber(cell);
  if (field.type === 'boolean') {
    const w = cell.toLowerCase();
    if (SDB_CSV_TRUE.includes(w)) return true;
    if (SDB_CSV_FALSE.includes(w)) return false;
    return cell;
  }
  if (field.type === 'tags' || field.type === 'multichoice') return cell.split(';').map((s) => s.trim()).filter((s) => s !== '');
  return cell;
}

/** A ref cell: { key, text } from a matching key, else a single matching display text; or { error }. */
function sdbCsvRef(db, field, cell) {
  const label = sdbColumnLabel(field);
  const target = db.tables.get((field.options || {}).table);
  const keyField = target ? sdbRefKeyField(db, target.name) : null;
  if (!target || !keyField) return { error: `${label}: its table can't be used` };
  const shown = typeof field.options.display === 'string' ? target.fields.find((f) => f.name === field.options.display) : null;
  const textOf = (r) => {
    if (!shown) return String(r.values[keyField.name]);
    const v = r.values[shown.name];
    const t = v === null || v === undefined ? '' : sdbCellText({ field: shown, kind: sdbKindOf(shown, db), refDisplay: null }, v, 'YYYY-MM-DD').text;
    return t === '' ? String(r.values[keyField.name]) : t;
  };
  const numeric = keyField.type === 'autoindex' || keyField.type === 'number';
  const asKey = numeric ? sdbReadNumber(cell) : cell;
  const byKey = target.rows.find((r) => r.values[keyField.name] === asKey);
  if (byKey) return { key: asKey, text: textOf(byKey) };
  const hits = sdbRowsByKey(db, { table: target, keyField }).filter((r) => textOf(r) === cell);
  if (hits.length === 1) return { key: hits[0].values[keyField.name], text: cell };
  if (hits.length > 1) return { error: `${label}: matches ${hits.length} ${sdbTableLabel(target)}: ids ${hits.map((r) => r.values[keyField.name]).join(', ')}` };
  return { error: `${label}: no ${sdbTableLabel(target)} row has key or name '${cell}'` };
}

/**
 * Import rows (the header first) into tableName, changing db: each valid row is inserted in order, so later rows
 * see earlier ones. When the rows don't all fit, nothing is inserted and limit says why.
 */
function sdbCsvImportInto(db, tableName, rows, now) {
  const t = db.tables.get(tableName);
  if (!t) return { ok: false, message: `No table named ${tableName}` };
  const m = sdbCsvMapping(t, rows[0] || []);
  if (m.message) return { ok: false, message: m.message };
  const fieldsByName = new Map(t.fields.map((f) => [f.name, f]));
  const keyField = fieldsByName.get(t.primaryKey) || null;
  const auto = keyField && keyField.type === 'autoindex';
  const warnings = [];
  for (const c of m.mapping) {
    const f = c.field && fieldsByName.get(c.field);
    if (!f || f.type !== 'ref') continue;
    const target = db.tables.get((f.options || {}).table);
    const tk = target ? sdbRefKeyField(db, target.name) : null;
    if (tk && tk.type === 'autoindex') warnings.push(`Numbers in ${c.column} are matched as ids of rows already in ${sdbTableLabel(target)}`);
  }
  const startRows = t.rows.length;
  const room = Math.max(0, SDB_MAX_ROWS - startRows);
  const saved = { rows: t.rows.slice(), nextId: t.nextId, tags: t.fields.filter((f) => f.type === 'tags').map((f) => [f, Array.isArray(f.options.options) ? f.options.options.slice() : undefined]) };
  const out = [];
  let valid = 0;
  for (let i = 1; i < rows.length; i++) {
    const r = sdbCsvImportRow(db, t, m.mapping, rows[i], now, { auto, keyField, full: valid >= room });
    r.line = i;
    if (r.note) r.note = `Row ${i}: ${r.note}`;
    if (r.ok) valid++;
    out.push(r);
  }
  let limit = null;
  if (valid > room) {
    limit = `${sdbTableLabel(t)} has ${startRows} rows; only ${room} more fit, and the file has ${valid} valid rows`;
    t.rows = saved.rows;
    t.nextId = saved.nextId;
    for (const [f, opts] of saved.tags) {
      if (opts === undefined) delete f.options.options;
      else f.options.options = opts;
    }
  }
  return { ok: true, mapping: m.mapping, warnings, rows: out, valid, failed: out.length - valid, limit };
}

// One data row: convert, resolve refs, choose its key, check, and insert unless the table is full.
function sdbCsvImportRow(db, t, mapping, cells, now, ctx) {
  const res = { line: 0, ok: false, key: null, errors: [], resolved: [], note: null };
  const values = sdbDefaultValues(db, t.name, now);
  let idCell = null;
  const hasIdColumn = ctx.auto && mapping.some((c) => c.field === ctx.keyField.name);
  for (let c = 0; c < mapping.length; c++) {
    const name = mapping[c].field;
    if (!name) continue;
    const f = t.fields.find((x) => x.name === name);
    const cell = String(cells[c] === undefined ? '' : cells[c]).trim();
    if (f.type === 'autoindex') {
      idCell = cell;
      continue;
    }
    if (cell === '') continue;
    if (f.type === 'ref') {
      const ref = sdbCsvRef(db, f, cell);
      if (ref.error) res.errors.push(ref.error);
      else {
        values[name] = ref.key;
        res.resolved.push(`${sdbColumnLabel(f)} ${ref.key} → ${ref.text}`);
      }
      continue;
    }
    values[name] = sdbCsvCell(f, cell);
  }
  let keptId = null;
  if (ctx.auto) {
    const taken = (id) => t.rows.some((r) => r.values[ctx.keyField.name] === id);
    const n = idCell === null || idCell === '' ? null : sdbReadNumber(idCell);
    if (Number.isInteger(n) && n >= 1 && !taken(n)) keptId = n;
    else {
      let next = Number.isInteger(t.nextId) ? t.nextId : 1;
      while (taken(next)) next++;
      values[ctx.keyField.name] = next;
      if (hasIdColumn) {
        if (idCell === null || idCell === '') res.note = `no id, so it gets ${next}`;
        else if (Number.isInteger(n) && n >= 1) res.note = `id ${idCell} is taken, so it gets ${next}`;
        else res.note = `id ${idCell} isn't a whole number, so it gets ${next}`;
      }
    }
  } else if (ctx.keyField) {
    const k = values[ctx.keyField.name];
    if (!sdbIsEmpty(k) && t.rows.some((r) => r.values[ctx.keyField.name] === k)) res.errors.push(`${sdbColumnLabel(ctx.keyField)}: ${k} is already used`);
  }
  const check = sdbCheckRowValues(db, t.name, values, null);
  for (const f of t.fields) {
    if (!check.errors[f.name]) continue;
    const start = `${sdbColumnLabel(f)}: `;
    if ((f.type === 'ref' || f === ctx.keyField) && res.errors.some((e) => e.startsWith(start))) continue;
    res.errors.push(`${start}${check.errors[f.name]}`);
  }
  if (res.errors.length) {
    res.note = null;
    res.resolved = [];
    return res;
  }
  res.ok = true;
  if (ctx.full) {
    res.key = ctx.auto ? (keptId !== null ? keptId : values[ctx.keyField.name]) : (ctx.keyField ? check.values[ctx.keyField.name] : null);
    return res;
  }
  if (keptId !== null) {
    const before = Number.isInteger(t.nextId) ? t.nextId : 1;
    t.nextId = keptId;
    res.key = sdbInsertRow(db, t.name, check.values);
    t.nextId = Math.max(before, keptId + 1);
  } else if (ctx.auto) {
    t.nextId = values[ctx.keyField.name];
    res.key = sdbInsertRow(db, t.name, check.values);
  } else {
    res.key = sdbInsertRow(db, t.name, check.values);
  }
  return res;
}

/** The import's outcome against a copy of db (the real one is untouched). */
function sdbCsvPreview(db, tableName, rows, now) {
  return sdbCsvImportInto(sdbLoadDatabase(sdbSerialize(db), db.name, db.path), tableName, rows, now);
}

/** Whether two outcomes insert the same rows with the same keys. */
function sdbCsvSameOutcome(a, b) {
  if (!a || !b || !a.ok || !b.ok || a.valid !== b.valid || !!a.limit !== !!b.limit) return false;
  const ok = (x) => x.rows.filter((r) => r.ok).map((r) => `${r.line}:${r.key}`).join(',');
  return ok(a) === ok(b);
}
