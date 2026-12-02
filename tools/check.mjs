// Checks the rules in CLAUDE.md that a test can't: node tools/check.mjs   (run after the build)
// - the built main.js has no eval, shell or file system access, system notifications or HTML strings
// - network use (requestUrl, for "download and store" images) only in the files allowed below
// - vault writes only in the files allowed below: every change to a database goes through the save pipeline
// - no two src files declare the same top-level name (the build joins them into one scope, so the later one wins)
// - no global `document` in src: elements come from their parent's document, so popout windows work
// - every src/**/*.js file is in tools/files.json, and no file is too long (src/vendor/ is exempt from length)
import fs from 'node:fs';
import path from 'node:path';

const o = JSON.parse(fs.readFileSync('tools/files.json', 'utf8'));
const manifest = JSON.parse(fs.readFileSync(o.manifest, 'utf8'));
const problems = [];
const warn = [];
// Files that may write to the vault, and why (DESIGN.md §13). Add a file here only with a reason.
const WRITES_ALLOWED_IN = [
  'src/save-pipeline.js', // every database save, and its .bak
  'src/note-write.js', // the view switcher writing view: into a code block
  'src/csv-files.js', // CSV export
  'src/images/download.js', // "download and store" images
  'src/commands.js', // New database
];
const NETWORK_ALLOWED_IN = ['src/images/download.js'];
const VENDOR = 'src/vendor/';

const main = `dist/${manifest.id}/main.js`;
if (!fs.existsSync(main)) problems.push(`${main} missing: run node tools/build.mjs first`);
else {
  const code = fs.readFileSync(main, 'utf8');
  const banned = [
    [/\bfetch\s*\(|XMLHttpRequest|\bWebSocket\b|sendBeacon|EventSource/, 'network access other than requestUrl'],
    [/\beval\s*\(|new Function\s*\(/, 'eval'],
    [/child_process|require\(['"](fs|path|os|electron)['"]\)/, 'shell or file system access'],
    [/new Notification\b/, 'system notification'],
    [/\.(innerHTML|outerHTML)\s*=|insertAdjacentHTML/, 'HTML strings'],
  ];
  for (const [re, what] of banned) if (re.test(code)) problems.push(`main.js: ${what} (${code.match(re)[0]})`);
}

const walk = (dir) =>
  fs.existsSync(dir)
    ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.posix.join(dir, e.name)) : [path.posix.join(dir, e.name)]))
    : [];
const writes = /\b(vault\.(modify|create|createBinary|createFolder|delete|trash|rename|append|process)|adapter\.(write|writeBinary|append|remove|rename|mkdir)|fileManager\.)/;
const network = /\brequestUrl\b/;
const globalDocument = /(?<![.\w])document\.\w+/;
const listed = new Set([o.header, ...o.js]);
const declaredIn = new Map(); // top-level name -> first file declaring it
for (const f of walk('src').filter((n) => n.endsWith('.js'))) {
  if (!listed.has(f)) problems.push(`${f} is not in tools/files.json`);
  if (f.startsWith(VENDOR)) continue;
  const text = fs.readFileSync(f, 'utf8');
  if (writes.test(text) && !WRITES_ALLOWED_IN.includes(f)) problems.push(`${f}: writes to the vault (${text.match(writes)[0]}); only ${WRITES_ALLOWED_IN.join(', ')} may`);
  if (globalDocument.test(text)) problems.push(`${f}: uses the global document (${text.match(globalDocument)[0]}); use the parent element's ownerDocument, so popout windows work`);
  if (network.test(text) && !NETWORK_ALLOWED_IN.includes(f)) problems.push(`${f}: network access (requestUrl); only ${NETWORK_ALLOWED_IN.join(', ')} may`);
  for (const m of text.matchAll(/^(?:async\s+)?(?:function\*?|class|const|let|var)\s+([A-Za-z_$][\w$]*)/gm)) {
    const first = declaredIn.get(m[1]);
    if (first) problems.push(`${f}: top-level ${m[1]} is also declared in ${first}`);
    else declaredIn.set(m[1], f);
  }
  const lines = text.split('\n').length;
  if (lines > 500) problems.push(`${f}: ${lines} lines (cap 500)`);
  else if (lines > 400) warn.push(`${f}: ${lines} lines (target 400)`);
}
for (const f of [o.header, ...o.js, ...o.css]) if (!fs.existsSync(f)) problems.push(`${f} is listed in tools/files.json but missing`);
if (o.js.includes(o.vendor) && o.js[0] !== o.vendor) problems.push(`${o.vendor} must be first in the js list of tools/files.json`);

for (const w of warn) console.log(`warning: ${w}`);
for (const p of problems) console.log(`problem: ${p}`);
console.log(problems.length ? `${problems.length} problem(s)` : 'check passed');
process.exit(problems.length ? 1 : 0);
