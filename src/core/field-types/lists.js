// Field types: choice, tags, multichoice. Options are a list of distinct, non-empty strings.

function sdbCheckOptionList(o, required) {
  if (o.options === undefined && !required) return [];
  const list = o.options;
  if (!Array.isArray(list) || list.length === 0 || !list.every((s) => typeof s === 'string' && s !== '')) {
    return ['needs an options list, such as [a, b]'];
  }
  const seen = new Set();
  for (const s of list) {
    if (seen.has(s)) return [`options lists '${s}' twice`];
    seen.add(s);
  }
  return [];
}

function sdbCheckStringList(raw) {
  if (!Array.isArray(raw)) return { ok: false, message: 'must be a list, such as [a, b]' };
  if (!raw.every((s) => typeof s === 'string' && s !== '')) return { ok: false, message: 'must be a list of text values' };
  const seen = new Set();
  for (const s of raw) {
    if (seen.has(s)) return { ok: false, message: `lists '${s}' twice` };
    seen.add(s);
  }
  return { ok: true, value: raw.slice() };
}

sdbFieldTypes.choice = {
  options: ['options'],

  checkDef(def) {
    return sdbCheckOptionList(def.options || {}, true);
  },

  check(raw, def) {
    const list = (def.options || {}).options || [];
    if (typeof raw !== 'string' || !list.includes(raw)) return { ok: false, message: `must be one of: ${list.join(', ')}` };
    return { ok: true, value: raw };
  },
};

sdbFieldTypes.tags = {
  options: ['options'],

  checkDef(def) {
    return sdbCheckOptionList(def.options || {}, false);
  },

  check(raw) {
    return sdbCheckStringList(raw);
  },
};

sdbFieldTypes.multichoice = {
  options: ['options'],

  checkDef(def) {
    return sdbCheckOptionList(def.options || {}, true);
  },

  check(raw, def) {
    const list = (def.options || {}).options || [];
    const r = sdbCheckStringList(raw);
    if (!r.ok) return r;
    for (const s of r.value) {
      if (!list.includes(s)) return { ok: false, message: `'${s}' isn't one of: ${list.join(', ')}` };
    }
    return r;
  },
};
