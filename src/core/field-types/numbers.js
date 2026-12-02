// Field types: number, float, autoindex, boolean. Values are strict: a string is never a number.

function sdbCheckRange(o, isInt, kind) {
  const out = [];
  for (const k of ['min', 'max']) {
    if (o[k] === undefined) continue;
    if (isInt ? !Number.isInteger(o[k]) : !(typeof o[k] === 'number' && Number.isFinite(o[k]))) out.push(`${k} must be ${kind}`);
  }
  if (out.length === 0 && o.min !== undefined && o.max !== undefined && o.min > o.max) out.push('min is more than max');
  return out;
}

function sdbInRange(v, o) {
  if (typeof o.min === 'number' && v < o.min) return { ok: false, message: `must be at least ${o.min}` };
  if (typeof o.max === 'number' && v > o.max) return { ok: false, message: `must be at most ${o.max}` };
  return { ok: true, value: v };
}

sdbFieldTypes.number = {
  options: ['min', 'max'],

  checkDef(def) {
    return sdbCheckRange(def.options || {}, true, 'a whole number');
  },

  check(raw, def) {
    if (!(typeof raw === 'number' && Number.isInteger(raw))) return { ok: false, message: 'must be a whole number' };
    if (!Number.isSafeInteger(raw)) return { ok: false, message: `must be a whole number from ${-Number.MAX_SAFE_INTEGER} to ${Number.MAX_SAFE_INTEGER}` };
    return sdbInRange(raw === 0 ? 0 : raw, def.options || {});
  },
};

sdbFieldTypes.float = {
  options: ['min', 'max', 'decimals'],

  checkDef(def) {
    const o = def.options || {};
    const out = sdbCheckRange(o, false, 'a number');
    if (o.decimals !== undefined && !(Number.isInteger(o.decimals) && o.decimals >= 0 && o.decimals <= 10)) {
      out.push('decimals must be a whole number from 0 to 10');
    }
    return out;
  },

  check(raw, def) {
    const o = def.options || {};
    if (!(typeof raw === 'number' && Number.isFinite(raw))) return { ok: false, message: 'must be a number' };
    if (Number.isInteger(o.decimals) && Number(raw.toFixed(o.decimals)) !== raw) {
      return { ok: false, message: `must have at most ${o.decimals} decimal place${o.decimals === 1 ? '' : 's'}` };
    }
    return sdbInRange(raw === 0 ? 0 : raw, o);
  },
};

sdbFieldTypes.autoindex = {
  options: [],
  checkDef() { return []; },
  check(raw) {
    if (!(typeof raw === 'number' && Number.isSafeInteger(raw) && raw >= 1)) return { ok: false, message: 'must be a whole number above 0' };
    return { ok: true, value: raw };
  },
};

sdbFieldTypes.boolean = {
  options: [],
  checkDef() { return []; },
  check(raw) {
    if (typeof raw !== 'boolean') return { ok: false, message: 'must be true or false' };
    return { ok: true, value: raw };
  },
};
