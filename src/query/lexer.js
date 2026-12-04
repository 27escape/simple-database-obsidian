// Query lexer (DESIGN §7.1): SQL text to tokens, each with its offset so errors can name a line and column.
// Keywords are case-insensitive; identifiers keep their case.

const SDB_QUERY_KEYWORDS = new Set([
  'SELECT', 'FROM', 'AS', 'JOIN', 'LEFT', 'INNER', 'OUTER', 'ON', 'WHERE', 'AND', 'OR', 'NOT', 'LIKE', 'CONTAINS', 'IN',
  'BETWEEN', 'IS', 'NULL', 'TRUE', 'FALSE', 'TODAY', 'NOW', 'ORDER', 'BY', 'ASC', 'DESC', 'LIMIT', 'OFFSET', 'COUNT',
  // Refused words, read as keywords so the parser can name them.
  'GROUP', 'HAVING', 'DISTINCT', 'UNION', 'RIGHT', 'FULL', 'CROSS', 'INSERT', 'UPDATE', 'DELETE', 'CREATE', 'DROP', 'WITH',
]);

/** An error in a query, at an offset in its text. */
class SdbQueryError extends Error {
  constructor(message, offset) {
    super(message);
    this.offset = offset;
  }
}

/** The tokens of a query, ending with an eof token. Throws SdbQueryError. */
/** The :name parameters a query uses, in order; none when the text doesn't lex. */
function sdbQueryParams(sql) {
  try {
    return sdbLex(sql).filter((t) => t.type === 'param').map((t) => t.value);
  } catch (e) {
    return [];
  }
}

function sdbLex(sql) {
  const s = String(sql);
  const out = [];
  let i = 0;
  const push = (type, value, offset) => out.push({ type, value, offset });
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) {
      i++;
    } else if (c === '-' && s[i + 1] === '-') {
      while (i < s.length && s[i] !== '\n') i++;
    } else if (/[A-Za-z_]/.test(c)) {
      const m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(s.slice(i));
      const up = m[0].toUpperCase();
      if (SDB_QUERY_KEYWORDS.has(up)) push('kw', up, i);
      else push('ident', m[0], i);
      i += m[0].length;
    } else if (/[0-9]/.test(c)) {
      const m = /^[0-9]+(\.[0-9]+)?/.exec(s.slice(i));
      push('number', Number(m[0]), i);
      i += m[0].length;
    } else if (c === "'") {
      const start = i;
      let text = '';
      i++;
      for (;;) {
        if (i >= s.length) throw new SdbQueryError('This text has no closing quote', start);
        if (s[i] === "'") {
          if (s[i + 1] === "'") {
            text += "'";
            i += 2;
            continue;
          }
          i++;
          break;
        }
        text += s[i++];
      }
      push('string', text, start);
    } else if (c === '"') {
      throw new SdbQueryError("Use single quotes for text, such as 'Le Guin'", i);
    } else if (c === ':' && /[A-Za-z_]/.test(s[i + 1] || '')) {
      const m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(s.slice(i + 1));
      push('param', m[0], i);
      i += 1 + m[0].length;
    } else if (c === '<' || c === '>' || c === '!' || c === '=') {
      const two = s.slice(i, i + 2);
      if (two === '<=' || two === '>=' || two === '!=') {
        push('op', two, i);
        i += 2;
      } else if (two === '<>') {
        push('op', '!=', i);
        i += 2;
      } else if (c === '!') {
        throw new SdbQueryError("Unexpected character '!'", i);
      } else {
        push('op', c, i);
        i++;
      }
    } else if (',.()*;-'.includes(c)) {
      push('punct', c, i);
      i++;
    } else {
      throw new SdbQueryError(`Unexpected character '${c}'`, i);
    }
  }
  push('eof', null, s.length);
  return out;
}

/** The 1-based line and column of an offset in the query text. */
function sdbQueryPos(sql, offset) {
  const before = String(sql).slice(0, offset);
  const lines = before.split('\n');
  return { line: lines.length, col: lines[lines.length - 1].length + 1 };
}

/** An error's text with its place: "…, at column N", or "…, at line L, column N" for a query on several lines. */
function sdbQueryErrorText(sql, err) {
  const { line, col } = sdbQueryPos(sql, err.offset);
  return String(sql).includes('\n') ? `${err.message}, at line ${line}, column ${col}` : `${err.message}, at column ${col}`;
}
