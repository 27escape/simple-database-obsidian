// Schema validation (SPEC §3–§5): names, keys, field types and options, defaults, primary keys, saved queries and
// views. It appends problems to db.problems and sets each table's primaryKey. Rows are checked elsewhere.

const SDB_VIEW_TYPES = ['table', 'list', 'cards', 'template'];
const SDB_NO_UNIQUE_TYPES = ['boolean', 'tags', 'multichoice'];
const SDB_DEFAULT_WORDS = { date: 'today', datetime: 'now' };

/** Check the schema of a parsed database. Appends to db.problems; sets table.primaryKey. */
function sdbValidateSchema(db) {
  const add = (severity, message, pos, path) => db.problems.push(sdbProblem(severity, 'schema', message, pos, path));
  for (const u of db.unknownKeys) add('error', sdbUnknownKeyMessage(u.key, SDB_TOP_KEYS), u.pos, [u.key]);
  // Every primary key is set before any ref checkDef runs, so references can point forwards.
  const declared = new Map();
  for (const t of db.tables.values()) {
    declared.set(t.name, t.primaryKey);
    sdbSchemaSetKey(t);
  }
  for (const t of db.tables.values()) sdbSchemaTable(db, t, declared.get(t.name), add);
  for (const q of db.queries.values()) sdbSchemaQuery(q, add);
  for (const v of db.views.values()) {
    const type = v.settings && typeof v.settings === 'object' ? v.settings.type : undefined;
    if (!SDB_VIEW_TYPES.includes(type)) add('error', `Saved view '${v.name}' needs a type: table, list, cards or template`, v.pos, ['views', v.name]);
  }
  if (db.defaultTable !== undefined && db.defaultTable !== null && typeof db.defaultTable !== 'string') {
    add('error', 'default_table must be the name of a table', null, ['default_table']);
  } else if (typeof db.defaultTable === 'string' && !db.tables.has(db.defaultTable)) {
    add('warning', `default_table names a missing table '${db.defaultTable}'`, null, ['default_table']);
  }
  if (db.defaultQuery !== undefined && db.defaultQuery !== null && typeof db.defaultQuery !== 'string') {
    add('error', 'default_query must be the name of a saved query', null, ['default_query']);
  }
}

// primaryKey: the autoindex field's name (the first, if there are several), else primary_key, else null.
function sdbSchemaSetKey(t) {
  const auto = t.fields.find((f) => f.type === 'autoindex');
  if (auto) t.primaryKey = auto.name;
  else t.primaryKey = typeof t.primaryKey === 'string' && t.primaryKey !== '' ? t.primaryKey : null;
}

function sdbSchemaTable(db, t, declaredKey, add) {
  const tpath = ['tables', t.name];
  const say = (message, severity = 'error', pos = t.pos, path = tpath) => add(severity, `${t.name}: ${message}`, pos, path);
  if (!SDB_NAME_RE.test(t.name)) add('error', sdbSchemaBadName(t.name), t.pos, tpath);
  for (const u of t.unknownKeys) say(sdbUnknownKeyMessage(u.key, SDB_TABLE_KEYS), 'error', u.pos);
  if (t.label !== undefined && t.label !== null && typeof t.label !== 'string') say('label must be text');
  for (const f of t.fields) {
    if (!SDB_NAME_RE.test(f.name)) add('error', `${t.name}.${f.name}: ${sdbSchemaBadName(f.name)}`, f.pos, tpath.concat('fields', f.name));
    sdbSchemaField(db, t, f, add);
  }
  const autos = t.fields.filter((f) => f.type === 'autoindex').map((f) => f.name);
  if (autos.length > 1) say(`only one autoindex field per table (${autos.join(', ')})`);
  if (autos.length && declaredKey !== undefined && declaredKey !== null) say("primary_key isn't used with an autoindex field");
  else if (!autos.length) sdbSchemaPrimaryKey(t, say);
  if (!autos.length && t.nextId !== undefined) {
    say('next_id is only used with an autoindex field, and is dropped on the next save', 'warning');
  }
}

function sdbSchemaBadName(name) {
  return `'${name}' isn't a valid name: use letters, digits and _, starting with a letter`;
}

function sdbSchemaPrimaryKey(t, say) {
  if (t.primaryKey === null) return say('needs an autoindex field or a primary_key');
  const f = t.fields.find((x) => x.name === t.primaryKey);
  if (!f) return say(`primary_key names a missing field '${t.primaryKey}'`);
  if (f.type !== 'text' && f.type !== 'number') return say('the primary key must be a text or number field');
  if (f.required !== true || f.unique !== true) say(`the primary key field '${f.name}' must be required and unique`);
}

function sdbSchemaField(db, t, f, add) {
  const path = ['tables', t.name, 'fields', f.name];
  const say = (message, key) => add('error', `${t.name}.${f.name}: ${message}`, (key && f.keyPos[key]) || f.pos, path);
  const known = typeof f.type === 'string' && Object.prototype.hasOwnProperty.call(sdbFieldTypes, f.type);
  if (f.type === undefined || f.type === null) say('needs a type');
  else if (!known) {
    const near = sdbClosest(String(f.type), Object.keys(sdbFieldTypes));
    say(`Unknown field type '${f.type}'${near ? `; did you mean '${near}'?` : ''}`, 'type');
  }
  if (typeof f.required !== 'boolean') say('required must be true or false', 'required');
  if (typeof f.unique !== 'boolean') say('unique must be true or false', 'unique');
  if (f.label !== undefined && typeof f.label !== 'string') say('label must be text', 'label');
  if (!known) return;
  const type = sdbFieldTypes[f.type];
  const allowed = SDB_FIELD_LIFTED.concat(type.options);
  for (const key of Object.keys(f.options)) {
    if (!type.options.includes(key)) say(sdbUnknownKeyMessage(key, allowed), key);
  }
  const defProblems = type.checkDef(f, db);
  for (const m of defProblems) say(m);
  if (f.unique === true && SDB_NO_UNIQUE_TYPES.includes(f.type)) say(`unique isn't supported on ${f.type} fields`, 'unique');
  if (f.type === 'autoindex') {
    if (f.required === true || f.unique === true || f.default !== undefined) say('an autoindex field takes no options except label');
  } else if (defProblems.length === 0 && f.default !== undefined && f.default !== null && f.default !== SDB_DEFAULT_WORDS[f.type]) {
    const r = type.check(f.default, f, db);
    if (!r.ok) say(`default: ${r.message}`, 'default');
  }
}

function sdbSchemaQuery(q, add) {
  const path = ['queries', q.name];
  if (typeof q.sql !== 'string' || q.sql === '') add('error', `Saved query '${q.name}' needs sql`, q.pos, path);
  if (q.description !== undefined && q.description !== null && typeof q.description !== 'string') {
    add('error', `Saved query '${q.name}': description must be text`, q.pos, path);
  }
  if (q.view !== undefined && q.view !== null && !SDB_VIEW_TYPES.includes(q.view)) {
    add('error', `Saved query '${q.name}': view must be table, list, cards or template`, q.pos, path);
  }
  for (const u of q.unknownKeys) add('error', `Saved query '${q.name}': ${sdbUnknownKeyMessage(u.key, SDB_QUERY_KEYS)}`, u.pos, path);
}
