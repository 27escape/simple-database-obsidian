// Field types: date, datetime. Values are kept exactly as typed.

sdbFieldTypes.date = {
  options: ['min', 'max'],

  checkDef(def) {
    const o = def.options || {};
    const out = [];
    for (const k of ['min', 'max']) {
      if (o[k] !== undefined && !sdbIsDate(o[k])) out.push(`${k} must be a date, YYYY-MM-DD`);
    }
    return out;
  },

  check(raw, def) {
    const o = def.options || {};
    if (!sdbIsDate(raw)) return { ok: false, message: 'must be a date, YYYY-MM-DD' };
    // Valid YYYY-MM-DD strings sort the same as the dates they name.
    if (sdbIsDate(o.min) && raw < o.min) return { ok: false, message: `must be on or after ${o.min}` };
    if (sdbIsDate(o.max) && raw > o.max) return { ok: false, message: `must be on or before ${o.max}` };
    return { ok: true, value: raw };
  },
};

sdbFieldTypes.datetime = {
  options: [],
  checkDef() { return []; },
  check(raw) {
    if (!sdbIsDateTime(raw)) return { ok: false, message: 'must be a date and time, YYYY-MM-DD HH:MM or YYYY-MM-DD HH:MM:SS' };
    return { ok: true, value: raw };
  },
};
