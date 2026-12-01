// Load the plugin's real source files in a sandbox with a tiny Obsidian stand-in
// and return the named top-level values.
import fs from 'node:fs';
import vm from 'node:vm';

const o = JSON.parse(fs.readFileSync(new URL('../tools/files.json', import.meta.url), 'utf8'));
class Stub {}
const stubModule = (extra = {}) => new Proxy(extra, { get: (t, k) => (k in t ? t[k] : Stub) });

/** Obsidian's TFile, as far as the plugin uses it. */
export class TFile {
  constructor(path) {
    this.path = path;
    this.name = path.split('/').pop();
    const dot = this.name.lastIndexOf('.');
    this.extension = dot > 0 ? this.name.slice(dot + 1) : '';
    this.basename = dot > 0 ? this.name.slice(0, dot) : this.name;
  }
}

/** Obsidian's Plugin, recording what the plugin registers. Saved data lives on app.pluginData. */
class Plugin {
  constructor(app, manifest) {
    this.app = app;
    this.manifest = manifest;
    this.events = [];
    this.commands = [];
  }
  async loadData() { return this.app.pluginData === undefined ? null : this.app.pluginData; }
  async saveData(d) { this.app.pluginData = JSON.parse(JSON.stringify(d)); }
  registerEvent(ref) { this.events.push(ref); }
  addCommand(c) { this.commands.push(c); return c; }
}

const modules = {
  obsidian: stubModule({ normalizePath: (p) => p.replace(/[\\/]+/g, '/').replace(/^\/+|\/+$/g, ''), TFile, Plugin }),
};

/**
 * A fake app with an in-memory vault of { path: text }. log records writes ('write:<path>', 'modify:<path>').
 * vault.fail = 'modify' or 'write' makes that call throw. Test helpers: set (no event), text, trigger, and rename and
 * remove, which change the files and then trigger the event as Obsidian does.
 */
export function fakeApp(files = {}) {
  const store = new Map(Object.entries(files));
  const handlers = {};
  const log = [];
  const need = (p) => {
    if (!store.has(p)) throw new Error(`no file ${p}`);
    return store.get(p);
  };
  const vault = {
    fail: null,
    getFiles: () => [...store.keys()].map((p) => new TFile(p)),
    getAbstractFileByPath: (p) => (store.has(p) ? new TFile(p) : null),
    read: async (f) => need(f.path),
    cachedRead: async (f) => need(f.path),
    async modify(f, text) {
      if (vault.fail === 'modify') throw new Error('disk full');
      need(f.path);
      store.set(f.path, text);
      log.push(`modify:${f.path}`);
      await vault.trigger('modify', new TFile(f.path));
    },
    adapter: {
      async write(p, text) {
        if (vault.fail === 'write') throw new Error('disk full');
        store.set(p, text);
        log.push(`write:${p}`);
      },
    },
    on(name, cb) {
      (handlers[name] = handlers[name] || []).push(cb);
      return { name, cb };
    },
    offref(ref) {
      handlers[ref.name] = (handlers[ref.name] || []).filter((cb) => cb !== ref.cb);
    },
    rename(from, to) {
      store.set(to, need(from));
      store.delete(from);
      return vault.trigger('rename', new TFile(to), from);
    },
    remove(p) {
      need(p);
      store.delete(p);
      return vault.trigger('delete', new TFile(p));
    },
    set: (p, text) => store.set(p, text),
    text: (p) => store.get(p),
    trigger: (name, ...args) => Promise.all((handlers[name] || []).map((cb) => cb(...args))),
  };
  const app = { vault, workspace: { onLayoutReady: (cb) => cb() } };
  return { app, log };
}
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
