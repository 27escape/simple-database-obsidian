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
