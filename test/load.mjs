// Load the plugin's real source files in a sandbox with a tiny Obsidian stand-in
// and return the named top-level values.
import fs from 'node:fs';
import vm from 'node:vm';
import { fakeDocument, FakeElement } from './dom.mjs';

export { fakeDocument, FakeElement, find, findAll, textOf, click, dispatch } from './dom.mjs';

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
  register(fn) { (this.cleanups = this.cleanups || []).push(fn); }
  addCommand(c) { this.commands.push(c); return c; }
  registerMarkdownCodeBlockProcessor(lang, fn) { (this.processors = this.processors || {})[lang] = fn; }
  addRibbonIcon(icon, title, cb) { const r = { icon, title, cb }; (this.ribbon = this.ribbon || []).push(r); return r; }
  addSettingTab(tab) { this.settingTab = tab; }
  registerView(type, factory) { (this.views = this.views || {})[type] = factory; }
  registerExtensions(exts, type) { for (const e of exts) (this.app.extensionViews = this.app.extensionViews || {})[e] = type; }
}

/**
 * Obsidian's Component: load() runs onload, then loads its children; unload() unloads the children, runs onunload
 * and every registered callback. addChild loads the child at once when the parent is loaded.
 */
class Component {
  constructor() {
    this.loaded = false;
    this.children = [];
    this.cleanups = [];
  }
  load() {
    if (this.loaded) return;
    this.loaded = true;
    if (this.onload) this.onload();
    for (const c of this.children) c.load();
  }
  unload() {
    if (!this.loaded) return;
    this.loaded = false;
    for (const c of this.children.splice(0)) c.unload();
    if (this.onunload) this.onunload();
    for (const fn of this.cleanups.splice(0)) fn();
  }
  addChild(c) {
    this.children.push(c);
    if (this.loaded) c.load();
    return c;
  }
  removeChild(c) {
    const i = this.children.indexOf(c);
    if (i >= 0) this.children.splice(i, 1);
    c.unload();
    return c;
  }
  register(fn) { this.cleanups.push(fn); }
  registerEvent(ref) { this.cleanups.push(() => ref.off && ref.off()); }
}

class MarkdownRenderChild extends Component {
  constructor(containerEl) {
    super();
    this.containerEl = containerEl;
  }
}

/**
 * Renders Markdown as one text node in div.markdown-rendered, so tests can read the Markdown produced. Like real
 * Obsidian with an embed or another plugin's block in the Markdown, it adds a child to the component it is given;
 * every such child is in renderedChildren, so tests can check none is left loaded.
 */
export const renderedChildren = [];
const MarkdownRenderer = {
  render(app, md, el, sourcePath, component) {
    const d = el.createDiv({ cls: 'markdown-rendered' });
    d.appendChild(fakeDocument.createTextNode(md));
    if (component && component.addChild) renderedChildren.push(component.addChild(new Component()));
    return Promise.resolve();
  },
};

/** Obsidian's ItemView: a Component with leaf, app, and containerEl whose children[1] is the content. */
class ItemView extends Component {
  constructor(leaf) {
    super();
    this.leaf = leaf;
    this.app = leaf.app;
    this.containerEl = new FakeElement('div');
    this.containerEl.createDiv({ cls: 'view-header' });
    this.containerEl.createDiv({ cls: 'view-content' });
    this.contentEl = this.containerEl.children[1];
  }
  async setState() {}
  getState() { return {}; }
}

/** Obsidian's FileView: setState({ file }) unloads the old file and loads the new one through onLoadFile. */
class FileView extends ItemView {
  constructor(leaf) {
    super(leaf);
    this.file = null;
  }
  async setState(state) {
    const f = state && state.file ? this.app.vault.getAbstractFileByPath(state.file) : null;
    if (!f) return;
    if (this.file && this.onUnloadFile) await this.onUnloadFile(this.file);
    this.file = f;
    if (this.onLoadFile) await this.onLoadFile(f);
  }
  getState() { return { file: this.file ? this.file.path : null }; }
  onunload() { if (this.file && this.onUnloadFile) this.onUnloadFile(this.file); }
}

/** Obsidian's PluginSettingTab. */
class PluginSettingTab {
  constructor(app, plugin) {
    this.app = app;
    this.plugin = plugin;
    this.containerEl = new FakeElement('div');
  }
}

