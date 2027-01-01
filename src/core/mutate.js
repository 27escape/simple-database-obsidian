// Row mutations (DESIGN §9, SPEC §4–§5): find, insert, update and delete rows on a Database in place, inside a save's
// mutate callback. Deletes follow on_delete: restrict (the only rule in v1); keys other rows point at can't change.
// New tag values grow the field's options in the same save. Pure.

/** The row whose primary key is pk, or null. */
function sdbFindRow(table, pk) {
  if (!table || !table.primaryKey) return null;
  return table.rows.find((r) => r.values[table.primaryKey] === pk) || null;
}

// Every ref field that targets tableName: [{ table, field }].
function sdbRefsTo(db, tableName) {
  const out = [];
  for (const t of db.tables.values()) {
    for (const f of t.fields) {
      if (f.type === 'ref' && (f.options || {}).table === tableName) out.push({ table: t, field: f });
    }
  }
  return out;
}

/** Whether any ref field targeting tableName holds pk. */
function sdbKeyIsReferenced(db, tableName, pk) {
  return sdbRefsTo(db, tableName).some(({ table, field }) => table.rows.some((r) => r.values[field.name] === pk));
}

/** The values a new row starts with: fixed defaults, today and now resolved, and the next id. */
function sdbDefaultValues(db, tableName, now) {
  const t = db.tables.get(tableName);
  const out = {};
  for (const f of t.fields) {
    if (f.type === 'autoindex') {
      out[f.name] = Number.isInteger(t.nextId) ? t.nextId : 1;
      continue;
    }
    const d = f.default;
    if (d === undefined || d === null) continue;
    if (f.type === 'date' && d === 'today') out[f.name] = sdbTodayString(now);
    else if (f.type === 'datetime' && d === 'now') out[f.name] = sdbNowString(now);
    else out[f.name] = Array.isArray(d) ? d.slice() : d;
  }
  return out;
}

/** Append new values of tags fields to their options, creating the list when the field has none (SPEC §4). */
function sdbGrowTags(table, values) {
  for (const f of table.fields) {
    if (f.type !== 'tags' || !Array.isArray(values[f.name])) continue;
    if (!Array.isArray(f.options.options)) {
      // No options yet: start from the tags the rows already use, in row order, so none is left out.
      f.options.options = [];
      for (const r of table.rows) {
        const used = r.values[f.name];
        if (Array.isArray(used)) for (const v of used) if (typeof v === 'string' && !f.options.options.includes(v)) f.options.options.push(v);
      }
    }
    for (const v of values[f.name]) if (!f.options.options.includes(v)) f.options.options.push(v);
  }
}

function sdbTableOrThrow(db, tableName) {
  const t = db.tables.get(tableName);
  if (!t) throw new Error(`No table '${tableName}'`);
  return t;
}

/** Add a row; returns its primary key. An autoindex table gives it the next id. */
function sdbInsertRow(db, tableName, values) {
  const t = sdbTableOrThrow(db, tableName);
  if (t.rows.length >= SDB_MAX_ROWS) throw new Error(`${t.name} has ${SDB_MAX_ROWS} rows, the limit`);
  const keyField = t.fields.find((f) => f.name === t.primaryKey);
  const vals = {};
  for (const f of t.fields) {
    const v = values[f.name];
    if (f.type === 'autoindex' || sdbIsEmpty(v)) continue;
    vals[f.name] = Array.isArray(v) ? v.slice() : v;
  }
  if (keyField && keyField.type === 'autoindex') {
    const id = Number.isInteger(t.nextId) ? t.nextId : 1;
    vals[keyField.name] = id;
    t.nextId = id + 1;
  }
  sdbGrowTags(t, vals);
  t.rows.push({ values: vals, extra: {}, pos: null, cellPos: {} });
  return keyField ? vals[keyField.name] : null;
}

