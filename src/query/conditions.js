// WHERE conditions (SPEC §6, DESIGN §7.1): a parsed condition compiled once into a predicate over a tuple of rows.
// Three-valued logic as in SQL: a comparison with an empty or bad value is unknown (null), NOT unknown is unknown,
// and only true rows pass. Literals and parameters must match the kind of the field they meet.

const SDB_KIND_WORDS = { number: 'number', text: 'text', bool: 'true/false', date: 'date', datetime: 'date and time', list: 'list' };
const SDB_KIND_EXAMPLES = {
  number: 'a number such as 3', text: "text in single quotes, such as 'abc'", bool: 'true or false',
  date: "a date such as '2026-12-01', or today", datetime: "a date and time such as '2026-12-01 09:30', or now",
};
const SDB_PARAM_WORDS = { number: 'a number', text: 'text', bool: 'true or false', date: 'a date', datetime: 'a date and time' };

/** Compile a condition. resolve(ref) → { index, field, kind }; ctx: { params (null: don't check), today, now }. */
function sdbBindCondition(expr, resolve, ctx) {
  return new SdbConditionBinder(resolve, ctx).compile(expr);
}

class SdbConditionBinder {
  constructor(resolve, ctx) {
    this.resolve = resolve;
    this.ctx = ctx;
  }

  compile(e) {
    switch (e.op) {
      case 'or': return this.logic(e, true);
      case 'and': return this.logic(e, false);
      case 'not': {
        const inner = this.compile(e.expr);
        return (t) => sdbNot(inner(t));
      }
      case 'cmp': return this.cmp(e);
      case 'like': return this.like(e);
      case 'contains': return this.contains(e);
      case 'in': return this.inList(e);
      case 'between': return this.between(e);
      default: return this.isNull(e);
    }
  }

  // OR: true wins; AND: false wins; otherwise unknown beats the other value.
  logic(e, isOr) {
    const l = this.compile(e.left);
    const r = this.compile(e.right);
    return (t) => {
      const a = l(t);
      if (a === isOr) return isOr;
      const b = r(t);
      if (b === isOr) return isOr;
      return a === null || b === null ? null : !isOr;
    };
  }

  // An operand: { field: true, kind, name, get, offset } or { field: false, value, offset, op }.
  operand(o) {
    if (o.kind === 'field') {
      const r = this.resolve(o.ref);
      const name = r.field.name;
      return { field: true, kind: r.kind, name, offset: o.ref.offset, get: (t) => (t[r.index] ? sdbNullish(t[r.index].values[name]) : null) };
    }
    if (o.kind === 'null') throw new SdbQueryError('Use IS NULL or IS NOT NULL to test for an empty value', o.offset);
    if (o.kind === 'today') return { field: false, value: this.ctx.today, offset: o.offset, op: 'today' };
    if (o.kind === 'now') return { field: false, value: this.ctx.now, offset: o.offset, op: 'now' };
    if (o.kind === 'param') {
      if (this.ctx.params === null) return { field: false, value: undefined, offset: o.offset, op: 'param', name: o.name, unchecked: true };
      if (!Object.prototype.hasOwnProperty.call(this.ctx.params, o.name)) {
        throw new SdbQueryError(`No value for :${o.name}; add it under params`, o.offset);
      }
      return { field: false, value: this.ctx.params[o.name], offset: o.offset, op: 'param', name: o.name };
    }
    return { field: false, value: o.value, offset: o.offset, op: 'literal' };
  }

  // A value operand must fit the field's kind; date fields take today but not now.
  checkValue(f, v) {
    if (v.unchecked) return;
    const val = v.value;
    let ok;
    if (f.kind === 'date') ok = v.op !== 'now' && sdbIsDate(val);
    else if (f.kind === 'datetime') ok = sdbIsDateTime(val) || sdbIsDate(val);
    else ok = (v.op === 'literal' || v.op === 'param') && sdbValueFits(f.kind, val);
    if (ok) return;
    if (v.op === 'param') throw new SdbQueryError(`:${v.name} must be ${SDB_PARAM_WORDS[f.kind]} here`, v.offset);
    throw new SdbQueryError(`${f.name} is a ${SDB_KIND_WORDS[f.kind]} field: compare it with ${SDB_KIND_EXAMPLES[f.kind]}`, v.offset);
  }

  noList(f) {
    if (f.field && f.kind === 'list') {
      throw new SdbQueryError(`${f.name} is a list field: use CONTAINS, such as ${f.name} CONTAINS 'fantasy'`, f.offset);
    }
  }

  // The field side of a LIKE, IN, BETWEEN, IS NULL or CONTAINS.
  fieldSide(o, offset) {
    const f = this.operand(o);
    if (!f.field) throw new SdbQueryError('A comparison needs a field on one side', offset);
    return f;
  }

