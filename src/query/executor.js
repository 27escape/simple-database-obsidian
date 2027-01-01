// Query executor (DESIGN §7.1–§7.2): runs a bound query over the in-memory rows and builds the ResultSet. Joins use
// a Map built once per run; WHERE is applied as rows are produced, so the 10,000-row guard counts only rows that
// pass it; ORDER BY is a stable sort that keeps empty values last.

const SDB_MAX_RESULT_ROWS = 10000;

/**
 * Run a query: { ok: true, result } or { ok: false, message, line, col }. It never throws.
 * params fill :name parameters; options.now is the Date that today and now resolve from.
 */
function sdbRunQuery(db, sql, params = {}, options = {}) {
  try {
    const now = options.now || new Date();
    const ctx = { params: params || {}, today: sdbTodayString(now), now: sdbNowString(now) };
    return { ok: true, result: sdbExecute(db, sdbBindQuery(db, sdbParseQuery(sql), ctx)) };
  } catch (e) {
    return sdbQueryFailure(sql, e);
  }
}

function sdbQueryFailure(sql, e) {
  if (e instanceof SdbQueryError) {
    const { line, col } = sdbQueryPos(sql, e.offset);
    return { ok: false, message: sdbQueryErrorText(sql, e), line, col };
  }
  return { ok: false, message: `The query failed: ${e && e.message ? e.message : e}`, line: null, col: null };
}

// A table's rows in primary-key order: the base order that keeps output stable.
function sdbRowsByKey(db, t) {
  const rows = t.table.rows.slice();
  if (!t.keyField) return rows;
  const k = t.keyField.name;
  const kind = sdbKindOf(t.keyField, db);
  return rows.sort((a, b) => sdbSortCompare(kind, a.values[k], b.values[k]));
}

function sdbCellOf(row, field) {
  if (!row) return null;
  const v = row.values[field];
  if (v === undefined || v === null) return null;
  return Array.isArray(v) ? v.slice() : v;
}

function sdbExecute(db, bound) {
  const tables = bound.tables;
  const lookups = bound.joins.map((j) => sdbJoinLookup(db, tables, j));
  const out = [];
  const totals = bound.aggregates ? sdbAggregateStart(bound.aggregates) : null;
  let stop = false;
  const need = bound.order.length === 0 && bound.limit !== null ? bound.offset + bound.limit : Infinity;
  const emit = (tuple) => {
    if (bound.where && bound.where(tuple) !== true) return;
    if (totals) {
      sdbAggregateStep(bound.aggregates, totals, tuple);
      return;
    }
    out.push(tuple.slice());
    if (out.length > SDB_MAX_RESULT_ROWS) {
      throw new SdbQueryError('This query gives more than 10,000 rows; narrow it with WHERE or LIMIT', bound.selectOffset);
    }
    if (out.length >= need) stop = true;
  };
  const walk = (tuple, j) => {
    if (j === bound.joins.length) return emit(tuple);
    const join = bound.joins[j];
    const matches = lookups[j](tuple);
    if (matches.length === 0) {
      if (!join.left) return undefined;
      tuple[join.index] = null;
      return walk(tuple, j + 1);
    }
    for (const m of matches) {
      tuple[join.index] = m;
      walk(tuple, j + 1);
      if (stop) return undefined;
    }
    return undefined;
  };
  for (const row of sdbRowsByKey(db, tables[0])) {
    const tuple = tables.map(() => null);
    tuple[0] = row;
    walk(tuple, 0);
    if (stop) break;
  }
  if (totals) return sdbResultSet(bound, [{ pk: null, keys: {}, cells: sdbAggregateRow(bound.aggregates, totals) }]);
  if (bound.order.length) out.sort((a, b) => sdbCompareTuples(bound.order, a, b));
  const end = bound.limit === null ? out.length : bound.offset + bound.limit;
  const rows = out.slice(bound.offset, end).map((tuple) => sdbProjectRow(bound, tuple));
  return sdbResultSet(bound, rows);
}

