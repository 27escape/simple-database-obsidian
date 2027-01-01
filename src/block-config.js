// sdb block settings (SPEC §7, §8; DESIGN §8.1): read and check the block's YAML, merge a saved layout and the
// saved query's default view under the block's own keys, and check saved views on load. Pure.

const SDB_VIEW_SHARED_KEYS = ['fields', 'sort', 'template', 'template_file', 'template_before', 'template_before_file',
  'template_after', 'template_after_file', 'template_empty', 'mobile_fallback', 'image_size'];
const SDB_BLOCK_KEYS = ['db', 'query', 'sql', 'params', 'view', 'editable', 'add_button', 'layout'].concat(SDB_VIEW_SHARED_KEYS);
const SDB_SAVED_VIEW_KEYS = ['type'].concat(SDB_VIEW_SHARED_KEYS);
const SDB_TEXT_KEYS = ['template', 'template_file', 'template_before', 'template_before_file', 'template_after',
  'template_after_file', 'template_empty'];

/** Read an sdb block's text: { ok: true, block } or { ok: false, message }. */
function sdbParseBlock(source) {
  const fail = (message) => ({ ok: false, message });
  const lc = new YAML.LineCounter();
  let doc;
  let obj;
  try {
    doc = YAML.parseDocument(String(source), { lineCounter: lc, uniqueKeys: true, prettyErrors: false });
    if (doc.errors.length) {
      const err = doc.errors[0];
      const pos = sdbParseErrorPos(err, lc);
      const where = pos ? `line ${pos.line}, column ${pos.col}: ` : '';
      return fail(`The sdb block isn't valid YAML: ${where}${sdbParseErrorMessage(err)}`);
    }
    if (!YAML.isMap(doc.contents)) return fail('The sdb block must be YAML keys, such as db: library');
    obj = doc.toJS();
  } catch (e) {
    return fail(`The sdb block isn't valid YAML: ${e && e.message ? e.message : e}`);
  }
  const problem = sdbCheckViewSettings(obj, SDB_BLOCK_KEYS, ' in the sdb block') || sdbCheckBlockKeys(obj);
  if (problem) return fail(problem);
  const block = Object.assign({}, obj);
  if (typeof block.sql === 'string') block.sql = sdbSqlFromNode(String(source), doc.get('sql', true), block.sql).trim();
  return { ok: true, block };
}

const sdbIsPlainMap = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const sdbHas = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

function sdbCheckBlockKeys(obj) {
  if (!sdbHas(obj, 'db')) return 'The sdb block needs db: with the database name';
  if (!sdbHas(obj, 'query') && !sdbHas(obj, 'sql')) return 'The sdb block needs query: (a saved query) or sql: (a query)';
  if (sdbHas(obj, 'query') && sdbHas(obj, 'sql')) return 'The sdb block has both query: and sql:; keep one';
  for (const k of ['db', 'query', 'sql', 'layout']) {
    if (sdbHas(obj, k) && typeof obj[k] !== 'string') return `${k} must be text`;
  }
  if (sdbHas(obj, 'params')) {
    const p = obj.params;
    if (!sdbIsPlainMap(p) || Object.values(p).some((v) => v !== null && typeof v === 'object')) {
      return 'params must be keys and values, such as country: UK';
    }
  }
  for (const k of ['editable', 'add_button']) {
    if (sdbHas(obj, k) && typeof obj[k] !== 'boolean') return `${k} must be true or false`;
  }
  return null;
}

/**
 * The first problem in view settings, or null: unknown keys (named with `where`, such as ' in the sdb block'),
 * then view, fields, sort, the template keys, mobile_fallback and image_size. Shared by blocks and saved views.
 */