/** A Setting component over a real fake-DOM element; onChange fires on that element's change event. */
function settingComponent(el, readValue) {
  const c = {
    setValue(v) { if (el.localName === 'input' && el.getAttr('type') === 'checkbox') el.checked = !!v; else el.value = v; return c; },
    getValue() { return readValue(); },
    setPlaceholder(p) { el.placeholder = p; el.setAttr('placeholder', p); return c; },
    addOption(value, text) { el.createEl('option', { text, attr: { value } }); return c; },
    setButtonText(t) { el.setText(t); return c; },
    setCta() { el.addClass('mod-cta'); return c; },
    setDisabled(d) { el.disabled = !!d; return c; },
    onChange(fn) { el.addEventListener('change', () => fn(readValue())); return c; },
    onClick(fn) { el.addEventListener('click', () => fn()); return c; },
  };
  return c;
}

/** Obsidian's Setting: div.setting-item with a name, a description and controls. */
class Setting {
  constructor(containerEl) {
    this.settingEl = containerEl.createDiv({ cls: 'setting-item' });
    const info = this.settingEl.createDiv({ cls: 'setting-item-info' });
    this.nameEl = info.createDiv({ cls: 'setting-item-name' });
    this.descEl = info.createDiv({ cls: 'setting-item-description' });
    this.controlEl = this.settingEl.createDiv({ cls: 'setting-item-control' });
    this.components = [];
  }
  setName(t) { this.nameEl.setText(t); return this; }
  setDesc(t) { if (typeof t === 'string') this.descEl.setText(t); else this.descEl.appendChild(t); return this; }
  setHeading() { this.settingEl.addClass('setting-item-heading'); return this; }
  add(c, cb) { this.components.push(c); if (cb) cb(c); return this; }
  addText(cb) { const inputEl = this.controlEl.createEl('input', { type: 'text' }); return this.add(Object.assign(settingComponent(inputEl, () => inputEl.value), { inputEl }), cb); }
  addToggle(cb) { const inputEl = this.controlEl.createEl('input', { type: 'checkbox' }); return this.add(Object.assign(settingComponent(inputEl, () => inputEl.checked), { inputEl, toggleEl: inputEl }), cb); }
  addDropdown(cb) { const selectEl = this.controlEl.createEl('select'); return this.add(Object.assign(settingComponent(selectEl, () => selectEl.value), { selectEl }), cb); }
  addButton(cb) { const buttonEl = this.controlEl.createEl('button'); return this.add(Object.assign(settingComponent(buttonEl, () => undefined), { buttonEl }), cb); }
}

/** Obsidian's Modal: open() puts it on app.modals and runs onOpen; close() takes it off and runs onClose. */
class Modal {
  constructor(app) {
    this.app = app;
    this.modalEl = new FakeElement('div');
    this.modalEl.addClass('modal');
    this.titleEl = this.modalEl.createDiv({ cls: 'modal-title' });
    this.contentEl = this.modalEl.createDiv({ cls: 'modal-content' });
  }
  open() {
    (this.app.modals = this.app.modals || []).push(this);
    if (this.onOpen) this.onOpen();
  }
  close() {
    const list = this.app.modals || [];
    const i = list.indexOf(this);
    if (i >= 0) list.splice(i, 1);
    if (this.onClose) this.onClose();
  }
}

/** Obsidian's Menu: shown menus are pushed to `menus`, with their items (title, icon, warning, click). */
export const menus = [];
class Menu {
  constructor() { this.items = []; }
  addItem(cb) {
    const item = {
      title: null, icon: null, warning: false, click: null,
      setTitle(t) { this.title = t; return this; },
      setIcon(i) { this.icon = i; return this; },
      setWarning(w) { this.warning = w; return this; },
      onClick(fn) { this.click = fn; return this; },
    };
    cb(item);
    this.items.push(item);
    return this;
  }
  addSeparator() { return this; }
  showAtMouseEvent() { menus.push(this); }
  showAtPosition() { menus.push(this); }
}

/** Obsidian's Notice: every message is pushed to `notices`. */
export const notices = [];
/** The Notice objects themselves, for their noticeEl (an Undo button) and duration. */
export const noticeObjects = [];
class Notice {
  constructor(message, duration) {
    this.message = message;
    this.duration = duration;
    this.hidden = false;
    this.noticeEl = new FakeElement('div');
    this.noticeEl.setText(message);
    notices.push(message);
    noticeObjects.push(this);
  }
  hide() { this.hidden = true; }
}

