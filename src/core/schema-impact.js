// The impact report for staged schema changes (SPEC §9: "The schema editor shows what each change affects before it
// is saved"). The changes are applied to a copy, which is written out and loaded again, so every load-time rule
// checks the result: a new error refuses the change (the file would become read-only), new warnings are listed, and
// each change adds its own lines (rows losing values, failed conversions, display cleared, queries and views). Pure.

const SDB_REPORT_WARNINGS = 10;

/** Analyse ops against db: { ok, items: [{ level, message }], db (the result, or null when refused) }. */
function sdbAnalyseSchemaOps(db, ops, ctx = {}) {
  const load = (d) => sdbLoadDatabase(sdbSerialize(d), db.name, db.path);
  const before = load(db);
  const step = load(db);
  const items = [];
  try {
    for (const op of ops) {
      items.push(...sdbOpImpact(step, op, ctx));
      const { failed } = sdbApplySchemaOps(step, [op], ctx);
      for (const f of failed) {
        const n = f.keys.length;
        items.push({ level: 'warn', message: `${f.table}.${f.field}: ${n} ${n === 1 ? "row couldn't" : "rows couldn't"} be converted and ${n === 1 ? 'is' : 'are'} kept as ${n === 1 ? 'it was' : 'they were'} (${n === 1 ? 'row' : 'rows'} ${f.keys.join(', ')})` });
      }
    }
  } catch (e) {
    return { ok: false, items: [{ level: 'refuse', message: e.message }], db: null };
  }
  const after = load(step);
  const known = new Set(before.problems.map((p) => p.message));
  const fresh = after.problems.filter((p) => !known.has(p.message));
  const refusals = fresh.filter((p) => p.severity === 'error').map((p) => ({ level: 'refuse', message: `This would make the file read-only: ${sdbProblemText(p)}` }));
  const warnings = fresh.filter((p) => p.severity !== 'error');
  for (const p of warnings.slice(0, SDB_REPORT_WARNINGS)) items.push({ level: 'warn', message: p.message });
  if (warnings.length > SDB_REPORT_WARNINGS) items.push({ level: 'warn', message: `…and ${warnings.length - SDB_REPORT_WARNINGS} more warnings` });
  return { ok: refusals.length === 0, items: refusals.concat(items), db: refusals.length ? null : after };
}

// Lines for one op, worked out on the schema as it is just before that op.
function sdbOpImpact(db, op, ctx) {
  const out = [];
  const t = db.tables.get(op.table);
  if (!t) return out;
  const update = ctx.updateQueries !== false;
  const rename = op.op === 'renameField' || op.op === 'renameTable';
  const field = op.op === 'removeField' || op.op === 'renameField' ? op.field : null;
  if (op.op === 'removeField') {
    const n = t.rows.filter((r) => !sdbIsEmpty(r.values[op.field])).length;
    if (n) out.push({ level: 'info', message: `${t.name}.${op.field}: ${n} ${n === 1 ? 'row loses its value' : 'rows lose their value'}` });
    for (const ref of sdbOpRefsTo(db, t.name)) {
      if (ref.field.options.display === op.field) {
        out.push({ level: 'info', message: `${ref.table.name}.${ref.field.name} will show keys, because its display field ${op.field} is removed` });
      }
    }
  }
  if (op.op === 'removeTable') {
    const n = t.rows.length;
    out.push({ level: 'info', message: `${t.name}: ${n} ${n === 1 ? 'row is' : 'rows are'} deleted` });
  }
  if (op.op === 'removeField' || op.op === 'removeTable' || rename) {
    const named = field ? `${t.name}.${field}` : t.name;
    for (const q of db.queries.values()) {
      const refs = typeof q.sql === 'string' ? sdbQueryRefs(db, q.sql) : null;
      if (!refs) continue;
      const uses = refs.some((r) => r.table === t.name && (field ? r.kind === 'field' && r.field === field : r.kind === 'table'));
      if (!uses) continue;
      out.push(rename && update
        ? { level: 'info', message: `Saved query '${q.name}' will be updated` }
        : { level: 'warn', message: `Saved query '${q.name}' uses ${named} and will break` });
    }
  }
  if (field) {
    for (const v of db.views.values()) {
      const s = v.settings && typeof v.settings === 'object' ? v.settings : {};
      const uses = (Array.isArray(s.fields) && s.fields.includes(field)) || (Array.isArray(s.sort) && s.sort.some((x) => x && x.field === field));
      if (!uses) continue;
      out.push(rename && update
        ? { level: 'info', message: `Saved view '${v.name}' will be updated` }
        : { level: 'warn', message: `Saved view '${v.name}' uses ${field} and will need changing` });
    }
  }
  return out;
}
