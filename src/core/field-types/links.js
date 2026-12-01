// Field types: ref, link, image. A link value is only ever [[Note]] or [[Note|text]]: never Markdown (SPEC §8).

const SDB_LINK_RE = /^\[\[([^\[\]|\n]+)(?:\|([^\[\]|\n]+))?\]\]$/;
const SDB_IMAGE_EXT = /\.(png|jpe?g|gif|webp|svg)$/i;

// The primary-key field of a table, or null when the table is missing or has no usable key.
function sdbRefKeyField(db, tableName) {
  const t = db && db.tables && db.tables.get(tableName);
  if (!t || !t.primaryKey || !Array.isArray(t.fields)) return null;
  return t.fields.find((f) => f.name === t.primaryKey) || null;
}

// A vault path must stay inside the vault: not absolute, no drive prefix, no '..' segment.
function sdbSafeVaultPath(p) {
  return !(/^[\\/]/.test(p) || /^[A-Za-z]:/.test(p) || p.split(/[\\/]/).includes('..'));
}

sdbFieldTypes.ref = {
  options: ['table', 'display', 'on_delete'],

  checkDef(def, db) {
    const o = def.options || {};
    if (typeof o.table !== 'string' || o.table === '') return ['needs a table'];
    const target = db && db.tables && db.tables.get(o.table);
    if (!target) return [`refers to a missing table '${o.table}'`];
    const out = [];
    if (o.on_delete !== undefined && o.on_delete !== 'restrict') {
      out.push(`on_delete: ${o.on_delete} isn't supported yet; only restrict is`);
    }
    if (o.display !== undefined && !(target.fields || []).some((f) => f.name === o.display)) {
      out.push(`display names a missing field '${o.display}' in ${o.table}`);
    }
    return out;
  },

  // Whether the row exists is checked elsewhere, as a dangling-reference warning.
  check(raw, def, db) {
    const table = (def.options || {}).table;
    const fail = { ok: false, message: `must be the id of a row in ${table}` };
    const key = sdbRefKeyField(db, table);
    if (!key) return fail;
    if (key.type === 'autoindex' || key.type === 'number') {
      return typeof raw === 'number' && Number.isInteger(raw) ? { ok: true, value: raw } : fail;
    }
    if (key.type === 'text') {
      if (typeof raw === 'string') return { ok: true, value: raw };
      if (typeof raw === 'number' && Number.isFinite(raw)) return { ok: true, value: String(raw) };
    }
    return fail;
  },
};

sdbFieldTypes.link = {
  options: [],
  checkDef() { return []; },
  check(raw) {
    if (typeof raw !== 'string' || !SDB_LINK_RE.test(raw)) {
      return { ok: false, message: 'must be a link to a note, such as [[Note]] or [[Note|text]]' };
    }
    return { ok: true, value: raw };
  },
};

sdbFieldTypes.image = {
  options: [],
  checkDef() { return []; },
  check(raw) {
    const other = { ok: false, message: 'must be a vault link such as [[cover.jpg]], a vault path, or an https URL' };
    const badExt = { ok: false, message: 'must be a png, jpg, gif, webp or svg image' };
    if (typeof raw !== 'string' || raw === '') return other;
    if (/^https:\/\/\S+$/i.test(raw)) return { ok: true, value: raw };
    if (/^http:\/\//i.test(raw)) return { ok: false, message: 'web images must use https' };
    let path = raw;
    const m = SDB_LINK_RE.exec(raw);
    if (m) {
      if (m[2] !== undefined) return other;
      path = m[1];
    } else if (raw.includes('[[') || raw.includes(']]') || raw.includes('://')) {
      return other;
    }
    if (!sdbSafeVaultPath(path)) return other;
    return SDB_IMAGE_EXT.test(path) ? { ok: true, value: raw } : badExt;
  },
};