/**
 * Obsidian's requestUrl: answers from web.responses[url] ({ status, bytes: Uint8Array } or { error }), recording
 * each URL in web.fetched. web.before(url) runs before answering (to change things mid-download).
 */
export const web = { responses: {}, fetched: [], before: null };
async function requestUrl(req) {
  const url = typeof req === 'string' ? req : req.url;
  web.fetched.push(url);
  if (web.before) await web.before(url);
  const r = web.responses[url];
  if (!r) throw new Error('no response');
  if (r.error) throw new Error(r.error);
  const b = r.bytes;
  return { status: r.status, arrayBuffer: b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) };
}

/** Obsidian's Scope: key handlers; press(key, evt) runs the one registered for key, as the keymap would. */
class Scope {
  constructor(parent) {
    this.parent = parent;
    this.keys = new Map();
  }
  register(mods, key, fn) { this.keys.set(key, fn); return { key }; }
  press(key, evt) { const fn = this.keys.get(key); return fn ? fn(evt, {}) : undefined; }
}

/** Tests may change these. */
export const Platform = { isPhone: false, isMobile: false };
const setIcon = (el, name) => el.setAttr('data-icon', name);

const modules = {
  obsidian: stubModule({
    normalizePath: (p) => p.replace(/[\\/]+/g, '/').replace(/^\/+|\/+$/g, ''), TFile, Plugin, Component, MarkdownRenderChild, MarkdownRenderer, Platform, setIcon, Modal, Menu, Notice, ItemView, FileView, PluginSettingTab, Setting, requestUrl, Scope,
  }),
};

/**
 * A fake app with an in-memory vault of { path: text }. log records writes ('write:<path>', 'modify:<path>').
 * vault.fail = 'modify' or 'write' makes that call throw. Test helpers: set (no event), text, trigger, and rename and
 * remove, which change the files and then trigger the event as Obsidian does.
 * options.late: real Obsidian timing. Reads take a tick, and modify fires its event later without waiting for the
 * handlers, so a handler's read can finish after the next save has started. Await app.settle() to let it all run.
 */
