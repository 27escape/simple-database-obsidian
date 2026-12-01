// Load the plugin's real source files in a sandbox with a tiny Obsidian stand-in
// and return the named top-level values.
import fs from 'node:fs';
import vm from 'node:vm';

const o = JSON.parse(fs.readFileSync(new URL('../tools/files.json', import.meta.url), 'utf8'));
class Stub {}
const stubModule = (extra = {}) => new Proxy(extra, { get: (t, k) => (k in t ? t[k] : Stub) });
const modules = {
  obsidian: stubModule({ normalizePath: (p) => p.replace(/[\\/]+/g, '/').replace(/^\/+|\/+$/g, '') }),
};
const require = (r) => {
  if (r in modules) return modules[r];
  throw new Error('no ' + r);
};

/** Every source file in build order; names: the top-level values to return. */
export function load(names) {
  const code = o.js.map((f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')).join('\n') + `\n;({ ${names.join(', ')} })`;
  return vm.runInNewContext(code, { require, module: {}, window: { setTimeout, clearTimeout }, setTimeout, clearTimeout, console });
}
export const plain = (x) => JSON.parse(JSON.stringify(x));
