// Field type: text. Options: max_length, patterns, ignore_case, message, multiline.

sdbFieldTypes.text = {
  options: ['max_length', 'patterns', 'ignore_case', 'message', 'multiline'],

  checkDef(def) {
    const o = def.options || {};
    const out = [];
    if (o.max_length !== undefined && !(Number.isInteger(o.max_length) && o.max_length > 0)) {
      out.push('max_length must be a whole number above 0');
    }
    if (o.ignore_case !== undefined && typeof o.ignore_case !== 'boolean') out.push('ignore_case must be true or false');
    if (o.multiline !== undefined && typeof o.multiline !== 'boolean') out.push('multiline must be true or false');
    if (o.message !== undefined && typeof o.message !== 'string') out.push('message must be text');
    if (o.patterns !== undefined) {
      if (!Array.isArray(o.patterns) || o.patterns.length === 0) {
        out.push('patterns must be a list');
      } else {
        o.patterns.forEach((p, i) => {
          const c = sdbCompilePattern(p, o.ignore_case === true);
          if (!c.error) return;
          out.push(typeof p === 'string' && c.error.startsWith('Unknown') ? c.error : `Pattern ${i + 1} ${c.error}`);
        });
      }
    }
    return out;
  },

  check(raw, def) {
    const o = def.options || {};
    let s;
    if (typeof raw === 'string') s = raw;
    else if (typeof raw === 'number' && Number.isFinite(raw)) s = String(raw);
    else return { ok: false, message: 'must be text' };
    if (o.max_length !== undefined && [...s].length > o.max_length) {
      return { ok: false, message: `must be at most ${o.max_length} characters` };
    }
    if (Array.isArray(o.patterns) && o.patterns.length > 0) {
      const compiled = o.patterns.map((p) => sdbCompilePattern(p, o.ignore_case === true)).filter((c) => c.re);
      if (compiled.length > 0 && !compiled.some((c) => c.re.test(s))) {
        let message = typeof o.message === 'string' && o.message ? o.message : null;
        if (!message) {
          const custom = o.patterns.map((p, i) => (typeof p === 'string' ? null : sdbCompilePattern(p, false).message)).filter(Boolean);
          const all = custom.length > 0 ? custom : compiled.map((c) => c.message).filter(Boolean);
          message = all.length > 0 ? all.join('; ') : "doesn't match the expected format";
        }
        return { ok: false, message };
      }
    }
    return { ok: true, value: s };
  },
};
