// Parse: YAML text into the model (DESIGN §5, §6.1), with a source position for every table, field, row, cell,
// query and view. It only builds the model and reports parse errors, aliases and wrong shapes; values, field
// options, names and the version are checked by validation.

const SDB_TOP_KEYS = ['version', 'tables', 'queries', 'views', 'default_table', 'default_query'];
const SDB_TABLE_KEYS = ['fields', 'rows', 'primary_key', 'next_id', 'label'];
const SDB_FIELD_LIFTED = ['type', 'label', 'required', 'unique', 'default'];
const SDB_QUERY_KEYS = ['description', 'sql', 'view'];
const SDB_ALIAS_MESSAGE = "Anchors and aliases (& and *) aren't supported";
const SDB_KEY_MESSAGE = "Keys must be text: put quotes round this one, such as 'null'";
const SDB_TAG_MESSAGE = "Tagged values such as !!timestamp or !!set aren't supported; write the value as plain text";

/** Parse a database file. Returns a Database without status (sdbValidate sets it). */
function sdbParse(text, name, path) {
  const source = String(text);
  const db = {
    name, path, version: undefined, tables: new Map(), queries: new Map(), views: new Map(),
    defaultTable: undefined, defaultQuery: undefined, problems: [], sourceHash: sdbHash(source), unknownKeys: [],
  };
  const lc = new YAML.LineCounter();
  const body = source.replace(/^\uFEFF/, '');
  const doc = YAML.parseDocument(body, { lineCounter: lc, uniqueKeys: true, prettyErrors: false });
  if (doc.errors.length) {
    for (const err of doc.errors) db.problems.push(sdbProblem('error', 'parse', sdbParseErrorMessage(err), sdbParseErrorPos(err, lc), []));
    return db;
  }
  const cx = { db, doc, lc, body, tainted: new Set() };
  if (doc.contents) sdbParseFindAliases(cx, doc.contents, []);
  const root = doc.contents;
  if (!YAML.isMap(root)) {
    sdbParseShapeError(cx, root, 'The file must be a map, starting with version: 1', []);
    return db;
  }
  for (const pair of root.items) {
    const key = sdbParseKey(pair);
    if (key === null) continue;
    const v = pair.value;
    if (!SDB_TOP_KEYS.includes(key)) db.unknownKeys.push({ key, pos: sdbParsePos(cx, pair.key) });
    // Collections that hold an alias are walked (the alias part is skipped inside); single values are skipped.
    else if (YAML.isAlias(v)) continue;
    else if (key === 'tables') sdbParseTables(cx, v);
    else if (key === 'queries') sdbParseQueries(cx, pair);
    else if (key === 'views') sdbParseViews(cx, pair);
    else if (sdbParseSkip(cx, v)) continue;
    else if (key === 'version') db.version = sdbParseJS(cx, v);
    else if (key === 'default_table') db.defaultTable = sdbParseJS(cx, v);
    else if (key === 'default_query') db.defaultQuery = sdbParseJS(cx, v);
  }
  return db;
}

// A YAML error's message, without a " at line X, column Y" suffix or code frame, should the library add one.
function sdbParseErrorMessage(err) {
  return String(err.message).replace(/ at line \d+, column \d+[\s\S]*$/, '');
}

function sdbParseErrorPos(err, lc) {
  if (Array.isArray(err.linePos) && err.linePos[0]) return err.linePos[0];
  return Array.isArray(err.pos) ? lc.linePos(err.pos[0]) : null;
}

// Report every alias, and mark each node holding one so the walk skips it. Nothing is expanded. Map keys are
// checked on the way.
function sdbParseFindAliases(cx, node, path) {
  if (YAML.isAlias(node)) {
    cx.db.problems.push(sdbProblem('error', 'schema', SDB_ALIAS_MESSAGE, sdbParsePos(cx, node), path));
    return true;
  }
  let found = false;
  if (YAML.isMap(node)) {
    sdbParseCheckKeys(cx, node, path);
    for (const pair of node.items) {
      const p = path.concat(YAML.isScalar(pair.key) ? String(pair.key.value) : '?');
      if (pair.key && sdbParseFindAliases(cx, pair.key, p)) found = true;
      if (pair.value && sdbParseFindAliases(cx, pair.value, p)) found = true;
    }
  } else if (YAML.isSeq(node)) {
    node.items.forEach((item, i) => {
      if (item && sdbParseFindAliases(cx, item, path.concat(i))) found = true;
    });
  }
  if (found) cx.tainted.add(node);
  return found;
}

