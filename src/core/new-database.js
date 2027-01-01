// The text of a new database file (SPEC §14.2): from a template, or blank. Pure; the dialog is src/ui/new-database.js.

/**
 * The file name (without .sdb) for a database called label, or null when it has no letter. Only a name with none of
 * a to z or 0 to 9 in it, such as 日本, becomes "database", numbered past the names in taken (a Map or Set).
 */
function sdbFileName(label, taken) {
  if (!/\p{L}/u.test(String(label))) return null;
  const slug = sdbSlug(label, null);
  if (slug) return slug;
  let name = 'database';
  for (let n = 2; taken && taken.has(name); n++) name = `database_${n}`;
  return name;
}

/** A template's file text with its table called label; without examples, no rows and ids from 1. */
function sdbTemplateText(template, { label, examples }) {
  const db = sdbLoadDatabase(template.text, template.id, `${template.id}.sdb`);
  const table = [...db.tables.values()][0];
  table.label = label;
  if (!examples) {
    table.rows = [];
    table.nextId = 1;
  }
  return sdbSerialize(db);
}

/** A file with one table called label: a hidden id, then columns ([{ name, label, type, options? }]), and no rows. */
function sdbTableText(label, columns) {
  const name = sdbColumnName(label, [], 'table');
  const db = sdbLoadDatabase(`version: 1\n\ndefault_table: ${name}\n\ntables:\n  ${name}:\n    fields:\n      id: { type: autoindex }\n    rows: []\n`, name, `${name}.sdb`);
  db.tables.get(name).label = label;
  sdbApplySchemaOps(db, columns.map((c) => ({
    op: 'addField', table: name, field: { name: c.name, type: c.type, label: c.label, options: c.options || {} },
  })), {});
  return sdbSerialize(db);
}

/** A blank database: one table called label with a text column, Name. */
function sdbBlankText(label) {
  return sdbTableText(label, [{ name: 'name', label: 'Name', type: 'text' }]);
}

// The narrowest type every cell of a CSV column fits, tried in this order. Long numbers, and ones with leading zeros
// such as 007, stay text, because a number would change them.
const SDB_CSV_GUESSES = [
  ['number', (s) => /^(0|-?[1-9]\d*)$/.test(s) && Number.isSafeInteger(Number(s))],
  ['float', (s) => /^-?(0|[1-9]\d*)(\.\d+)?$/.test(s) && s.replace(/\D/g, '').replace(/^0+/, '').length <= 15],
  ['date', (s) => sdbFieldTypes.date.check(s, { options: {} }).ok],
  ['boolean', (s) => /^(true|false|yes|no)$/i.test(s)],
];

/** The columns of a CSV file (rows, its headings first): [{ label, type, options? }]. */
function sdbGuessColumns(rows) {
  const cell = (row, i) => String(row[i] === undefined ? '' : row[i]).trim();
  let width = 0;
  for (const row of rows) for (let i = width; i < row.length; i++) if (cell(row, i) !== '') width = i + 1;
  const used = new Set();
  const out = [];
  for (let i = 0; i < width; i++) {
    const heading = cell(rows[0], i).replace(/\s+/g, ' ') || `Column ${i + 1}`;
    let label = heading;
    for (let n = 2; used.has(label.toLowerCase()); n++) label = `${heading} ${n}`;
    used.add(label.toLowerCase());
    const cells = rows.slice(1).map((row) => cell(row, i)).filter((s) => s !== '');
    const guess = cells.length ? SDB_CSV_GUESSES.find(([, fits]) => cells.every(fits)) : null;
    const column = { label, type: guess ? guess[0] : 'text' };
    if (!guess && cells.some((s) => s.includes('\n'))) column.options = { multiline: true };
    out.push(column);
  }
  return out;
}

/** A new database from a CSV file's rows, its headings first: { ok, text, columns, count } or { ok: false, message }. */
function sdbDatabaseFromCsv(label, rows, now) {
  const fail = (message) => ({ ok: false, message });
  if (rows.length === 0) return fail('This file is empty');
  const columns = sdbGuessColumns(rows);
  if (columns.length === 0) return fail('This file is empty');
  if (columns.length === 1 && columns[0].label.includes(';')) return fail("This file seems to use semicolons between its columns, which Simple DB doesn't read");
  if (columns.length > SDB_MAX_FIELDS - 1) return fail(`This file has ${columns.length} columns; a database can have ${SDB_MAX_FIELDS - 1}`);
  const count = rows.length - 1;
  if (count > SDB_MAX_ROWS) return fail(`This file has ${count} rows; a database can have ${SDB_MAX_ROWS}`);
  const taken = ['id'];
  for (const c of columns) {
    c.name = sdbColumnName(c.label, taken);
    taken.push(c.name);
  }
  const db = sdbLoadDatabase(sdbTableText(label, columns), 'csv', 'csv.sdb');
  const r = sdbCsvImportInto(db, db.defaultTable, [columns.map((c) => c.name), ...rows.slice(1)], now);
  if (!r.ok) return fail(r.message);
  const bad = r.rows.find((x) => !x.ok);
  if (bad) return fail(`Row ${bad.line}: ${bad.errors.join('; ')}`);
  return { ok: true, text: sdbSerialize(db), columns, count };
}