/** Change fields of the row with key pk; an empty value removes the field from the row. */
function sdbUpdateRow(db, tableName, pk, changes) {
  const t = sdbTableOrThrow(db, tableName);
  const row = sdbFindRow(t, pk);
  if (!row) throw new Error('That row no longer exists');
  const keyName = t.primaryKey;
  if (keyName && Object.prototype.hasOwnProperty.call(changes, keyName) && changes[keyName] !== pk) {
    const keyField = t.fields.find((f) => f.name === keyName);
    if (!keyField || keyField.type === 'autoindex' || sdbKeyIsReferenced(db, tableName, pk)) {
      throw new Error("The key can't change: other rows refer to this row");
    }
  }
  for (const f of t.fields) {
    if (!Object.prototype.hasOwnProperty.call(changes, f.name)) continue;
    const v = changes[f.name];
    if (sdbIsEmpty(v)) delete row.values[f.name];
    else row.values[f.name] = Array.isArray(v) ? v.slice() : v;
  }
  sdbGrowTags(t, changes);
}

/** What deleting a row would do: the row and the rows that block it (restrict). message: null when free to delete. */
function sdbPlanDelete(db, tableName, pk) {
  const t = sdbTableOrThrow(db, tableName);
  const row = sdbFindRow(t, pk);
  const blockers = [];
  for (const { table, field } of sdbRefsTo(db, tableName)) {
    const keys = table.rows
      .filter((r) => r.values[field.name] === pk && !(table === t && r === row))
      .map((r) => (table.primaryKey ? r.values[table.primaryKey] : null));
    if (keys.length) blockers.push({ table: table.name, field: field.name, keys });
  }
  const sentences = blockers.map((b) => {
    const n = b.keys.length;
    return `${n} ${n === 1 ? 'row' : 'rows'} in ${sdbTableLabel(db.tables.get(b.table))} ${n === 1 ? 'refers' : 'refer'} to this row in ${sdbTableLabel(t)}.`;
  });
  return { row, blockers, message: sentences.length ? `${sentences.join(' ')} Delete or reassign them first.` : null };
}

/**
 * Delete the row with key pk; refused while other rows refer to it. Returns what sdbRestoreRow needs to put it back:
 * { row, index, errors, fields } (errors: the problems the row already had, which don't stop an undo; fields: the columns
 * as they were).
 */
function sdbDeleteRow(db, tableName, pk) {
  const t = sdbTableOrThrow(db, tableName);
  const plan = sdbPlanDelete(db, tableName, pk);
  if (!plan.row) throw new Error('That row no longer exists');
  if (plan.message) throw new Error(plan.message);
  const { errors } = sdbCheckRowValues(db, tableName, plan.row.values, pk);
  const index = t.rows.indexOf(plan.row);
  t.rows.splice(index, 1);
  return { row: plan.row, index, errors, fields: t.fields.map(({ name, label, type }) => ({ name, label, type })) };
}

/**
 * Put a deleted row back where it was, with its key. The columns may have changed since: a value is converted as a
 * change of type would convert it, a new column gets its default, and a column that has gone is left out. Returns the
 * labels of the columns left out that had a value. Throws when the row no longer fits (SPEC §14.7).
 */
function sdbRestoreRow(db, tableName, { row, index, errors, fields }) {
  const t = sdbTableOrThrow(db, tableName);
  if (t.rows.length >= SDB_MAX_ROWS) throw new Error(`${sdbTableLabel(t)} has ${SDB_MAX_ROWS} rows, the limit`);
  if (t.primaryKey && sdbFindRow(t, row.values[t.primaryKey])) throw new Error('another row now has its place');
  const values = Object.assign({}, row.values);
  const same = new Set();
  for (const f of t.fields) {
    const old = fields.find((x) => x.name === f.name);
    if (old && old.type === f.type) same.add(f.name);
    else if (!old && f.default !== undefined && f.default !== null) values[f.name] = sdbDefaultFor(f, new Date());
    else if (old) {
      const r = sdbConvertValue(values[f.name], f, db);
      if (r.ok) values[f.name] = r.value;
    }
  }
  const gone = fields.filter((x) => !t.fields.some((f) => f.name === x.name));
  const lost = gone.filter((x) => !sdbIsEmpty(values[x.name])).map(sdbColumnLabel);
  for (const x of gone) delete values[x.name];
  const now = sdbCheckRowValues(db, tableName, values, null).errors;
  for (const f of t.fields) {
    if (same.has(f.name) && now[f.name] && now[f.name] !== errors[f.name]) throw new Error(`${sdbColumnLabel(f)}: ${now[f.name]}`);
  }
  t.rows.splice(Math.min(index, t.rows.length), 0, Object.assign({}, row, { values }));
  return lost;
}
