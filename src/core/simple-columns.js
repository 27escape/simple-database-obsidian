// Columns in the words of the simple path (SPEC §14): what a column is called on screen, and what a row is called.

/** A column's name on screen: its label, else its name in the file. */
function sdbColumnLabel(field) {
  return typeof field.label === 'string' && field.label !== '' ? field.label : field.name;
}

/** A table's name on screen: its label, else its name in the file. */
function sdbTableLabel(table) {
  return typeof table.label === 'string' && table.label !== '' ? table.label : table.name;
}

/** A row's name on screen: its first text column with a value, else its key. Ids aren't shown, so 'Row 3' is a last resort. */
function sdbRowTitle(table, row) {
  const f = table.fields.find((x) => x.type === 'text' && typeof row.values[x.name] === 'string' && row.values[x.name].trim() !== '');
  const text = f ? row.values[f.name].trim().split('\n')[0] : `Row ${table.primaryKey ? row.values[table.primaryKey] : ''}`;
  return text.length > 80 ? `${text.slice(0, 79)}…` : text;
}

/** What a column can hold, as the column menu offers it. Number covers number and float (see sdbSimpleType). */
const SDB_SIMPLE_TYPES = [
  { id: 'text', label: 'Text' }, { id: 'number', label: 'Number' }, { id: 'boolean', label: 'Yes or no' }, { id: 'date', label: 'Date' },
  { id: 'choice', label: 'Pick one' }, { id: 'tags', label: 'Tags' }, { id: 'image', label: 'Image' }, { id: 'link', label: 'Link to a note' },
];
const SDB_OTHER_TYPE_LABELS = {
  datetime: 'Date and time', multichoice: 'Several from a list', ref: 'Link to another table', autoindex: 'Row number',
};

/** The simple type a field's type counts as: float is a number with decimal places. */
function sdbSimpleType(field) {
  return field.type === 'float' ? 'number' : field.type;
}

/** What a column holds, in the words of the simple path. */
function sdbTypeLabel(field) {
  const t = SDB_SIMPLE_TYPES.find((x) => x.id === sdbSimpleType(field));
  return t ? t.label : SDB_OTHER_TYPE_LABELS[field.type] || String(field.type);
}

/** A name for the file made from what someone typed: "Rating (1-5)" is rating_1_5. fallback when no letters are left. */
function sdbSlug(label, fallback) {
  const s = String(label).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  if (s === '') return fallback;
  return /^[0-9]/.test(s) ? `n_${s}` : s;
}

/** A new column's (or table's) name in the file: never a word the query language uses, nor one of taken (ignoring case). */
function sdbColumnName(label, taken, fallback = 'column') {
  const used = new Set(taken.map((n) => n.toLowerCase()));
  const base = sdbSlug(label, fallback);
  let name = base;
  for (let n = 2; used.has(name) || SDB_QUERY_KEYWORDS.has(name.toUpperCase()); n++) name = `${base}_${n}`;
  return name;
}

/** Why label can't be the name of a column of table, or null. except: the column being renamed. */
function sdbLabelProblem(table, label, except) {
  const want = String(label).trim().toLowerCase();
  if (want === '') return 'Give the column a name';
  const clash = table.fields.find((f) => f.type !== 'autoindex' && (!except || f.name !== except.name) && sdbColumnLabel(f).toLowerCase() === want);
  return clash ? `There is already a column called ${sdbColumnLabel(clash)}` : null;
}

/** The different values in a column, as text, in row order; a list counts each of its items. */
function sdbDistinctValues(table, field) {
  const out = new Set();
  for (const row of table.rows) {
    const v = row.values[field.name];
    for (const x of Array.isArray(v) ? v : [v]) if (!sdbIsEmpty(x)) out.add(String(x).trim());
  }
  out.delete('');
  return [...out];
}

/**
 * The schema operations that make field hold what was chosen: choice is { type (a SDB_SIMPLE_TYPES id), decimals?,
 * multiline?, choices? }. [] when nothing changes. Options the simple path doesn't show are kept.
 */
function sdbSimpleTypeOps(table, field, choice) {
  const type = choice.type === 'number' && choice.decimals ? 'float' : choice.type;
  const old = field.options || {};
  const options = {};
  const keep = sdbSimpleType(field) === choice.type ? sdbFieldTypes[type].options : [];
  for (const k of keep) if (old[k] !== undefined) options[k] = old[k];
  if (type === 'text') {
    if (choice.multiline) options.multiline = true;
    else delete options.multiline;
  }
  if (type === 'choice') options.options = choice.choices.slice();
  const ops = [];
  if (type !== field.type) ops.push({ op: 'changeType', table: table.name, field: field.name, type, options });
  else if (JSON.stringify(options) !== JSON.stringify(old)) ops.push({ op: 'changeField', table: table.name, field: field.name, set: { options } });
  // A default that is no longer one of the choices would make the file read-only.
  if (type === 'choice' && field.type === 'choice' && field.default !== undefined && !options.options.includes(field.default)) {
    ops.unshift({ op: 'changeField', table: table.name, field: field.name, set: { default: null } });
  }
  return ops;
}
