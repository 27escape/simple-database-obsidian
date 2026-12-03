// Opening a database (SPEC §10): what its tab shows. The default query, else the first saved query that needs no
// parameters, else default_table, else the first table, each in an ordinary sdb block.

/** { query: name } | { table: name } | { empty: true } for a loaded database. */
function sdbOpeningChoice(db) {
  const usable = (q) => q && typeof q.sql === 'string' && q.sql.trim() !== '' && sdbQueryParams(q.sql).length === 0;
  if (typeof db.defaultQuery === 'string' && usable(db.queries.get(db.defaultQuery))) return { query: db.defaultQuery };
  for (const q of db.queries.values()) if (usable(q)) return { query: q.name };
  if (typeof db.defaultTable === 'string' && db.tables.has(db.defaultTable)) return { table: db.defaultTable };
  const first = db.tables.keys().next();
  return first.done ? { empty: true } : { table: first.value };
}

/** The block text for a choice: the saved query by name, or every row of the table, as Browse table shows it. */
function sdbOpeningSource(dbName, choice) {
  if (choice.query) return `db: ${sdbYamlName(dbName)}\nquery: ${sdbYamlName(choice.query)}\n`;
  return sdbBrowseSource(dbName, choice.table);
}
