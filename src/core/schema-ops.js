// Schema operations (SPEC §9 "Schema changes on tables with data", DESIGN §9.3): apply staged changes to a Database
// in place, in order. Keys that name a field or table follow a rename (primary_key, display, table, default_table,
// and saved queries and views when asked); a key field can't be removed or change type; an autoindex field comes
// only with a new table. The first refused operation throws, so a save never half-applies. Pure.

/** A FieldDef in the shape parse.js makes. */
function sdbNewField(spec) {
  return {
    name: spec.name, type: spec.type, label: typeof spec.label === 'string' && spec.label !== '' ? spec.label : undefined,
    required: spec.required === true, unique: spec.unique === true, default: spec.default,
    options: Object.assign({}, spec.options || {}), pos: null, keyPos: {},
  };
}

/** Apply ops to db in place. ctx: { now: Date, updateQueries: boolean }. Returns { failed } (values not converted). */
function sdbApplySchemaOps(db, ops, ctx = {}) {
  const run = { db, now: ctx.now || new Date(), updateQueries: ctx.updateQueries !== false, failed: [] };
  for (const op of ops) {
    const fn = SDB_SCHEMA_OPS[op.op];
    if (!fn) throw new Error(`Unknown change '${op.op}'`);
    fn(run, op);
  }
  return { failed: run.failed };
}

function sdbOpTable(db, name) {
  const t = db.tables.get(name);
  if (!t) throw new Error(`No table called ${name}`);
  return t;
}

function sdbOpField(t, name) {
  const f = t.fields.find((x) => x.name === name);
  if (!f) throw new Error(`${t.name} has no field called ${name}`);
  return f;
}

function sdbOpName(name) {
  if (typeof name !== 'string' || !SDB_NAME_RE.test(name)) throw new Error(sdbSchemaBadName(String(name)));
}

function sdbOpType(type) {
  if (type === 'autoindex') throw new Error('An autoindex field comes only with a new table');
  if (typeof type !== 'string' || !Object.prototype.hasOwnProperty.call(sdbFieldTypes, type)) throw new Error(`Unknown field type '${type}'`);
}

// A default as a row value: today and now resolved.
function sdbDefaultFor(f, now) {
  if (f.type === 'date' && f.default === 'today') return sdbTodayString(now);
  if (f.type === 'datetime' && f.default === 'now') return sdbNowString(now);
  return Array.isArray(f.default) ? f.default.slice() : f.default;
}

// Ref fields (in any table) that point at tableName: [{ table, field }].
function sdbOpRefsTo(db, tableName) {
  const out = [];
  for (const t of db.tables.values()) {
    for (const f of t.fields) if (f.type === 'ref' && (f.options || {}).table === tableName) out.push({ table: t, field: f });
  }
  return out;
}

// Saved query SQL after a rename, worked out against the schema as it is before the rename. Unbindable SQL stays.
function sdbOpRenamedQueries(run, rename) {
  if (!run.updateQueries) return [];
  const out = [];
  for (const q of run.db.queries.values()) {
    if (typeof q.sql !== 'string') continue;
    const next = sdbRenameInSql(run.db, q.sql, rename);
    if (next !== null && next !== q.sql) out.push([q, next]);
  }
  return out;
}

