// Query parser (DESIGN §7.1): recursive descent for exactly the SPEC §6 grammar, giving an AST with offsets.
// Precedence: OR < AND < NOT < predicate. Anything outside the subset gets a friendly error.

const SDB_AGGREGATES = ['COUNT', 'SUM', 'AVG', 'MIN', 'MAX'];

const SDB_QUERY_REFUSED = new Set(['GROUP', 'HAVING', 'DISTINCT', 'UNION', 'RIGHT', 'FULL', 'CROSS', 'INSERT', 'UPDATE', 'DELETE', 'CREATE', 'DROP', 'WITH']);

/** Parse a query into its AST. Throws SdbQueryError. */
function sdbParseQuery(sql) {
  const p = new SdbQueryParser(String(sql));
  return p.query();
}

class SdbQueryParser {
  constructor(sql) {
    this.sql = sql;
    this.toks = sdbLex(sql);
    this.i = 0;
  }

  peek(k = 0) {
    return this.toks[Math.min(this.i + k, this.toks.length - 1)];
  }

  next() {
    return this.toks[this.i++];
  }

  isKw(word, k = 0) {
    const t = this.peek(k);
    return t.type === 'kw' && t.value === word;
  }

  isPunct(c, k = 0) {
    const t = this.peek(k);
    return t.type === 'punct' && t.value === c;
  }

  accept(word) {
    return this.isKw(word) ? this.next() : null;
  }

  // The word as written, for messages and for keywords used as names after a dot.
  raw(t) {
    if (t.type === 'kw' || t.type === 'ident') return /^[A-Za-z_][A-Za-z0-9_]*/.exec(this.sql.slice(t.offset))[0];
    if (t.type === 'param') return `:${t.value}`;
    return String(t.value);
  }

  // Every error goes through here, so a refused word met anywhere is named as such.
  fail(message, t = this.peek()) {
    if (t.type === 'kw' && SDB_QUERY_REFUSED.has(t.value)) {
      throw new SdbQueryError(`${t.value === 'GROUP' ? 'GROUP BY' : t.value} is not supported in Simple DB queries`, t.offset);
    }
    throw new SdbQueryError(message, t.offset);
  }

  expectKw(word) {
    if (!this.accept(word)) this.fail(`Expected ${word}`);
  }

  expectPunct(c) {
    if (!this.isPunct(c)) this.fail(`Expected ${c}`);
    this.next();
  }

  query() {
    if (!this.isKw('SELECT')) throw new SdbQueryError('Simple DB queries start with SELECT', this.peek().offset);
    const selectTok = this.next();
    const q = { aggregates: [], star: null, columns: [], from: null, joins: [], where: null, orderBy: [], limit: null, offset: null, selectOffset: selectTok.offset };
    this.selectList(q);
    this.expectKw('FROM');
    q.from = this.tableRef();
    this.joins(q);
    if (this.accept('WHERE')) q.where = this.or();
    if (this.isKw('ORDER')) {
      if (q.aggregates.length) this.fail("Aggregates can't be used with ORDER BY or LIMIT");
      this.next();
      this.expectKw('BY');
      do {
        const ref = this.fieldRef();
        let desc = false;
        if (this.accept('DESC')) desc = true;
        else this.accept('ASC');
        q.orderBy.push({ ref, desc, offset: ref.offset });
      } while (this.isPunct(',') && this.next());
    }
    if (this.isKw('LIMIT')) {
      if (q.aggregates.length) this.fail("Aggregates can't be used with ORDER BY or LIMIT");
      this.next();
      q.limit = { n: this.wholeNumber('LIMIT'), offset: this.toks[this.i - 1].offset };
      if (this.accept('OFFSET')) q.offset = this.wholeNumber('OFFSET');
    }
    if (this.isPunct(';')) this.next();
    const t = this.peek();
    if (t.type !== 'eof') this.fail(`Unexpected '${this.raw(t)}' after the end of the query`);
    return q;
  }

  wholeNumber(word) {
    const t = this.peek();
    if (t.type !== 'number' || !Number.isInteger(t.value)) this.fail(`${word} needs a whole number`);
    this.next();
    return t.value;
  }

