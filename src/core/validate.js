// Validation passes in order (DESIGN §6.1): version, stop on a parse error, schema, rows, primary keys and repair,
// integrity, limits, saved queries and views (warnings only), then status. status is 'readonly' exactly when some problem is an error.

/** Validate a parsed database in place and return it. */
function sdbValidate(db) {
  const parseFailed = db.problems.some((p) => p.kind === 'parse');
  // A file that couldn't be parsed shows only its parse errors.
  if (!parseFailed) {
    sdbValidateVersion(db);
    sdbValidateSchema(db);
    sdbValidateRows(db);
    for (const t of db.tables.values()) sdbValidateKeys(db, t);
    sdbValidateIntegrity(db);
    sdbValidateLimits(db);
    sdbValidateQueries(db);
    sdbValidateViews(db);
  }
  db.status = db.problems.some((p) => p.severity === 'error') ? 'readonly' : 'ok';
  return db;
}

/** Parse and validate a database file. */
function sdbLoadDatabase(text, name, path) {
  return sdbValidate(sdbParse(text, name, path));
}

function sdbValidateVersion(db) {
  const add = (severity, message) => db.problems.push(sdbProblem(severity, 'version', message, null, ['version']));
  if (db.version === undefined) {
    db.version = 1;
    return add('warning', 'No version key: read as version 1, and version: 1 is written on the next save');
  }
  if (!Number.isInteger(db.version) || db.version < 1) return add('error', 'version must be a whole number, such as 1');
  if (db.version > SDB_FORMAT_VERSION) add('error', `This file is version ${db.version}; update Simple DB to open it`);
}

// Primary keys: empty or bad keys, duplicates, then (autoindex) missing ids and next_id. Duplicates are found
// before missing ids are given, so a given id can never be the cause of a clash.
function sdbValidateKeys(db, t) {
  const f = t.primaryKey ? t.fields.find((x) => x.name === t.primaryKey) : null;
  if (!f || !sdbUsableType(f, db)) return;
  const tpath = ['tables', t.name];
  const err = (message, pos, path) => db.problems.push(sdbProblem('error', 'schema', message, pos, path));
  const repair = (message, pos, path) => db.problems.push(sdbProblem('warning', 'repair', message, pos, path));
  const auto = f.type === 'autoindex';
  const seen = new Map();
  const missing = [];
  t.rows.forEach((row, i) => {
    const raw = row.values[f.name];
    const v = sdbValidValue(f, raw, db);
    if (v === undefined) {
      if (auto && sdbIsEmpty(raw)) return missing.push([row, i]);
      const line = row.pos ? `at line ${row.pos.line}` : `${i + 1}`;
      return err(`${t.name} row ${line}: the primary key '${f.name}' is empty or not valid`, row.cellPos[f.name] || row.pos, tpath.concat('rows', i));
    }
    if (!seen.has(v)) return seen.set(v, row);
    const lines = `lines ${sdbLineOf(seen.get(v))} and ${sdbLineOf(row)}`;
    err(`${t.name}: two rows have ${f.name} ${v} (${lines})`, row.pos, tpath.concat('rows', i));
  });
  if (!auto) return;
  let largest = 0;
  for (const v of seen.keys()) largest = Math.max(largest, v);
  const stale = !Number.isInteger(t.nextId) || t.nextId <= largest;
  let next = stale ? largest + 1 : t.nextId;
  for (const [row, i] of missing) {
    row.values[f.name] = next;
    repair(`${t.name} row at line ${sdbLineOf(row)} has no ${f.name}; it gets ${f.name} ${next} on the next save`, row.pos, tpath.concat('rows', i));
    next += 1;
  }
  t.nextId = next;
  if (stale) repair(`${t.name}: next_id raised to ${next} on the next save`, t.pos, tpath.concat('next_id'));
}

function sdbLineOf(row) {
  return row.pos ? row.pos.line : '?';
}

function sdbValidateLimits(db) {
  for (const t of db.tables.values()) {
    const add = (message) => db.problems.push(sdbProblem('warning', 'limit', message, t.pos, ['tables', t.name]));
    if (t.fields.length > SDB_MAX_FIELDS) add(`${t.name} has ${t.fields.length} fields; the limit is ${SDB_MAX_FIELDS}, so no more can be added`);
    if (t.rows.length > SDB_MAX_ROWS) add(`${t.name} has ${t.rows.length} rows; the limit is ${SDB_MAX_ROWS}, so no more can be added`);
  }
}
