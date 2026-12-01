// Core model constants and small helpers. Pure: no Obsidian API, no DOM.

const SDB_FORMAT_VERSION = 1;
const SDB_MAX_FIELDS = 15; // per table, counting the autoindex field
const SDB_MAX_ROWS = 500; // per table
const SDB_NAME_RE = /^[A-Za-z][A-Za-z0-9_]*$/;

/** Field type registry, filled by the field type files: name -> type object. */
const sdbFieldTypes = {};

/** True for null, undefined, '' and []. */
function sdbIsEmpty(v) {
  return v === null || v === undefined || v === '' || (Array.isArray(v) && v.length === 0);
}

/** Compare two strings by Unicode code point (not UTF-16 unit). Returns -1, 0 or 1. */
function sdbCompareCodePoints(a, b) {
  const x = Array.from(String(a), (c) => c.codePointAt(0));
  const y = Array.from(String(b), (c) => c.codePointAt(0));
  const n = Math.min(x.length, y.length);
  for (let i = 0; i < n; i++) {
    if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1;
  }
  return x.length === y.length ? 0 : x.length < y.length ? -1 : 1;
}

/** A stable 53-bit hash (cyrb53) of the text, as a hex string. */
function sdbHash(text) {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  const s = String(text);
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}