export function fakeApp(files = {}, options = {}) {
  const store = new Map(Object.entries(files));
  const handlers = {};
  const log = [];
  const need = (p) => {
    if (!store.has(p)) throw new Error(`no file ${p}`);
    return store.get(p);
  };
  const tick = () => new Promise((r) => setTimeout(r, 0));
  const read = async (f) => {
    if (options.late) await tick();
    return need(f.path);
  };
  const vault = {
    fail: null,
    getFiles: () => [...store.keys()].map((p) => new TFile(p)),
    getMarkdownFiles: () => [...store.keys()].filter((p) => p.endsWith('.md')).map((p) => new TFile(p)),
    getAbstractFileByPath: (p) => (store.has(p) ? new TFile(p) : null),
    getResourcePath: (f) => `app://local/${f.path}`,
    read,
    cachedRead: (f) => vault.cachedReadImpl(f),
    cachedReadImpl: read,
    async modify(f, text) {
      if (vault.fail === 'modify') throw new Error('disk full');
      need(f.path);
      store.set(f.path, text);
      log.push(`modify:${f.path}`);
      if (options.late) setTimeout(() => vault.trigger('modify', new TFile(f.path)), 0);
      else await vault.trigger('modify', new TFile(f.path));
    },
    async create(p, text) {
      if (store.has(p)) throw new Error('File already exists.');
      store.set(p, text);
      log.push(`create:${p}`);
      await vault.trigger('create', new TFile(p));
      return new TFile(p);
    },
    async createFolder(p) { log.push(`createFolder:${p}`); },
    async createBinary(p, buf) {
      if (store.has(p)) throw new Error('File already exists.');
      store.set(p, new Uint8Array(buf));
      log.push(`createBinary:${p}`);
      return new TFile(p);
    },
    async process(f, fn) {
      const old = need(f.path);
      const text = fn(old);
      if (text !== old) {
        store.set(f.path, text);
        log.push(`process:${f.path}`);
      }
      return text;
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
      const ref = { name, cb, off: () => vault.offref(ref) };
      return ref;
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
  const app = {
    keymap: {
      scopes: [],
      pushScope(scope) { this.scopes.push(scope); },
      popScope(scope) { this.scopes = this.scopes.filter((x) => x !== scope); },
    },
    vault,
    opened: [],
    activeFile: null,
    frontmatter: {},
    leaves: [],
    revealed: [],
    views: {},
    openNote(view) {
      const leaf = { view };
      app.leaves.push(leaf);
      for (const cb of app.workspace.handlers['active-leaf-change'] || []) cb(leaf);
      return leaf;
    },
    workspace: {
      handlers: {},
      on(name, cb) { (this.handlers[name] = this.handlers[name] || []).push(cb); return { name, cb }; },
      getActiveViewOfType: () => null,
      onLayoutReady: (cb) => cb(),
      openLinkText: (link, source) => app.opened.push([link, source]),
      getActiveFile: () => app.activeFile,
      getLeavesOfType: (type) => app.leaves.filter((l) => l.view && l.view.getViewType() === type),
      revealLeaf: (leaf) => app.revealed.push(leaf),
      getLeaf() {
        const leaf = {
          app,
          view: null,
          async setViewState({ type, state }) {
            const view = app.views[type](leaf);
            leaf.view = view;
            await view.setState(state || {}, {});
            view.load();
            if (view.onOpen) await view.onOpen();
            app.leaves.push(leaf);
          },
          async openFile(file) {
            const type = (app.extensionViews || {})[file.extension];
            if (!type) throw new Error(`no view for .${file.extension}`);
            await leaf.setViewState({ type, state: { file: file.path } });
          },
          detach() {
            if (leaf.view) leaf.view.unload();
            app.leaves.splice(app.leaves.indexOf(leaf), 1);
          },
        };
        return leaf;
      },
    },
    metadataCache: {
      getFileCache: (f) => (f && f.path in app.frontmatter ? { frontmatter: app.frontmatter[f.path] } : null),
      getFirstLinkpathDest(link) {
        const l = String(link);
        for (const p of [l, `${l}.md`]) if (store.has(p)) return new TFile(p);
        // Like Obsidian: a partial path or a file name (with its extension, or a note's without .md).
        const hit = [...store.keys()].find((p) => p.endsWith(`/${l}`) || p.endsWith(`/${l}.md`) || p.split('/').pop().replace(/\.md$/, '') === l);
        return hit ? new TFile(hit) : null;
      },
    },
    settle: () => new Promise((r) => setTimeout(r, 30)),
    fileManager: { getAvailablePathForAttachment: async (name) => `Attachments/${name}` },
  };
  return { app, log };
}
const require = (r) => {
  if (r in modules) return modules[r];
  throw new Error('no ' + r);
};

/** The clipboard: `text` is what was last copied, `refuse` makes it say no. */
export const clipboard = {
  text: null,
  refuse: false,
  async writeText(t) {
    if (this.refuse) throw new Error('refused');
    this.text = t;
  },
};

/** A note open in an editor, as the plugin uses one; give it to app.openNote to make it the active one. */
export class MarkdownView {
  constructor(path, mode = 'source') {
    this.file = new TFile(path);
    this.mode = mode;
    this.inserted = [];
    this.lines = [''];
    this.at = { line: 0, ch: 0 };
    this.editor = {
      getCursor: () => this.at,
      getLine: (n) => this.lines[n],
      lineCount: () => this.lines.length,
      setCursor: (p) => { this.at = p; },
      replaceSelection: (t) => {
        if (this.selected) throw new Error('would replace what is selected');
        this.inserted.push(t);
      },
      replaceRange: (t, p) => {
        this.inserted.push(t);
        const l = this.lines[p.line];
        this.lines.splice(p.line, 1, ...(l.slice(0, p.ch) + t + l.slice(p.ch)).split('\n'));
      },
    };
  }
  getViewType() { return 'markdown'; }
  getMode() { return this.mode; }
}
modules.obsidian.MarkdownView = MarkdownView;

/** Every source file in build order; names: the top-level values to return. */
export function load(names) {
  const code = o.js.map((f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')).join('\n') + `\n;({ ${names.join(', ')} })`;
  return vm.runInNewContext(code, { require, module: {}, window: { setTimeout, clearTimeout }, document: fakeDocument, navigator: { clipboard }, setTimeout, clearTimeout, console });
}
export const plain = (x) => JSON.parse(JSON.stringify(x));