function sdbCheckViewSettings(obj, allowedKeys, where) {
  for (const k of Object.keys(obj)) {
    if (allowedKeys.includes(k)) continue;
    const near = sdbClosest(k, allowedKeys);
    return `Unknown key '${k}'${where}${near ? `; did you mean '${near}'?` : ''}`;
  }
  if (sdbHas(obj, 'view') && !SDB_VIEW_TYPES.includes(obj.view)) return 'view must be table, list, cards or template';
  if (sdbHas(obj, 'fields') && !(Array.isArray(obj.fields) && obj.fields.every((f) => typeof f === 'string'))) {
    return 'fields must be a list of field names, such as [title, year]';
  }
  if (sdbHas(obj, 'sort')) {
    const ok = Array.isArray(obj.sort) && obj.sort.every((s) => sdbIsPlainMap(s) && typeof s.field === 'string'
      && Object.keys(s).every((k) => k === 'field' || k === 'order') && (s.order === undefined || s.order === 'asc' || s.order === 'desc'));
    if (!ok) return 'sort must be a list such as [{ field: year, order: desc }]';
  }
  for (const k of SDB_TEXT_KEYS) {
    if (sdbHas(obj, k) && typeof obj[k] !== 'string') return `${k} must be text`;
  }
  if (sdbHas(obj, 'mobile_fallback') && typeof obj.mobile_fallback !== 'boolean') return 'mobile_fallback must be true or false';
  if (sdbHas(obj, 'image_size')) {
    const v = obj.image_size;
    const ok = ['small', 'medium', 'large'].includes(v) || (Number.isInteger(v) && v >= 16 && v <= 1000);
    if (!ok) return 'image_size must be small, medium, large or a height in pixels from 16 to 1000';
  }
  return null;
}

/** The query and merged settings for a block: saved view (layout), then the saved query's view, then the block. */
function sdbResolveBlock(block, db) {
  const hint = (word, names) => {
    const near = sdbClosest(word, names);
    return near ? `; did you mean '${near}'?` : '';
  };
  const settings = {};
  if (block.layout !== undefined) {
    const v = db.views.get(block.layout);
    if (!v) return { ok: false, message: `No saved view '${block.layout}' in ${db.name}${hint(block.layout, [...db.views.keys()])}` };
    const saved = sdbIsPlainMap(v.settings) ? v.settings : {};
    // Checked here too (load only warns), so the block names the saved view rather than failing later, unclearly.
    const problem = sdbCheckViewSettings(saved, SDB_SAVED_VIEW_KEYS, '');
    if (problem) return { ok: false, message: `Saved view '${block.layout}' in ${db.name}: ${problem}` };
    for (const [k, val] of Object.entries(saved)) settings[k === 'type' ? 'view' : k] = val;
  }
  let sql = block.sql;
  if (block.query !== undefined) {
    const q = db.queries.get(block.query);
    if (!q) return { ok: false, message: `No saved query '${block.query}' in ${db.name}${hint(block.query, [...db.queries.keys()])}` };
    if (typeof q.sql !== 'string' || q.sql === '') return { ok: false, message: `Saved query '${block.query}' has no sql` };
    sql = q.sql;
    if (typeof q.view === 'string') settings.view = q.view;
  }
  for (const [k, val] of Object.entries(block)) {
    if (!['db', 'query', 'sql', 'params', 'layout'].includes(k)) settings[k] = val;
  }
  if (!SDB_VIEW_TYPES.includes(settings.view)) settings.view = 'table';
  for (const k of ['editable', 'add_button', 'mobile_fallback']) if (typeof settings[k] !== 'boolean') settings[k] = true;
  return { ok: true, sql, params: block.params || {}, settings };
}

/** Saved views with unknown keys or bad values are warnings (kind 'view'). A missing type is M1's schema error. */
function sdbValidateViews(db) {
  for (const v of db.views.values()) {
    if (!sdbIsPlainMap(v.settings)) continue;
    const problem = sdbCheckViewSettings(v.settings, SDB_SAVED_VIEW_KEYS, '');
    if (problem) db.problems.push(sdbProblem('warning', 'view', `Saved view '${v.name}': ${problem}`, v.pos, ['views', v.name]));
  }
}

/** A database name as YAML that reads back as that same text: bare when safe, quoted otherwise. */
function sdbYamlName(name) {
  const s = String(name);
  if (/^[A-Za-z0-9_][A-Za-z0-9_.-]*$/.test(s)) {
    try {
      if (YAML.parse(s) === s) return s;
    } catch (e) {
      // quoted below
    }
  }
  return JSON.stringify(s);
}

/** The block text for every row of a table. */
function sdbTableSource(dbName, tableName) {
  return `db: ${sdbYamlName(dbName)}\nsql: SELECT * FROM ${tableName}\n`;
}