  cmp(e) {
    let a = this.operand(e.left);
    let b = this.operand(e.right);
    let op = e.cmp;
    this.noList(a);
    this.noList(b);
    if (!a.field && !b.field) throw new SdbQueryError('A comparison needs a field on one side', e.offset);
    if (!a.field) {
      [a, b] = [b, a];
      op = { '<': '>', '<=': '>=', '>': '<', '>=': '<=' }[op] || op;
    }
    const test = { '=': (c) => c === 0, '!=': (c) => c !== 0, '<': (c) => c < 0, '<=': (c) => c <= 0, '>': (c) => c > 0, '>=': (c) => c >= 0 }[op];
    const kind = a.kind;
    if (b.field) {
      if (b.kind !== kind) {
        throw new SdbQueryError(`${a.name} and ${b.name} can't be compared: a ${SDB_KIND_WORDS[kind]} field and a ${SDB_KIND_WORDS[b.kind]} field`, e.offset);
      }
      return (t) => {
        const x = a.get(t);
        const y = b.get(t);
        return sdbValueFits(kind, x) && sdbValueFits(kind, y) ? test(sdbCompareKind(kind, x, y)) : null;
      };
    }
    this.checkValue(a, b);
    const val = b.value;
    return (t) => {
      const x = a.get(t);
      return sdbValueFits(kind, x) ? test(sdbCompareKind(kind, x, val)) : null;
    };
  }

  like(e) {
    const f = this.fieldSide(e.left, e.offset);
    this.noList(f);
    if (!['text', 'date', 'datetime'].includes(f.kind)) {
      throw new SdbQueryError(`LIKE works on text; ${f.name} is a ${SDB_KIND_WORDS[f.kind]} field`, f.offset);
    }
    const p = this.operand(e.pattern);
    if (p.field || (!p.unchecked && typeof p.value !== 'string')) {
      if (p.op === 'param') throw new SdbQueryError(`:${p.name} must be text here`, p.offset);
      throw new SdbQueryError("LIKE needs a pattern in single quotes, such as '%Le Guin%'", p.offset);
    }
    const re = p.unchecked ? null : sdbLikeRegExp(p.value);
    return (t) => {
      const x = f.get(t);
      if (!re || !sdbValueFits(f.kind, x)) return null;
      return e.not ? !re.test(x) : re.test(x);
    };
  }

  contains(e) {
    const f = this.fieldSide(e.left, e.offset);
    if (f.kind !== 'list' && f.kind !== 'text') {
      throw new SdbQueryError(`CONTAINS works on text, tags and multichoice fields; ${f.name} is a ${SDB_KIND_WORDS[f.kind]} field`, f.offset);
    }
    const v = this.operand(e.value);
    if (v.field || (!v.unchecked && typeof v.value !== 'string')) {
      if (v.op === 'param') throw new SdbQueryError(`:${v.name} must be text here`, v.offset);
      throw new SdbQueryError(`CONTAINS needs text, such as ${f.name} CONTAINS 'fantasy'`, v.offset);
    }
    const want = v.unchecked ? null : v.value.toLowerCase();
    return (t) => {
      const x = f.get(t);
      if (want === null || !sdbValueFits(f.kind, x)) return null;
      // Text: any part of the value. A list: one whole item.
      return f.kind === 'text' ? x.toLowerCase().includes(want) : x.some((item) => item.toLowerCase() === want);
    };
  }

  inList(e) {
    const f = this.fieldSide(e.left, e.offset);
    this.noList(f);
    const vals = e.list.map((o) => {
      const v = this.operand(o);
      if (v.field) throw new SdbQueryError('IN takes values, not fields', v.offset);
      this.checkValue(f, v);
      return v.value;
    });
    return (t) => {
      const x = f.get(t);
      if (!sdbValueFits(f.kind, x)) return null;
      const hit = vals.some((v) => v !== undefined && sdbCompareKind(f.kind, x, v) === 0);
      return e.not ? !hit : hit;
    };
  }

  between(e) {
    const f = this.fieldSide(e.left, e.offset);
    this.noList(f);
    const [low, high] = [e.low, e.high].map((o) => {
      const v = this.operand(o);
      if (v.field) throw new SdbQueryError('BETWEEN takes values, not fields', v.offset);
      this.checkValue(f, v);
      return v.value;
    });
    return (t) => {
      const x = f.get(t);
      if (!sdbValueFits(f.kind, x) || low === undefined) return null;
      const inside = sdbCompareKind(f.kind, x, low) >= 0 && sdbCompareKind(f.kind, x, high) <= 0;
      return e.not ? !inside : inside;
    };
  }

  isNull(e) {
    const f = this.fieldSide(e.left, e.offset);
    return (t) => (f.get(t) === null) !== e.not;
  }
}

function sdbNot(v) {
  return v === null ? null : !v;
}

function sdbNullish(v) {
  return v === undefined ? null : v;
}

/** A LIKE pattern as a case-insensitive whole-value regex: % is any text, _ any one character, all else literal. */
function sdbLikeRegExp(pattern) {
  let src = '';
  for (const ch of pattern) {
    if (ch === '%') src += '.*';
    else if (ch === '_') src += '.';
    else src += ch.replace(/[\\^$.*+?()[\]{}|/-]/g, '\\$&');
  }
  return new RegExp(`^${src}$`, 'is');
}
