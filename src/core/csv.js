// CSV text (SPEC §9): reading what spreadsheets write and writing RFC 4180. Pure.

/**
 * Read CSV text: a leading BOM is dropped; CRLF, LF and CR end lines; quoted values may hold commas, `""` and line
 * breaks; a quote inside an unquoted value is text; blank lines add no row.
 * Returns { ok: true, rows: string[][] } or { ok: false, message }.
 */
function sdbParseCsv(text) {
  const s = String(text).replace(/^﻿/, '');
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  let blank = true;
  let line = 1;
  let quoteLine = 0;
  const endRow = () => {
    if (!blank) rows.push([...row, cell]);
    row = [];
    cell = '';
    blank = true;
  };
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quoted) {
      if (ch === '"') {
        if (s[i + 1] === '"') { cell += '"'; i++; } else quoted = false;
      } else {
        if (ch === '\n' || (ch === '\r' && s[i + 1] !== '\n')) line++;
        cell += ch;
      }
    } else if (ch === '"' && cell === '') {
      quoted = true;
      blank = false;
      quoteLine = line;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
      blank = false;
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && s[i + 1] === '\n') i++;
      endRow();
      line++;
    } else {
      cell += ch;
      blank = false;
    }
  }
  if (quoted) return { ok: false, message: `Line ${quoteLine}: a quoted value is never closed` };
  endRow();
  return { ok: true, rows };
}

/** Write rows as CSV: values with a comma, quote, line break or edge spaces quoted; CRLF after every line; no BOM. */
function sdbWriteCsv(rows) {
  const cell = (v) => {
    const t = String(v);
    return /[",\r\n]|^\s|\s$/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  return rows.map((r) => r.map(cell).join(',') + '\r\n').join('');
}

/** A stored value as CSV text: '' for none, lists joined with ';', booleans and numbers as written, else its text. */
function sdbCsvValue(field, v) {
  if (v === null || v === undefined) return '';
  if (Array.isArray(v)) return v.map(String).join(';');
  return String(v);
}
