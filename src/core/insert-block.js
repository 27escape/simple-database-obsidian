// The block that Insert into note writes (SPEC §14.5): which comparisons a column offers, and the query for what was
// chosen. Names are written table.field, so a column named like a word of the query language still works. Pure.

const SDB_FILTERS = {
  text: [['is', 'is'], ['contains', 'contains']],
  link: [['is', 'is'], ['contains', 'contains']],
  number: [['is', 'is'], ['atLeast', 'is at least'], ['atMost', 'is at most']],
  date: [['is', 'is'], ['atLeast', 'is on or after'], ['atMost', 'is on or before']],
  boolean: [['yes', 'is yes'], ['no', 'is no']],
  choice: [['is', 'is'], ['isNot', 'is not']],
  tags: [['includes', 'includes']],
};

/** The comparisons a column offers: [{ id, label, needsValue }]. [] for one that can't be filtered on. */
function sdbFilterChoices(field) {
  const list = SDB_FILTERS[sdbSimpleType(field)] || [];
  return list.map(([id, label]) => ({ id, label, needsValue: id !== 'yes' && id !== 'no' }));
}

/** Whether rows can be put in order of a column: anything but lists, images and the hidden id. */
function sdbCanOrderBy(field) {
  return !['tags', 'multichoice', 'image', 'autoindex'].includes(field.type);
}

/** A value as the query writes it. Throws an Error to show when it can't be written. */
function sdbQueryValue(field, value) {
  if (sdbSimpleType(field) === 'number') {
    const n = typeof value === 'number' ? value : Number(String(value).trim() || NaN);
    if (!Number.isFinite(n)) throw new Error('Choose a number');
    // Never 1e-7: the query language has no exponents.
    return /e/.test(String(n)) ? n.toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: 20 }) : String(n);
  }
  const text = String(value);
  if (/[\r\n\u0085\u2028\u2029]/.test(text)) throw new Error('Choose a value on one line');
  return `'${text.replace(/'/g, "''")}'`;
}

function sdbFilterSql(tableName, { field, op, value }) {
  const name = `${tableName}.${field.name}`;
  if (op === 'yes') return `${name} = TRUE`;
  // A box never ticked, or a choice never made, is empty in the file, and a comparison leaves empty values out.
  if (op === 'no') return `(${name} = FALSE OR ${name} IS NULL)`;
  let v = value;
  if (field.type === 'link' && op === 'is' && sdbParseLink(v) === null) v = `[[${String(v).trim()}]]`;
  const q = sdbQueryValue(field, v);
  if (op === 'isNot') return `(${name} != ${q} OR ${name} IS NULL)`;
  return `${name} ${{ is: '=', atLeast: '>=', atMost: '<=', contains: 'CONTAINS', includes: 'CONTAINS' }[op]} ${q}`;
}

/** The query for what was chosen: filter { field, op, value } or null, order { field, desc } or null. */
function sdbInsertSql(tableName, filter, order) {
  const where = filter ? ` WHERE ${sdbFilterSql(tableName, filter)}` : '';
  return `SELECT * FROM ${tableName}${where}${order ? ` ORDER BY ${tableName}.${order.field.name}${order.desc ? ' DESC' : ''}` : ''}`;
}

/** The whole block, with its fences. view: 'table', 'list' or 'cards'. */
function sdbBuildInsertBlock({ dbName, tableName, view, filter, order }) {
  return `\`\`\`sdb\ndb: ${sdbYamlName(dbName)}\nsql: |-\n  ${sdbInsertSql(tableName, filter, order)}\nview: ${view}\n\`\`\`\n`;
}