  selectList(q) {
    if (this.isPunct('*')) {
      q.star = this.next().offset;
      if (this.isPunct(',')) {
        this.next();
        this.fail("* can't be combined with other columns");
      }
      return;
    }
    const mixed = "Aggregates can't be mixed with plain fields; there is no GROUP BY";
    for (;;) {
      if (this.isPunct('*')) this.fail("* can't be combined with other columns");
      if (this.isAggregate()) {
        if (q.columns.length) this.fail(mixed);
        q.aggregates.push(this.aggregate());
        if (!this.isPunct(',')) return;
        this.next();
        continue;
      }
      if (q.aggregates.length) this.fail(mixed);
      // A keyword is read as a field name only where nothing else fits, so DISTINCT a still says DISTINCT.
      if (this.peek().type === 'kw' && !(this.isPunct(',', 1) || this.isKw('FROM', 1) || this.isKw('AS', 1) || this.isPunct('.', 1))) {
        this.fail('Expected a field name');
      }
      const ref = this.fieldRef();
      q.columns.push({ ref, alias: this.alias(), offset: ref.offset });
      if (!this.isPunct(',')) return;
      this.next();
    }
  }

  alias() {
    if (!this.accept('AS')) return null;
    const t = this.peek();
    if (t.type !== 'ident' && t.type !== 'kw') this.fail('Expected a name after AS');
    this.next();
    return this.raw(t);
  }

  // A table name, or a keyword where only a table name fits (a table may be called order).
  tableRef() {
    const t = this.peek();
    if (t.type !== 'ident' && t.type !== 'kw') this.fail('Expected a table name');
    this.next();
    let alias = null;
    let aliasOffset = null;
    const asWord = !!this.accept('AS');
    const a = this.peek();
    if (asWord && a.type !== 'ident' && a.type !== 'kw') this.fail('Expected a name after AS');
    if (a.type === 'ident' || (asWord && a.type === 'kw')) {
      aliasOffset = a.offset;
      alias = this.raw(this.next());
    }
    return { table: this.raw(t), alias, offset: t.offset, aliasOffset };
  }

  joins(q) {
    for (;;) {
      const start = this.peek();
      let left = false;
      if (this.isKw('JOIN')) this.next();
      else if (this.isKw('INNER') && this.isKw('JOIN', 1)) this.i += 2;
      else if (this.isKw('LEFT')) {
        this.next();
        this.accept('OUTER');
        this.expectKw('JOIN');
        left = true;
      } else return;
      if (q.joins.length === 2) this.fail('At most two joins are allowed', start);
      const j = { left, ...this.tableRef() };
      this.expectKw('ON');
      const onStart = this.peek().offset;
      const a = this.fieldRef();
      const op = this.peek();
      if (op.type !== 'op' || op.value !== '=') this.fail('Expected =');
      this.next();
      j.on = { a, b: this.fieldRef(), offset: onStart };
      q.joins.push(j);
    }
  }

  // COUNT (a keyword) or SUM, AVG, MIN, MAX (plain names, so fields may still be called max) followed by (.
  isAggregate() {
    const t = this.peek();
    if (!(t.type === 'kw' || t.type === 'ident') || !this.isPunct('(', 1)) return false;
    return SDB_AGGREGATES.includes(this.raw(t).toUpperCase());
  }

  // COUNT(*) or FN(field) [AS alias]: { fn, ref, alias, offset }.
  aggregate() {
    const t = this.next();
    const fn = this.raw(t).toUpperCase();
    this.expectPunct('(');
    let ref = null;
    if (this.isPunct('*')) {
      if (fn !== 'COUNT') this.fail('Only COUNT can take *');
      this.next();
    } else {
      if (fn === 'COUNT') this.fail('Only COUNT(*) is supported');
      ref = this.fieldRef();
    }
    this.expectPunct(')');
    return { fn, ref, alias: this.alias(), offset: t.offset };
  }

