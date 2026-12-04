// Aggregates (SPEC §6): COUNT(*), SUM, AVG, MIN and MAX over the rows that pass WHERE, giving one result row. The
// binder makes their columns here; the executor folds each row in with sdbAggregateStep and ends with sdbAggregateRow.

const SDB_AGGREGATE_TYPES = {
  SUM: { types: ['number', 'float'], words: 'a number or float' },
  AVG: { types: ['number', 'float'], words: 'a number or float' },
  MIN: { types: ['number', 'float', 'date', 'datetime'], words: 'a number, float, date or datetime' },
  MAX: { types: ['number', 'float', 'date', 'datetime'], words: 'a number, float, date or datetime' },
};

/**
 * The result column of one aggregate, and what the executor needs: { column, agg: { fn, index, field, kind } }.
 * MIN and MAX keep the field as source, so a date shows in the date format; none is editable.
 */
function sdbAggregateColumn(binder, g) {
  if (g.fn === 'COUNT') {
    const key = g.alias || 'count';
    return { column: { key, label: key, source: null, kind: 'number', editable: false }, agg: { fn: 'COUNT', index: null, field: null, kind: 'number' } };
  }
  const r = binder.resolve(g.ref);
  const rule = SDB_AGGREGATE_TYPES[g.fn];
  if (!rule.types.includes(r.field.type)) {
    throw new SdbQueryError(`${g.fn} needs ${rule.words} field; ${r.field.name} is ${r.field.type}`, g.ref.offset);
  }
  const key = g.alias || `${g.fn.toLowerCase()}_${r.field.name}`;
  const keepsField = g.fn === 'MIN' || g.fn === 'MAX';
  const t = binder.tables[r.index];
  const source = keepsField ? { index: r.index, alias: t.alias, table: t.table.name, field: r.field.name } : null;
  return {
    column: { key, label: key, source, kind: keepsField ? r.kind : 'number', editable: false },
    agg: { fn: g.fn, index: r.index, field: r.field.name, kind: r.kind },
  };
}

/** Fresh running state, one per aggregate. */
function sdbAggregateStart(aggs) {
  return aggs.map(() => ({ n: 0, sum: 0, best: null }));
}

/** Fold one joined tuple into the running state. Empty values and values that don't fit the kind are skipped. */
function sdbAggregateStep(aggs, state, tuple) {
  aggs.forEach((a, i) => {
    const s = state[i];
    if (a.fn === 'COUNT') {
      s.n++;
      return;
    }
    const row = tuple[a.index];
    const v = row ? row.values[a.field] : null;
    if (v === null || v === undefined || !sdbValueFits(a.kind, v)) return;
    s.n++;
    if (a.fn === 'SUM' || a.fn === 'AVG') s.sum += v;
    else if (s.best === null || sdbSortCompare(a.kind, v, s.best) * (a.fn === 'MIN' ? 1 : -1) < 0) s.best = v;
  });
}

/** A sum or average to 12 significant digits, so 0.1 + 0.2 is 0.3, not 0.30000000000000004. */
function sdbRoundNoise(x) {
  return Number(x.toPrecision(12));
}

/** The one result row's cells. With no values, SUM is 0 and AVG, MIN and MAX are empty. SUM and AVG keep 12 significant digits. */
function sdbAggregateRow(aggs, state) {
  return aggs.map((a, i) => {
    const s = state[i];
    if (a.fn === 'COUNT') return s.n;
    if (a.fn === 'SUM') return sdbRoundNoise(s.sum);
    if (a.fn === 'AVG') return s.n ? sdbRoundNoise(s.sum / s.n) : null;
    return s.best;
  });
}
