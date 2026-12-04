// Display values (SPEC §8 "How values display"): the text a value shows in a view or template. A ref shows its
// target's display field, dates use the date format setting, lists join with ", ", and a bad value kept by M1 shows
// as typed and is marked bad. Pure.

/** False for null, undefined, '', false and []; true otherwise, 0 included (SPEC §8). */
function sdbHasValue(v) {
  return !(v === null || v === undefined || v === '' || v === false || (Array.isArray(v) && v.length === 0));
}

/** A date or datetime in the display format (YYYY MM DD HH mm ss); anything else as typed. */
function sdbFormatDate(v, format) {
  if (!sdbIsDate(v) && !sdbIsDateTime(v)) return String(v);
  const key = sdbDateTimeKey(v);
  const parts = { YYYY: key.slice(0, 4), MM: key.slice(5, 7), DD: key.slice(8, 10), HH: key.slice(11, 13), mm: key.slice(14, 16), ss: key.slice(17, 19) };
  return String(format || 'YYYY-MM-DD').replace(/YYYY|MM|DD|HH|mm|ss/g, (t) => parts[t]);
}

/** { target, alias } for a [[target]] or [[target|alias]] value, else null. */
function sdbParseLink(v) {
  if (typeof v !== 'string') return null;
  const m = SDB_LINK_RE.exec(v);
  return m ? { target: m[1], alias: m[2] === undefined ? null : m[2] } : null;
}

/**
 * One ColumnInfo per result column: its field, kind, and for a ref with a display field, key → display text (a date
 * display field in dateFormat).
 */
function sdbColumnInfo(db, rs, dateFormat = 'YYYY-MM-DD') {
  return rs.columns.map((c) => {
    const t = c.source ? db.tables.get(c.source.table) : null;
    const field = t ? t.fields.find((f) => f.name === c.source.field) || null : null;
    return { key: c.key, label: c.label, field, kind: field ? sdbKindOf(field, db) : 'number', refDisplay: sdbRefDisplay(db, field, dateFormat) };
  });
}

function sdbRefDisplay(db, field, dateFormat = 'YYYY-MM-DD') {
  if (!field || field.type !== 'ref') return null;
  const o = field.options || {};
  const target = db.tables.get(o.table);
  const keyField = sdbRefKeyField(db, o.table);
  if (!target || !keyField) return null;
  const shown = typeof o.display === 'string' ? target.fields.find((f) => f.name === o.display) : null;
  const map = new Map();
  for (const row of target.rows) {
    const k = row.values[keyField.name];
    if (k === null || k === undefined || map.has(k)) continue;
    if (!shown) {
      map.set(k, String(k));
      continue;
    }
    const v = row.values[shown.name];
    map.set(k, v === null || v === undefined ? String(k) : sdbCellText({ field: shown, kind: sdbKindOf(shown, db), refDisplay: null }, v, dateFormat).text);
  }
  return map;
}

/** { text, bad } for a value in a column. */
function sdbCellText(info, v, dateFormat) {
  if (v === null || v === undefined || v === '' || (Array.isArray(v) && v.length === 0)) return { text: '', bad: false };
  const kind = info.kind;
  if (!sdbValueFits(kind, v)) return { text: Array.isArray(v) ? v.join(', ') : String(v), bad: true };
  const type = info.field ? info.field.type : null;
  if (type === 'ref') {
    if (!info.refDisplay) return { text: String(v), bad: false };
    return info.refDisplay.has(v) ? { text: info.refDisplay.get(v), bad: false } : { text: String(v), bad: true };
  }
  if (type === 'link') {
    const link = sdbParseLink(v);
    return link ? { text: link.alias || link.target, bad: false } : { text: String(v), bad: true };
  }
  if (kind === 'bool') return { text: v ? '✓' : '✗', bad: false };
  if (kind === 'list') return { text: v.join(', '), bad: false };
  if (kind === 'date' || kind === 'datetime') return { text: sdbFormatDate(v, dateFormat), bad: false };
  return { text: String(v), bad: false };
}
