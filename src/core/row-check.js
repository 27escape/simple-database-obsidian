// Checking one row before it is saved (SPEC §4 "Validation on save", §5 integrity): the same rules as load-time
// validation, for a single row, so a form or an inline edit can refuse a bad value before writing. Pure.

/**
 * Check a row's raw values for tableName. pk: the row being edited, or null for a new row.
 * Returns { values (checked, empty → null), errors: { field: message } }.
 */
function sdbCheckRowValues(db, tableName, values, pk) {
  const t = db.tables.get(tableName);
  const out = { values: {}, errors: {} };
  if (!t) return out;
  const editing = pk === null || pk === undefined ? null : sdbFindRow(t, pk);
  for (const f of t.fields) {
    let raw = values[f.name];
    // Spaces alone count as empty; a text key is trimmed, so ' UK' can't sit beside 'UK'.
    if (typeof raw === 'string' && (raw.trim() === '' || (f.type === 'text' && f.name === t.primaryKey))) raw = raw.trim();
    if (f.type === 'autoindex') {
      out.values[f.name] = sdbIsEmpty(raw) ? null : raw;
      continue;
    }
    if (sdbIsEmpty(raw)) {
      out.values[f.name] = null;
      if (f.required === true || f.name === t.primaryKey) out.errors[f.name] = 'is required';
      continue;
    }
    const type = sdbUsableType(f, db);
    let value = raw;
    if (type) {
      const r = type.check(raw, f, db);
      if (!r.ok) {
        out.values[f.name] = raw;
        out.errors[f.name] = r.message;
        continue;
      }
      value = r.value;
    }
    out.values[f.name] = value;
    if ((f.unique === true || f.name === t.primaryKey) && !Array.isArray(value)) {
      const other = t.rows.find((r) => r !== editing && r.values[f.name] === value);
      if (other) {
        out.errors[f.name] = `already used by row ${t.primaryKey ? other.values[t.primaryKey] : '?'}`;
        continue;
      }
    }
    if (f.type === 'ref') {
      const targetName = (f.options || {}).table;
      if (!sdbFindRow(db.tables.get(targetName), value)) out.errors[f.name] = `no row in ${targetName} has this key`;
    }
  }
  return out;
}
