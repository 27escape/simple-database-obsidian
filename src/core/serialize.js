// Serialize (DESIGN §6.2): the model to YAML text, generated rather than patched, so the same data always gives the
// same file. It writes whatever model it is given; refusing a read-only database is the save pipeline's job.

const SDB_YAML_OUT = { indent: 2, indentSeq: true, lineWidth: 0, minContentWidth: 0, singleQuote: false, flowCollectionPadding: true, doubleQuotedMinMultiLineLength: Infinity };
const SDB_QUOTE_START = /^[-+.\d]/;
const SDB_QUOTE_WORDS = /^(y|n|yes|no|on|off|true|false|null|~)$/i;

// The library pads flow lists and flow maps alike; the file format (SPEC §11) pads maps, { id: 1 }, but not lists,
// [fantasy]. A flow list renders unpadded and a flow map padded, whatever they sit inside.
class SdbFlowSeq extends YAML.YAMLSeq {
  toString(ctx, onComment, onChompKeep) {
    return super.toString(ctx && Object.assign({}, ctx, { flowCollectionPadding: '' }), onComment, onChompKeep);
  }
}
class SdbFlowMap extends YAML.YAMLMap {
  toString(ctx, onComment, onChompKeep) {
    return super.toString(ctx && Object.assign({}, ctx, { flowCollectionPadding: ' ' }), onComment, onChompKeep);
  }
}

/** The database as YAML text, ending with a newline. */
function sdbSerialize(db) {
  const doc = new YAML.Document();
  const root = new YAML.YAMLMap();
  const put = (map, key, node, blank) => {
    const k = new YAML.Scalar(key);
    if (blank && map.items.length > 0) k.spaceBefore = true;
    map.items.push(new YAML.Pair(k, node));
  };
  put(root, 'version', new YAML.Scalar(SDB_FORMAT_VERSION));
  if (db.defaultTable !== undefined && db.defaultTable !== null) put(root, 'default_table', sdbSerString(db.defaultTable), true);
  if (db.defaultQuery !== undefined && db.defaultQuery !== null) put(root, 'default_query', sdbSerString(db.defaultQuery), true);
  const tables = new YAML.YAMLMap();
  if (db.tables.size === 0) tables.flow = true;
  for (const t of db.tables.values()) put(tables, t.name, sdbSerTable(t), true);
  put(root, 'tables', tables, true);
  if (db.queries.size > 0) {
    const queries = new YAML.YAMLMap();
    for (const q of db.queries.values()) put(queries, q.name, sdbSerQuery(q), true);
    put(root, 'queries', queries, true);
  }
  if (db.views.size > 0) {
    const views = new YAML.YAMLMap();
    for (const v of db.views.values()) put(views, v.name, sdbSerValue(v.settings, false), false);
    put(root, 'views', views, true);
  }
  doc.contents = root;
  const out = doc.toString(SDB_YAML_OUT);
  return out.endsWith('\n') ? out : out + '\n';
}

const SDB_BLOCK_SAFE = (s) => /^\S/.test(s) && !/^[ \t]+$/m.test(s) && !/\n\n$/.test(s);

// A string scalar: the library's choice of style, but double-quoted when it could be read back as something else. Text
// of several lines stays readable as a block where that reads back exactly (outside rows and lists, no stray spaces),
// and is otherwise quoted on one line.
function sdbSerString(s, forceQuote) {
  const node = new YAML.Scalar(s);
  if (forceQuote || (s.includes('\n') && !SDB_BLOCK_SAFE(s)) || SDB_QUOTE_START.test(s) || SDB_QUOTE_WORDS.test(s)) node.type = YAML.Scalar.QUOTE_DOUBLE;
  return node;
}

// Any plain value. Lists are always flow; maps are flow when flow is true (and everything inside a flow map is too).
function sdbSerValue(v, flow) {
  if (typeof v === 'string') return sdbSerString(v, flow && v.includes('\n'));
  if (Array.isArray(v)) {
    const seq = new SdbFlowSeq();
    seq.flow = true;
    for (const item of v) seq.items.push(sdbSerValue(item, true));
    return seq;
  }
  if (v && typeof v === 'object') {
    const map = flow ? new SdbFlowMap() : new YAML.YAMLMap();
    map.flow = flow;
    for (const [k, x] of Object.entries(v)) map.items.push(new YAML.Pair(new YAML.Scalar(k), sdbSerValue(x, flow)));
    return map;
  }
  return new YAML.Scalar(v === undefined ? null : v);
}

