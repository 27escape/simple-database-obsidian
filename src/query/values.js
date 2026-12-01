// Value kinds for queries: how a field's values compare and sort. Every field type maps to one of six kinds, and
// each kind has one comparator. Text sorts case-insensitively, then by code point, so the order is the same on
// every device and never depends on locale.

const SDB_KIND_OF_TYPE = {
  number: 'number', float: 'number', autoindex: 'number', boolean: 'bool', text: 'text', choice: 'text', link: 'text',
  image: 'text', date: 'date', datetime: 'datetime', tags: 'list', multichoice: 'list',
};

/** The kind of a field: 'number', 'text', 'bool', 'date', 'datetime' or 'list'. A ref takes its target key's kind. */
function sdbKindOf(field, db) {
  if (field.type === 'ref') {
    const key = sdbRefKeyField(db, (field.options || {}).table);
    return key && (key.type === 'number' || key.type === 'autoindex') ? 'number' : 'text';
  }
  return Object.prototype.hasOwnProperty.call(SDB_KIND_OF_TYPE, field.type) ? SDB_KIND_OF_TYPE[field.type] : 'text';
}

/** Whether a value is a proper value of its kind (M1 keeps bad values as typed). */
function sdbValueFits(kind, v) {
  switch (kind) {
    case 'number': return typeof v === 'number' && Number.isFinite(v);
    case 'bool': return typeof v === 'boolean';
    case 'date': return sdbIsDate(v);
    case 'datetime': return sdbIsDateTime(v);
    case 'list': return Array.isArray(v) && v.every((x) => typeof x === 'string');
    default: return typeof v === 'string';
  }
}

/** A date or datetime as 'YYYY-MM-DD HH:MM:SS': a date is midnight, missing seconds are :00. */
function sdbDateTimeKey(s) {
  if (s.length === 10) return `${s} 00:00:00`;
  return s.length === 16 ? `${s}:00` : s;
}

function sdbCompareText(a, b) {
  return sdbCompareCodePoints(a.toLowerCase(), b.toLowerCase()) || sdbCompareCodePoints(a, b);
}

/** Compare two values that fit the kind: -1, 0 or 1. */
function sdbCompareKind(kind, a, b) {
  switch (kind) {
    case 'number':
    case 'bool':
      return a < b ? -1 : a > b ? 1 : 0;
    case 'date':
    case 'datetime':
      return sdbCompareCodePoints(sdbDateTimeKey(a), sdbDateTimeKey(b));
    case 'list': {
      for (let i = 0; i < Math.min(a.length, b.length); i++) {
        const c = sdbCompareText(a[i], b[i]);
        if (c) return c;
      }
      return a.length === b.length ? 0 : a.length < b.length ? -1 : 1;
    }
    default:
      return sdbCompareText(a, b);
  }
}

// 0: fits the kind, 1: a bad value kept as typed, 2: empty.
function sdbSortGroup(kind, v) {
  if (v === null || v === undefined) return 2;
  return sdbValueFits(kind, v) ? 0 : 1;
}

/** Ascending ORDER BY: fitting values in kind order, then bad values by their text, then empty values. */
function sdbSortCompare(kind, a, b) {
  const ga = sdbSortGroup(kind, a);
  const gb = sdbSortGroup(kind, b);
  if (ga !== gb) return ga < gb ? -1 : 1;
  if (ga === 0) return sdbCompareKind(kind, a, b);
  if (ga === 1) return sdbCompareCodePoints(String(a), String(b));
  return 0;
}

function sdbPad2(n) {
  return String(n).padStart(2, '0');
}

/** Today's date in local time, 'YYYY-MM-DD'. */
function sdbTodayString(now) {
  return `${now.getFullYear()}-${sdbPad2(now.getMonth() + 1)}-${sdbPad2(now.getDate())}`;
}

/** The current moment in local time, 'YYYY-MM-DD HH:MM:SS'. */
function sdbNowString(now) {
  return `${sdbTodayString(now)} ${sdbPad2(now.getHours())}:${sdbPad2(now.getMinutes())}:${sdbPad2(now.getSeconds())}`;
}
