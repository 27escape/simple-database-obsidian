// Problems: errors and warnings found while reading or checking a database.

/** A Problem. pos is { line, col } (1-based) or null. */
function sdbProblem(severity, kind, message, pos, path) {
  return { severity, kind, message, line: pos ? pos.line : null, col: pos ? pos.col : null, path: path || [] };
}

/** One line of text for a problem, with its position when it has one. */
function sdbProblemText(p) {
  if (p.line === null || p.line === undefined) return p.message;
  return `line ${p.line}, column ${p.col}: ${p.message}`;
}

function sdbDistance(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

/** The candidate closest to word (Levenshtein distance 2 or less), or null. */
function sdbClosest(word, candidates) {
  let best = null;
  let bestD = 3;
  for (const c of candidates) {
    const d = sdbDistance(String(word), c);
    if (d < bestD) {
      best = c;
      bestD = d;
    }
  }
  return best;
}

function sdbUnknownKeyMessage(key, allowed) {
  const near = sdbClosest(key, allowed);
  return near ? `Unknown key '${key}'; did you mean '${near}'?` : `Unknown key '${key}'`;
}