  // A field reference. Keywords are accepted as names here: callers only come here where a name must stand.
  fieldRef() {
    const t = this.peek();
    if (t.type !== 'ident' && t.type !== 'kw') this.fail('Expected a field name');
    if (this.isPunct('(', 1)) this.fail(`${this.raw(t).toUpperCase()}() is not supported in Simple DB queries`);
    this.next();
    if (!this.isPunct('.')) return { table: null, field: this.raw(t), offset: t.offset };
    this.next();
    const f = this.peek();
    if (f.type !== 'ident' && f.type !== 'kw') this.fail('Expected a field name');
    this.next();
    return { table: this.raw(t), field: this.raw(f), offset: f.offset, tableOffset: t.offset };
  }

  or() {
    let left = this.and();
    while (this.isKw('OR')) {
      const t = this.next();
      left = { op: 'or', left, right: this.and(), offset: t.offset };
    }
    return left;
  }

  and() {
    let left = this.not();
    while (this.isKw('AND')) {
      const t = this.next();
      left = { op: 'and', left, right: this.not(), offset: t.offset };
    }
    return left;
  }

  not() {
    if (this.isKw('NOT')) {
      const t = this.next();
      return { op: 'not', expr: this.not(), offset: t.offset };
    }
    if (this.isPunct('(')) {
      this.next();
      if (this.isKw('SELECT')) this.fail('Subqueries are not supported in Simple DB queries');
      const e = this.or();
      this.expectPunct(')');
      return e;
    }
    return this.predicate();
  }

  predicate() {
    const left = this.operand();
    const offset = left.offset !== undefined ? left.offset : left.ref.offset;
    const t = this.peek();
    if (t.type === 'op') {
      this.next();
      return { op: 'cmp', cmp: t.value, left, right: this.operand(), offset };
    }
    let not = false;
    if (this.isKw('NOT') && (this.isKw('LIKE', 1) || this.isKw('IN', 1) || this.isKw('BETWEEN', 1))) {
      this.next();
      not = true;
    }
    if (this.accept('LIKE')) return { op: 'like', not, left, pattern: this.operand(), offset };
    if (!not && this.accept('CONTAINS')) return { op: 'contains', left, value: this.operand(), offset };
    if (this.accept('IN')) {
      this.expectPunct('(');
      if (this.isKw('SELECT')) this.fail('Subqueries are not supported in Simple DB queries');
      const list = [this.operand()];
      while (this.isPunct(',')) {
        this.next();
        list.push(this.operand());
      }
      this.expectPunct(')');
      return { op: 'in', not, left, list, offset };
    }
    if (this.accept('BETWEEN')) {
      const low = this.operand();
      this.expectKw('AND');
      return { op: 'between', not, left, low, high: this.operand(), offset };
    }
    if (this.accept('IS')) {
      const isNot = !!this.accept('NOT');
      this.expectKw('NULL');
      return { op: 'isnull', not: isNot, left, offset };
    }
    return this.fail('Expected a comparison such as =, LIKE or IN');
  }

  operand() {
    const t = this.peek();
    if (t.type === 'ident') return { kind: 'field', ref: this.fieldRef() };
    if (t.type === 'string' || t.type === 'number') {
      this.next();
      return { kind: 'literal', value: t.value, offset: t.offset };
    }
    if (t.type === 'punct' && t.value === '-' && this.peek(1).type === 'number') {
      this.next();
      return { kind: 'literal', value: -this.next().value, offset: t.offset };
    }
    if (t.type === 'param') {
      this.next();
      return { kind: 'param', name: t.value, offset: t.offset };
    }
    if (t.type === 'kw') {
      if (t.value === 'TRUE' || t.value === 'FALSE') {
        this.next();
        return { kind: 'literal', value: t.value === 'TRUE', offset: t.offset };
      }
      if (t.value === 'NULL' || t.value === 'TODAY' || t.value === 'NOW') {
        this.next();
        return { kind: t.value.toLowerCase(), offset: t.offset };
      }
      // Any other keyword where a value stands is a field with that name, such as count or order.
      if (t.value !== 'SELECT') return { kind: 'field', ref: this.fieldRef() };
    }
    return this.fail('Expected a value');
  }
}
