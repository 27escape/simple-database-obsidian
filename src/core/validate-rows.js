// Row validation (SPEC §4, §10; DESIGN §6.1): values, required, unknown row keys, then unique values and dangling
// references. Every finding here is a data warning: the file stays editable and the raw value is kept.

/** The type object for a field whose definition is sound, else null: a broken definition's check() is never run. */
function sdbUsableType(f, db) {
  if (typeof f.type !== 'string' || !Object.prototype.hasOwnProperty.call(sdbFieldTypes, f.type)) return null;
  const type = sdbFieldTypes[f.type];
  try {
    return type.checkDef(f, db).length === 0 ? type : null;
  } catch (e) {
    return null;
  }
}

/** The checked value of a cell, or undefined when it is empty, not valid, or its field can't be checked. */
function sdbValidValue(f, v, db) {
  const type = sdbUsableType(f, db);
  if (!type || sdbIsEmpty(v)) return undefined;
  const r = type.check(v, f, db);
  return r.ok ? r.value : undefined;
}

/** "row 3" (the row's primary-key value) or "row at line 12" when it has no valid key. */
function sdbRowLabel(t, row, db) {
  const f = t.primaryKey ? t.fields.find((x) => x.name === t.primaryKey) : null;
  const key = f ? sdbValidValue(f, row.values[f.name], db) : undefined;
  if (key !== undefined) return `row ${key}`;
  return row.pos ? `row at line ${row.pos.line}` : 'row';
}

/** Check every row's values against its fields. Unknown keys move to row.extra; empty values become null. */
function sdbValidateRows(db) {
  for (const t of db.tables.values()) {
    const types = new Map(t.fields.map((f) => [f.name, sdbUsableType(f, db)]));
    t.rows.forEach((row, i) => sdbValidateRow(db, t, types, row, i));
  }
}

function sdbValidateRow(db, t, types, row, i) {
  const rpath = ['tables', t.name, 'rows', i];
  const pending = [];
  const warn = (message, key) => pending.push([message, row.cellPos[key] || row.pos, key === undefined ? rpath : rpath.concat(key)]);
  for (const key of Object.keys(row.values)) {
    if (types.has(key)) continue;
    row.extra[key] = row.values[key];
    delete row.values[key];
    warn(`'${key}' isn't a field; it is kept as it is`, key);
  }
  for (const f of t.fields) {
    const raw = row.values[f.name];
    if (sdbIsEmpty(raw)) {
      row.values[f.name] = null;
      // The primary key's own problems are reported by the primary-key pass, as errors.
      if (f.required === true && f.name !== t.primaryKey) warn(`${f.name}: is required`, f.name);
      continue;
    }
    const type = types.get(f.name);
    if (!type) continue;
    const r = type.check(raw, f, db);
    if (r.ok) row.values[f.name] = r.value;
    else if (f.name !== t.primaryKey) warn(`${f.name}: ${r.message}`, f.name);
  }
  // The label is worked out after the key is checked, so it names the key's checked value.
  const label = `${t.name} ${sdbRowLabel(t, row, db)}`;
  for (const [message, pos, path] of pending) {
    const sep = message.startsWith("'") ? ': ' : ', ';
    db.problems.push(sdbProblem('warning', 'data', `${label}${sep}${message}`, pos, path));
  }
}

/** Unique clashes and dangling references, both warnings. Runs after primary-key repair. */
function sdbValidateIntegrity(db) {
  const keys = new Map();
  for (const t of db.tables.values()) {
    const f = t.primaryKey ? t.fields.find((x) => x.name === t.primaryKey) : null;
    const set = new Set();
    if (f) for (const row of t.rows) {
      const v = sdbValidValue(f, row.values[f.name], db);
      if (v !== undefined) set.add(v);
    }
    keys.set(t.name, set);
  }
  for (const t of db.tables.values()) {
    for (const f of t.fields) {
      if (f.unique === true && f.name !== t.primaryKey && !SDB_NO_UNIQUE_TYPES.includes(f.type)) sdbIntegrityUnique(db, t, f);
      if (f.type === 'ref') sdbIntegrityRef(db, t, f, keys);
    }
  }
}

function sdbIntegrityUnique(db, t, f) {
  const seen = new Map();
  t.rows.forEach((row, i) => {
    const v = sdbValidValue(f, row.values[f.name], db);
    if (v === undefined) return;
    if (!seen.has(v)) return seen.set(v, row);
    const message = `${t.name} ${sdbRowLabel(t, row, db)}, ${f.name}: same value as ${sdbRowLabel(t, seen.get(v), db)}`;
    db.problems.push(sdbProblem('warning', 'data', message, row.cellPos[f.name] || row.pos, ['tables', t.name, 'rows', i, f.name]));
  });
}

function sdbIntegrityRef(db, t, f, keys) {
  if (!sdbUsableType(f, db)) return;
  const target = f.options.table;
  const known = keys.get(target);
  t.rows.forEach((row, i) => {
    const v = sdbValidValue(f, row.values[f.name], db);
    if (v === undefined || known.has(v)) return;
    const message = `${t.name} ${sdbRowLabel(t, row, db)}, ${f.name}: refers to ${target} ${v}, which doesn't exist`;
    db.problems.push(sdbProblem('warning', 'data', message, row.cellPos[f.name] || row.pos, ['tables', t.name, 'rows', i, f.name]));
  });
}
