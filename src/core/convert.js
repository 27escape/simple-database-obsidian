// Converting values for a schema type change (SPEC §9 "Change a field's type"): each value is converted where it can
// be; one that can't is left as it was and listed, and validation flags it. Pure.

const SDB_TRUE_WORDS = ['true', 'yes', 'y', '1'];
const SDB_FALSE_WORDS = ['false', 'no', 'n', '0'];

// A candidate value for the new type, before the type's own check. undefined: no candidate.
function sdbConvertCandidate(v, type) {
  const text = Array.isArray(v) ? v.join(', ') : String(v);
  const trimmed = text.trim();
  switch (type) {
    case 'text':
    case 'image':
    case 'choice':
      return Array.isArray(v) ? text : typeof v === 'string' ? v : text;
    case 'link':
      if (typeof v !== 'string') return undefined;
      return v.startsWith('[[') ? v : `[[${trimmed}]]`;
    case 'number':
    case 'float':
    case 'autoindex': {
      if (typeof v === 'number') return v;
      if (typeof v !== 'string' || !/^[-+]?(\d+(\.\d*)?|\.\d+)$/.test(trimmed)) return undefined;
      return Number(trimmed);
    }
    case 'boolean': {
      if (typeof v === 'boolean') return v;
      const w = trimmed.toLowerCase();
      if (SDB_TRUE_WORDS.includes(w)) return true;
      if (SDB_FALSE_WORDS.includes(w)) return false;
      return undefined;
    }
    case 'tags':
    case 'multichoice':
      if (Array.isArray(v)) return v.map(String);
      return trimmed.split(',').map((s) => s.trim()).filter((s) => s !== '');
    case 'date':
      return typeof v === 'string' && sdbIsDateTime(v) ? v.slice(0, 10) : v;
    case 'datetime':
      return typeof v === 'string' && sdbIsDate(v) ? `${v} 00:00` : v;
    case 'ref': {
      if (typeof v === 'string' && /^[-+]?\d+$/.test(trimmed)) return Number(trimmed);
      return v;
    }
    default:
      return v;
  }
}

/** Convert a value to toField's type: { ok: true, value } or { ok: false } (the value is then kept as it was). */
function sdbConvertValue(value, toField, db) {
  if (value === null || value === undefined) return { ok: true, value: null };
  let candidate = sdbConvertCandidate(value, toField.type);
  if (candidate === undefined) return { ok: false };
  const type = sdbFieldTypes[toField.type];
  if (!type) return { ok: false };
  let r = type.check(candidate, toField, db);
  // A ref to a text key: a number that looked like a key goes back to text.
  if (!r.ok && toField.type === 'ref' && typeof candidate === 'number') {
    candidate = String(candidate);
    r = type.check(candidate, toField, db);
  }
  return r.ok ? { ok: true, value: r.value } : { ok: false };
}