function sdbSerMap(entries) {
  const map = new YAML.YAMLMap();
  for (const [k, node] of entries) map.items.push(new YAML.Pair(new YAML.Scalar(k), node));
  return map;
}

function sdbSerTable(t) {
  const keyField = t.primaryKey ? t.fields.find((f) => f.name === t.primaryKey) : null;
  const auto = !!keyField && keyField.type === 'autoindex';
  const entries = [];
  if (t.label !== undefined && t.label !== null) entries.push(['label', sdbSerString(String(t.label))]);
  if (t.primaryKey && !auto) entries.push(['primary_key', sdbSerString(t.primaryKey)]);
  if (auto) entries.push(['next_id', new YAML.Scalar(t.nextId)]);
  const fields = sdbSerMap(t.fields.map((f) => [f.name, sdbSerField(f)]));
  if (t.fields.length === 0) fields.flow = true;
  entries.push(['fields', fields]);
  const rows = new YAML.YAMLSeq();
  for (const row of sdbSerSortRows(t, keyField)) rows.items.push(sdbSerRow(t, row));
  if (t.rows.length === 0) rows.flow = true;
  entries.push(['rows', rows]);
  return sdbSerMap(entries);
}

function sdbSerField(f) {
  const entries = [['type', sdbSerString(String(f.type))]];
  if (f.label !== undefined && f.label !== null) entries.push(['label', sdbSerString(String(f.label))]);
  const type = sdbFieldTypes[f.type];
  for (const key of type ? type.options : []) {
    const v = f.options[key];
    if (v === undefined || v === null) continue;
    // patterns is a block list of block entries; every other list in a field is flow.
    if (key === 'patterns' && Array.isArray(v)) {
      const seq = new YAML.YAMLSeq();
      for (const p of v) seq.items.push(sdbSerValue(p, false));
      entries.push([key, seq]);
    } else entries.push([key, sdbSerValue(v, false)]);
  }
  if (f.required === true) entries.push(['required', new YAML.Scalar(true)]);
  if (f.unique === true) entries.push(['unique', new YAML.Scalar(true)]);
  if (f.default !== undefined && f.default !== null) entries.push(['default', sdbSerValue(f.default, false)]);
  return sdbSerMap(entries);
}

// Rows in primary-key order: numbers numerically, text by code point. Rows without a usable key keep file order, last.
function sdbSerSortRows(t, keyField) {
  if (!keyField) return t.rows.slice();
  const k = keyField.name;
  const has = (r) => typeof r.values[k] === 'number' || typeof r.values[k] === 'string';
  const cmp = (a, b) => {
    const x = a.values[k];
    const y = b.values[k];
    if (typeof x === 'number' && typeof y === 'number') return x - y;
    if (typeof x === 'number') return -1;
    if (typeof y === 'number') return 1;
    return sdbCompareCodePoints(x, y);
  };
  return t.rows.filter(has).sort(cmp).concat(t.rows.filter((r) => !has(r)));
}

function sdbSerRow(t, row) {
  const map = new SdbFlowMap();
  map.flow = true;
  const add = (k, node) => map.items.push(new YAML.Pair(new YAML.Scalar(k), node));
  for (const f of t.fields) {
    const v = row.values[f.name];
    if (v === null || v === undefined) continue;
    add(f.name, sdbSerCell(f, v));
  }
  for (const [k, v] of Object.entries(row.extra)) add(k, sdbSerValue(v, true));
  return map;
}

function sdbSerCell(f, v) {
  if (typeof v === 'string') return sdbSerString(v, f.type === 'date' || f.type === 'datetime' || v.includes('\n'));
  const decimals = f.type === 'float' ? f.options.decimals : undefined;
  if (typeof v === 'number' && Number.isInteger(decimals) && decimals > 0) {
    const node = new YAML.Scalar(v);
    node.minFractionDigits = decimals;
    return node;
  }
  return sdbSerValue(v, true);
}

function sdbSerQuery(q) {
  const entries = [];
  if (q.description !== undefined && q.description !== null) entries.push(['description', sdbSerString(String(q.description))]);
  if (typeof q.sql === 'string') {
    const sql = sdbSerString(q.sql);
    if (q.sql.includes('\n') && SDB_BLOCK_SAFE(q.sql)) sql.type = YAML.Scalar.BLOCK_LITERAL;
    entries.push(['sql', sql]);
  }
  if (q.view !== undefined && q.view !== null) entries.push(['view', sdbSerString(String(q.view))]);
  return sdbSerMap(entries);
}