// Every key in a map must be text (a null, list or map key would be dropped on save), and no two keys may read as
// the same text (1 and "1" would silently keep only the last).
function sdbParseCheckKeys(cx, map, path) {
  const seen = new Set();
  for (const pair of map.items) {
    if (YAML.isAlias(pair.key)) continue;
    const pos = sdbParsePos(cx, pair.key) || sdbParsePos(cx, pair.value) || sdbParsePos(cx, map);
    const key = sdbParseKey(pair);
    if (key === null) {
      cx.db.problems.push(sdbProblem('error', 'schema', SDB_KEY_MESSAGE, pos, path));
    } else if (seen.has(key)) {
      cx.db.problems.push(sdbProblem('error', 'parse', `The key '${key}' is used twice here`, pos, path.concat(key)));
    } else seen.add(key);
  }
}

// A value made only of text, numbers, booleans, null, lists and plain maps: not a Date, Set, Map or bytes from a tag.
function sdbParseIsPlain(v) {
  if (v === null || typeof v !== 'object') return true;
  if (Array.isArray(v)) return v.every(sdbParseIsPlain);
  const proto = Object.getPrototypeOf(v);
  return (proto === Object.prototype || proto === null) && Object.values(v).every(sdbParseIsPlain);
}

// The pair's key as text, or null when the key is missing, not a scalar, or holds an alias.
function sdbParseKey(pair) {
  if (!YAML.isScalar(pair.key) || pair.key.value === null || pair.key.value === undefined) return null;
  return String(pair.key.value);
}

function sdbParsePos(cx, node) {
  return node && Array.isArray(node.range) ? cx.lc.linePos(node.range[0]) : null;
}

// A node's plain value; a missing node (key: with nothing after it) is null. A node that is or holds an alias is
// never converted (that would expand it), whatever the caller checked: it reads as undefined.
function sdbParseJS(cx, node) {
  if (!node) return null;
  if (sdbParseSkip(cx, node)) return undefined;
  const v = node.toJS(cx.doc);
  if (sdbParseIsPlain(v)) return v;
  cx.db.problems.push(sdbProblem('error', 'schema', SDB_TAG_MESSAGE, sdbParsePos(cx, node), []));
  return undefined;
}

function sdbParseIsNull(node) {
  return !node || (YAML.isScalar(node) && node.value === null);
}

// A node may be skipped when it is, or holds, an alias: that was reported already.
function sdbParseSkip(cx, node) {
  return YAML.isAlias(node) || cx.tainted.has(node);
}

function sdbParseShapeError(cx, node, message, path, fallback) {
  cx.db.problems.push(sdbProblem('error', 'schema', message, sdbParsePos(cx, node) || sdbParsePos(cx, fallback), path));
}

function sdbParseTables(cx, node) {
  if (sdbParseIsNull(node)) return;
  if (!YAML.isMap(node)) return sdbParseShapeError(cx, node, 'tables must be a map of table names', ['tables']);
  for (const pair of node.items) {
    const name = sdbParseKey(pair);
    if (name === null || YAML.isAlias(pair.value)) continue;
    if (!YAML.isMap(pair.value)) {
      sdbParseShapeError(cx, pair.value, `Table ${name} must be a map with fields and rows`, ['tables', name], pair.key);
      continue;
    }
    cx.db.tables.set(name, sdbParseTable(cx, name, pair));
  }
}

function sdbParseTable(cx, name, tablePair) {
  const t = { name, label: undefined, fields: [], primaryKey: null, nextId: undefined, rows: [], pos: sdbParsePos(cx, tablePair.key), unknownKeys: [] };
  for (const pair of tablePair.value.items) {
    const key = sdbParseKey(pair);
    if (key === null) continue;
    const v = pair.value;
    if (!SDB_TABLE_KEYS.includes(key)) t.unknownKeys.push({ key, pos: sdbParsePos(cx, pair.key) });
    else if (YAML.isAlias(v)) continue;
    else if (key === 'fields') sdbParseFields(cx, t, pair);
    else if (key === 'rows') sdbParseRows(cx, t, pair);
    else if (sdbParseSkip(cx, v)) continue;
    else if (key === 'primary_key') t.primaryKey = sdbParseJS(cx, v);
    else if (key === 'next_id') t.nextId = sdbParseJS(cx, v);
    else if (key === 'label') t.label = sdbParseJS(cx, v);
  }
  return t;
}

