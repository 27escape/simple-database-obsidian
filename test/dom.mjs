// A small fake DOM with the element API the plugin's views may use: Obsidian's createEl helpers plus the plain DOM
// methods listed in the M4 plan (Task 6). Source code that needs more than this must add it here first, so tests
// stay honest about what renders.

class FakeNode {
  constructor(nodeType) {
    this.nodeType = nodeType;
    this.parentNode = null;
    this.childNodes = [];
  }

  get parentElement() {
    return this.parentNode;
  }

  get ownerDocument() {
    return fakeDocument;
  }

  remove() {
    if (this.parentNode) this.parentNode.removeChild(this);
  }
}

class FakeText extends FakeNode {
  constructor(text) {
    super(3);
    this.nodeValue = String(text);
  }

  get textContent() {
    return this.nodeValue;
  }
}

const splitCls = (c) => (Array.isArray(c) ? c : String(c).split(/\s+/)).filter(Boolean);

class FakeNodeList {
  constructor(items) {
    this.length = items.length;
    items.forEach((x, i) => { this[i] = x; });
  }
  item(i) { return this[i] || null; }
  forEach(fn) { Array.from(this).forEach(fn); }
  * [Symbol.iterator]() { for (let i = 0; i < this.length; i++) yield this[i]; }
}

export class FakeElement extends FakeNode {
  constructor(tag) {
    super(1);
    this.tagName = String(tag).toUpperCase();
    this.localName = String(tag).toLowerCase();
    this.classes = new Set();
    this.attrs = new Map();
    this.listeners = {};
    this.checked = false;
    this.disabled = false;
    this.scrollLeft = 0;
    this.style = {};
    this.value = '';
    this.placeholder = '';
    this.validity = { badInput: false };
  }

  select() { this.selected = true; }
  focus() {
    const old = fakeDocument.activeElement;
    if (old && old !== this) old.blur();
    fakeDocument.activeElement = this;
  }

  blur() {
    if (fakeDocument.activeElement === this) fakeDocument.activeElement = null;
    for (const fn of this.listeners.blur || []) fn({ preventDefault() {}, target: this });
    dispatch(this, 'focusout');
  }

  get children() {
    return this.childNodes.filter((n) => n.nodeType === 1);
  }

  get textContent() {
    return this.childNodes.map((n) => n.textContent).join('');
  }

  get className() {
    return [...this.classes].join(' ');
  }

  createEl(tag, o = {}) {
    const el = new FakeElement(tag);
    if (o.cls) el.addClass(...splitCls(o.cls));
    if (o.text !== undefined && o.text !== null) el.setText(o.text);
    if (o.attr) for (const [k, v] of Object.entries(o.attr)) el.setAttr(k, v);
    if (o.title !== undefined) el.setAttr('title', o.title);
    if (o.type !== undefined) el.setAttr('type', o.type);
    if (o.href !== undefined) el.setAttr('href', o.href);
    this.appendChild(el);
    return el;
  }

  createDiv(o = {}) {
    return this.createEl('div', typeof o === 'string' ? { cls: o } : o);
  }

  createSpan(o = {}) {
    return this.createEl('span', typeof o === 'string' ? { cls: o } : o);
  }

  empty() {
    for (const n of this.childNodes) n.parentNode = null;
    this.childNodes = [];
  }

  setText(t) {
    this.empty();
    this.appendChild(new FakeText(t));
  }

  addClass(...c) {
    for (const x of c.flatMap(splitCls)) this.classes.add(x);
  }

  removeClass(...c) {
    for (const x of c.flatMap(splitCls)) this.classes.delete(x);
  }

  toggleClass(c, on) {
    if (on) this.addClass(c);
    else this.removeClass(c);
  }

  hasClass(c) {
    return this.classes.has(c);
  }

  setAttr(k, v) {
    if (v === null || v === undefined || v === false) this.attrs.delete(k);
    else this.attrs.set(k, String(v));
  }

  getAttr(k) {
    return this.attrs.has(k) ? this.attrs.get(k) : null;
  }

  setAttribute(k, v) {
    this.setAttr(k, v);
  }

  getAttribute(k) {
    return this.getAttr(k);
  }

  addEventListener(type, fn) {
    (this.listeners[type] = this.listeners[type] || []).push(fn);
  }

  appendChild(n) {
    if (n.parentNode) n.parentNode.removeChild(n);
    n.parentNode = this;
    this.childNodes.push(n);
    return n;
  }

  insertBefore(n, ref) {
    if (n.parentNode) n.parentNode.removeChild(n);
    const i = this.childNodes.indexOf(ref);
    n.parentNode = this;
    if (i < 0) this.childNodes.push(n);
    else this.childNodes.splice(i, 0, n);
    return n;
  }

  removeChild(n) {
    const i = this.childNodes.indexOf(n);
    if (i >= 0) this.childNodes.splice(i, 1);
    n.parentNode = null;
    return n;
  }

  // '.cls', 'tag', 'tag.cls' or 'tag.cls.cls', and descendants of those separated by spaces ('td.x button').
  // Like a browser's, the result is a NodeList: no map, filter or concat, so source code can't lean on them.
  querySelectorAll(sel) {
    return new FakeNodeList(this.queryAll(sel));
  }

  queryAll(sel) {
    const parts = String(sel).trim().split(/\s+/);
    if (parts.length > 1) {
      let found = [this];
      for (const part of parts) {
        const next = [];
        for (const el of found) for (const hit of el.queryAll(part)) if (!next.includes(hit)) next.push(hit);
        found = next;
      }
      return found;
    }
    const [tag, ...cls] = parts[0].split('.');
    const match = (el) => (!tag || el.localName === tag.toLowerCase()) && cls.every((c) => el.classes.has(c));
    const out = [];
    const walk = (el) => {
      for (const c of el.children) {
        if (match(c)) out.push(c);
        walk(c);
      }
    };
    walk(this);
    return out;
  }

  querySelector(sel) {
    return this.querySelectorAll(sel)[0] || null;
  }
}

export const fakeDocument = {
  activeElement: null,
  createElement: (tag) => new FakeElement(tag),
  createTextNode: (t) => new FakeText(t),
};

export const findAll = (el, sel) => [...el.querySelectorAll(sel)];
export const find = (el, sel) => el.querySelector(sel);
export const textOf = (el) => el.textContent.replace(/\s+/g, ' ').trim();
// Run listeners on el and then on each element around it, as a browser does, until one stops the event.
function bubble(el, type, e) {
  let stopped = false;
  const stop = e.stopPropagation;
  e.stopPropagation = () => { stopped = true; stop(); };
  const prevent = e.preventDefault;
  e.preventDefault = () => { e.defaultPrevented = true; prevent(); };
  // The path is fixed when the event starts, so an element that removes itself on the way doesn't end it.
  const path = [];
  for (let n = el; n; n = n.parentNode) path.push(n);
  for (const n of path) if (!stopped) for (const fn of [...((n.listeners || {})[type] || [])]) fn(e);
  return e;
}
export function click(el) {
  bubble(el, 'click', { preventDefault() {}, stopPropagation() {}, target: el });
}

/** Run el's `type` listeners, and those around it, with an event made of props (such as { key: 'Enter' }). */
export function dispatch(el, type, props = {}) {
  return bubble(el, type, { preventDefault() {}, stopPropagation() {}, target: el, ...props });
}