const SDB_SCHEMA_OPS = {
  addTable(run, op) {
    const db = run.db;
    sdbOpName(op.table);
    if (db.tables.has(op.table)) throw new Error(`There is already a table called ${op.table}`);
    const key = op.key || { name: 'id', type: 'autoindex' };
    sdbOpName(key.name);
    if (!['autoindex', 'text', 'number'].includes(key.type)) throw new Error('A table key is an autoindex, text or number field');
    const auto = key.type === 'autoindex';
    db.tables.set(op.table, {
      name: op.table, label: typeof op.label === 'string' && op.label ? op.label : undefined,
      fields: [sdbNewField({ name: key.name, type: key.type, required: !auto, unique: !auto })],
      primaryKey: key.name, nextId: auto ? 1 : undefined, rows: [], pos: null, unknownKeys: [],
    });
  },

  removeTable(run, op) {
    const db = run.db;
    const t = sdbOpTable(db, op.table);
    const refs = sdbOpRefsTo(db, t.name).filter((r) => r.table !== t).map((r) => `${r.table.name}.${r.field.name}`);
    if (refs.length) throw new Error(`${t.name} can't be removed: ${refs.join(', ')} ${refs.length === 1 ? 'refers' : 'refer'} to it`);
    db.tables.delete(t.name);
    if (db.defaultTable === t.name) db.defaultTable = undefined;
  },

  renameTable(run, op) {
    const db = run.db;
    const t = sdbOpTable(db, op.table);
    if (op.to === t.name) return;
    sdbOpName(op.to);
    if (db.tables.has(op.to)) throw new Error(`There is already a table called ${op.to}`);
    const queries = sdbOpRenamedQueries(run, { table: t.name, to: op.to });
    const old = t.name;
    const entries = [...db.tables.entries()].map(([k, v]) => (k === old ? [op.to, v] : [k, v]));
    db.tables.clear();
    for (const [k, v] of entries) db.tables.set(k, v);
    t.name = op.to;
    for (const { field } of sdbOpRefsTo(db, old)) field.options.table = op.to;
    if (db.defaultTable === old) db.defaultTable = op.to;
    for (const [q, sql] of queries) q.sql = sql;
  },

  addField(run, op) {
    const t = sdbOpTable(run.db, op.table);
    const spec = op.field || {};
    sdbOpName(spec.name);
    if (t.fields.some((f) => f.name === spec.name)) throw new Error(`${t.name} already has a field called ${spec.name}`);
    sdbOpType(spec.type);
    if (t.fields.length >= SDB_MAX_FIELDS) throw new Error(`${t.name} can't have more than ${SDB_MAX_FIELDS} fields`);
    const f = sdbNewField(spec);
    t.fields.push(f);
    if (f.default === undefined || f.default === null) return;
    for (const row of t.rows) if (sdbIsEmpty(row.values[f.name])) row.values[f.name] = sdbDefaultFor(f, run.now);
  },

  removeField(run, op) {
    const t = sdbOpTable(run.db, op.table);
    const f = sdbOpField(t, op.field);
    if (f.name === t.primaryKey) throw new Error(`${t.name}.${f.name} can't be removed: it is the table's key`);
    t.fields.splice(t.fields.indexOf(f), 1);
    for (const row of t.rows) delete row.values[f.name];
    for (const { field } of sdbOpRefsTo(run.db, t.name)) if (field.options.display === f.name) delete field.options.display;
  },

  renameField(run, op) {
    const t = sdbOpTable(run.db, op.table);
    const f = sdbOpField(t, op.field);
    if (op.to === f.name) return;
    sdbOpName(op.to);
    if (t.fields.some((x) => x.name === op.to)) throw new Error(`${t.name} already has a field called ${op.to}`);
    const queries = sdbOpRenamedQueries(run, { table: t.name, field: f.name, to: op.to });
    const old = f.name;
    for (const row of t.rows) {
      if (!Object.prototype.hasOwnProperty.call(row.values, old)) continue;
      row.values[op.to] = row.values[old];
      delete row.values[old];
    }
    f.name = op.to;
    if (t.primaryKey === old) t.primaryKey = op.to;
    for (const { field } of sdbOpRefsTo(run.db, t.name)) if (field.options.display === old) field.options.display = op.to;
    for (const [q, sql] of queries) q.sql = sql;
    if (!run.updateQueries) return;
    for (const v of run.db.views.values()) {
      const s = v.settings;
      if (!s || typeof s !== 'object') continue;
      if (Array.isArray(s.fields)) s.fields = s.fields.map((x) => (x === old ? op.to : x));
      if (Array.isArray(s.sort)) for (const item of s.sort) if (item && item.field === old) item.field = op.to;
    }
  },

  changeType(run, op) {
    const t = sdbOpTable(run.db, op.table);
    const f = sdbOpField(t, op.field);
    if (f.name === t.primaryKey) throw new Error(`${t.name}.${f.name} can't change type: it is the table's key`);
    sdbOpType(op.type);
    const next = Object.assign({}, f, { type: op.type, options: Object.assign({}, op.options || {}) });
    const keys = [];
    for (const row of t.rows) {
      const v = row.values[f.name];
      if (sdbIsEmpty(v)) continue;
      const r = sdbConvertValue(v, next, run.db);
      if (!r.ok) keys.push(t.primaryKey ? row.values[t.primaryKey] : null);
      else if (r.value === null) delete row.values[f.name];
      else row.values[f.name] = r.value;
    }
    f.type = op.type;
    f.options = next.options;
    if (f.default !== undefined && f.default !== null) {
      const word = f.default === 'today' || f.default === 'now';
      const fits = word ? SDB_DEFAULT_WORDS[f.type] === f.default : sdbConvertValue(f.default, f, run.db);
      if (word ? !fits : !fits.ok) f.default = undefined;
      else if (!word) f.default = fits.value;
    }
    if (keys.length) run.failed.push({ table: t.name, field: f.name, keys });
  },

  changeField(run, op) {
    const t = sdbOpTable(run.db, op.table);
    const f = sdbOpField(t, op.field);
    const set = op.set || {};
    if ('label' in set) f.label = typeof set.label === 'string' && set.label !== '' ? set.label : undefined;
    if ('required' in set) f.required = set.required === true;
    if ('unique' in set) f.unique = set.unique === true;
    if ('default' in set) f.default = set.default === '' || set.default === null ? undefined : set.default;
    if ('options' in set) f.options = Object.assign({}, set.options || {});
  },

  reorder(run, op) {
    const t = sdbOpTable(run.db, op.table);
    const order = Array.isArray(op.order) ? op.order : [];
    const same = order.length === t.fields.length && new Set(order).size === order.length && order.every((n) => t.fields.some((f) => f.name === n));
    if (!same) throw new Error(`The new order must list every field of ${t.name} once`);
    t.fields = order.map((n) => t.fields.find((f) => f.name === n));
  },
};

/** One line for the staged list. */
function sdbDescribeOp(op) {
  switch (op.op) {
    case 'addTable': return `Add table ${op.table}`;
    case 'removeTable': return `Remove table ${op.table}`;
    case 'renameTable': return `Rename table ${op.table} to ${op.to}`;
    case 'addField': return `Add field ${op.table}.${op.field.name} (${op.field.type})`;
    case 'removeField': return `Remove field ${op.table}.${op.field}`;
    case 'renameField': return `Rename field ${op.table}.${op.field} to ${op.to}`;
    case 'changeType': return `Change ${op.table}.${op.field} to ${op.type}`;
    case 'changeField': return `Change ${op.table}.${op.field}`;
    case 'reorder': return `Reorder fields of ${op.table}`;
    default: return op.op;
  }
}