function sdbParseFields(cx, t, fieldsPair) {
  const node = fieldsPair.value;
  if (sdbParseIsNull(node)) return;
  if (!YAML.isMap(node)) {
    return sdbParseShapeError(cx, node, `${t.name}: fields must be a map of field names`, ['tables', t.name, 'fields'], fieldsPair.key);
  }
  for (const pair of node.items) {
    const name = sdbParseKey(pair);
    if (name === null || sdbParseSkip(cx, pair.value)) continue;
    const path = ['tables', t.name, 'fields', name];
    if (!YAML.isMap(pair.value)) {
      sdbParseShapeError(cx, pair.value, `${t.name}.${name}: a field must be a map, such as { type: text }`, path, pair.key);
      continue;
    }
    t.fields.push(sdbParseField(cx, name, pair));
  }
}

function sdbParseField(cx, name, fieldPair) {
  const f = {
    name, type: undefined, label: undefined, required: false, unique: false, default: undefined,
    options: {}, pos: sdbParsePos(cx, fieldPair.key), keyPos: {},
  };
  for (const pair of fieldPair.value.items) {
    const key = sdbParseKey(pair);
    if (key === null) continue;
    f.keyPos[key] = sdbParsePos(cx, pair.key);
    const value = sdbParseJS(cx, pair.value);
    if (SDB_FIELD_LIFTED.includes(key)) f[key] = value;
    else f.options[key] = value;
  }
  return f;
}

function sdbParseRows(cx, t, rowsPair) {
  const node = rowsPair.value;
  if (sdbParseIsNull(node)) return;
  if (!YAML.isSeq(node)) {
    return sdbParseShapeError(cx, node, `${t.name}: rows must be a list`, ['tables', t.name, 'rows'], rowsPair.key);
  }
  node.items.forEach((item, i) => {
    if (sdbParseSkip(cx, item)) return;
    if (!YAML.isMap(item)) {
      sdbParseShapeError(cx, item, `${t.name}: each row must be a map, such as { id: 1 }`, ['tables', t.name, 'rows', i], node);
      return;
    }
    const row = { values: {}, extra: {}, pos: sdbParsePos(cx, item), cellPos: {} };
    for (const pair of item.items) {
      const key = sdbParseKey(pair);
      if (key === null) continue;
      row.values[key] = sdbParseJS(cx, pair.value);
      row.cellPos[key] = sdbParsePos(cx, pair.value) || sdbParsePos(cx, pair.key);
    }
    t.rows.push(row);
  });
}

function sdbParseQueries(cx, queriesPair) {
  const node = queriesPair.value;
  if (sdbParseIsNull(node)) return;
  if (!YAML.isMap(node)) return sdbParseShapeError(cx, node, 'queries must be a map of query names', ['queries'], queriesPair.key);
  for (const pair of node.items) {
    const name = sdbParseKey(pair);
    if (name === null || sdbParseSkip(cx, pair.value)) continue;
    const q = { name, description: undefined, sql: undefined, view: undefined, pos: sdbParsePos(cx, pair.key), unknownKeys: [] };
    // A query that isn't a map keeps sql undefined; validation reports that it needs sql.
    for (const qp of YAML.isMap(pair.value) ? pair.value.items : []) {
      const key = sdbParseKey(qp);
      if (key === null) continue;
      if (!SDB_QUERY_KEYS.includes(key)) q.unknownKeys.push({ key, pos: sdbParsePos(cx, qp.key) });
      else q[key] = key === 'sql' ? sdbParseSql(cx, qp.value) : sdbParseJS(cx, qp.value);
    }
    if (typeof q.sql === 'string') q.sql = q.sql.trim();
    cx.db.queries.set(name, q);
  }
}

// A > folded block turns line breaks into spaces, so a -- comment would swallow the rest of the query. When the
// text has one, the block is read again as | literal, keeping its line breaks; otherwise it folds as usual.
function sdbParseSql(cx, node) {
  return sdbSqlFromNode(cx.body, node, sdbParseJS(cx, node));
}

/** value, or for a > folded scalar holding '--', the same block read as | literal from text (the YAML it came from). */
function sdbSqlFromNode(text, node, value) {
  if (typeof value !== 'string' || !value.includes('--') || !YAML.isScalar(node) || node.type !== 'BLOCK_FOLDED') return value;
  const literal = YAML.parse(text.slice(node.range[0], node.range[2]).replace(/^>/, '|'));
  return typeof literal === 'string' ? literal : value;
}

function sdbParseViews(cx, viewsPair) {
  const node = viewsPair.value;
  if (sdbParseIsNull(node)) return;
  if (!YAML.isMap(node)) return sdbParseShapeError(cx, node, 'views must be a map of view names', ['views'], viewsPair.key);
  for (const pair of node.items) {
    const name = sdbParseKey(pair);
    if (name === null || sdbParseSkip(cx, pair.value)) continue;
    cx.db.views.set(name, { name, settings: sdbParseJS(cx, pair.value), pos: sdbParsePos(cx, pair.key) });
  }
}