// For join j, a function from a tuple to the joined rows. many: the ref is on an earlier table, so look the target
// up by key (at most one). one: the ref is on the joined table, so find every joined row whose ref holds the key.
function sdbJoinLookup(db, tables, join) {
  const joined = tables[join.index];
  const map = new Map();
  if (join.kind === 'many') {
    const k = joined.keyField.name;
    for (const row of joined.table.rows) {
      const v = row.values[k];
      if (v !== null && v !== undefined && !map.has(v)) map.set(v, row);
    }
    return (tuple) => {
      const from = tuple[join.refIndex];
      const v = from ? from.values[join.refField] : null;
      const hit = v === null || v === undefined ? undefined : map.get(v);
      return hit ? [hit] : [];
    };
  }
  for (const row of sdbRowsByKey(db, joined)) {
    const v = row.values[join.refField];
    if (v === null || v === undefined) continue;
    if (!map.has(v)) map.set(v, []);
    map.get(v).push(row);
  }
  const keyName = tables[join.keyIndex].keyField.name;
  return (tuple) => {
    const target = tuple[join.keyIndex];
    const v = target ? target.values[keyName] : null;
    return (v === null || v === undefined ? null : map.get(v)) || [];
  };
}

// ORDER BY: for DESC only the fitting values are reversed, so bad and empty values stay at the end.
function sdbCompareTuples(order, a, b) {
  for (const o of order) {
    const x = a[o.index] ? a[o.index].values[o.field] : null;
    const y = b[o.index] ? b[o.index].values[o.field] : null;
    let c = sdbSortCompare(o.kind, x, y);
    if (c && o.desc && sdbSortGroup(o.kind, x) === 0 && sdbSortGroup(o.kind, y) === 0) c = -c;
    if (c) return c;
  }
  return 0;
}

function sdbProjectRow(bound, tuple) {
  const keys = {};
  bound.tables.forEach((t, i) => {
    keys[t.alias] = t.keyField ? sdbCellOf(tuple[i], t.keyField.name) : null;
  });
  const main = bound.tables[0];
  return {
    pk: main.keyField ? sdbCellOf(tuple[0], main.keyField.name) : null,
    keys,
    cells: bound.columns.map((c) => sdbCellOf(tuple[c.source.index], c.source.field)),
  };
}

function sdbResultSet(bound, rows) {
  return {
    mainTable: bound.tables[0].table.name,
    columns: bound.columns.map((c) => ({ key: c.key, label: c.label, source: c.source, editable: c.editable, hidden: c.hidden })),
    rows,
  };
}

/** Check a query parses and binds, without running it or needing its parameters: null, or { message, line, col }. */
function sdbCheckQuery(db, sql) {
  try {
    const now = new Date();
    sdbBindQuery(db, sdbParseQuery(sql), { params: null, today: sdbTodayString(now), now: sdbNowString(now) });
    return null;
  } catch (e) {
    const f = sdbQueryFailure(sql, e);
    return { message: f.message, line: f.line, col: f.col };
  }
}

/** Saved queries that don't parse or bind are warnings (kind 'query'): they break only the blocks that use them. */
function sdbValidateQueries(db) {
  for (const q of db.queries.values()) {
    if (typeof q.sql !== 'string' || q.sql === '') continue;
    const err = sdbCheckQuery(db, q.sql);
    if (err) db.problems.push(sdbProblem('warning', 'query', `Saved query '${q.name}': ${err.message}`, q.pos, ['queries', q.name]));
  }
  const d = db.defaultQuery;
  if (typeof d !== 'string') return;
  const q = db.queries.get(d);
  if (!q) db.problems.push(sdbProblem('warning', 'query', `default_query names a missing query '${d}'`, null, ['default_query']));
  else if (typeof q.sql === 'string' && sdbQueryParams(q.sql).length) {
    db.problems.push(sdbProblem('warning', 'query', `default_query '${d}' needs parameters, so it can't open the database`, null, ['default_query']));
  }
}
