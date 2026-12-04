// Where saved SQL names a table or a field (DESIGN §9.3), found by parsing and binding it, not by searching the text,
// so a rename changes only real references: never an alias, a string or a comment.

/** Every table and field reference in sql, with its real table: [{ kind, table, field?, start, end }], or null. */
function sdbQueryRefs(db, sql) {
  const refs = [];
  try {
    const now = new Date();
    const onResolve = (kind, table, field, offset, length) => {
      const ref = { kind, table, start: offset, end: offset + length };
      if (kind === 'field') ref.field = field;
      if (!refs.some((r) => r.start === ref.start && r.kind === ref.kind)) refs.push(ref);
    };
    sdbBindQuery(db, sdbParseQuery(sql), { params: null, today: sdbTodayString(now), now: sdbNowString(now), onResolve });
  } catch (e) {
    return null;
  }
  return refs.sort((a, b) => a.start - b.start);
}

/**
 * sql with the table `table` renamed to `to`, or (with field) that table's field renamed. Only the tokens the binder
 * resolved change; everything else stays as typed. null when the SQL can't be bound.
 */
function sdbRenameInSql(db, sql, { table, field, to }) {
  const refs = sdbQueryRefs(db, sql);
  if (!refs) return null;
  const hits = refs.filter((r) => (field ? r.kind === 'field' && r.table === table && r.field === field : r.kind === 'table' && r.table === table));
  let out = sql;
  for (const r of hits.sort((a, b) => b.start - a.start)) out = out.slice(0, r.start) + to + out.slice(r.end);
  return out;
}
