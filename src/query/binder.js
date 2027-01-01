// Query binder (DESIGN §7.1, SPEC §5–§6): checks a parsed query against the schema. It resolves tables, aliases
// and fields, checks each JOIN is a ref field = the primary key it refers to, names the result columns, and
// resolves ORDER BY. Unknown names get a "did you mean" hint.

/** Bind an AST to a database. Throws SdbQueryError. ctx: { params, today, now } for WHERE (see conditions.js). */
function sdbBindQuery(db, ast, ctx) {
  return new SdbBinder(db, ast).bind(ctx || sdbDefaultQueryContext());
}

function sdbDefaultQueryContext() {
  const now = new Date();
  return { params: null, today: sdbTodayString(now), now: sdbNowString(now) };
}

function sdbHint(word, candidates) {
  const near = sdbClosest(word, candidates);
  return near ? ` (did you mean '${near}'?)` : '';
}

// "a or b", "a, b or c"
function sdbOrList(items) {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} or ${items[items.length - 1]}`;
}

class SdbBinder {
  constructor(db, ast) {
    this.db = db;
    this.ast = ast;
    this.tables = [];
  }

  bind(ctx) {
    this.ctx = ctx;
    const ast = this.ast;
    this.addTable(ast.from);
    const joins = ast.joins.map((j) => this.join(j));
    this.aggs = null;
    const columns = this.columns();
    const order = ast.orderBy.map((o) => this.orderItem(o, columns));
    const where = ast.where ? sdbBindCondition(ast.where, (ref) => this.resolve(ref), ctx) : null;
    return {
      tables: this.tables, joins, columns, aggregates: this.aggs, order, where,
      limit: ast.limit ? ast.limit.n : null, offset: ast.offset || 0, selectOffset: ast.selectOffset || 0,
    };
  }

  addTable(ref) {
    const table = this.db.tables.get(ref.table);
    if (!table) throw new SdbQueryError(`Unknown table '${ref.table}'${sdbHint(ref.table, [...this.db.tables.keys()])}`, ref.offset);
    const alias = ref.alias || ref.table;
    if (this.tables.some((t) => t.alias === alias)) {
      throw new SdbQueryError(`Two tables are called '${alias}'; give one a different AS name`, ref.aliasOffset !== null && ref.aliasOffset !== undefined ? ref.aliasOffset : ref.offset);
    }
    const keyField = table.primaryKey ? table.fields.find((f) => f.name === table.primaryKey) || null : null;
    this.tables.push({ alias, table, keyField, aliased: !!ref.alias });
    this.report('table', table.name, null, ref.offset, ref.table.length);
    return this.tables.length - 1;
  }

  // Tell ctx.onResolve (if any) where a table or field name stands in the SQL; schema renames use it (query/refs.js).
  report(kind, table, field, offset, length) {
    if (this.ctx && this.ctx.onResolve) this.ctx.onResolve(kind, table, field, offset, length);
  }

  // A field reference: { index, field, kind }.
  resolve(ref) {
    if (ref.table !== null && ref.table !== undefined) {
      const index = this.tables.findIndex((t) => t.alias === ref.table);
      const at = ref.tableOffset !== undefined ? ref.tableOffset : ref.offset;
      if (index < 0) throw new SdbQueryError(`Unknown table or alias '${ref.table}'`, at);
      const t = this.tables[index].table;
      const field = t.fields.find((f) => f.name === ref.field);
      if (!field) {
        throw new SdbQueryError(`Unknown field '${ref.field}' in ${t.name}${sdbHint(ref.field, t.fields.map((f) => f.name))}`, ref.offset);
      }
      // A qualifier that is the table's own name (no AS) is a table reference too, for renames.
      if (!this.tables[index].aliased) this.report('table', t.name, null, at, ref.table.length);
      this.report('field', t.name, field.name, ref.offset, ref.field.length);
      return { index, field, kind: sdbKindOf(field, this.db) };
    }
    const found = [];
    this.tables.forEach((t, index) => {
      const field = t.table.fields.find((f) => f.name === ref.field);
      if (field) found.push({ index, field });
    });
    if (found.length === 0) {
      const all = this.tables.flatMap((t) => t.table.fields.map((f) => f.name));
      throw new SdbQueryError(`Unknown field '${ref.field}'${sdbHint(ref.field, all)}`, ref.offset);
    }
    if (found.length > 1) {
      const aliases = found.map((x) => this.tables[x.index].alias);
      throw new SdbQueryError(`'${ref.field}' is in more than one table (${aliases.join(', ')}); write ${sdbOrList(aliases.map((a) => `${a}.${ref.field}`))}`, ref.offset);
    }
    this.report('field', this.tables[found[0].index].table.name, found[0].field.name, ref.offset, ref.field.length);
    return { index: found[0].index, field: found[0].field, kind: sdbKindOf(found[0].field, this.db) };
  }

  // ON a = b: one side a ref field, the other the primary key it refers to; one side the joined table, the other an
  // earlier one. many: the ref is on the earlier table; one: the ref is on the joined table.
  join(j) {
    const k = this.addTable(j);
    const a = this.resolve(j.on.a);
    const b = this.resolve(j.on.b);
    for (const [x, y] of [[a, b], [b, a]]) {
      const target = this.tables[y.index];
      const isRef = x.field.type === 'ref' && (x.field.options || {}).table === target.table.name;
      const isKey = target.keyField && y.field.name === target.keyField.name;
      const sides = (x.index === k && y.index < k) || (y.index === k && x.index < k);
      if (isRef && isKey && sides) {
        return { index: k, left: j.left, kind: x.index < k ? 'many' : 'one', refIndex: x.index, refField: x.field.name, keyIndex: y.index };
      }
    }
    throw new SdbQueryError('JOIN needs ON a ref field = the primary key it refers to, such as b.author_id = a.id', j.on.offset);
  }

  column(index, field, key, label) {
    const t = this.tables[index];
    return {
      key, label, source: { index, alias: t.alias, table: t.table.name, field: field.name },
      kind: sdbKindOf(field, this.db), editable: index === 0 && field.type !== 'autoindex',
    };
  }

  columns() {
    const ast = this.ast;
    if (ast.aggregates && ast.aggregates.length) {
      const made = ast.aggregates.map((g) => sdbAggregateColumn(this, g));
      const seen = new Map();
      ast.aggregates.forEach((g, i) => {
        const key = made[i].column.key;
        const written = g.ref ? `${g.fn}(${g.ref.table ? `${g.ref.table}.` : ''}${g.ref.field})` : 'COUNT(*)';
        if (seen.has(key)) throw new SdbQueryError(`Two columns are named '${key}' (${seen.get(key)}, ${written}); add AS to one`, g.offset);
        seen.set(key, written);
      });
      this.aggs = made.map((m) => m.agg);
      return made.map((m) => m.column);
    }
    const label = (f) => (typeof f.label === 'string' && f.label !== '' ? f.label : f.name);
    if (ast.star !== null && ast.star !== undefined) {
      // A row id nobody asked for by name: views leave it out (SPEC §14.3), templates and edits can still use it.
      const cols = this.tables.flatMap((t, index) => t.table.fields.map((f) => Object.assign(
        this.column(index, f, index === 0 ? f.name : `${t.alias}_${f.name}`, label(f)), f.type === 'autoindex' ? { hidden: true } : null)));
      // Joined columns are alias_field, but a FROM field can already have that name: say so rather than clash.
      const seen = new Map();
      for (const c of cols) {
        const written = `${c.source.alias}.${c.source.field}`;
        if (seen.has(c.key)) {
          throw new SdbQueryError(`SELECT * gives two columns named '${c.key}' (${seen.get(c.key)}, ${written}); list the columns, with AS for one of them`, ast.star);
        }
        seen.set(c.key, written);
      }
      return cols;
    }
    const seen = new Map();
    return ast.columns.map((c) => {
      const r = this.resolve(c.ref);
      const key = c.alias || r.field.name;
      const written = c.ref.table ? `${c.ref.table}.${c.ref.field}` : c.ref.field;
      if (seen.has(key)) {
        throw new SdbQueryError(`Two columns are named '${key}' (${seen.get(key)}, ${written}); add AS to one`, c.ref.offset);
      }
      seen.set(key, written);
      const col = this.column(r.index, r.field, key, c.alias || label(r.field));
      col.fromAs = !!c.alias;
      return col;
    });
  }

  orderItem(o, columns) {
    if (!o.ref.table) {
      const named = columns.find((c) => c.fromAs && c.key === o.ref.field && c.source);
      if (named) return { index: named.source.index, field: named.source.field, kind: named.kind, desc: o.desc };
    }
    const r = this.resolve(o.ref);
    return { index: r.index, field: r.field.name, kind: r.kind, desc: o.desc };
  }
}
