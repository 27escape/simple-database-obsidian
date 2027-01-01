'use strict';
/*
 * Simple DB: a small relational database, schema and data together, in one YAML file in your vault, with SQL-like
 * queries shown in notes as tables, lists, cards or templates. By Kevin Mulholland + Claude.
 * Built from src/ by tools/build.mjs; each part starts with a "@src" line.
 *
 * Everything runs locally. The only network use is fetching images from https URLs in image fields, which a
 * setting can block. No telemetry, no eval, no shell access.
 */
/* @src src/vendor/yaml.js */
/*
 * yaml 2.9.1 (https://eemeli.org/yaml/), vendored by tools/vendor-yaml.mjs. Do not edit: run the tool again.
 *
 * Copyright Eemeli Aro <eemeli@gmail.com>
 *
 * Permission to use, copy, modify, and/or distribute this software for any purpose
 * with or without fee is hereby granted, provided that the above copyright notice
 * and this permission notice appear in all copies.
 *
 * THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
 * REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND
 * FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
 * INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS
 * OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER
 * TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF
 * THIS SOFTWARE.
 */
var YAML = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // node_modules/.sdb-yaml-entry.mjs
  var sdb_yaml_entry_exports = {};
  __export(sdb_yaml_entry_exports, {
    Alias: () => Alias,
    CST: () => cst_exports,
    Composer: () => Composer,
    Document: () => Document,
    Lexer: () => Lexer,
    LineCounter: () => LineCounter,
    Pair: () => Pair,
    Parser: () => Parser,
    Scalar: () => Scalar,
    Schema: () => Schema,
    YAMLError: () => YAMLError,
    YAMLMap: () => YAMLMap,
    YAMLParseError: () => YAMLParseError,
    YAMLSeq: () => YAMLSeq,
    YAMLWarning: () => YAMLWarning,
    isAlias: () => isAlias,
    isCollection: () => isCollection,
    isDocument: () => isDocument,
    isMap: () => isMap,
    isNode: () => isNode,
    isPair: () => isPair,
    isScalar: () => isScalar,
    isSeq: () => isSeq,
    parse: () => parse,
    parseAllDocuments: () => parseAllDocuments,
    parseDocument: () => parseDocument,
    stringify: () => stringify3,
    visit: () => visit,
    visitAsync: () => visitAsync
  });

  // node_modules/yaml/browser/dist/nodes/identity.js
  var ALIAS = /* @__PURE__ */ Symbol.for("yaml.alias");
  var DOC = /* @__PURE__ */ Symbol.for("yaml.document");
  var MAP = /* @__PURE__ */ Symbol.for("yaml.map");
  var PAIR = /* @__PURE__ */ Symbol.for("yaml.pair");
  var SCALAR = /* @__PURE__ */ Symbol.for("yaml.scalar");
  var SEQ = /* @__PURE__ */ Symbol.for("yaml.seq");
  var NODE_TYPE = /* @__PURE__ */ Symbol.for("yaml.node.type");
  var isAlias = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === ALIAS;
  var isDocument = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === DOC;
  var isMap = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === MAP;
  var isPair = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === PAIR;
  var isScalar = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SCALAR;
  var isSeq = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SEQ;
  function isCollection(node) {
    if (node && typeof node === "object")
      switch (node[NODE_TYPE]) {
        case MAP:
        case SEQ:
          return true;
      }
    return false;
  }
  function isNode(node) {
    if (node && typeof node === "object")
      switch (node[NODE_TYPE]) {
        case ALIAS:
        case MAP:
        case SCALAR:
        case SEQ:
          return true;
      }
    return false;
  }
  var hasAnchor = (node) => (isScalar(node) || isCollection(node)) && !!node.anchor;

  // node_modules/yaml/browser/dist/visit.js
  var BREAK = /* @__PURE__ */ Symbol("break visit");
  var SKIP = /* @__PURE__ */ Symbol("skip children");
  var REMOVE = /* @__PURE__ */ Symbol("remove node");
  function visit(node, visitor) {
    const visitor_ = initVisitor(visitor);
    if (isDocument(node)) {
      const cd = visit_(null, node.contents, visitor_, Object.freeze([node]));
      if (cd === REMOVE)
        node.contents = null;
    } else
      visit_(null, node, visitor_, Object.freeze([]));
  }
  visit.BREAK = BREAK;
  visit.SKIP = SKIP;
  visit.REMOVE = REMOVE;
  function visit_(key, node, visitor, path) {
    const ctrl = callVisitor(key, node, visitor, path);
    if (isNode(ctrl) || isPair(ctrl)) {
      replaceNode(key, path, ctrl);
      return visit_(key, ctrl, visitor, path);
    }
    if (typeof ctrl !== "symbol") {
      if (isCollection(node)) {
        path = Object.freeze(path.concat(node));
        for (let i = 0; i < node.items.length; ++i) {
          const ci = visit_(i, node.items[i], visitor, path);
          if (typeof ci === "number")
            i = ci - 1;
          else if (ci === BREAK)
            return BREAK;
          else if (ci === REMOVE) {
            node.items.splice(i, 1);
            i -= 1;
          }
        }
      } else if (isPair(node)) {
        path = Object.freeze(path.concat(node));
        const ck = visit_("key", node.key, visitor, path);
        if (ck === BREAK)
          return BREAK;
        else if (ck === REMOVE)
          node.key = null;
        const cv = visit_("value", node.value, visitor, path);
        if (cv === BREAK)
          return BREAK;
        else if (cv === REMOVE)
          node.value = null;
      }
    }
    return ctrl;
  }
  async function visitAsync(node, visitor) {
    const visitor_ = initVisitor(visitor);
    if (isDocument(node)) {
      const cd = await visitAsync_(null, node.contents, visitor_, Object.freeze([node]));
      if (cd === REMOVE)
        node.contents = null;
    } else
      await visitAsync_(null, node, visitor_, Object.freeze([]));
  }
  visitAsync.BREAK = BREAK;
  visitAsync.SKIP = SKIP;
  visitAsync.REMOVE = REMOVE;
  async function visitAsync_(key, node, visitor, path) {
    const ctrl = await callVisitor(key, node, visitor, path);
    if (isNode(ctrl) || isPair(ctrl)) {
      replaceNode(key, path, ctrl);
      return visitAsync_(key, ctrl, visitor, path);
    }
    if (typeof ctrl !== "symbol") {
      if (isCollection(node)) {
        path = Object.freeze(path.concat(node));
        for (let i = 0; i < node.items.length; ++i) {
          const ci = await visitAsync_(i, node.items[i], visitor, path);
          if (typeof ci === "number")
            i = ci - 1;
          else if (ci === BREAK)
            return BREAK;
          else if (ci === REMOVE) {
            node.items.splice(i, 1);
            i -= 1;
          }
        }
      } else if (isPair(node)) {
        path = Object.freeze(path.concat(node));
        const ck = await visitAsync_("key", node.key, visitor, path);
        if (ck === BREAK)
          return BREAK;
        else if (ck === REMOVE)
          node.key = null;
        const cv = await visitAsync_("value", node.value, visitor, path);
        if (cv === BREAK)
          return BREAK;
        else if (cv === REMOVE)
          node.value = null;
      }
    }
    return ctrl;
  }
  function initVisitor(visitor) {
    if (typeof visitor === "object" && (visitor.Collection || visitor.Node || visitor.Value)) {
      return Object.assign({
        Alias: visitor.Node,
        Map: visitor.Node,
        Scalar: visitor.Node,
        Seq: visitor.Node
      }, visitor.Value && {
        Map: visitor.Value,
        Scalar: visitor.Value,
        Seq: visitor.Value
      }, visitor.Collection && {
        Map: visitor.Collection,
        Seq: visitor.Collection
      }, visitor);
    }
    return visitor;
  }
  function callVisitor(key, node, visitor, path) {
    if (typeof visitor === "function")
      return visitor(key, node, path);
    if (isMap(node))
      return visitor.Map?.(key, node, path);
    if (isSeq(node))
      return visitor.Seq?.(key, node, path);
    if (isPair(node))
      return visitor.Pair?.(key, node, path);
    if (isScalar(node))
      return visitor.Scalar?.(key, node, path);
    if (isAlias(node))
      return visitor.Alias?.(key, node, path);
    return void 0;
  }
  function replaceNode(key, path, node) {
    const parent = path[path.length - 1];
    if (isCollection(parent)) {
      parent.items[key] = node;
    } else if (isPair(parent)) {
      if (key === "key")
        parent.key = node;
      else
        parent.value = node;
    } else if (isDocument(parent)) {
      parent.contents = node;
    } else {
      const pt = isAlias(parent) ? "alias" : "scalar";
      throw new Error(`Cannot replace node with ${pt} parent`);
    }
  }

  // node_modules/yaml/browser/dist/doc/directives.js
  var escapeChars = {
    "!": "%21",
    ",": "%2C",
    "[": "%5B",
    "]": "%5D",
    "{": "%7B",
    "}": "%7D"
  };
  var escapeTagName = (tn) => tn.replace(/[!,[\]{}]/g, (ch) => escapeChars[ch]);
  var Directives = class _Directives {
    constructor(yaml, tags) {
      this.docStart = null;
      this.docEnd = false;
      this.yaml = Object.assign({}, _Directives.defaultYaml, yaml);
      this.tags = Object.assign({}, _Directives.defaultTags, tags);
    }
    clone() {
      const copy = new _Directives(this.yaml, this.tags);
      copy.docStart = this.docStart;
      return copy;
    }
    /**
     * During parsing, get a Directives instance for the current document and
     * update the stream state according to the current version's spec.
     */
    atDocument() {
      const res = new _Directives(this.yaml, this.tags);
      switch (this.yaml.version) {
        case "1.1":
          this.atNextDocument = true;
          break;
        case "1.2":
          this.atNextDocument = false;
          this.yaml = {
            explicit: _Directives.defaultYaml.explicit,
            version: "1.2"
          };
          this.tags = Object.assign({}, _Directives.defaultTags);
          break;
      }
      return res;
    }
    /**
     * @param onError - May be called even if the action was successful
     * @returns `true` on success
     */
    add(line, onError) {
      if (this.atNextDocument) {
        this.yaml = { explicit: _Directives.defaultYaml.explicit, version: "1.1" };
        this.tags = Object.assign({}, _Directives.defaultTags);
        this.atNextDocument = false;
      }
      const parts = line.trim().split(/[ \t]+/);
      const name = parts.shift();
      switch (name) {
        case "%TAG": {
          if (parts.length !== 2) {
            onError(0, "%TAG directive should contain exactly two parts");
            if (parts.length < 2)
              return false;
          }
          const [handle, prefix] = parts;
          this.tags[handle] = prefix;
          return true;
        }
        case "%YAML": {
          this.yaml.explicit = true;
          if (parts.length !== 1) {
            onError(0, "%YAML directive should contain exactly one part");
            return false;
          }
          const [version] = parts;
          if (version === "1.1" || version === "1.2") {
            this.yaml.version = version;
            return true;
          } else {
            const isValid = /^\d+\.\d+$/.test(version);
            onError(6, `Unsupported YAML version ${version}`, isValid);
            return false;
          }
        }
        default:
          onError(0, `Unknown directive ${name}`, true);
          return false;
      }
    }
    /**
     * Resolves a tag, matching handles to those defined in %TAG directives.
     *
     * @returns Resolved tag, which may also be the non-specific tag `'!'` or a
     *   `'!local'` tag, or `null` if unresolvable.
     */
    tagName(source, onError) {
      if (source === "!")
        return "!";
      if (source[0] !== "!") {
        onError(`Not a valid tag: ${source}`);
        return null;
      }
      if (source[1] === "<") {
        const verbatim = source.slice(2, -1);
        if (verbatim === "!" || verbatim === "!!") {
          onError(`Verbatim tags aren't resolved, so ${source} is invalid.`);
          return null;
        }
        if (source[source.length - 1] !== ">")
          onError("Verbatim tags must end with a >");
        return verbatim;
      }
      const [, handle, suffix] = source.match(/^(.*!)([^!]*)$/s);
      if (!suffix)
        onError(`The ${source} tag has no suffix`);
      const prefix = this.tags[handle];
      if (prefix) {
        try {
          return prefix + decodeURIComponent(suffix);
        } catch (error) {
          onError(String(error));
          return null;
        }
      }
      if (handle === "!")
        return source;
      onError(`Could not resolve tag: ${source}`);
      return null;
    }
    /**
     * Given a fully resolved tag, returns its printable string form,
     * taking into account current tag prefixes and defaults.
     */
    tagString(tag) {
      for (const [handle, prefix] of Object.entries(this.tags)) {
        if (tag.startsWith(prefix))
          return handle + escapeTagName(tag.substring(prefix.length));
      }
      return tag[0] === "!" ? tag : `!<${tag}>`;
    }
    toString(doc) {
      const lines = this.yaml.explicit ? [`%YAML ${this.yaml.version || "1.2"}`] : [];
      const tagEntries = Object.entries(this.tags);
      let tagNames;
      if (doc && tagEntries.length > 0 && isNode(doc.contents)) {
        const tags = {};
        visit(doc.contents, (_key, node) => {
          if (isNode(node) && node.tag)
            tags[node.tag] = true;
        });
        tagNames = Object.keys(tags);
      } else
        tagNames = [];
      for (const [handle, prefix] of tagEntries) {
        if (handle === "!!" && prefix === "tag:yaml.org,2002:")
          continue;
        if (!doc || tagNames.some((tn) => tn.startsWith(prefix)))
          lines.push(`%TAG ${handle} ${prefix}`);
      }
      return lines.join("\n");
    }
  };
  Directives.defaultYaml = { explicit: false, version: "1.2" };
  Directives.defaultTags = { "!!": "tag:yaml.org,2002:" };

  // node_modules/yaml/browser/dist/doc/anchors.js
  function anchorIsValid(anchor) {
    if (/[\x00-\x19\s,[\]{}]/.test(anchor)) {
      const sa = JSON.stringify(anchor);
      const msg = `Anchor must not contain whitespace or control characters: ${sa}`;
      throw new Error(msg);
    }
    return true;
  }
  function anchorNames(root) {
    const anchors = /* @__PURE__ */ new Set();
    visit(root, {
      Value(_key, node) {
        if (node.anchor)
          anchors.add(node.anchor);
      }
    });
    return anchors;
  }
  function findNewAnchor(prefix, exclude) {
    for (let i = 1; true; ++i) {
      const name = `${prefix}${i}`;
      if (!exclude.has(name))
        return name;
    }
  }
  function createNodeAnchors(doc, prefix) {
    const aliasObjects = [];
    const sourceObjects = /* @__PURE__ */ new Map();
    let prevAnchors = null;
    return {
      onAnchor: (source) => {
        aliasObjects.push(source);
        prevAnchors ?? (prevAnchors = anchorNames(doc));
        const anchor = findNewAnchor(prefix, prevAnchors);
        prevAnchors.add(anchor);
        return anchor;
      },
      /**
       * With circular references, the source node is only resolved after all
       * of its child nodes are. This is why anchors are set only after all of
       * the nodes have been created.
       */
      setAnchors: () => {
        for (const source of aliasObjects) {
          const ref = sourceObjects.get(source);
          if (typeof ref === "object" && ref.anchor && (isScalar(ref.node) || isCollection(ref.node))) {
            ref.node.anchor = ref.anchor;
          } else {
            const error = new Error("Failed to resolve repeated object (this should not happen)");
            error.source = source;
            throw error;
          }
        }
      },
      sourceObjects
    };
  }

  // node_modules/yaml/browser/dist/doc/applyReviver.js
  function applyReviver(reviver, obj, key, val) {
    if (val && typeof val === "object") {
      if (Array.isArray(val)) {
        for (let i = 0, len = val.length; i < len; ++i) {
          const v0 = val[i];
          const v1 = applyReviver(reviver, val, String(i), v0);
          if (v1 === void 0)
            delete val[i];
          else if (v1 !== v0)
            val[i] = v1;
        }
      } else if (val instanceof Map) {
        for (const k of Array.from(val.keys())) {
          const v0 = val.get(k);
          const v1 = applyReviver(reviver, val, k, v0);
          if (v1 === void 0)
            val.delete(k);
          else if (v1 !== v0)
            val.set(k, v1);
        }
      } else if (val instanceof Set) {
        for (const v0 of Array.from(val)) {
          const v1 = applyReviver(reviver, val, v0, v0);
          if (v1 === void 0)
            val.delete(v0);
          else if (v1 !== v0) {
            val.delete(v0);
            val.add(v1);
          }
        }
      } else {
        for (const [k, v0] of Object.entries(val)) {
          const v1 = applyReviver(reviver, val, k, v0);
          if (v1 === void 0)
            delete val[k];
          else if (v1 !== v0)
            val[k] = v1;
        }
      }
    }
    return reviver.call(obj, key, val);
  }

  // node_modules/yaml/browser/dist/nodes/toJS.js
  function toJS(value, arg, ctx) {
    if (Array.isArray(value))
      return value.map((v, i) => toJS(v, String(i), ctx));
    if (value && typeof value.toJSON === "function") {
      if (!ctx || !hasAnchor(value))
        return value.toJSON(arg, ctx);
      const data = { aliasCount: 0, count: 1, res: void 0 };
      ctx.anchors.set(value, data);
      ctx.onCreate = (res2) => {
        data.res = res2;
        delete ctx.onCreate;
      };
      const res = value.toJSON(arg, ctx);
      if (ctx.onCreate)
        ctx.onCreate(res);
      return res;
    }
    if (typeof value === "bigint" && !ctx?.keep)
      return Number(value);
    return value;
  }

  // node_modules/yaml/browser/dist/nodes/Node.js
  var NodeBase = class {
    constructor(type) {
      Object.defineProperty(this, NODE_TYPE, { value: type });
    }
    /** Create a copy of this node.  */
    clone() {
      const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
      if (this.range)
        copy.range = this.range.slice();
      return copy;
    }
    /** A plain JavaScript representation of this node. */
    toJS(doc, { mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
      if (!isDocument(doc))
        throw new TypeError("A document argument is required");
      const ctx = {
        anchors: /* @__PURE__ */ new Map(),
        doc,
        keep: true,
        mapAsMap: mapAsMap === true,
        mapKeyWarned: false,
        maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
      };
      const res = toJS(this, "", ctx);
      if (typeof onAnchor === "function")
        for (const { count, res: res2 } of ctx.anchors.values())
          onAnchor(res2, count);
      return typeof reviver === "function" ? applyReviver(reviver, { "": res }, "", res) : res;
    }
  };

  // node_modules/yaml/browser/dist/nodes/Alias.js
  var Alias = class extends NodeBase {
    constructor(source) {
      super(ALIAS);
      this.source = source;
      Object.defineProperty(this, "tag", {
        set() {
          throw new Error("Alias nodes cannot have tags");
        }
      });
    }
    /**
     * Resolve the value of this alias within `doc`, finding the last
     * instance of the `source` anchor before this node.
     */
    resolve(doc, ctx) {
      if (ctx?.maxAliasCount === 0)
        throw new ReferenceError("Alias resolution is disabled");
      let nodes;
      if (ctx?.aliasResolveCache) {
        nodes = ctx.aliasResolveCache;
      } else {
        nodes = [];
        visit(doc, {
          Node: (_key, node) => {
            if (isAlias(node) || hasAnchor(node))
              nodes.push(node);
          }
        });
        if (ctx)
          ctx.aliasResolveCache = nodes;
      }
      let found = void 0;
      for (const node of nodes) {
        if (node === this)
          break;
        if (node.anchor === this.source)
          found = node;
      }
      if (found && ctx) {
        const { anchors, doc: doc2, maxAliasCount } = ctx;
        let data = anchors.get(found);
        if (!data) {
          toJS(found, null, ctx);
          data = anchors.get(found);
        }
        if (data?.res === void 0) {
          const msg = "This should not happen: Alias anchor was not resolved?";
          throw new ReferenceError(msg);
        }
        if (maxAliasCount >= 0) {
          data.count += 1;
          if (data.aliasCount === 0)
            data.aliasCount = getAliasCount(doc2, found, anchors);
          if (data.count * data.aliasCount > maxAliasCount) {
            const msg = "Excessive alias count indicates a resource exhaustion attack";
            throw new ReferenceError(msg);
          }
        }
      }
      return found;
    }
    toJSON(_arg, ctx) {
      if (!ctx)
        return { source: this.source };
      const source = this.resolve(ctx.doc, ctx);
      if (!source) {
        const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
        throw new ReferenceError(msg);
      }
      return ctx.anchors.get(source).res;
    }
    toString(ctx, _onComment, _onChompKeep) {
      const src = `*${this.source}`;
      if (ctx) {
        anchorIsValid(this.source);
        if (ctx.options.verifyAliasOrder && !ctx.anchors.has(this.source)) {
          const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
          throw new Error(msg);
        }
        if (ctx.implicitKey)
          return `${src} `;
      }
      return src;
    }
  };
  function getAliasCount(doc, node, anchors) {
    if (isAlias(node)) {
      const source = node.resolve(doc);
      const anchor = anchors && source && anchors.get(source);
      return anchor ? anchor.count * anchor.aliasCount : 0;
    } else if (isCollection(node)) {
      let count = 0;
      for (const item of node.items) {
        const c = getAliasCount(doc, item, anchors);
        if (c > count)
          count = c;
      }
      return count;
    } else if (isPair(node)) {
      const kc = getAliasCount(doc, node.key, anchors);
      const vc = getAliasCount(doc, node.value, anchors);
      return Math.max(kc, vc);
    }
    return 1;
  }

  // node_modules/yaml/browser/dist/nodes/Scalar.js
  var isScalarValue = (value) => !value || typeof value !== "function" && typeof value !== "object";
  var Scalar = class extends NodeBase {
    constructor(value) {
      super(SCALAR);
      this.value = value;
    }
    toJSON(arg, ctx) {
      return ctx?.keep ? this.value : toJS(this.value, arg, ctx);
    }
    toString() {
      return String(this.value);
    }
  };
  Scalar.BLOCK_FOLDED = "BLOCK_FOLDED";
  Scalar.BLOCK_LITERAL = "BLOCK_LITERAL";
  Scalar.PLAIN = "PLAIN";
  Scalar.QUOTE_DOUBLE = "QUOTE_DOUBLE";
  Scalar.QUOTE_SINGLE = "QUOTE_SINGLE";

  // node_modules/yaml/browser/dist/doc/createNode.js
  var defaultTagPrefix = "tag:yaml.org,2002:";
  function findTagObject(value, tagName, tags) {
    if (tagName) {
      const match = tags.filter((t) => t.tag === tagName);
      const tagObj = match.find((t) => !t.format) ?? match[0];
      if (!tagObj)
        throw new Error(`Tag ${tagName} not found`);
      return tagObj;
    }
    return tags.find((t) => t.identify?.(value) && !t.format);
  }
  function createNode(value, tagName, ctx) {
    if (isDocument(value))
      value = value.contents;
    if (isNode(value))
      return value;
    if (isPair(value)) {
      const map2 = ctx.schema[MAP].createNode?.(ctx.schema, null, ctx);
      map2.items.push(value);
      return map2;
    }
    if (value instanceof String || value instanceof Number || value instanceof Boolean || typeof BigInt !== "undefined" && value instanceof BigInt) {
      value = value.valueOf();
    }
    const { aliasDuplicateObjects, onAnchor, onTagObj, schema: schema4, sourceObjects } = ctx;
    let ref = void 0;
    if (aliasDuplicateObjects && value && typeof value === "object") {
      ref = sourceObjects.get(value);
      if (ref) {
        ref.anchor ?? (ref.anchor = onAnchor(value));
        return new Alias(ref.anchor);
      } else {
        ref = { anchor: null, node: null };
        sourceObjects.set(value, ref);
      }
    }
    if (tagName?.startsWith("!!"))
      tagName = defaultTagPrefix + tagName.slice(2);
    let tagObj = findTagObject(value, tagName, schema4.tags);
    if (!tagObj) {
      if (value && typeof value.toJSON === "function") {
        value = value.toJSON();
      }
      if (!value || typeof value !== "object") {
        const node2 = new Scalar(value);
        if (ref)
          ref.node = node2;
        return node2;
      }
      tagObj = value instanceof Map ? schema4[MAP] : Symbol.iterator in Object(value) ? schema4[SEQ] : schema4[MAP];
    }
    if (onTagObj) {
      onTagObj(tagObj);
      delete ctx.onTagObj;
    }
    const node = tagObj?.createNode ? tagObj.createNode(ctx.schema, value, ctx) : typeof tagObj?.nodeClass?.from === "function" ? tagObj.nodeClass.from(ctx.schema, value, ctx) : new Scalar(value);
    if (tagName)
      node.tag = tagName;
    else if (!tagObj.default)
      node.tag = tagObj.tag;
    if (ref)
      ref.node = node;
    return node;
  }

  // node_modules/yaml/browser/dist/nodes/Collection.js
  function collectionFromPath(schema4, path, value) {
    let v = value;
    for (let i = path.length - 1; i >= 0; --i) {
      const k = path[i];
      if (typeof k === "number" && Number.isInteger(k) && k >= 0) {
        const a = [];
        a[k] = v;
        v = a;
      } else {
        v = /* @__PURE__ */ new Map([[k, v]]);
      }
    }
    return createNode(v, void 0, {
      aliasDuplicateObjects: false,
      keepUndefined: false,
      onAnchor: () => {
        throw new Error("This should not happen, please report a bug.");
      },
      schema: schema4,
      sourceObjects: /* @__PURE__ */ new Map()
    });
  }
  var isEmptyPath = (path) => path == null || typeof path === "object" && !!path[Symbol.iterator]().next().done;
  var Collection = class extends NodeBase {
    constructor(type, schema4) {
      super(type);
      Object.defineProperty(this, "schema", {
        value: schema4,
        configurable: true,
        enumerable: false,
        writable: true
      });
    }
    /**
     * Create a copy of this collection.
     *
     * @param schema - If defined, overwrites the original's schema
     */
    clone(schema4) {
      const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
      if (schema4)
        copy.schema = schema4;
      copy.items = copy.items.map((it) => isNode(it) || isPair(it) ? it.clone(schema4) : it);
      if (this.range)
        copy.range = this.range.slice();
      return copy;
    }
    /**
     * Adds a value to the collection. For `!!map` and `!!omap` the value must
     * be a Pair instance or a `{ key, value }` object, which may not have a key
     * that already exists in the map.
     */
    addIn(path, value) {
      if (isEmptyPath(path))
        this.add(value);
      else {
        const [key, ...rest] = path;
        const node = this.get(key, true);
        if (isCollection(node))
          node.addIn(rest, value);
        else if (node === void 0 && this.schema)
          this.set(key, collectionFromPath(this.schema, rest, value));
        else
          throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
      }
    }
    /**
     * Removes a value from the collection.
     * @returns `true` if the item was found and removed.
     */
    deleteIn(path) {
      const [key, ...rest] = path;
      if (rest.length === 0)
        return this.delete(key);
      const node = this.get(key, true);
      if (isCollection(node))
        return node.deleteIn(rest);
      else
        throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
    }
    /**
     * Returns item at `key`, or `undefined` if not found. By default unwraps
     * scalar values from their surrounding node; to disable set `keepScalar` to
     * `true` (collections are always returned intact).
     */
    getIn(path, keepScalar) {
      const [key, ...rest] = path;
      const node = this.get(key, true);
      if (rest.length === 0)
        return !keepScalar && isScalar(node) ? node.value : node;
      else
        return isCollection(node) ? node.getIn(rest, keepScalar) : void 0;
    }
    hasAllNullValues(allowScalar) {
      return this.items.every((node) => {
        if (!isPair(node))
          return false;
        const n = node.value;
        return n == null || allowScalar && isScalar(n) && n.value == null && !n.commentBefore && !n.comment && !n.tag;
      });
    }
    /**
     * Checks if the collection includes a value with the key `key`.
     */
    hasIn(path) {
      const [key, ...rest] = path;
      if (rest.length === 0)
        return this.has(key);
      const node = this.get(key, true);
      return isCollection(node) ? node.hasIn(rest) : false;
    }
    /**
     * Sets a value in this collection. For `!!set`, `value` needs to be a
     * boolean to add/remove the item from the set.
     */
    setIn(path, value) {
      const [key, ...rest] = path;
      if (rest.length === 0) {
        this.set(key, value);
      } else {
        const node = this.get(key, true);
        if (isCollection(node))
          node.setIn(rest, value);
        else if (node === void 0 && this.schema)
          this.set(key, collectionFromPath(this.schema, rest, value));
        else
          throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
      }
    }
  };

  // node_modules/yaml/browser/dist/stringify/stringifyComment.js
  var stringifyComment = (str) => str.replace(/^(?!$)(?: $)?/gm, "#");
  function indentComment(comment, indent) {
    if (/^\n+$/.test(comment))
      return comment.substring(1);
    return indent ? comment.replace(/^(?! *$)/gm, indent) : comment;
  }
  var lineComment = (str, indent, comment) => str.endsWith("\n") ? indentComment(comment, indent) : comment.includes("\n") ? "\n" + indentComment(comment, indent) : (str.endsWith(" ") ? "" : " ") + comment;

  // node_modules/yaml/browser/dist/stringify/foldFlowLines.js
  var FOLD_FLOW = "flow";
  var FOLD_BLOCK = "block";
  var FOLD_QUOTED = "quoted";
  function foldFlowLines(text, indent, mode = "flow", { indentAtStart, lineWidth = 80, minContentWidth = 20, onFold, onOverflow } = {}) {
    if (!lineWidth || lineWidth < 0)
      return text;
    if (lineWidth < minContentWidth)
      minContentWidth = 0;
    const endStep = Math.max(1 + minContentWidth, 1 + lineWidth - indent.length);
    if (text.length <= endStep)
      return text;
    const folds = [];
    const escapedFolds = {};
    let end = lineWidth - indent.length;
    if (typeof indentAtStart === "number") {
      if (indentAtStart > lineWidth - Math.max(2, minContentWidth))
        folds.push(0);
      else
        end = lineWidth - indentAtStart;
    }
    let split = void 0;
    let prev = void 0;
    let overflow = false;
    let i = -1;
    let escStart = -1;
    let escEnd = -1;
    if (mode === FOLD_BLOCK) {
      i = consumeMoreIndentedLines(text, i, indent.length);
      if (i !== -1)
        end = i + endStep;
    }
    for (let ch; ch = text[i += 1]; ) {
      if (mode === FOLD_QUOTED && ch === "\\") {
        escStart = i;
        switch (text[i + 1]) {
          case "x":
            i += 3;
            break;
          case "u":
            i += 5;
            break;
          case "U":
            i += 9;
            break;
          default:
            i += 1;
        }
        escEnd = i;
      }
      if (ch === "\n") {
        if (mode === FOLD_BLOCK)
          i = consumeMoreIndentedLines(text, i, indent.length);
        end = i + indent.length + endStep;
        split = void 0;
      } else {
        if (ch === " " && prev && prev !== " " && prev !== "\n" && prev !== "	") {
          const next = text[i + 1];
          if (next && next !== " " && next !== "\n" && next !== "	")
            split = i;
        }
        if (i >= end) {
          if (split) {
            folds.push(split);
            end = split + endStep;
            split = void 0;
          } else if (mode === FOLD_QUOTED) {
            while (prev === " " || prev === "	") {
              prev = ch;
              ch = text[i += 1];
              overflow = true;
            }
            const j = i > escEnd + 1 ? i - 2 : escStart - 1;
            if (escapedFolds[j])
              return text;
            folds.push(j);
            escapedFolds[j] = true;
            end = j + endStep;
            split = void 0;
          } else {
            overflow = true;
          }
        }
      }
      prev = ch;
    }
    if (overflow && onOverflow)
      onOverflow();
    if (folds.length === 0)
      return text;
    if (onFold)
      onFold();
    let res = text.slice(0, folds[0]);
    for (let i2 = 0; i2 < folds.length; ++i2) {
      const fold = folds[i2];
      const end2 = folds[i2 + 1] || text.length;
      if (fold === 0)
        res = `
${indent}${text.slice(0, end2)}`;
      else {
        if (mode === FOLD_QUOTED && escapedFolds[fold])
          res += `${text[fold]}\\`;
        res += `
${indent}${text.slice(fold + 1, end2)}`;
      }
    }
    return res;
  }
  function consumeMoreIndentedLines(text, i, indent) {
    let end = i;
    let start = i + 1;
    let ch = text[start];
    while (ch === " " || ch === "	") {
      if (i < start + indent) {
        ch = text[++i];
      } else {
        do {
          ch = text[++i];
        } while (ch && ch !== "\n");
        end = i;
        start = i + 1;
        ch = text[start];
      }
    }
    return end;
  }

  // node_modules/yaml/browser/dist/stringify/stringifyString.js
  var getFoldOptions = (ctx, isBlock2) => ({
    indentAtStart: isBlock2 ? ctx.indent.length : ctx.indentAtStart,
    lineWidth: ctx.options.lineWidth,
    minContentWidth: ctx.options.minContentWidth
  });
  var containsDocumentMarker = (str) => /^(%|---|\.\.\.)/m.test(str);
  function lineLengthOverLimit(str, lineWidth, indentLength) {
    if (!lineWidth || lineWidth < 0)
      return false;
    const limit = lineWidth - indentLength;
    const strLen = str.length;
    if (strLen <= limit)
      return false;
    for (let i = 0, start = 0; i < strLen; ++i) {
      if (str[i] === "\n") {
        if (i - start > limit)
          return true;
        start = i + 1;
        if (strLen - start <= limit)
          return false;
      }
    }
    return true;
  }
  function doubleQuotedString(value, ctx) {
    const json = JSON.stringify(value);
    if (ctx.options.doubleQuotedAsJSON)
      return json;
    const { implicitKey } = ctx;
    const minMultiLineLength = ctx.options.doubleQuotedMinMultiLineLength;
    const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
    let str = "";
    let start = 0;
    for (let i = 0, ch = json[i]; ch; ch = json[++i]) {
      if (ch === " " && json[i + 1] === "\\" && json[i + 2] === "n") {
        str += json.slice(start, i) + "\\ ";
        i += 1;
        start = i;
        ch = "\\";
      }
      if (ch === "\\")
        switch (json[i + 1]) {
          case "u":
            {
              str += json.slice(start, i);
              const code = json.substr(i + 2, 4);
              switch (code) {
                case "0000":
                  str += "\\0";
                  break;
                case "0007":
                  str += "\\a";
                  break;
                case "000b":
                  str += "\\v";
                  break;
                case "001b":
                  str += "\\e";
                  break;
                case "0085":
                  str += "\\N";
                  break;
                case "00a0":
                  str += "\\_";
                  break;
                case "2028":
                  str += "\\L";
                  break;
                case "2029":
                  str += "\\P";
                  break;
                default:
                  if (code.substr(0, 2) === "00")
                    str += "\\x" + code.substr(2);
                  else
                    str += json.substr(i, 6);
              }
              i += 5;
              start = i + 1;
            }
            break;
          case "n":
            if (implicitKey || json[i + 2] === '"' || json.length < minMultiLineLength) {
              i += 1;
            } else {
              str += json.slice(start, i) + "\n\n";
              while (json[i + 2] === "\\" && json[i + 3] === "n" && json[i + 4] !== '"') {
                str += "\n";
                i += 2;
              }
              str += indent;
              if (json[i + 2] === " ")
                str += "\\";
              i += 1;
              start = i + 1;
            }
            break;
          default:
            i += 1;
        }
    }
    str = start ? str + json.slice(start) : json;
    return implicitKey ? str : foldFlowLines(str, indent, FOLD_QUOTED, getFoldOptions(ctx, false));
  }
  function singleQuotedString(value, ctx) {
    if (ctx.options.singleQuote === false || ctx.implicitKey && value.includes("\n") || /[ \t]\n|\n[ \t]/.test(value))
      return doubleQuotedString(value, ctx);
    const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
    const res = "'" + value.replace(/'/g, "''").replace(/\n+/g, `$&
${indent}`) + "'";
    return ctx.implicitKey ? res : foldFlowLines(res, indent, FOLD_FLOW, getFoldOptions(ctx, false));
  }
  function quotedString(value, ctx) {
    const { singleQuote } = ctx.options;
    let qs;
    if (singleQuote === false)
      qs = doubleQuotedString;
    else {
      const hasDouble = value.includes('"');
      const hasSingle = value.includes("'");
      if (hasDouble && !hasSingle)
        qs = singleQuotedString;
      else if (hasSingle && !hasDouble)
        qs = doubleQuotedString;
      else
        qs = singleQuote ? singleQuotedString : doubleQuotedString;
    }
    return qs(value, ctx);
  }
  var blockEndNewlines;
  try {
    blockEndNewlines = new RegExp("(^|(?<!\n))\n+(?!\n|$)", "g");
  } catch {
    blockEndNewlines = /\n+(?!\n|$)/g;
  }
  function blockString({ comment, type, value }, ctx, onComment, onChompKeep) {
    const { blockQuote, commentString, lineWidth } = ctx.options;
    if (!blockQuote || /\n[\t ]+$/.test(value)) {
      return quotedString(value, ctx);
    }
    const indent = ctx.indent || (ctx.forceBlockIndent || containsDocumentMarker(value) ? "  " : "");
    const literal = blockQuote === "literal" ? true : blockQuote === "folded" || type === Scalar.BLOCK_FOLDED ? false : type === Scalar.BLOCK_LITERAL ? true : !lineLengthOverLimit(value, lineWidth, indent.length);
    if (!value)
      return literal ? "|\n" : ">\n";
    let chomp;
    let endStart;
    for (endStart = value.length; endStart > 0; --endStart) {
      const ch = value[endStart - 1];
      if (ch !== "\n" && ch !== "	" && ch !== " ")
        break;
    }
    let end = value.substring(endStart);
    const endNlPos = end.indexOf("\n");
    if (endNlPos === -1) {
      chomp = "-";
    } else if (value === end || endNlPos !== end.length - 1) {
      chomp = "+";
      if (onChompKeep)
        onChompKeep();
    } else {
      chomp = "";
    }
    if (end) {
      value = value.slice(0, -end.length);
      if (end[end.length - 1] === "\n")
        end = end.slice(0, -1);
      end = end.replace(blockEndNewlines, `$&${indent}`);
    }
    let startWithSpace = false;
    let startEnd;
    let startNlPos = -1;
    for (startEnd = 0; startEnd < value.length; ++startEnd) {
      const ch = value[startEnd];
      if (ch === " ")
        startWithSpace = true;
      else if (ch === "\n")
        startNlPos = startEnd;
      else
        break;
    }
    let start = value.substring(0, startNlPos < startEnd ? startNlPos + 1 : startEnd);
    if (start) {
      value = value.substring(start.length);
      start = start.replace(/\n+/g, `$&${indent}`);
    }
    const indentSize = indent ? "2" : "1";
    let header = (startWithSpace ? indentSize : "") + chomp;
    if (comment) {
      header += " " + commentString(comment.replace(/ ?[\r\n]+/g, " "));
      if (onComment)
        onComment();
    }
    if (!literal) {
      const foldedValue = value.replace(/\n+/g, "\n$&").replace(/(?:^|\n)([\t ].*)(?:([\n\t ]*)\n(?![\n\t ]))?/g, "$1$2").replace(/\n+/g, `$&${indent}`);
      let literalFallback = false;
      const foldOptions = getFoldOptions(ctx, true);
      if (blockQuote !== "folded" && type !== Scalar.BLOCK_FOLDED) {
        foldOptions.onOverflow = () => {
          literalFallback = true;
        };
      }
      const body = foldFlowLines(`${start}${foldedValue}${end}`, indent, FOLD_BLOCK, foldOptions);
      if (!literalFallback)
        return `>${header}
${indent}${body}`;
    }
    value = value.replace(/\n+/g, `$&${indent}`);
    return `|${header}
${indent}${start}${value}${end}`;
  }
  function plainString(item, ctx, onComment, onChompKeep) {
    const { type, value } = item;
    const { actualString, implicitKey, indent, indentStep, inFlow } = ctx;
    if (implicitKey && value.includes("\n") || inFlow && /[[\]{},]/.test(value)) {
      return quotedString(value, ctx);
    }
    if (/^[\n\t ,[\]{}#&*!|>'"%@`]|^[?-]$|^[?-][ \t]|[\n:][ \t]|[ \t]\n|[\n\t ]#|[\n\t :]$/.test(value)) {
      return implicitKey || inFlow || !value.includes("\n") ? quotedString(value, ctx) : blockString(item, ctx, onComment, onChompKeep);
    }
    if (!implicitKey && !inFlow && type !== Scalar.PLAIN && value.includes("\n")) {
      return blockString(item, ctx, onComment, onChompKeep);
    }
    if (containsDocumentMarker(value)) {
      if (indent === "") {
        ctx.forceBlockIndent = true;
        return blockString(item, ctx, onComment, onChompKeep);
      } else if (implicitKey && indent === indentStep) {
        return quotedString(value, ctx);
      }
    }
    const str = value.replace(/\n+/g, `$&
${indent}`);
    if (actualString) {
      const test = (tag) => tag.default && tag.tag !== "tag:yaml.org,2002:str" && tag.test?.test(str);
      const { compat, tags } = ctx.doc.schema;
      if (tags.some(test) || compat?.some(test))
        return quotedString(value, ctx);
    }
    return implicitKey ? str : foldFlowLines(str, indent, FOLD_FLOW, getFoldOptions(ctx, false));
  }
  function stringifyString(item, ctx, onComment, onChompKeep) {
    const { implicitKey, inFlow } = ctx;
    const ss = typeof item.value === "string" ? item : Object.assign({}, item, { value: String(item.value) });
    let { type } = item;
    if (type !== Scalar.QUOTE_DOUBLE) {
      if (/[\x00-\x08\x0b-\x1f\x7f-\x9f\u{D800}-\u{DFFF}]/u.test(ss.value))
        type = Scalar.QUOTE_DOUBLE;
    }
    const _stringify = (_type) => {
      switch (_type) {
        case Scalar.BLOCK_FOLDED:
        case Scalar.BLOCK_LITERAL:
          return implicitKey || inFlow ? quotedString(ss.value, ctx) : blockString(ss, ctx, onComment, onChompKeep);
        case Scalar.QUOTE_DOUBLE:
          return doubleQuotedString(ss.value, ctx);
        case Scalar.QUOTE_SINGLE:
          return singleQuotedString(ss.value, ctx);
        case Scalar.PLAIN:
          return plainString(ss, ctx, onComment, onChompKeep);
        default:
          return null;
      }
    };
    let res = _stringify(type);
    if (res === null) {
      const { defaultKeyType, defaultStringType } = ctx.options;
      const t = implicitKey && defaultKeyType || defaultStringType;
      res = _stringify(t);
      if (res === null)
        throw new Error(`Unsupported default string type ${t}`);
    }
    return res;
  }

  // node_modules/yaml/browser/dist/stringify/stringify.js
  function createStringifyContext(doc, options) {
    const opt = Object.assign({
      blockQuote: true,
      commentString: stringifyComment,
      defaultKeyType: null,
      defaultStringType: "PLAIN",
      directives: null,
      doubleQuotedAsJSON: false,
      doubleQuotedMinMultiLineLength: 40,
      falseStr: "false",
      flowCollectionPadding: true,
      indentSeq: true,
      lineWidth: 80,
      minContentWidth: 20,
      nullStr: "null",
      simpleKeys: false,
      singleQuote: null,
      trailingComma: false,
      trueStr: "true",
      verifyAliasOrder: true
    }, doc.schema.toStringOptions, options);
    let inFlow;
    switch (opt.collectionStyle) {
      case "block":
        inFlow = false;
        break;
      case "flow":
        inFlow = true;
        break;
      default:
        inFlow = null;
    }
    return {
      anchors: /* @__PURE__ */ new Set(),
      doc,
      flowCollectionPadding: opt.flowCollectionPadding ? " " : "",
      indent: "",
      indentStep: typeof opt.indent === "number" ? " ".repeat(opt.indent) : "  ",
      inFlow,
      options: opt
    };
  }
  function getTagObject(tags, item) {
    if (item.tag) {
      const match = tags.filter((t) => t.tag === item.tag);
      if (match.length > 0)
        return match.find((t) => t.format === item.format) ?? match[0];
    }
    let tagObj = void 0;
    let obj;
    if (isScalar(item)) {
      obj = item.value;
      let match = tags.filter((t) => t.identify?.(obj));
      if (match.length > 1) {
        const testMatch = match.filter((t) => t.test);
        if (testMatch.length > 0)
          match = testMatch;
      }
      tagObj = match.find((t) => t.format === item.format) ?? match.find((t) => !t.format);
    } else {
      obj = item;
      tagObj = tags.find((t) => t.nodeClass && obj instanceof t.nodeClass);
    }
    if (!tagObj) {
      const name = obj?.constructor?.name ?? (obj === null ? "null" : typeof obj);
      throw new Error(`Tag not resolved for ${name} value`);
    }
    return tagObj;
  }
  function stringifyProps(node, tagObj, { anchors, doc }) {
    if (!doc.directives)
      return "";
    const props = [];
    const anchor = (isScalar(node) || isCollection(node)) && node.anchor;
    if (anchor && anchorIsValid(anchor)) {
      anchors.add(anchor);
      props.push(`&${anchor}`);
    }
    const tag = node.tag ?? (tagObj.default ? null : tagObj.tag);
    if (tag)
      props.push(doc.directives.tagString(tag));
    return props.join(" ");
  }
  function stringify(item, ctx, onComment, onChompKeep) {
    if (isPair(item))
      return item.toString(ctx, onComment, onChompKeep);
    if (isAlias(item)) {
      if (ctx.doc.directives)
        return item.toString(ctx);
      if (ctx.resolvedAliases?.has(item)) {
        throw new TypeError(`Cannot stringify circular structure without alias nodes`);
      } else {
        if (ctx.resolvedAliases)
          ctx.resolvedAliases.add(item);
        else
          ctx.resolvedAliases = /* @__PURE__ */ new Set([item]);
        item = item.resolve(ctx.doc);
      }
    }
    let tagObj = void 0;
    const node = isNode(item) ? item : ctx.doc.createNode(item, { onTagObj: (o) => tagObj = o });
    tagObj ?? (tagObj = getTagObject(ctx.doc.schema.tags, node));
    const props = stringifyProps(node, tagObj, ctx);
    if (props.length > 0)
      ctx.indentAtStart = (ctx.indentAtStart ?? 0) + props.length + 1;
    const str = typeof tagObj.stringify === "function" ? tagObj.stringify(node, ctx, onComment, onChompKeep) : isScalar(node) ? stringifyString(node, ctx, onComment, onChompKeep) : node.toString(ctx, onComment, onChompKeep);
    if (!props)
      return str;
    return isScalar(node) || str[0] === "{" || str[0] === "[" ? `${props} ${str}` : `${props}
${ctx.indent}${str}`;
  }

  // node_modules/yaml/browser/dist/stringify/stringifyPair.js
  function stringifyPair({ key, value }, ctx, onComment, onChompKeep) {
    const { allNullValues, doc, indent, indentStep, options: { commentString, indentSeq, simpleKeys } } = ctx;
    let keyComment = isNode(key) && key.comment || null;
    if (simpleKeys) {
      if (keyComment) {
        throw new Error("With simple keys, key nodes cannot have comments");
      }
      if (isCollection(key) || !isNode(key) && typeof key === "object") {
        const msg = "With simple keys, collection cannot be used as a key value";
        throw new Error(msg);
      }
    }
    let explicitKey = !simpleKeys && (!key || keyComment && value == null && !ctx.inFlow || isCollection(key) || (isScalar(key) ? key.type === Scalar.BLOCK_FOLDED || key.type === Scalar.BLOCK_LITERAL : typeof key === "object"));
    ctx = Object.assign({}, ctx, {
      allNullValues: false,
      implicitKey: !explicitKey && (simpleKeys || !allNullValues),
      indent: indent + indentStep
    });
    let keyCommentDone = false;
    let chompKeep = false;
    let str = stringify(key, ctx, () => keyCommentDone = true, () => chompKeep = true);
    if (!explicitKey && !ctx.inFlow && str.length > 1024) {
      if (simpleKeys)
        throw new Error("With simple keys, single line scalar must not span more than 1024 characters");
      explicitKey = true;
    }
    if (ctx.inFlow) {
      if (allNullValues || value == null) {
        if (keyCommentDone && onComment)
          onComment();
        return str === "" ? "?" : explicitKey ? `? ${str}` : str;
      }
    } else if (allNullValues && !simpleKeys || value == null && explicitKey) {
      str = `? ${str}`;
      if (keyComment && !keyCommentDone) {
        str += lineComment(str, ctx.indent, commentString(keyComment));
      } else if (chompKeep && onChompKeep)
        onChompKeep();
      return str;
    }
    if (keyCommentDone)
      keyComment = null;
    if (explicitKey) {
      if (keyComment)
        str += lineComment(str, ctx.indent, commentString(keyComment));
      str = `? ${str}
${indent}:`;
    } else {
      str = `${str}:`;
      if (keyComment)
        str += lineComment(str, ctx.indent, commentString(keyComment));
    }
    let vsb, vcb, valueComment;
    if (isNode(value)) {
      vsb = !!value.spaceBefore;
      vcb = value.commentBefore;
      valueComment = value.comment;
    } else {
      vsb = false;
      vcb = null;
      valueComment = null;
      if (value && typeof value === "object")
        value = doc.createNode(value);
    }
    ctx.implicitKey = false;
    if (!explicitKey && !keyComment && isScalar(value))
      ctx.indentAtStart = str.length + 1;
    chompKeep = false;
    if (!indentSeq && indentStep.length >= 2 && !ctx.inFlow && !explicitKey && isSeq(value) && !value.flow && !value.tag && !value.anchor) {
      ctx.indent = ctx.indent.substring(2);
    }
    let valueCommentDone = false;
    const valueStr = stringify(value, ctx, () => valueCommentDone = true, () => chompKeep = true);
    let ws = " ";
    if (keyComment || vsb || vcb) {
      ws = vsb ? "\n" : "";
      if (vcb) {
        const cs = commentString(vcb);
        ws += `
${indentComment(cs, ctx.indent)}`;
      }
      if (valueStr === "" && !ctx.inFlow) {
        if (ws === "\n" && valueComment)
          ws = "\n\n";
      } else {
        ws += `
${ctx.indent}`;
      }
    } else if (!explicitKey && isCollection(value)) {
      const vs0 = valueStr[0];
      const nl0 = valueStr.indexOf("\n");
      const hasNewline = nl0 !== -1;
      const flow = ctx.inFlow ?? value.flow ?? value.items.length === 0;
      if (hasNewline || !flow) {
        let hasPropsLine = false;
        if (hasNewline && (vs0 === "&" || vs0 === "!")) {
          let sp0 = valueStr.indexOf(" ");
          if (vs0 === "&" && sp0 !== -1 && sp0 < nl0 && valueStr[sp0 + 1] === "!") {
            sp0 = valueStr.indexOf(" ", sp0 + 1);
          }
          if (sp0 === -1 || nl0 < sp0)
            hasPropsLine = true;
        }
        if (!hasPropsLine)
          ws = `
${ctx.indent}`;
      }
    } else if (valueStr === "" || valueStr[0] === "\n") {
      ws = "";
    }
    str += ws + valueStr;
    if (ctx.inFlow) {
      if (valueCommentDone && onComment)
        onComment();
    } else if (valueComment && !valueCommentDone) {
      str += lineComment(str, ctx.indent, commentString(valueComment));
    } else if (chompKeep && onChompKeep) {
      onChompKeep();
    }
    return str;
  }

  // node_modules/yaml/browser/dist/log.js
  function warn(logLevel, warning) {
    if (logLevel === "debug" || logLevel === "warn") {
      console.warn(warning);
    }
  }

  // node_modules/yaml/browser/dist/schema/yaml-1.1/merge.js
  var MERGE_KEY = "<<";
  var merge = {
    identify: (value) => value === MERGE_KEY || typeof value === "symbol" && value.description === MERGE_KEY,
    default: "key",
    tag: "tag:yaml.org,2002:merge",
    test: /^<<$/,
    resolve: () => Object.assign(new Scalar(Symbol(MERGE_KEY)), {
      addToJSMap: addMergeToJSMap
    }),
    stringify: () => MERGE_KEY
  };
  var isMergeKey = (ctx, key) => (merge.identify(key) || isScalar(key) && (!key.type || key.type === Scalar.PLAIN) && merge.identify(key.value)) && ctx?.doc.schema.tags.some((tag) => tag.tag === merge.tag && tag.default);
  function addMergeToJSMap(ctx, map2, value) {
    const source = resolveAliasValue(ctx, value);
    if (isSeq(source))
      for (const it of source.items)
        mergeValue(ctx, map2, it);
    else if (Array.isArray(source))
      for (const it of source)
        mergeValue(ctx, map2, it);
    else
      mergeValue(ctx, map2, source);
  }
  function mergeValue(ctx, map2, value) {
    const source = resolveAliasValue(ctx, value);
    if (!isMap(source))
      throw new Error("Merge sources must be maps or map aliases");
    const srcMap = source.toJSON(null, ctx, Map);
    for (const [key, value2] of srcMap) {
      if (map2 instanceof Map) {
        if (!map2.has(key))
          map2.set(key, value2);
      } else if (map2 instanceof Set) {
        map2.add(key);
      } else if (!Object.prototype.hasOwnProperty.call(map2, key)) {
        Object.defineProperty(map2, key, {
          value: value2,
          writable: true,
          enumerable: true,
          configurable: true
        });
      }
    }
    return map2;
  }
  function resolveAliasValue(ctx, value) {
    return ctx && isAlias(value) ? value.resolve(ctx.doc, ctx) : value;
  }

  // node_modules/yaml/browser/dist/nodes/addPairToJSMap.js
  function addPairToJSMap(ctx, map2, { key, value }) {
    if (isNode(key) && key.addToJSMap)
      key.addToJSMap(ctx, map2, value);
    else if (isMergeKey(ctx, key))
      addMergeToJSMap(ctx, map2, value);
    else {
      const jsKey = toJS(key, "", ctx);
      if (map2 instanceof Map) {
        map2.set(jsKey, toJS(value, jsKey, ctx));
      } else if (map2 instanceof Set) {
        map2.add(jsKey);
      } else {
        const stringKey = stringifyKey(key, jsKey, ctx);
        const jsValue = toJS(value, stringKey, ctx);
        if (stringKey in map2)
          Object.defineProperty(map2, stringKey, {
            value: jsValue,
            writable: true,
            enumerable: true,
            configurable: true
          });
        else
          map2[stringKey] = jsValue;
      }
    }
    return map2;
  }
  function stringifyKey(key, jsKey, ctx) {
    if (jsKey === null)
      return "";
    if (typeof jsKey !== "object")
      return String(jsKey);
    if (isNode(key) && ctx?.doc) {
      const strCtx = createStringifyContext(ctx.doc, {});
      strCtx.anchors = /* @__PURE__ */ new Set();
      for (const node of ctx.anchors.keys())
        strCtx.anchors.add(node.anchor);
      strCtx.inFlow = true;
      strCtx.inStringifyKey = true;
      const strKey = key.toString(strCtx);
      if (!ctx.mapKeyWarned) {
        let jsonStr = JSON.stringify(strKey);
        if (jsonStr.length > 40)
          jsonStr = jsonStr.substring(0, 36) + '..."';
        warn(ctx.doc.options.logLevel, `Keys with collection values will be stringified due to JS Object restrictions: ${jsonStr}. Set mapAsMap: true to use object keys.`);
        ctx.mapKeyWarned = true;
      }
      return strKey;
    }
    return JSON.stringify(jsKey);
  }

  // node_modules/yaml/browser/dist/nodes/Pair.js
  function createPair(key, value, ctx) {
    const k = createNode(key, void 0, ctx);
    const v = createNode(value, void 0, ctx);
    return new Pair(k, v);
  }
  var Pair = class _Pair {
    constructor(key, value = null) {
      Object.defineProperty(this, NODE_TYPE, { value: PAIR });
      this.key = key;
      this.value = value;
    }
    clone(schema4) {
      let { key, value } = this;
      if (isNode(key))
        key = key.clone(schema4);
      if (isNode(value))
        value = value.clone(schema4);
      return new _Pair(key, value);
    }
    toJSON(_, ctx) {
      const pair = ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {};
      return addPairToJSMap(ctx, pair, this);
    }
    toString(ctx, onComment, onChompKeep) {
      return ctx?.doc ? stringifyPair(this, ctx, onComment, onChompKeep) : JSON.stringify(this);
    }
  };

  // node_modules/yaml/browser/dist/stringify/stringifyCollection.js
  function stringifyCollection(collection, ctx, options) {
    const flow = ctx.inFlow ?? collection.flow;
    const stringify4 = flow ? stringifyFlowCollection : stringifyBlockCollection;
    return stringify4(collection, ctx, options);
  }
  function stringifyBlockCollection({ comment, items }, ctx, { blockItemPrefix, flowChars, itemIndent, onChompKeep, onComment }) {
    const { indent, options: { commentString } } = ctx;
    const itemCtx = Object.assign({}, ctx, { indent: itemIndent, type: null });
    let chompKeep = false;
    const lines = [];
    for (let i = 0; i < items.length; ++i) {
      const item = items[i];
      let comment2 = null;
      if (isNode(item)) {
        if (!chompKeep && item.spaceBefore)
          lines.push("");
        addCommentBefore(ctx, lines, item.commentBefore, chompKeep);
        if (item.comment)
          comment2 = item.comment;
      } else if (isPair(item)) {
        const ik = isNode(item.key) ? item.key : null;
        if (ik) {
          if (!chompKeep && ik.spaceBefore)
            lines.push("");
          addCommentBefore(ctx, lines, ik.commentBefore, chompKeep);
        }
      }
      chompKeep = false;
      let str2 = stringify(item, itemCtx, () => comment2 = null, () => chompKeep = true);
      if (comment2)
        str2 += lineComment(str2, itemIndent, commentString(comment2));
      if (chompKeep && comment2)
        chompKeep = false;
      lines.push(blockItemPrefix + str2);
    }
    let str;
    if (lines.length === 0) {
      str = flowChars.start + flowChars.end;
    } else {
      str = lines[0];
      for (let i = 1; i < lines.length; ++i) {
        const line = lines[i];
        str += line ? `
${indent}${line}` : "\n";
      }
    }
    if (comment) {
      str += "\n" + indentComment(commentString(comment), indent);
      if (onComment)
        onComment();
    } else if (chompKeep && onChompKeep)
      onChompKeep();
    return str;
  }
  function stringifyFlowCollection({ items }, ctx, { flowChars, itemIndent }) {
    const { indent, indentStep, flowCollectionPadding: fcPadding, options: { commentString } } = ctx;
    itemIndent += indentStep;
    const itemCtx = Object.assign({}, ctx, {
      indent: itemIndent,
      inFlow: true,
      type: null
    });
    let reqNewline = false;
    let linesAtValue = 0;
    const lines = [];
    for (let i = 0; i < items.length; ++i) {
      const item = items[i];
      let comment = null;
      if (isNode(item)) {
        if (item.spaceBefore)
          lines.push("");
        addCommentBefore(ctx, lines, item.commentBefore, false);
        if (item.comment)
          comment = item.comment;
      } else if (isPair(item)) {
        const ik = isNode(item.key) ? item.key : null;
        if (ik) {
          if (ik.spaceBefore)
            lines.push("");
          addCommentBefore(ctx, lines, ik.commentBefore, false);
          if (ik.comment)
            reqNewline = true;
        }
        const iv = isNode(item.value) ? item.value : null;
        if (iv) {
          if (iv.comment)
            comment = iv.comment;
          if (iv.commentBefore)
            reqNewline = true;
        } else if (item.value == null && ik?.comment) {
          comment = ik.comment;
        }
      }
      if (comment)
        reqNewline = true;
      let str = stringify(item, itemCtx, () => comment = null);
      reqNewline || (reqNewline = lines.length > linesAtValue || str.includes("\n"));
      if (i < items.length - 1) {
        str += ",";
      } else if (ctx.options.trailingComma) {
        if (ctx.options.lineWidth > 0) {
          reqNewline || (reqNewline = lines.reduce((sum, line) => sum + line.length + 2, 2) + (str.length + 2) > ctx.options.lineWidth);
        }
        if (reqNewline) {
          str += ",";
        }
      }
      if (comment)
        str += lineComment(str, itemIndent, commentString(comment));
      lines.push(str);
      linesAtValue = lines.length;
    }
    const { start, end } = flowChars;
    if (lines.length === 0) {
      return start + end;
    } else {
      if (!reqNewline) {
        const len = lines.reduce((sum, line) => sum + line.length + 2, 2);
        reqNewline = ctx.options.lineWidth > 0 && len > ctx.options.lineWidth;
      }
      if (reqNewline) {
        let str = start;
        for (const line of lines)
          str += line ? `
${indentStep}${indent}${line}` : "\n";
        return `${str}
${indent}${end}`;
      } else {
        return `${start}${fcPadding}${lines.join(" ")}${fcPadding}${end}`;
      }
    }
  }
  function addCommentBefore({ indent, options: { commentString } }, lines, comment, chompKeep) {
    if (comment && chompKeep)
      comment = comment.replace(/^\n+/, "");
    if (comment) {
      const ic = indentComment(commentString(comment), indent);
      lines.push(ic.trimStart());
    }
  }

  // node_modules/yaml/browser/dist/nodes/YAMLMap.js
  function findPair(items, key) {
    const k = isScalar(key) ? key.value : key;
    for (const it of items) {
      if (isPair(it)) {
        if (it.key === key || it.key === k)
          return it;
        if (isScalar(it.key) && it.key.value === k)
          return it;
      }
    }
    return void 0;
  }
  var YAMLMap = class extends Collection {
    static get tagName() {
      return "tag:yaml.org,2002:map";
    }
    constructor(schema4) {
      super(MAP, schema4);
      this.items = [];
    }
    /**
     * A generic collection parsing method that can be extended
     * to other node classes that inherit from YAMLMap
     */
    static from(schema4, obj, ctx) {
      const { keepUndefined, replacer } = ctx;
      const map2 = new this(schema4);
      const add = (key, value) => {
        if (typeof replacer === "function")
          value = replacer.call(obj, key, value);
        else if (Array.isArray(replacer) && !replacer.includes(key))
          return;
        if (value !== void 0 || keepUndefined)
          map2.items.push(createPair(key, value, ctx));
      };
      if (obj instanceof Map) {
        for (const [key, value] of obj)
          add(key, value);
      } else if (obj && typeof obj === "object") {
        for (const key of Object.keys(obj))
          add(key, obj[key]);
      }
      if (typeof schema4.sortMapEntries === "function") {
        map2.items.sort(schema4.sortMapEntries);
      }
      return map2;
    }
    /**
     * Adds a value to the collection.
     *
     * @param overwrite - If not set `true`, using a key that is already in the
     *   collection will throw. Otherwise, overwrites the previous value.
     */
    add(pair, overwrite) {
      let _pair;
      if (isPair(pair))
        _pair = pair;
      else if (!pair || typeof pair !== "object" || !("key" in pair)) {
        _pair = new Pair(pair, pair?.value);
      } else
        _pair = new Pair(pair.key, pair.value);
      const prev = findPair(this.items, _pair.key);
      const sortEntries = this.schema?.sortMapEntries;
      if (prev) {
        if (!overwrite)
          throw new Error(`Key ${_pair.key} already set`);
        if (isScalar(prev.value) && isScalarValue(_pair.value))
          prev.value.value = _pair.value;
        else
          prev.value = _pair.value;
      } else if (sortEntries) {
        const i = this.items.findIndex((item) => sortEntries(_pair, item) < 0);
        if (i === -1)
          this.items.push(_pair);
        else
          this.items.splice(i, 0, _pair);
      } else {
        this.items.push(_pair);
      }
    }
    delete(key) {
      const it = findPair(this.items, key);
      if (!it)
        return false;
      const del = this.items.splice(this.items.indexOf(it), 1);
      return del.length > 0;
    }
    get(key, keepScalar) {
      const it = findPair(this.items, key);
      const node = it?.value;
      return (!keepScalar && isScalar(node) ? node.value : node) ?? void 0;
    }
    has(key) {
      return !!findPair(this.items, key);
    }
    set(key, value) {
      this.add(new Pair(key, value), true);
    }
    /**
     * @param ctx - Conversion context, originally set in Document#toJS()
     * @param {Class} Type - If set, forces the returned collection type
     * @returns Instance of Type, Map, or Object
     */
    toJSON(_, ctx, Type) {
      const map2 = Type ? new Type() : ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {};
      if (ctx?.onCreate)
        ctx.onCreate(map2);
      for (const item of this.items)
        addPairToJSMap(ctx, map2, item);
      return map2;
    }
    toString(ctx, onComment, onChompKeep) {
      if (!ctx)
        return JSON.stringify(this);
      for (const item of this.items) {
        if (!isPair(item))
          throw new Error(`Map items must all be pairs; found ${JSON.stringify(item)} instead`);
      }
      if (!ctx.allNullValues && this.hasAllNullValues(false))
        ctx = Object.assign({}, ctx, { allNullValues: true });
      return stringifyCollection(this, ctx, {
        blockItemPrefix: "",
        flowChars: { start: "{", end: "}" },
        itemIndent: ctx.indent || "",
        onChompKeep,
        onComment
      });
    }
  };

  // node_modules/yaml/browser/dist/schema/common/map.js
  var map = {
    collection: "map",
    default: true,
    nodeClass: YAMLMap,
    tag: "tag:yaml.org,2002:map",
    resolve(map2, onError) {
      if (!isMap(map2))
        onError("Expected a mapping for this tag");
      return map2;
    },
    createNode: (schema4, obj, ctx) => YAMLMap.from(schema4, obj, ctx)
  };

  // node_modules/yaml/browser/dist/nodes/YAMLSeq.js
  var YAMLSeq = class extends Collection {
    static get tagName() {
      return "tag:yaml.org,2002:seq";
    }
    constructor(schema4) {
      super(SEQ, schema4);
      this.items = [];
    }
    add(value) {
      this.items.push(value);
    }
    /**
     * Removes a value from the collection.
     *
     * `key` must contain a representation of an integer for this to succeed.
     * It may be wrapped in a `Scalar`.
     *
     * @returns `true` if the item was found and removed.
     */
    delete(key) {
      const idx = asItemIndex(key);
      if (typeof idx !== "number")
        return false;
      const del = this.items.splice(idx, 1);
      return del.length > 0;
    }
    get(key, keepScalar) {
      const idx = asItemIndex(key);
      if (typeof idx !== "number")
        return void 0;
      const it = this.items[idx];
      return !keepScalar && isScalar(it) ? it.value : it;
    }
    /**
     * Checks if the collection includes a value with the key `key`.
     *
     * `key` must contain a representation of an integer for this to succeed.
     * It may be wrapped in a `Scalar`.
     */
    has(key) {
      const idx = asItemIndex(key);
      return typeof idx === "number" && idx < this.items.length;
    }
    /**
     * Sets a value in this collection. For `!!set`, `value` needs to be a
     * boolean to add/remove the item from the set.
     *
     * If `key` does not contain a representation of an integer, this will throw.
     * It may be wrapped in a `Scalar`.
     */
    set(key, value) {
      const idx = asItemIndex(key);
      if (typeof idx !== "number")
        throw new Error(`Expected a valid index, not ${key}.`);
      const prev = this.items[idx];
      if (isScalar(prev) && isScalarValue(value))
        prev.value = value;
      else
        this.items[idx] = value;
    }
    toJSON(_, ctx) {
      const seq2 = [];
      if (ctx?.onCreate)
        ctx.onCreate(seq2);
      let i = 0;
      for (const item of this.items)
        seq2.push(toJS(item, String(i++), ctx));
      return seq2;
    }
    toString(ctx, onComment, onChompKeep) {
      if (!ctx)
        return JSON.stringify(this);
      return stringifyCollection(this, ctx, {
        blockItemPrefix: "- ",
        flowChars: { start: "[", end: "]" },
        itemIndent: (ctx.indent || "") + "  ",
        onChompKeep,
        onComment
      });
    }
    static from(schema4, obj, ctx) {
      const { replacer } = ctx;
      const seq2 = new this(schema4);
      if (obj && Symbol.iterator in Object(obj)) {
        let i = 0;
        for (let it of obj) {
          if (typeof replacer === "function") {
            const key = obj instanceof Set ? it : String(i++);
            it = replacer.call(obj, key, it);
          }
          seq2.items.push(createNode(it, void 0, ctx));
        }
      }
      return seq2;
    }
  };
  function asItemIndex(key) {
    let idx = isScalar(key) ? key.value : key;
    if (idx && typeof idx === "string")
      idx = Number(idx);
    return typeof idx === "number" && Number.isInteger(idx) && idx >= 0 ? idx : null;
  }

  // node_modules/yaml/browser/dist/schema/common/seq.js
  var seq = {
    collection: "seq",
    default: true,
    nodeClass: YAMLSeq,
    tag: "tag:yaml.org,2002:seq",
    resolve(seq2, onError) {
      if (!isSeq(seq2))
        onError("Expected a sequence for this tag");
      return seq2;
    },
    createNode: (schema4, obj, ctx) => YAMLSeq.from(schema4, obj, ctx)
  };

  // node_modules/yaml/browser/dist/schema/common/string.js
  var string = {
    identify: (value) => typeof value === "string",
    default: true,
    tag: "tag:yaml.org,2002:str",
    resolve: (str) => str,
    stringify(item, ctx, onComment, onChompKeep) {
      ctx = Object.assign({ actualString: true }, ctx);
      return stringifyString(item, ctx, onComment, onChompKeep);
    }
  };

  // node_modules/yaml/browser/dist/schema/common/null.js
  var nullTag = {
    identify: (value) => value == null,
    createNode: () => new Scalar(null),
    default: true,
    tag: "tag:yaml.org,2002:null",
    test: /^(?:~|[Nn]ull|NULL)?$/,
    resolve: () => new Scalar(null),
    stringify: ({ source }, ctx) => typeof source === "string" && nullTag.test.test(source) ? source : ctx.options.nullStr
  };

  // node_modules/yaml/browser/dist/schema/core/bool.js
  var boolTag = {
    identify: (value) => typeof value === "boolean",
    default: true,
    tag: "tag:yaml.org,2002:bool",
    test: /^(?:[Tt]rue|TRUE|[Ff]alse|FALSE)$/,
    resolve: (str) => new Scalar(str[0] === "t" || str[0] === "T"),
    stringify({ source, value }, ctx) {
      if (source && boolTag.test.test(source)) {
        const sv = source[0] === "t" || source[0] === "T";
        if (value === sv)
          return source;
      }
      return value ? ctx.options.trueStr : ctx.options.falseStr;
    }
  };

  // node_modules/yaml/browser/dist/stringify/stringifyNumber.js
  function stringifyNumber({ format, minFractionDigits, tag, value }) {
    if (typeof value === "bigint")
      return String(value);
    const num = typeof value === "number" ? value : Number(value);
    if (!isFinite(num))
      return isNaN(num) ? ".nan" : num < 0 ? "-.inf" : ".inf";
    let n = Object.is(value, -0) ? "-0" : JSON.stringify(value);
    if (!format && minFractionDigits && (!tag || tag === "tag:yaml.org,2002:float") && /^-?\d/.test(n) && !n.includes("e")) {
      let i = n.indexOf(".");
      if (i < 0) {
        i = n.length;
        n += ".";
      }
      let d = minFractionDigits - (n.length - i - 1);
      while (d-- > 0)
        n += "0";
    }
    return n;
  }

  // node_modules/yaml/browser/dist/schema/core/float.js
  var floatNaN = {
    identify: (value) => typeof value === "number",
    default: true,
    tag: "tag:yaml.org,2002:float",
    test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
    resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
    stringify: stringifyNumber
  };
  var floatExp = {
    identify: (value) => typeof value === "number",
    default: true,
    tag: "tag:yaml.org,2002:float",
    format: "EXP",
    test: /^[-+]?(?:\.[0-9]+|[0-9]+(?:\.[0-9]*)?)[eE][-+]?[0-9]+$/,
    resolve: (str) => parseFloat(str),
    stringify(node) {
      const num = Number(node.value);
      return isFinite(num) ? num.toExponential() : stringifyNumber(node);
    }
  };
  var float = {
    identify: (value) => typeof value === "number",
    default: true,
    tag: "tag:yaml.org,2002:float",
    test: /^[-+]?(?:\.[0-9]+|[0-9]+\.[0-9]*)$/,
    resolve(str) {
      const node = new Scalar(parseFloat(str));
      const dot = str.indexOf(".");
      if (dot !== -1 && str[str.length - 1] === "0")
        node.minFractionDigits = str.length - dot - 1;
      return node;
    },
    stringify: stringifyNumber
  };

  // node_modules/yaml/browser/dist/schema/core/int.js
  var intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
  var intResolve = (str, offset, radix, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str.substring(offset), radix);
  function intStringify(node, radix, prefix) {
    const { value } = node;
    if (intIdentify(value) && value >= 0)
      return prefix + value.toString(radix);
    return stringifyNumber(node);
  }
  var intOct = {
    identify: (value) => intIdentify(value) && value >= 0,
    default: true,
    tag: "tag:yaml.org,2002:int",
    format: "OCT",
    test: /^0o[0-7]+$/,
    resolve: (str, _onError, opt) => intResolve(str, 2, 8, opt),
    stringify: (node) => intStringify(node, 8, "0o")
  };
  var int = {
    identify: intIdentify,
    default: true,
    tag: "tag:yaml.org,2002:int",
    test: /^[-+]?[0-9]+$/,
    resolve: (str, _onError, opt) => intResolve(str, 0, 10, opt),
    stringify: stringifyNumber
  };
  var intHex = {
    identify: (value) => intIdentify(value) && value >= 0,
    default: true,
    tag: "tag:yaml.org,2002:int",
    format: "HEX",
    test: /^0x[0-9a-fA-F]+$/,
    resolve: (str, _onError, opt) => intResolve(str, 2, 16, opt),
    stringify: (node) => intStringify(node, 16, "0x")
  };

  // node_modules/yaml/browser/dist/schema/core/schema.js
  var schema = [
    map,
    seq,
    string,
    nullTag,
    boolTag,
    intOct,
    int,
    intHex,
    floatNaN,
    floatExp,
    float
  ];

  // node_modules/yaml/browser/dist/schema/json/schema.js
  function intIdentify2(value) {
    return typeof value === "bigint" || Number.isInteger(value);
  }
  var stringifyJSON = ({ value }) => JSON.stringify(value);
  var jsonScalars = [
    {
      identify: (value) => typeof value === "string",
      default: true,
      tag: "tag:yaml.org,2002:str",
      resolve: (str) => str,
      stringify: stringifyJSON
    },
    {
      identify: (value) => value == null,
      createNode: () => new Scalar(null),
      default: true,
      tag: "tag:yaml.org,2002:null",
      test: /^null$/,
      resolve: () => null,
      stringify: stringifyJSON
    },
    {
      identify: (value) => typeof value === "boolean",
      default: true,
      tag: "tag:yaml.org,2002:bool",
      test: /^true$|^false$/,
      resolve: (str) => str === "true",
      stringify: stringifyJSON
    },
    {
      identify: intIdentify2,
      default: true,
      tag: "tag:yaml.org,2002:int",
      test: /^-?(?:0|[1-9][0-9]*)$/,
      resolve: (str, _onError, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str, 10),
      stringify: ({ value }) => intIdentify2(value) ? value.toString() : JSON.stringify(value)
    },
    {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]*)?(?:[eE][-+]?[0-9]+)?$/,
      resolve: (str) => parseFloat(str),
      stringify: stringifyJSON
    }
  ];
  var jsonError = {
    default: true,
    tag: "",
    test: /^/,
    resolve(str, onError) {
      onError(`Unresolved plain scalar ${JSON.stringify(str)}`);
      return str;
    }
  };
  var schema2 = [map, seq].concat(jsonScalars, jsonError);

  // node_modules/yaml/browser/dist/schema/yaml-1.1/binary.js
  var binary = {
    identify: (value) => value instanceof Uint8Array,
    // Buffer inherits from Uint8Array
    default: false,
    tag: "tag:yaml.org,2002:binary",
    /**
     * Returns a Buffer in node and an Uint8Array in browsers
     *
     * To use the resulting buffer as an image, you'll want to do something like:
     *
     *   const blob = new Blob([buffer], { type: 'image/jpeg' })
     *   document.querySelector('#photo').src = URL.createObjectURL(blob)
     */
    resolve(src, onError) {
      if (typeof atob === "function") {
        const str = atob(src.replace(/[\n\r]/g, ""));
        const buffer = new Uint8Array(str.length);
        for (let i = 0; i < str.length; ++i)
          buffer[i] = str.charCodeAt(i);
        return buffer;
      } else {
        onError("This environment does not support reading binary tags; either Buffer or atob is required");
        return src;
      }
    },
    stringify({ comment, type, value }, ctx, onComment, onChompKeep) {
      if (!value)
        return "";
      const buf = value;
      let str;
      if (typeof btoa === "function") {
        let s = "";
        for (let i = 0; i < buf.length; ++i)
          s += String.fromCharCode(buf[i]);
        str = btoa(s);
      } else {
        throw new Error("This environment does not support writing binary tags; either Buffer or btoa is required");
      }
      type ?? (type = Scalar.BLOCK_LITERAL);
      if (type !== Scalar.QUOTE_DOUBLE) {
        const lineWidth = Math.max(ctx.options.lineWidth - ctx.indent.length, ctx.options.minContentWidth);
        const n = Math.ceil(str.length / lineWidth);
        const lines = new Array(n);
        for (let i = 0, o = 0; i < n; ++i, o += lineWidth) {
          lines[i] = str.substr(o, lineWidth);
        }
        str = lines.join(type === Scalar.BLOCK_LITERAL ? "\n" : " ");
      }
      return stringifyString({ comment, type, value: str }, ctx, onComment, onChompKeep);
    }
  };

  // node_modules/yaml/browser/dist/schema/yaml-1.1/pairs.js
  function resolvePairs(seq2, onError) {
    if (isSeq(seq2)) {
      for (let i = 0; i < seq2.items.length; ++i) {
        let item = seq2.items[i];
        if (isPair(item))
          continue;
        else if (isMap(item)) {
          if (item.items.length > 1)
            onError("Each pair must have its own sequence indicator");
          const pair = item.items[0] || new Pair(new Scalar(null));
          if (item.commentBefore)
            pair.key.commentBefore = pair.key.commentBefore ? `${item.commentBefore}
${pair.key.commentBefore}` : item.commentBefore;
          if (item.comment) {
            const cn = pair.value ?? pair.key;
            cn.comment = cn.comment ? `${item.comment}
${cn.comment}` : item.comment;
          }
          item = pair;
        }
        seq2.items[i] = isPair(item) ? item : new Pair(item);
      }
    } else
      onError("Expected a sequence for this tag");
    return seq2;
  }
  function createPairs(schema4, iterable, ctx) {
    const { replacer } = ctx;
    const pairs2 = new YAMLSeq(schema4);
    pairs2.tag = "tag:yaml.org,2002:pairs";
    let i = 0;
    if (iterable && Symbol.iterator in Object(iterable))
      for (let it of iterable) {
        if (typeof replacer === "function")
          it = replacer.call(iterable, String(i++), it);
        let key, value;
        if (Array.isArray(it)) {
          if (it.length === 2) {
            key = it[0];
            value = it[1];
          } else
            throw new TypeError(`Expected [key, value] tuple: ${it}`);
        } else if (it && it instanceof Object) {
          const keys = Object.keys(it);
          if (keys.length === 1) {
            key = keys[0];
            value = it[key];
          } else {
            throw new TypeError(`Expected tuple with one key, not ${keys.length} keys`);
          }
        } else {
          key = it;
        }
        pairs2.items.push(createPair(key, value, ctx));
      }
    return pairs2;
  }
  var pairs = {
    collection: "seq",
    default: false,
    tag: "tag:yaml.org,2002:pairs",
    resolve: resolvePairs,
    createNode: createPairs
  };

  // node_modules/yaml/browser/dist/schema/yaml-1.1/omap.js
  var YAMLOMap = class _YAMLOMap extends YAMLSeq {
    constructor() {
      super();
      this.add = YAMLMap.prototype.add.bind(this);
      this.delete = YAMLMap.prototype.delete.bind(this);
      this.get = YAMLMap.prototype.get.bind(this);
      this.has = YAMLMap.prototype.has.bind(this);
      this.set = YAMLMap.prototype.set.bind(this);
      this.tag = _YAMLOMap.tag;
    }
    /**
     * If `ctx` is given, the return type is actually `Map<unknown, unknown>`,
     * but TypeScript won't allow widening the signature of a child method.
     */
    toJSON(_, ctx) {
      if (!ctx)
        return super.toJSON(_);
      const map2 = /* @__PURE__ */ new Map();
      if (ctx?.onCreate)
        ctx.onCreate(map2);
      for (const pair of this.items) {
        let key, value;
        if (isPair(pair)) {
          key = toJS(pair.key, "", ctx);
          value = toJS(pair.value, key, ctx);
        } else {
          key = toJS(pair, "", ctx);
        }
        if (map2.has(key))
          throw new Error("Ordered maps must not include duplicate keys");
        map2.set(key, value);
      }
      return map2;
    }
    static from(schema4, iterable, ctx) {
      const pairs2 = createPairs(schema4, iterable, ctx);
      const omap2 = new this();
      omap2.items = pairs2.items;
      return omap2;
    }
  };
  YAMLOMap.tag = "tag:yaml.org,2002:omap";
  var omap = {
    collection: "seq",
    identify: (value) => value instanceof Map,
    nodeClass: YAMLOMap,
    default: false,
    tag: "tag:yaml.org,2002:omap",
    resolve(seq2, onError) {
      const pairs2 = resolvePairs(seq2, onError);
      const seenKeys = [];
      for (const { key } of pairs2.items) {
        if (isScalar(key)) {
          if (seenKeys.includes(key.value)) {
            onError(`Ordered maps must not include duplicate keys: ${key.value}`);
          } else {
            seenKeys.push(key.value);
          }
        }
      }
      return Object.assign(new YAMLOMap(), pairs2);
    },
    createNode: (schema4, iterable, ctx) => YAMLOMap.from(schema4, iterable, ctx)
  };

  // node_modules/yaml/browser/dist/schema/yaml-1.1/bool.js
  function boolStringify({ value, source }, ctx) {
    const boolObj = value ? trueTag : falseTag;
    if (source && boolObj.test.test(source))
      return source;
    return value ? ctx.options.trueStr : ctx.options.falseStr;
  }
  var trueTag = {
    identify: (value) => value === true,
    default: true,
    tag: "tag:yaml.org,2002:bool",
    test: /^(?:Y|y|[Yy]es|YES|[Tt]rue|TRUE|[Oo]n|ON)$/,
    resolve: () => new Scalar(true),
    stringify: boolStringify
  };
  var falseTag = {
    identify: (value) => value === false,
    default: true,
    tag: "tag:yaml.org,2002:bool",
    test: /^(?:N|n|[Nn]o|NO|[Ff]alse|FALSE|[Oo]ff|OFF)$/,
    resolve: () => new Scalar(false),
    stringify: boolStringify
  };

  // node_modules/yaml/browser/dist/schema/yaml-1.1/float.js
  var floatNaN2 = {
    identify: (value) => typeof value === "number",
    default: true,
    tag: "tag:yaml.org,2002:float",
    test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
    resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
    stringify: stringifyNumber
  };
  var floatExp2 = {
    identify: (value) => typeof value === "number",
    default: true,
    tag: "tag:yaml.org,2002:float",
    format: "EXP",
    test: /^[-+]?(?:[0-9][0-9_]*)?(?:\.[0-9_]*)?[eE][-+]?[0-9]+$/,
    resolve: (str) => parseFloat(str.replace(/_/g, "")),
    stringify(node) {
      const num = Number(node.value);
      return isFinite(num) ? num.toExponential() : stringifyNumber(node);
    }
  };
  var float2 = {
    identify: (value) => typeof value === "number",
    default: true,
    tag: "tag:yaml.org,2002:float",
    test: /^[-+]?(?:[0-9][0-9_]*)?\.[0-9_]*$/,
    resolve(str) {
      const node = new Scalar(parseFloat(str.replace(/_/g, "")));
      const dot = str.indexOf(".");
      if (dot !== -1) {
        const f = str.substring(dot + 1).replace(/_/g, "");
        if (f[f.length - 1] === "0")
          node.minFractionDigits = f.length;
      }
      return node;
    },
    stringify: stringifyNumber
  };

  // node_modules/yaml/browser/dist/schema/yaml-1.1/int.js
  var intIdentify3 = (value) => typeof value === "bigint" || Number.isInteger(value);
  function intResolve2(str, offset, radix, { intAsBigInt }) {
    const sign = str[0];
    if (sign === "-" || sign === "+")
      offset += 1;
    str = str.substring(offset).replace(/_/g, "");
    if (intAsBigInt) {
      switch (radix) {
        case 2:
          str = `0b${str}`;
          break;
        case 8:
          str = `0o${str}`;
          break;
        case 16:
          str = `0x${str}`;
          break;
      }
      const n2 = BigInt(str);
      return sign === "-" ? BigInt(-1) * n2 : n2;
    }
    const n = parseInt(str, radix);
    return sign === "-" ? -1 * n : n;
  }
  function intStringify2(node, radix, prefix) {
    const { value } = node;
    if (intIdentify3(value)) {
      const str = value.toString(radix);
      return value < 0 ? "-" + prefix + str.substr(1) : prefix + str;
    }
    return stringifyNumber(node);
  }
  var intBin = {
    identify: intIdentify3,
    default: true,
    tag: "tag:yaml.org,2002:int",
    format: "BIN",
    test: /^[-+]?0b[0-1_]+$/,
    resolve: (str, _onError, opt) => intResolve2(str, 2, 2, opt),
    stringify: (node) => intStringify2(node, 2, "0b")
  };
  var intOct2 = {
    identify: intIdentify3,
    default: true,
    tag: "tag:yaml.org,2002:int",
    format: "OCT",
    test: /^[-+]?0[0-7_]+$/,
    resolve: (str, _onError, opt) => intResolve2(str, 1, 8, opt),
    stringify: (node) => intStringify2(node, 8, "0")
  };
  var int2 = {
    identify: intIdentify3,
    default: true,
    tag: "tag:yaml.org,2002:int",
    test: /^[-+]?[0-9][0-9_]*$/,
    resolve: (str, _onError, opt) => intResolve2(str, 0, 10, opt),
    stringify: stringifyNumber
  };
  var intHex2 = {
    identify: intIdentify3,
    default: true,
    tag: "tag:yaml.org,2002:int",
    format: "HEX",
    test: /^[-+]?0x[0-9a-fA-F_]+$/,
    resolve: (str, _onError, opt) => intResolve2(str, 2, 16, opt),
    stringify: (node) => intStringify2(node, 16, "0x")
  };

  // node_modules/yaml/browser/dist/schema/yaml-1.1/set.js
  var YAMLSet = class _YAMLSet extends YAMLMap {
    constructor(schema4) {
      super(schema4);
      this.tag = _YAMLSet.tag;
    }
    add(key) {
      let pair;
      if (isPair(key))
        pair = key;
      else if (key && typeof key === "object" && "key" in key && "value" in key && key.value === null)
        pair = new Pair(key.key, null);
      else
        pair = new Pair(key, null);
      const prev = findPair(this.items, pair.key);
      if (!prev)
        this.items.push(pair);
    }
    /**
     * If `keepPair` is `true`, returns the Pair matching `key`.
     * Otherwise, returns the value of that Pair's key.
     */
    get(key, keepPair) {
      const pair = findPair(this.items, key);
      return !keepPair && isPair(pair) ? isScalar(pair.key) ? pair.key.value : pair.key : pair;
    }
    set(key, value) {
      if (typeof value !== "boolean")
        throw new Error(`Expected boolean value for set(key, value) in a YAML set, not ${typeof value}`);
      const prev = findPair(this.items, key);
      if (prev && !value) {
        this.items.splice(this.items.indexOf(prev), 1);
      } else if (!prev && value) {
        this.items.push(new Pair(key));
      }
    }
    toJSON(_, ctx) {
      return super.toJSON(_, ctx, Set);
    }
    toString(ctx, onComment, onChompKeep) {
      if (!ctx)
        return JSON.stringify(this);
      if (this.hasAllNullValues(true))
        return super.toString(Object.assign({}, ctx, { allNullValues: true }), onComment, onChompKeep);
      else
        throw new Error("Set items must all have null values");
    }
    static from(schema4, iterable, ctx) {
      const { replacer } = ctx;
      const set2 = new this(schema4);
      if (iterable && Symbol.iterator in Object(iterable))
        for (let value of iterable) {
          if (typeof replacer === "function")
            value = replacer.call(iterable, value, value);
          set2.items.push(createPair(value, null, ctx));
        }
      return set2;
    }
  };
  YAMLSet.tag = "tag:yaml.org,2002:set";
  var set = {
    collection: "map",
    identify: (value) => value instanceof Set,
    nodeClass: YAMLSet,
    default: false,
    tag: "tag:yaml.org,2002:set",
    createNode: (schema4, iterable, ctx) => YAMLSet.from(schema4, iterable, ctx),
    resolve(map2, onError) {
      if (isMap(map2)) {
        if (map2.hasAllNullValues(true))
          return Object.assign(new YAMLSet(), map2);
        else
          onError("Set items must all have null values");
      } else
        onError("Expected a mapping for this tag");
      return map2;
    }
  };

  // node_modules/yaml/browser/dist/schema/yaml-1.1/timestamp.js
  function parseSexagesimal(str, asBigInt) {
    const sign = str[0];
    const parts = sign === "-" || sign === "+" ? str.substring(1) : str;
    const num = (n) => asBigInt ? BigInt(n) : Number(n);
    const res = parts.replace(/_/g, "").split(":").reduce((res2, p) => res2 * num(60) + num(p), num(0));
    return sign === "-" ? num(-1) * res : res;
  }
  function stringifySexagesimal(node) {
    let { value } = node;
    let num = (n) => n;
    if (typeof value === "bigint")
      num = (n) => BigInt(n);
    else if (isNaN(value) || !isFinite(value))
      return stringifyNumber(node);
    let sign = "";
    if (value < 0) {
      sign = "-";
      value *= num(-1);
    }
    const _60 = num(60);
    const parts = [value % _60];
    if (value < 60) {
      parts.unshift(0);
    } else {
      value = (value - parts[0]) / _60;
      parts.unshift(value % _60);
      if (value >= 60) {
        value = (value - parts[0]) / _60;
        parts.unshift(value);
      }
    }
    return sign + parts.map((n) => String(n).padStart(2, "0")).join(":").replace(/000000\d*$/, "");
  }
  var intTime = {
    identify: (value) => typeof value === "bigint" || Number.isInteger(value),
    default: true,
    tag: "tag:yaml.org,2002:int",
    format: "TIME",
    test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+$/,
    resolve: (str, _onError, { intAsBigInt }) => parseSexagesimal(str, intAsBigInt),
    stringify: stringifySexagesimal
  };
  var floatTime = {
    identify: (value) => typeof value === "number",
    default: true,
    tag: "tag:yaml.org,2002:float",
    format: "TIME",
    test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+\.[0-9_]*$/,
    resolve: (str) => parseSexagesimal(str, false),
    stringify: stringifySexagesimal
  };
  var timestamp = {
    identify: (value) => value instanceof Date,
    default: true,
    tag: "tag:yaml.org,2002:timestamp",
    // If the time zone is omitted, the timestamp is assumed to be specified in UTC. The time part
    // may be omitted altogether, resulting in a date format. In such a case, the time part is
    // assumed to be 00:00:00Z (start of day, UTC).
    test: RegExp("^([0-9]{4})-([0-9]{1,2})-([0-9]{1,2})(?:(?:t|T|[ \\t]+)([0-9]{1,2}):([0-9]{1,2}):([0-9]{1,2}(\\.[0-9]+)?)(?:[ \\t]*(Z|[-+][012]?[0-9](?::[0-9]{2})?))?)?$"),
    resolve(str) {
      const match = str.match(timestamp.test);
      if (!match)
        throw new Error("!!timestamp expects a date, starting with yyyy-mm-dd");
      const [, year, month, day, hour, minute, second] = match.map(Number);
      const millisec = match[7] ? Number((match[7] + "00").substr(1, 3)) : 0;
      let date = Date.UTC(year, month - 1, day, hour || 0, minute || 0, second || 0, millisec);
      const tz = match[8];
      if (tz && tz !== "Z") {
        let d = parseSexagesimal(tz, false);
        if (Math.abs(d) < 30)
          d *= 60;
        date -= 6e4 * d;
      }
      return new Date(date);
    },
    stringify: ({ value }) => value?.toISOString().replace(/(T00:00:00)?\.000Z$/, "") ?? ""
  };

  // node_modules/yaml/browser/dist/schema/yaml-1.1/schema.js
  var schema3 = [
    map,
    seq,
    string,
    nullTag,
    trueTag,
    falseTag,
    intBin,
    intOct2,
    int2,
    intHex2,
    floatNaN2,
    floatExp2,
    float2,
    binary,
    merge,
    omap,
    pairs,
    set,
    intTime,
    floatTime,
    timestamp
  ];

  // node_modules/yaml/browser/dist/schema/tags.js
  var schemas = /* @__PURE__ */ new Map([
    ["core", schema],
    ["failsafe", [map, seq, string]],
    ["json", schema2],
    ["yaml11", schema3],
    ["yaml-1.1", schema3]
  ]);
  var tagsByName = {
    binary,
    bool: boolTag,
    float,
    floatExp,
    floatNaN,
    floatTime,
    int,
    intHex,
    intOct,
    intTime,
    map,
    merge,
    null: nullTag,
    omap,
    pairs,
    seq,
    set,
    timestamp
  };
  var coreKnownTags = {
    "tag:yaml.org,2002:binary": binary,
    "tag:yaml.org,2002:merge": merge,
    "tag:yaml.org,2002:omap": omap,
    "tag:yaml.org,2002:pairs": pairs,
    "tag:yaml.org,2002:set": set,
    "tag:yaml.org,2002:timestamp": timestamp
  };
  function getTags(customTags, schemaName, addMergeTag) {
    const schemaTags = schemas.get(schemaName);
    if (schemaTags && !customTags) {
      return addMergeTag && !schemaTags.includes(merge) ? schemaTags.concat(merge) : schemaTags.slice();
    }
    let tags = schemaTags;
    if (!tags) {
      if (Array.isArray(customTags))
        tags = [];
      else {
        const keys = Array.from(schemas.keys()).filter((key) => key !== "yaml11").map((key) => JSON.stringify(key)).join(", ");
        throw new Error(`Unknown schema "${schemaName}"; use one of ${keys} or define customTags array`);
      }
    }
    if (Array.isArray(customTags)) {
      for (const tag of customTags)
        tags = tags.concat(tag);
    } else if (typeof customTags === "function") {
      tags = customTags(tags.slice());
    }
    if (addMergeTag)
      tags = tags.concat(merge);
    return tags.reduce((tags2, tag) => {
      const tagObj = typeof tag === "string" ? tagsByName[tag] : tag;
      if (!tagObj) {
        const tagName = JSON.stringify(tag);
        const keys = Object.keys(tagsByName).map((key) => JSON.stringify(key)).join(", ");
        throw new Error(`Unknown custom tag ${tagName}; use one of ${keys}`);
      }
      if (!tags2.includes(tagObj))
        tags2.push(tagObj);
      return tags2;
    }, []);
  }

  // node_modules/yaml/browser/dist/schema/Schema.js
  var sortMapEntriesByKey = (a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
  var Schema = class _Schema {
    constructor({ compat, customTags, merge: merge2, resolveKnownTags, schema: schema4, sortMapEntries, toStringDefaults }) {
      this.compat = Array.isArray(compat) ? getTags(compat, "compat") : compat ? getTags(null, compat) : null;
      this.name = typeof schema4 === "string" && schema4 || "core";
      this.knownTags = resolveKnownTags ? coreKnownTags : {};
      this.tags = getTags(customTags, this.name, merge2);
      this.toStringOptions = toStringDefaults ?? null;
      Object.defineProperty(this, MAP, { value: map });
      Object.defineProperty(this, SCALAR, { value: string });
      Object.defineProperty(this, SEQ, { value: seq });
      this.sortMapEntries = typeof sortMapEntries === "function" ? sortMapEntries : sortMapEntries === true ? sortMapEntriesByKey : null;
    }
    clone() {
      const copy = Object.create(_Schema.prototype, Object.getOwnPropertyDescriptors(this));
      copy.tags = this.tags.slice();
      return copy;
    }
  };

  // node_modules/yaml/browser/dist/stringify/stringifyDocument.js
  function stringifyDocument(doc, options) {
    const lines = [];
    let hasDirectives = options.directives === true;
    if (options.directives !== false && doc.directives) {
      const dir = doc.directives.toString(doc);
      if (dir) {
        lines.push(dir);
        hasDirectives = true;
      } else if (doc.directives.docStart)
        hasDirectives = true;
    }
    if (hasDirectives)
      lines.push("---");
    const ctx = createStringifyContext(doc, options);
    const { commentString } = ctx.options;
    if (doc.commentBefore) {
      if (lines.length !== 1)
        lines.unshift("");
      const cs = commentString(doc.commentBefore);
      lines.unshift(indentComment(cs, ""));
    }
    let chompKeep = false;
    let contentComment = null;
    if (doc.contents) {
      if (isNode(doc.contents)) {
        if (doc.contents.spaceBefore && hasDirectives)
          lines.push("");
        if (doc.contents.commentBefore) {
          const cs = commentString(doc.contents.commentBefore);
          lines.push(indentComment(cs, ""));
        }
        ctx.forceBlockIndent = !!doc.comment;
        contentComment = doc.contents.comment;
      }
      const onChompKeep = contentComment ? void 0 : () => chompKeep = true;
      let body = stringify(doc.contents, ctx, () => contentComment = null, onChompKeep);
      if (contentComment)
        body += lineComment(body, "", commentString(contentComment));
      if ((body[0] === "|" || body[0] === ">") && lines[lines.length - 1] === "---") {
        lines[lines.length - 1] = `--- ${body}`;
      } else
        lines.push(body);
    } else {
      lines.push(stringify(doc.contents, ctx));
    }
    if (doc.directives?.docEnd) {
      if (doc.comment) {
        const cs = commentString(doc.comment);
        if (cs.includes("\n")) {
          lines.push("...");
          lines.push(indentComment(cs, ""));
        } else {
          lines.push(`... ${cs}`);
        }
      } else {
        lines.push("...");
      }
    } else {
      let dc = doc.comment;
      if (dc && chompKeep)
        dc = dc.replace(/^\n+/, "");
      if (dc) {
        if ((!chompKeep || contentComment) && lines[lines.length - 1] !== "")
          lines.push("");
        lines.push(indentComment(commentString(dc), ""));
      }
    }
    return lines.join("\n") + "\n";
  }

  // node_modules/yaml/browser/dist/doc/Document.js
  var Document = class _Document {
    constructor(value, replacer, options) {
      this.commentBefore = null;
      this.comment = null;
      this.errors = [];
      this.warnings = [];
      Object.defineProperty(this, NODE_TYPE, { value: DOC });
      let _replacer = null;
      if (typeof replacer === "function" || Array.isArray(replacer)) {
        _replacer = replacer;
      } else if (options === void 0 && replacer) {
        options = replacer;
        replacer = void 0;
      }
      const opt = Object.assign({
        intAsBigInt: false,
        keepSourceTokens: false,
        logLevel: "warn",
        prettyErrors: true,
        strict: true,
        stringKeys: false,
        uniqueKeys: true,
        version: "1.2"
      }, options);
      this.options = opt;
      let { version } = opt;
      if (options?._directives) {
        this.directives = options._directives.atDocument();
        if (this.directives.yaml.explicit)
          version = this.directives.yaml.version;
      } else
        this.directives = new Directives({ version });
      this.setSchema(version, options);
      this.contents = value === void 0 ? null : this.createNode(value, _replacer, options);
    }
    /**
     * Create a deep copy of this Document and its contents.
     *
     * Custom Node values that inherit from `Object` still refer to their original instances.
     */
    clone() {
      const copy = Object.create(_Document.prototype, {
        [NODE_TYPE]: { value: DOC }
      });
      copy.commentBefore = this.commentBefore;
      copy.comment = this.comment;
      copy.errors = this.errors.slice();
      copy.warnings = this.warnings.slice();
      copy.options = Object.assign({}, this.options);
      if (this.directives)
        copy.directives = this.directives.clone();
      copy.schema = this.schema.clone();
      copy.contents = isNode(this.contents) ? this.contents.clone(copy.schema) : this.contents;
      if (this.range)
        copy.range = this.range.slice();
      return copy;
    }
    /** Adds a value to the document. */
    add(value) {
      if (assertCollection(this.contents))
        this.contents.add(value);
    }
    /** Adds a value to the document. */
    addIn(path, value) {
      if (assertCollection(this.contents))
        this.contents.addIn(path, value);
    }
    /**
     * Create a new `Alias` node, ensuring that the target `node` has the required anchor.
     *
     * If `node` already has an anchor, `name` is ignored.
     * Otherwise, the `node.anchor` value will be set to `name`,
     * or if an anchor with that name is already present in the document,
     * `name` will be used as a prefix for a new unique anchor.
     * If `name` is undefined, the generated anchor will use 'a' as a prefix.
     */
    createAlias(node, name) {
      if (!node.anchor) {
        const prev = anchorNames(this);
        node.anchor = // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
        !name || prev.has(name) ? findNewAnchor(name || "a", prev) : name;
      }
      return new Alias(node.anchor);
    }
    createNode(value, replacer, options) {
      let _replacer = void 0;
      if (typeof replacer === "function") {
        value = replacer.call({ "": value }, "", value);
        _replacer = replacer;
      } else if (Array.isArray(replacer)) {
        const keyToStr = (v) => typeof v === "number" || v instanceof String || v instanceof Number;
        const asStr = replacer.filter(keyToStr).map(String);
        if (asStr.length > 0)
          replacer = replacer.concat(asStr);
        _replacer = replacer;
      } else if (options === void 0 && replacer) {
        options = replacer;
        replacer = void 0;
      }
      const { aliasDuplicateObjects, anchorPrefix, flow, keepUndefined, onTagObj, tag } = options ?? {};
      const { onAnchor, setAnchors, sourceObjects } = createNodeAnchors(
        this,
        // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
        anchorPrefix || "a"
      );
      const ctx = {
        aliasDuplicateObjects: aliasDuplicateObjects ?? true,
        keepUndefined: keepUndefined ?? false,
        onAnchor,
        onTagObj,
        replacer: _replacer,
        schema: this.schema,
        sourceObjects
      };
      const node = createNode(value, tag, ctx);
      if (flow && isCollection(node))
        node.flow = true;
      setAnchors();
      return node;
    }
    /**
     * Convert a key and a value into a `Pair` using the current schema,
     * recursively wrapping all values as `Scalar` or `Collection` nodes.
     */
    createPair(key, value, options = {}) {
      const k = this.createNode(key, null, options);
      const v = this.createNode(value, null, options);
      return new Pair(k, v);
    }
    /**
     * Removes a value from the document.
     * @returns `true` if the item was found and removed.
     */
    delete(key) {
      return assertCollection(this.contents) ? this.contents.delete(key) : false;
    }
    /**
     * Removes a value from the document.
     * @returns `true` if the item was found and removed.
     */
    deleteIn(path) {
      if (isEmptyPath(path)) {
        if (this.contents == null)
          return false;
        this.contents = null;
        return true;
      }
      return assertCollection(this.contents) ? this.contents.deleteIn(path) : false;
    }
    /**
     * Returns item at `key`, or `undefined` if not found. By default unwraps
     * scalar values from their surrounding node; to disable set `keepScalar` to
     * `true` (collections are always returned intact).
     */
    get(key, keepScalar) {
      return isCollection(this.contents) ? this.contents.get(key, keepScalar) : void 0;
    }
    /**
     * Returns item at `path`, or `undefined` if not found. By default unwraps
     * scalar values from their surrounding node; to disable set `keepScalar` to
     * `true` (collections are always returned intact).
     */
    getIn(path, keepScalar) {
      if (isEmptyPath(path))
        return !keepScalar && isScalar(this.contents) ? this.contents.value : this.contents;
      return isCollection(this.contents) ? this.contents.getIn(path, keepScalar) : void 0;
    }
    /**
     * Checks if the document includes a value with the key `key`.
     */
    has(key) {
      return isCollection(this.contents) ? this.contents.has(key) : false;
    }
    /**
     * Checks if the document includes a value at `path`.
     */
    hasIn(path) {
      if (isEmptyPath(path))
        return this.contents !== void 0;
      return isCollection(this.contents) ? this.contents.hasIn(path) : false;
    }
    /**
     * Sets a value in this document. For `!!set`, `value` needs to be a
     * boolean to add/remove the item from the set.
     */
    set(key, value) {
      if (this.contents == null) {
        this.contents = collectionFromPath(this.schema, [key], value);
      } else if (assertCollection(this.contents)) {
        this.contents.set(key, value);
      }
    }
    /**
     * Sets a value in this document. For `!!set`, `value` needs to be a
     * boolean to add/remove the item from the set.
     */
    setIn(path, value) {
      if (isEmptyPath(path)) {
        this.contents = value;
      } else if (this.contents == null) {
        this.contents = collectionFromPath(this.schema, Array.from(path), value);
      } else if (assertCollection(this.contents)) {
        this.contents.setIn(path, value);
      }
    }
    /**
     * Change the YAML version and schema used by the document.
     * A `null` version disables support for directives, explicit tags, anchors, and aliases.
     * It also requires the `schema` option to be given as a `Schema` instance value.
     *
     * Overrides all previously set schema options.
     */
    setSchema(version, options = {}) {
      if (typeof version === "number")
        version = String(version);
      let opt;
      switch (version) {
        case "1.1":
          if (this.directives)
            this.directives.yaml.version = "1.1";
          else
            this.directives = new Directives({ version: "1.1" });
          opt = { resolveKnownTags: false, schema: "yaml-1.1" };
          break;
        case "1.2":
        case "next":
          if (this.directives)
            this.directives.yaml.version = version;
          else
            this.directives = new Directives({ version });
          opt = { resolveKnownTags: true, schema: "core" };
          break;
        case null:
          if (this.directives)
            delete this.directives;
          opt = null;
          break;
        default: {
          const sv = JSON.stringify(version);
          throw new Error(`Expected '1.1', '1.2' or null as first argument, but found: ${sv}`);
        }
      }
      if (options.schema instanceof Object)
        this.schema = options.schema;
      else if (opt)
        this.schema = new Schema(Object.assign(opt, options));
      else
        throw new Error(`With a null YAML version, the { schema: Schema } option is required`);
    }
    // json & jsonArg are only used from toJSON()
    toJS({ json, jsonArg, mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
      const ctx = {
        anchors: /* @__PURE__ */ new Map(),
        doc: this,
        keep: !json,
        mapAsMap: mapAsMap === true,
        mapKeyWarned: false,
        maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
      };
      const res = toJS(this.contents, jsonArg ?? "", ctx);
      if (typeof onAnchor === "function")
        for (const { count, res: res2 } of ctx.anchors.values())
          onAnchor(res2, count);
      return typeof reviver === "function" ? applyReviver(reviver, { "": res }, "", res) : res;
    }
    /**
     * A JSON representation of the document `contents`.
     *
     * @param jsonArg Used by `JSON.stringify` to indicate the array index or
     *   property name.
     */
    toJSON(jsonArg, onAnchor) {
      return this.toJS({ json: true, jsonArg, mapAsMap: false, onAnchor });
    }
    /** A YAML representation of the document. */
    toString(options = {}) {
      if (this.errors.length > 0)
        throw new Error("Document with errors cannot be stringified");
      if ("indent" in options && (!Number.isInteger(options.indent) || Number(options.indent) <= 0)) {
        const s = JSON.stringify(options.indent);
        throw new Error(`"indent" option must be a positive integer, not ${s}`);
      }
      return stringifyDocument(this, options);
    }
  };
  function assertCollection(contents) {
    if (isCollection(contents))
      return true;
    throw new Error("Expected a YAML collection as document contents");
  }

  // node_modules/yaml/browser/dist/errors.js
  var YAMLError = class extends Error {
    constructor(name, pos, code, message) {
      super();
      this.name = name;
      this.code = code;
      this.message = message;
      this.pos = pos;
    }
  };
  var YAMLParseError = class extends YAMLError {
    constructor(pos, code, message) {
      super("YAMLParseError", pos, code, message);
    }
  };
  var YAMLWarning = class extends YAMLError {
    constructor(pos, code, message) {
      super("YAMLWarning", pos, code, message);
    }
  };
  var prettifyError = (src, lc) => (error) => {
    if (error.pos[0] === -1)
      return;
    error.linePos = error.pos.map((pos) => lc.linePos(pos));
    const { line, col } = error.linePos[0];
    error.message += ` at line ${line}, column ${col}`;
    let ci = col - 1;
    let lineStr = src.substring(lc.lineStarts[line - 1], lc.lineStarts[line]).replace(/[\n\r]+$/, "");
    if (ci >= 60 && lineStr.length > 80) {
      const trimStart = Math.min(ci - 39, lineStr.length - 79);
      lineStr = "\u2026" + lineStr.substring(trimStart);
      ci -= trimStart - 1;
    }
    if (lineStr.length > 80)
      lineStr = lineStr.substring(0, 79) + "\u2026";
    if (line > 1 && /^ *$/.test(lineStr.substring(0, ci))) {
      let prev = src.substring(lc.lineStarts[line - 2], lc.lineStarts[line - 1]);
      if (prev.length > 80)
        prev = prev.substring(0, 79) + "\u2026\n";
      lineStr = prev + lineStr;
    }
    if (/[^ ]/.test(lineStr)) {
      let count = 1;
      const end = error.linePos[1];
      if (end?.line === line && end.col > col) {
        count = Math.max(1, Math.min(end.col - col, 80 - ci));
      }
      const pointer = " ".repeat(ci) + "^".repeat(count);
      error.message += `:

${lineStr}
${pointer}
`;
    }
  };

  // node_modules/yaml/browser/dist/compose/resolve-props.js
  function resolveProps(tokens, { flow, indicator, next, offset, onError, parentIndent, startOnNewline }) {
    let spaceBefore = false;
    let atNewline = startOnNewline;
    let hasSpace = startOnNewline;
    let comment = "";
    let commentSep = "";
    let hasNewline = false;
    let reqSpace = false;
    let tab = null;
    let anchor = null;
    let tag = null;
    let newlineAfterProp = null;
    let comma = null;
    let found = null;
    let start = null;
    for (const token of tokens) {
      if (reqSpace) {
        if (token.type !== "space" && token.type !== "newline" && token.type !== "comma")
          onError(token.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
        reqSpace = false;
      }
      if (tab) {
        if (atNewline && token.type !== "comment" && token.type !== "newline") {
          onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
        }
        tab = null;
      }
      switch (token.type) {
        case "space":
          if (!flow && (indicator !== "doc-start" || next?.type !== "flow-collection") && token.source.includes("	")) {
            tab = token;
          }
          hasSpace = true;
          break;
        case "comment": {
          if (!hasSpace)
            onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
          const cb = token.source.substring(1) || " ";
          if (!comment)
            comment = cb;
          else
            comment += commentSep + cb;
          commentSep = "";
          atNewline = false;
          break;
        }
        case "newline":
          if (atNewline) {
            if (comment)
              comment += token.source;
            else if (!found || indicator !== "seq-item-ind")
              spaceBefore = true;
          } else
            commentSep += token.source;
          atNewline = true;
          hasNewline = true;
          if (anchor || tag)
            newlineAfterProp = token;
          hasSpace = true;
          break;
        case "anchor":
          if (anchor)
            onError(token, "MULTIPLE_ANCHORS", "A node can have at most one anchor");
          if (token.source.endsWith(":"))
            onError(token.offset + token.source.length - 1, "BAD_ALIAS", "Anchor ending in : is ambiguous", true);
          anchor = token;
          start ?? (start = token.offset);
          atNewline = false;
          hasSpace = false;
          reqSpace = true;
          break;
        case "tag": {
          if (tag)
            onError(token, "MULTIPLE_TAGS", "A node can have at most one tag");
          tag = token;
          start ?? (start = token.offset);
          atNewline = false;
          hasSpace = false;
          reqSpace = true;
          break;
        }
        case indicator:
          if (anchor || tag)
            onError(token, "BAD_PROP_ORDER", `Anchors and tags must be after the ${token.source} indicator`);
          if (found)
            onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.source} in ${flow ?? "collection"}`);
          found = token;
          atNewline = indicator === "seq-item-ind" || indicator === "explicit-key-ind";
          hasSpace = false;
          break;
        case "comma":
          if (flow) {
            if (comma)
              onError(token, "UNEXPECTED_TOKEN", `Unexpected , in ${flow}`);
            comma = token;
            atNewline = false;
            hasSpace = false;
            break;
          }
        // else fallthrough
        default:
          onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.type} token`);
          atNewline = false;
          hasSpace = false;
      }
    }
    const last = tokens[tokens.length - 1];
    const end = last ? last.offset + last.source.length : offset;
    if (reqSpace && next && next.type !== "space" && next.type !== "newline" && next.type !== "comma" && (next.type !== "scalar" || next.source !== "")) {
      onError(next.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
    }
    if (tab && (atNewline && tab.indent <= parentIndent || next?.type === "block-map" || next?.type === "block-seq"))
      onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
    return {
      comma,
      found,
      spaceBefore,
      comment,
      hasNewline,
      anchor,
      tag,
      newlineAfterProp,
      end,
      start: start ?? end
    };
  }

  // node_modules/yaml/browser/dist/compose/util-contains-newline.js
  function containsNewline(key) {
    if (!key)
      return null;
    switch (key.type) {
      case "alias":
      case "scalar":
      case "double-quoted-scalar":
      case "single-quoted-scalar":
        if (key.source.includes("\n"))
          return true;
        if (key.end) {
          for (const st of key.end)
            if (st.type === "newline")
              return true;
        }
        return false;
      case "flow-collection":
        for (const it of key.items) {
          for (const st of it.start)
            if (st.type === "newline")
              return true;
          if (it.sep) {
            for (const st of it.sep)
              if (st.type === "newline")
                return true;
          }
          if (containsNewline(it.key) || containsNewline(it.value))
            return true;
        }
        return false;
      default:
        return true;
    }
  }

  // node_modules/yaml/browser/dist/compose/util-flow-indent-check.js
  function flowIndentCheck(indent, fc, onError) {
    if (fc?.type === "flow-collection") {
      const end = fc.end[0];
      if (end.indent === indent && (end.source === "]" || end.source === "}") && containsNewline(fc)) {
        const msg = "Flow end indicator should be more indented than parent";
        onError(end, "BAD_INDENT", msg, true);
      }
    }
  }

  // node_modules/yaml/browser/dist/compose/util-map-includes.js
  function mapIncludes(ctx, items, search) {
    const { uniqueKeys } = ctx.options;
    if (uniqueKeys === false)
      return false;
    const isEqual = typeof uniqueKeys === "function" ? uniqueKeys : (a, b) => a === b || isScalar(a) && isScalar(b) && a.value === b.value;
    return items.some((pair) => isEqual(pair.key, search));
  }

  // node_modules/yaml/browser/dist/compose/resolve-block-map.js
  var startColMsg = "All mapping items must start at the same column";
  function resolveBlockMap({ composeNode: composeNode2, composeEmptyNode: composeEmptyNode2 }, ctx, bm, onError, tag) {
    const NodeClass = tag?.nodeClass ?? YAMLMap;
    const map2 = new NodeClass(ctx.schema);
    if (ctx.atRoot)
      ctx.atRoot = false;
    let offset = bm.offset;
    let commentEnd = null;
    for (const collItem of bm.items) {
      const { start, key, sep, value } = collItem;
      const keyProps = resolveProps(start, {
        indicator: "explicit-key-ind",
        next: key ?? sep?.[0],
        offset,
        onError,
        parentIndent: bm.indent,
        startOnNewline: true
      });
      const implicitKey = !keyProps.found;
      if (implicitKey) {
        if (key) {
          if (key.type === "block-seq")
            onError(offset, "BLOCK_AS_IMPLICIT_KEY", "A block sequence may not be used as an implicit map key");
          else if ("indent" in key && key.indent !== bm.indent)
            onError(offset, "BAD_INDENT", startColMsg);
        }
        if (!keyProps.anchor && !keyProps.tag && !sep) {
          commentEnd = keyProps.end;
          if (keyProps.comment) {
            if (map2.comment)
              map2.comment += "\n" + keyProps.comment;
            else
              map2.comment = keyProps.comment;
          }
          continue;
        }
        if (keyProps.newlineAfterProp || containsNewline(key)) {
          onError(key ?? start[start.length - 1], "MULTILINE_IMPLICIT_KEY", "Implicit keys need to be on a single line");
        }
      } else if (keyProps.found?.indent !== bm.indent) {
        onError(offset, "BAD_INDENT", startColMsg);
      }
      ctx.atKey = true;
      const keyStart = keyProps.end;
      const keyNode = key ? composeNode2(ctx, key, keyProps, onError) : composeEmptyNode2(ctx, keyStart, start, null, keyProps, onError);
      if (ctx.schema.compat)
        flowIndentCheck(bm.indent, key, onError);
      ctx.atKey = false;
      if (mapIncludes(ctx, map2.items, keyNode))
        onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
      const valueProps = resolveProps(sep ?? [], {
        indicator: "map-value-ind",
        next: value,
        offset: keyNode.range[2],
        onError,
        parentIndent: bm.indent,
        startOnNewline: !key || key.type === "block-scalar"
      });
      offset = valueProps.end;
      if (valueProps.found) {
        if (implicitKey) {
          if (value?.type === "block-map" && !valueProps.hasNewline)
            onError(offset, "BLOCK_AS_IMPLICIT_KEY", "Nested mappings are not allowed in compact mappings");
          if (ctx.options.strict && keyProps.start < valueProps.found.offset - 1024)
            onError(keyNode.range, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit block mapping key");
        }
        const valueNode = value ? composeNode2(ctx, value, valueProps, onError) : composeEmptyNode2(ctx, offset, sep, null, valueProps, onError);
        if (ctx.schema.compat)
          flowIndentCheck(bm.indent, value, onError);
        offset = valueNode.range[2];
        const pair = new Pair(keyNode, valueNode);
        if (ctx.options.keepSourceTokens)
          pair.srcToken = collItem;
        map2.items.push(pair);
      } else {
        if (implicitKey)
          onError(keyNode.range, "MISSING_CHAR", "Implicit map keys need to be followed by map values");
        if (valueProps.comment) {
          if (keyNode.comment)
            keyNode.comment += "\n" + valueProps.comment;
          else
            keyNode.comment = valueProps.comment;
        }
        const pair = new Pair(keyNode);
        if (ctx.options.keepSourceTokens)
          pair.srcToken = collItem;
        map2.items.push(pair);
      }
    }
    if (commentEnd && commentEnd < offset)
      onError(commentEnd, "IMPOSSIBLE", "Map comment with trailing content");
    map2.range = [bm.offset, offset, commentEnd ?? offset];
    return map2;
  }

  // node_modules/yaml/browser/dist/compose/resolve-block-seq.js
  function resolveBlockSeq({ composeNode: composeNode2, composeEmptyNode: composeEmptyNode2 }, ctx, bs, onError, tag) {
    const NodeClass = tag?.nodeClass ?? YAMLSeq;
    const seq2 = new NodeClass(ctx.schema);
    if (ctx.atRoot)
      ctx.atRoot = false;
    if (ctx.atKey)
      ctx.atKey = false;
    let offset = bs.offset;
    let commentEnd = null;
    for (const { start, value } of bs.items) {
      const props = resolveProps(start, {
        indicator: "seq-item-ind",
        next: value,
        offset,
        onError,
        parentIndent: bs.indent,
        startOnNewline: true
      });
      if (!props.found) {
        if (props.anchor || props.tag || value) {
          if (value?.type === "block-seq")
            onError(props.end, "BAD_INDENT", "All sequence items must start at the same column");
          else
            onError(offset, "MISSING_CHAR", "Sequence item without - indicator");
        } else {
          commentEnd = props.end;
          if (props.comment)
            seq2.comment = props.comment;
          continue;
        }
      }
      const node = value ? composeNode2(ctx, value, props, onError) : composeEmptyNode2(ctx, props.end, start, null, props, onError);
      if (ctx.schema.compat)
        flowIndentCheck(bs.indent, value, onError);
      offset = node.range[2];
      seq2.items.push(node);
    }
    seq2.range = [bs.offset, offset, commentEnd ?? offset];
    return seq2;
  }

  // node_modules/yaml/browser/dist/compose/resolve-end.js
  function resolveEnd(end, offset, reqSpace, onError) {
    let comment = "";
    if (end) {
      let hasSpace = false;
      let sep = "";
      for (const token of end) {
        const { source, type } = token;
        switch (type) {
          case "space":
            hasSpace = true;
            break;
          case "comment": {
            if (reqSpace && !hasSpace)
              onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
            const cb = source.substring(1) || " ";
            if (!comment)
              comment = cb;
            else
              comment += sep + cb;
            sep = "";
            break;
          }
          case "newline":
            if (comment)
              sep += source;
            hasSpace = true;
            break;
          default:
            onError(token, "UNEXPECTED_TOKEN", `Unexpected ${type} at node end`);
        }
        offset += source.length;
      }
    }
    return { comment, offset };
  }

  // node_modules/yaml/browser/dist/compose/resolve-flow-collection.js
  var blockMsg = "Block collections are not allowed within flow collections";
  var isBlock = (token) => token && (token.type === "block-map" || token.type === "block-seq");
  function resolveFlowCollection({ composeNode: composeNode2, composeEmptyNode: composeEmptyNode2 }, ctx, fc, onError, tag) {
    const isMap2 = fc.start.source === "{";
    const fcName = isMap2 ? "flow map" : "flow sequence";
    const NodeClass = tag?.nodeClass ?? (isMap2 ? YAMLMap : YAMLSeq);
    const coll = new NodeClass(ctx.schema);
    coll.flow = true;
    const atRoot = ctx.atRoot;
    if (atRoot)
      ctx.atRoot = false;
    if (ctx.atKey)
      ctx.atKey = false;
    let offset = fc.offset + fc.start.source.length;
    for (let i = 0; i < fc.items.length; ++i) {
      const collItem = fc.items[i];
      const { start, key, sep, value } = collItem;
      const props = resolveProps(start, {
        flow: fcName,
        indicator: "explicit-key-ind",
        next: key ?? sep?.[0],
        offset,
        onError,
        parentIndent: fc.indent,
        startOnNewline: false
      });
      if (!props.found) {
        if (!props.anchor && !props.tag && !sep && !value) {
          if (i === 0 && props.comma)
            onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
          else if (i < fc.items.length - 1)
            onError(props.start, "UNEXPECTED_TOKEN", `Unexpected empty item in ${fcName}`);
          if (props.comment) {
            if (coll.comment)
              coll.comment += "\n" + props.comment;
            else
              coll.comment = props.comment;
          }
          offset = props.end;
          continue;
        }
        if (!isMap2 && ctx.options.strict && containsNewline(key))
          onError(
            key,
            // checked by containsNewline()
            "MULTILINE_IMPLICIT_KEY",
            "Implicit keys of flow sequence pairs need to be on a single line"
          );
      }
      if (i === 0) {
        if (props.comma)
          onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
      } else {
        if (!props.comma)
          onError(props.start, "MISSING_CHAR", `Missing , between ${fcName} items`);
        if (props.comment) {
          let prevItemComment = "";
          loop: for (const st of start) {
            switch (st.type) {
              case "comma":
              case "space":
                break;
              case "comment":
                prevItemComment = st.source.substring(1);
                break loop;
              default:
                break loop;
            }
          }
          if (prevItemComment) {
            let prev = coll.items[coll.items.length - 1];
            if (isPair(prev))
              prev = prev.value ?? prev.key;
            if (prev.comment)
              prev.comment += "\n" + prevItemComment;
            else
              prev.comment = prevItemComment;
            props.comment = props.comment.substring(prevItemComment.length + 1);
          }
        }
      }
      if (!isMap2 && !sep && !props.found) {
        const valueNode = value ? composeNode2(ctx, value, props, onError) : composeEmptyNode2(ctx, props.end, sep, null, props, onError);
        coll.items.push(valueNode);
        offset = valueNode.range[2];
        if (isBlock(value))
          onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
      } else {
        ctx.atKey = true;
        const keyStart = props.end;
        const keyNode = key ? composeNode2(ctx, key, props, onError) : composeEmptyNode2(ctx, keyStart, start, null, props, onError);
        if (isBlock(key))
          onError(keyNode.range, "BLOCK_IN_FLOW", blockMsg);
        ctx.atKey = false;
        const valueProps = resolveProps(sep ?? [], {
          flow: fcName,
          indicator: "map-value-ind",
          next: value,
          offset: keyNode.range[2],
          onError,
          parentIndent: fc.indent,
          startOnNewline: false
        });
        if (valueProps.found) {
          if (!isMap2 && !props.found && ctx.options.strict) {
            if (sep)
              for (const st of sep) {
                if (st === valueProps.found)
                  break;
                if (st.type === "newline") {
                  onError(st, "MULTILINE_IMPLICIT_KEY", "Implicit keys of flow sequence pairs need to be on a single line");
                  break;
                }
              }
            if (props.start < valueProps.found.offset - 1024)
              onError(valueProps.found, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit flow sequence key");
          }
        } else if (value) {
          if ("source" in value && value.source?.[0] === ":")
            onError(value, "MISSING_CHAR", `Missing space after : in ${fcName}`);
          else
            onError(valueProps.start, "MISSING_CHAR", `Missing , or : between ${fcName} items`);
        }
        const valueNode = value ? composeNode2(ctx, value, valueProps, onError) : valueProps.found ? composeEmptyNode2(ctx, valueProps.end, sep, null, valueProps, onError) : null;
        if (valueNode) {
          if (isBlock(value))
            onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
        } else if (valueProps.comment) {
          if (keyNode.comment)
            keyNode.comment += "\n" + valueProps.comment;
          else
            keyNode.comment = valueProps.comment;
        }
        const pair = new Pair(keyNode, valueNode);
        if (ctx.options.keepSourceTokens)
          pair.srcToken = collItem;
        if (isMap2) {
          const map2 = coll;
          if (mapIncludes(ctx, map2.items, keyNode))
            onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
          map2.items.push(pair);
        } else {
          const map2 = new YAMLMap(ctx.schema);
          map2.flow = true;
          map2.items.push(pair);
          const endRange = (valueNode ?? keyNode).range;
          map2.range = [keyNode.range[0], endRange[1], endRange[2]];
          coll.items.push(map2);
        }
        offset = valueNode ? valueNode.range[2] : valueProps.end;
      }
    }
    const expectedEnd = isMap2 ? "}" : "]";
    const [ce, ...ee] = fc.end;
    let cePos = offset;
    if (ce?.source === expectedEnd)
      cePos = ce.offset + ce.source.length;
    else {
      const name = fcName[0].toUpperCase() + fcName.substring(1);
      const msg = atRoot ? `${name} must end with a ${expectedEnd}` : `${name} in block collection must be sufficiently indented and end with a ${expectedEnd}`;
      onError(offset, atRoot ? "MISSING_CHAR" : "BAD_INDENT", msg);
      if (ce && ce.source.length !== 1)
        ee.unshift(ce);
    }
    if (ee.length > 0) {
      const end = resolveEnd(ee, cePos, ctx.options.strict, onError);
      if (end.comment) {
        if (coll.comment)
          coll.comment += "\n" + end.comment;
        else
          coll.comment = end.comment;
      }
      coll.range = [fc.offset, cePos, end.offset];
    } else {
      coll.range = [fc.offset, cePos, cePos];
    }
    return coll;
  }

  // node_modules/yaml/browser/dist/compose/compose-collection.js
  function resolveCollection(CN2, ctx, token, onError, tagName, tag) {
    const coll = token.type === "block-map" ? resolveBlockMap(CN2, ctx, token, onError, tag) : token.type === "block-seq" ? resolveBlockSeq(CN2, ctx, token, onError, tag) : resolveFlowCollection(CN2, ctx, token, onError, tag);
    const Coll = coll.constructor;
    if (tagName === "!" || tagName === Coll.tagName) {
      coll.tag = Coll.tagName;
      return coll;
    }
    if (tagName)
      coll.tag = tagName;
    return coll;
  }
  function composeCollection(CN2, ctx, token, props, onError) {
    const tagToken = props.tag;
    const tagName = !tagToken ? null : ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg));
    if (token.type === "block-seq") {
      const { anchor, newlineAfterProp: nl } = props;
      const lastProp = anchor && tagToken ? anchor.offset > tagToken.offset ? anchor : tagToken : anchor ?? tagToken;
      if (lastProp && (!nl || nl.offset < lastProp.offset)) {
        const message = "Missing newline after block sequence props";
        onError(lastProp, "MISSING_CHAR", message);
      }
    }
    const expType = token.type === "block-map" ? "map" : token.type === "block-seq" ? "seq" : token.start.source === "{" ? "map" : "seq";
    if (!tagToken || !tagName || tagName === "!" || tagName === YAMLMap.tagName && expType === "map" || tagName === YAMLSeq.tagName && expType === "seq") {
      return resolveCollection(CN2, ctx, token, onError, tagName);
    }
    let tag = ctx.schema.tags.find((t) => t.tag === tagName && t.collection === expType);
    if (!tag) {
      const kt = ctx.schema.knownTags[tagName];
      if (kt?.collection === expType) {
        ctx.schema.tags.push(Object.assign({}, kt, { default: false }));
        tag = kt;
      } else {
        if (kt) {
          onError(tagToken, "BAD_COLLECTION_TYPE", `${kt.tag} used for ${expType} collection, but expects ${kt.collection ?? "scalar"}`, true);
        } else {
          onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, true);
        }
        return resolveCollection(CN2, ctx, token, onError, tagName);
      }
    }
    const coll = resolveCollection(CN2, ctx, token, onError, tagName, tag);
    const res = tag.resolve?.(coll, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg), ctx.options) ?? coll;
    const node = isNode(res) ? res : new Scalar(res);
    node.range = coll.range;
    node.tag = tagName;
    if (tag?.format)
      node.format = tag.format;
    return node;
  }

  // node_modules/yaml/browser/dist/compose/resolve-block-scalar.js
  function resolveBlockScalar(ctx, scalar, onError) {
    const start = scalar.offset;
    const header = parseBlockScalarHeader(scalar, ctx.options.strict, onError);
    if (!header)
      return { value: "", type: null, comment: "", range: [start, start, start] };
    const type = header.mode === ">" ? Scalar.BLOCK_FOLDED : Scalar.BLOCK_LITERAL;
    const lines = scalar.source ? splitLines(scalar.source) : [];
    let chompStart = lines.length;
    for (let i = lines.length - 1; i >= 0; --i) {
      const content = lines[i][1];
      if (content === "" || content === "\r")
        chompStart = i;
      else
        break;
    }
    if (chompStart === 0) {
      const value2 = header.chomp === "+" && lines.length > 0 ? "\n".repeat(Math.max(1, lines.length - 1)) : "";
      let end2 = start + header.length;
      if (scalar.source)
        end2 += scalar.source.length;
      return { value: value2, type, comment: header.comment, range: [start, end2, end2] };
    }
    let trimIndent = scalar.indent + header.indent;
    let offset = scalar.offset + header.length;
    let contentStart = 0;
    for (let i = 0; i < chompStart; ++i) {
      const [indent, content] = lines[i];
      if (content === "" || content === "\r") {
        if (header.indent === 0 && indent.length > trimIndent)
          trimIndent = indent.length;
      } else {
        if (indent.length < trimIndent) {
          const message = "Block scalars with more-indented leading empty lines must use an explicit indentation indicator";
          onError(offset + indent.length, "MISSING_CHAR", message);
        }
        if (header.indent === 0)
          trimIndent = indent.length;
        contentStart = i;
        if (trimIndent === 0 && !ctx.atRoot) {
          const message = "Block scalar values in collections must be indented";
          onError(offset, "BAD_INDENT", message);
        }
        break;
      }
      offset += indent.length + content.length + 1;
    }
    for (let i = lines.length - 1; i >= chompStart; --i) {
      if (lines[i][0].length > trimIndent)
        chompStart = i + 1;
    }
    let value = "";
    let sep = "";
    let prevMoreIndented = false;
    for (let i = 0; i < contentStart; ++i)
      value += lines[i][0].slice(trimIndent) + "\n";
    for (let i = contentStart; i < chompStart; ++i) {
      let [indent, content] = lines[i];
      offset += indent.length + content.length + 1;
      const crlf = content[content.length - 1] === "\r";
      if (crlf)
        content = content.slice(0, -1);
      if (content && indent.length < trimIndent) {
        const src = header.indent ? "explicit indentation indicator" : "first line";
        const message = `Block scalar lines must not be less indented than their ${src}`;
        onError(offset - content.length - (crlf ? 2 : 1), "BAD_INDENT", message);
        indent = "";
      }
      if (type === Scalar.BLOCK_LITERAL) {
        value += sep + indent.slice(trimIndent) + content;
        sep = "\n";
      } else if (indent.length > trimIndent || content[0] === "	") {
        if (sep === " ")
          sep = "\n";
        else if (!prevMoreIndented && sep === "\n")
          sep = "\n\n";
        value += sep + indent.slice(trimIndent) + content;
        sep = "\n";
        prevMoreIndented = true;
      } else if (content === "") {
        if (sep === "\n")
          value += "\n";
        else
          sep = "\n";
      } else {
        value += sep + content;
        sep = " ";
        prevMoreIndented = false;
      }
    }
    switch (header.chomp) {
      case "-":
        break;
      case "+":
        for (let i = chompStart; i < lines.length; ++i)
          value += "\n" + lines[i][0].slice(trimIndent);
        if (value[value.length - 1] !== "\n")
          value += "\n";
        break;
      default:
        value += "\n";
    }
    const end = start + header.length + scalar.source.length;
    return { value, type, comment: header.comment, range: [start, end, end] };
  }
  function parseBlockScalarHeader({ offset, props }, strict, onError) {
    if (props[0].type !== "block-scalar-header") {
      onError(props[0], "IMPOSSIBLE", "Block scalar header not found");
      return null;
    }
    const { source } = props[0];
    const mode = source[0];
    let indent = 0;
    let chomp = "";
    let error = -1;
    for (let i = 1; i < source.length; ++i) {
      const ch = source[i];
      if (!chomp && (ch === "-" || ch === "+"))
        chomp = ch;
      else {
        const n = Number(ch);
        if (!indent && n)
          indent = n;
        else if (error === -1)
          error = offset + i;
      }
    }
    if (error !== -1)
      onError(error, "UNEXPECTED_TOKEN", `Block scalar header includes extra characters: ${source}`);
    let hasSpace = false;
    let comment = "";
    let length = source.length;
    for (let i = 1; i < props.length; ++i) {
      const token = props[i];
      switch (token.type) {
        case "space":
          hasSpace = true;
        // fallthrough
        case "newline":
          length += token.source.length;
          break;
        case "comment":
          if (strict && !hasSpace) {
            const message = "Comments must be separated from other tokens by white space characters";
            onError(token, "MISSING_CHAR", message);
          }
          length += token.source.length;
          comment = token.source.substring(1);
          break;
        case "error":
          onError(token, "UNEXPECTED_TOKEN", token.message);
          length += token.source.length;
          break;
        /* istanbul ignore next should not happen */
        default: {
          const message = `Unexpected token in block scalar header: ${token.type}`;
          onError(token, "UNEXPECTED_TOKEN", message);
          const ts = token.source;
          if (ts && typeof ts === "string")
            length += ts.length;
        }
      }
    }
    return { mode, indent, chomp, comment, length };
  }
  function splitLines(source) {
    const split = source.split(/\n( *)/);
    const first = split[0];
    const m = first.match(/^( *)/);
    const line0 = m?.[1] ? [m[1], first.slice(m[1].length)] : ["", first];
    const lines = [line0];
    for (let i = 1; i < split.length; i += 2)
      lines.push([split[i], split[i + 1]]);
    return lines;
  }

  // node_modules/yaml/browser/dist/compose/resolve-flow-scalar.js
  function resolveFlowScalar(scalar, strict, onError) {
    const { offset, type, source, end } = scalar;
    let _type;
    let value;
    const _onError = (rel, code, msg) => onError(offset + rel, code, msg);
    switch (type) {
      case "scalar":
        _type = Scalar.PLAIN;
        value = plainValue(source, _onError);
        break;
      case "single-quoted-scalar":
        _type = Scalar.QUOTE_SINGLE;
        value = singleQuotedValue(source, _onError);
        break;
      case "double-quoted-scalar":
        _type = Scalar.QUOTE_DOUBLE;
        value = doubleQuotedValue(source, _onError);
        break;
      /* istanbul ignore next should not happen */
      default:
        onError(scalar, "UNEXPECTED_TOKEN", `Expected a flow scalar value, but found: ${type}`);
        return {
          value: "",
          type: null,
          comment: "",
          range: [offset, offset + source.length, offset + source.length]
        };
    }
    const valueEnd = offset + source.length;
    const re = resolveEnd(end, valueEnd, strict, onError);
    return {
      value,
      type: _type,
      comment: re.comment,
      range: [offset, valueEnd, re.offset]
    };
  }
  function plainValue(source, onError) {
    let badChar = "";
    switch (source[0]) {
      /* istanbul ignore next should not happen */
      case "	":
        badChar = "a tab character";
        break;
      case ",":
        badChar = "flow indicator character ,";
        break;
      case "%":
        badChar = "directive indicator character %";
        break;
      case "|":
      case ">": {
        badChar = `block scalar indicator ${source[0]}`;
        break;
      }
      case "@":
      case "`": {
        badChar = `reserved character ${source[0]}`;
        break;
      }
    }
    if (badChar)
      onError(0, "BAD_SCALAR_START", `Plain value cannot start with ${badChar}`);
    return unfoldLines(source);
  }
  function singleQuotedValue(source, onError) {
    if (source[source.length - 1] !== "'" || source.length === 1)
      onError(source.length, "MISSING_CHAR", "Missing closing 'quote");
    return unfoldLines(source.slice(1, -1)).replace(/''/g, "'");
  }
  function unfoldLines(source) {
    const line = /(.*?)\r?\n/sy;
    let match = line.exec(source);
    if (!match)
      return source;
    let trimEnd, trimBoth;
    try {
      trimEnd = new RegExp("(?<![ 	])[ 	]+$");
      trimBoth = new RegExp("^[ 	]+|(?<![ 	])[ 	]+$", "g");
    } catch {
      trimEnd = /[ \t]+$/;
      trimBoth = /^[ \t]+|[ \t]+$/g;
    }
    let res = match[1].replace(trimEnd, "");
    let sep = " ";
    let pos = line.lastIndex;
    while (match = line.exec(source)) {
      const lm = match[1].replace(trimBoth, "");
      if (lm === "") {
        if (sep === "\n")
          res += sep;
        else
          sep = "\n";
      } else {
        res += sep + lm;
        sep = " ";
      }
      pos = line.lastIndex;
    }
    const last = /[ \t]*(.*)/sy;
    last.lastIndex = pos;
    match = last.exec(source);
    return res + sep + (match?.[1] ?? "");
  }
  function doubleQuotedValue(source, onError) {
    let res = "";
    for (let i = 1; i < source.length - 1; ++i) {
      const ch = source[i];
      if (ch === "\r" && source[i + 1] === "\n")
        continue;
      if (ch === "\n") {
        const { fold, offset } = foldNewline(source, i);
        res += fold;
        i = offset;
      } else if (ch === "\\") {
        let next = source[++i];
        const cc = escapeCodes[next];
        if (cc)
          res += cc;
        else if (next === "\n") {
          next = source[i + 1];
          while (next === " " || next === "	")
            next = source[++i + 1];
        } else if (next === "\r" && source[i + 1] === "\n") {
          next = source[++i + 1];
          while (next === " " || next === "	")
            next = source[++i + 1];
        } else if (next === "x" || next === "u" || next === "U") {
          const length = next === "x" ? 2 : next === "u" ? 4 : 8;
          res += parseCharCode(source, i + 1, length, onError);
          i += length;
        } else {
          const raw = source.substr(i - 1, 2);
          onError(i - 1, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
          res += raw;
        }
      } else if (ch === " " || ch === "	") {
        const wsStart = i;
        let next = source[i + 1];
        while (next === " " || next === "	")
          next = source[++i + 1];
        if (next !== "\n" && !(next === "\r" && source[i + 2] === "\n"))
          res += i > wsStart ? source.slice(wsStart, i + 1) : ch;
      } else {
        res += ch;
      }
    }
    if (source[source.length - 1] !== '"' || source.length === 1)
      onError(source.length, "MISSING_CHAR", 'Missing closing "quote');
    return res;
  }
  function foldNewline(source, offset) {
    let fold = "";
    let ch = source[offset + 1];
    while (ch === " " || ch === "	" || ch === "\n" || ch === "\r") {
      if (ch === "\r" && source[offset + 2] !== "\n")
        break;
      if (ch === "\n")
        fold += "\n";
      offset += 1;
      ch = source[offset + 1];
    }
    if (!fold)
      fold = " ";
    return { fold, offset };
  }
  var escapeCodes = {
    "0": "\0",
    // null character
    a: "\x07",
    // bell character
    b: "\b",
    // backspace
    e: "\x1B",
    // escape character
    f: "\f",
    // form feed
    n: "\n",
    // line feed
    r: "\r",
    // carriage return
    t: "	",
    // horizontal tab
    v: "\v",
    // vertical tab
    N: "\x85",
    // Unicode next line
    _: "\xA0",
    // Unicode non-breaking space
    L: "\u2028",
    // Unicode line separator
    P: "\u2029",
    // Unicode paragraph separator
    " ": " ",
    '"': '"',
    "/": "/",
    "\\": "\\",
    "	": "	"
  };
  function parseCharCode(source, offset, length, onError) {
    const cc = source.substr(offset, length);
    const ok = cc.length === length && /^[0-9a-fA-F]+$/.test(cc);
    const code = ok ? parseInt(cc, 16) : NaN;
    try {
      return String.fromCodePoint(code);
    } catch {
      const raw = source.substr(offset - 2, length + 2);
      onError(offset - 2, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
      return raw;
    }
  }

  // node_modules/yaml/browser/dist/compose/compose-scalar.js
  function composeScalar(ctx, token, tagToken, onError) {
    const { value, type, comment, range } = token.type === "block-scalar" ? resolveBlockScalar(ctx, token, onError) : resolveFlowScalar(token, ctx.options.strict, onError);
    const tagName = tagToken ? ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg)) : null;
    let tag;
    if (ctx.options.stringKeys && ctx.atKey) {
      tag = ctx.schema[SCALAR];
    } else if (tagName)
      tag = findScalarTagByName(ctx.schema, value, tagName, tagToken, onError);
    else if (token.type === "scalar")
      tag = findScalarTagByTest(ctx, value, token, onError);
    else
      tag = ctx.schema[SCALAR];
    let scalar;
    try {
      const res = tag.resolve(value, (msg) => onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg), ctx.options);
      scalar = isScalar(res) ? res : new Scalar(res);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg);
      scalar = new Scalar(value);
    }
    scalar.range = range;
    scalar.source = value;
    if (type)
      scalar.type = type;
    if (tagName)
      scalar.tag = tagName;
    if (tag.format)
      scalar.format = tag.format;
    if (comment)
      scalar.comment = comment;
    return scalar;
  }
  function findScalarTagByName(schema4, value, tagName, tagToken, onError) {
    if (tagName === "!")
      return schema4[SCALAR];
    const matchWithTest = [];
    for (const tag of schema4.tags) {
      if (!tag.collection && tag.tag === tagName) {
        if (tag.default && tag.test)
          matchWithTest.push(tag);
        else
          return tag;
      }
    }
    for (const tag of matchWithTest)
      if (tag.test?.test(value))
        return tag;
    const kt = schema4.knownTags[tagName];
    if (kt && !kt.collection) {
      schema4.tags.push(Object.assign({}, kt, { default: false, test: void 0 }));
      return kt;
    }
    onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, tagName !== "tag:yaml.org,2002:str");
    return schema4[SCALAR];
  }
  function findScalarTagByTest({ atKey, directives, schema: schema4 }, value, token, onError) {
    const tag = schema4.tags.find((tag2) => (tag2.default === true || atKey && tag2.default === "key") && tag2.test?.test(value)) || schema4[SCALAR];
    if (schema4.compat) {
      const compat = schema4.compat.find((tag2) => tag2.default && tag2.test?.test(value)) ?? schema4[SCALAR];
      if (tag.tag !== compat.tag) {
        const ts = directives.tagString(tag.tag);
        const cs = directives.tagString(compat.tag);
        const msg = `Value may be parsed as either ${ts} or ${cs}`;
        onError(token, "TAG_RESOLVE_FAILED", msg, true);
      }
    }
    return tag;
  }

  // node_modules/yaml/browser/dist/compose/util-empty-scalar-position.js
  function emptyScalarPosition(offset, before, pos) {
    if (before) {
      pos ?? (pos = before.length);
      for (let i = pos - 1; i >= 0; --i) {
        let st = before[i];
        switch (st.type) {
          case "space":
          case "comment":
          case "newline":
            offset -= st.source.length;
            continue;
        }
        st = before[++i];
        while (st?.type === "space") {
          offset += st.source.length;
          st = before[++i];
        }
        break;
      }
    }
    return offset;
  }

  // node_modules/yaml/browser/dist/compose/compose-node.js
  var CN = { composeNode, composeEmptyNode };
  function composeNode(ctx, token, props, onError) {
    const atKey = ctx.atKey;
    const { spaceBefore, comment, anchor, tag } = props;
    let node;
    let isSrcToken = true;
    switch (token.type) {
      case "alias":
        node = composeAlias(ctx, token, onError);
        if (anchor || tag)
          onError(token, "ALIAS_PROPS", "An alias node must not specify any properties");
        break;
      case "scalar":
      case "single-quoted-scalar":
      case "double-quoted-scalar":
      case "block-scalar":
        node = composeScalar(ctx, token, tag, onError);
        if (anchor)
          node.anchor = anchor.source.substring(1);
        break;
      case "block-map":
      case "block-seq":
      case "flow-collection":
        try {
          node = composeCollection(CN, ctx, token, props, onError);
          if (anchor)
            node.anchor = anchor.source.substring(1);
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          onError(token, "RESOURCE_EXHAUSTION", message);
        }
        break;
      default: {
        const message = token.type === "error" ? token.message : `Unsupported token (type: ${token.type})`;
        onError(token, "UNEXPECTED_TOKEN", message);
        isSrcToken = false;
      }
    }
    node ?? (node = composeEmptyNode(ctx, token.offset, void 0, null, props, onError));
    if (anchor && node.anchor === "")
      onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
    if (atKey && ctx.options.stringKeys && (!isScalar(node) || typeof node.value !== "string" || node.tag && node.tag !== "tag:yaml.org,2002:str")) {
      const msg = "With stringKeys, all keys must be strings";
      onError(tag ?? token, "NON_STRING_KEY", msg);
    }
    if (spaceBefore)
      node.spaceBefore = true;
    if (comment) {
      if (token.type === "scalar" && token.source === "")
        node.comment = comment;
      else
        node.commentBefore = comment;
    }
    if (ctx.options.keepSourceTokens && isSrcToken)
      node.srcToken = token;
    return node;
  }
  function composeEmptyNode(ctx, offset, before, pos, { spaceBefore, comment, anchor, tag, end }, onError) {
    const token = {
      type: "scalar",
      offset: emptyScalarPosition(offset, before, pos),
      indent: -1,
      source: ""
    };
    const node = composeScalar(ctx, token, tag, onError);
    if (anchor) {
      node.anchor = anchor.source.substring(1);
      if (node.anchor === "")
        onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
    }
    if (spaceBefore)
      node.spaceBefore = true;
    if (comment) {
      node.comment = comment;
      node.range[2] = end;
    }
    return node;
  }
  function composeAlias({ options }, { offset, source, end }, onError) {
    const alias = new Alias(source.substring(1));
    if (alias.source === "")
      onError(offset, "BAD_ALIAS", "Alias cannot be an empty string");
    if (alias.source.endsWith(":"))
      onError(offset + source.length - 1, "BAD_ALIAS", "Alias ending in : is ambiguous", true);
    const valueEnd = offset + source.length;
    const re = resolveEnd(end, valueEnd, options.strict, onError);
    alias.range = [offset, valueEnd, re.offset];
    if (re.comment)
      alias.comment = re.comment;
    return alias;
  }

  // node_modules/yaml/browser/dist/compose/compose-doc.js
  function composeDoc(options, directives, { offset, start, value, end }, onError) {
    const opts = Object.assign({ _directives: directives }, options);
    const doc = new Document(void 0, opts);
    const ctx = {
      atKey: false,
      atRoot: true,
      directives: doc.directives,
      options: doc.options,
      schema: doc.schema
    };
    const props = resolveProps(start, {
      indicator: "doc-start",
      next: value ?? end?.[0],
      offset,
      onError,
      parentIndent: 0,
      startOnNewline: true
    });
    if (props.found) {
      doc.directives.docStart = true;
      if (value && (value.type === "block-map" || value.type === "block-seq") && !props.hasNewline)
        onError(props.end, "MISSING_CHAR", "Block collection cannot start on same line with directives-end marker");
    }
    doc.contents = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, start, null, props, onError);
    const contentEnd = doc.contents.range[2];
    const re = resolveEnd(end, contentEnd, false, onError);
    if (re.comment)
      doc.comment = re.comment;
    doc.range = [offset, contentEnd, re.offset];
    return doc;
  }

  // node_modules/yaml/browser/dist/compose/composer.js
  function getErrorPos(src) {
    if (typeof src === "number")
      return [src, src + 1];
    if (Array.isArray(src))
      return src.length === 2 ? src : [src[0], src[1]];
    const { offset, source } = src;
    return [offset, offset + (typeof source === "string" ? source.length : 1)];
  }
  function parsePrelude(prelude) {
    let comment = "";
    let atComment = false;
    let afterEmptyLine = false;
    for (let i = 0; i < prelude.length; ++i) {
      const source = prelude[i];
      switch (source[0]) {
        case "#":
          comment += (comment === "" ? "" : afterEmptyLine ? "\n\n" : "\n") + (source.substring(1) || " ");
          atComment = true;
          afterEmptyLine = false;
          break;
        case "%":
          if (prelude[i + 1]?.[0] !== "#")
            i += 1;
          atComment = false;
          break;
        default:
          if (!atComment)
            afterEmptyLine = true;
          atComment = false;
      }
    }
    return { comment, afterEmptyLine };
  }
  var Composer = class {
    constructor(options = {}) {
      this.doc = null;
      this.atDirectives = false;
      this.prelude = [];
      this.errors = [];
      this.warnings = [];
      this.onError = (source, code, message, warning) => {
        const pos = getErrorPos(source);
        if (warning)
          this.warnings.push(new YAMLWarning(pos, code, message));
        else
          this.errors.push(new YAMLParseError(pos, code, message));
      };
      this.directives = new Directives({ version: options.version || "1.2" });
      this.options = options;
    }
    decorate(doc, afterDoc) {
      const { comment, afterEmptyLine } = parsePrelude(this.prelude);
      if (comment) {
        const dc = doc.contents;
        if (afterDoc) {
          doc.comment = doc.comment ? `${doc.comment}
${comment}` : comment;
        } else if (afterEmptyLine || doc.directives.docStart || !dc) {
          doc.commentBefore = comment;
        } else if (isCollection(dc) && !dc.flow && dc.items.length > 0) {
          let it = dc.items[0];
          if (isPair(it))
            it = it.key;
          const cb = it.commentBefore;
          it.commentBefore = cb ? `${comment}
${cb}` : comment;
        } else {
          const cb = dc.commentBefore;
          dc.commentBefore = cb ? `${comment}
${cb}` : comment;
        }
      }
      if (afterDoc) {
        for (let i = 0; i < this.errors.length; ++i)
          doc.errors.push(this.errors[i]);
        for (let i = 0; i < this.warnings.length; ++i)
          doc.warnings.push(this.warnings[i]);
      } else {
        doc.errors = this.errors;
        doc.warnings = this.warnings;
      }
      this.prelude = [];
      this.errors = [];
      this.warnings = [];
    }
    /**
     * Current stream status information.
     *
     * Mostly useful at the end of input for an empty stream.
     */
    streamInfo() {
      return {
        comment: parsePrelude(this.prelude).comment,
        directives: this.directives,
        errors: this.errors,
        warnings: this.warnings
      };
    }
    /**
     * Compose tokens into documents.
     *
     * @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
     * @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
     */
    *compose(tokens, forceDoc = false, endOffset = -1) {
      for (const token of tokens)
        yield* this.next(token);
      yield* this.end(forceDoc, endOffset);
    }
    /** Advance the composer by one CST token. */
    *next(token) {
      switch (token.type) {
        case "directive":
          this.directives.add(token.source, (offset, message, warning) => {
            const pos = getErrorPos(token);
            pos[0] += offset;
            this.onError(pos, "BAD_DIRECTIVE", message, warning);
          });
          this.prelude.push(token.source);
          this.atDirectives = true;
          break;
        case "document": {
          const doc = composeDoc(this.options, this.directives, token, this.onError);
          if (this.atDirectives && !doc.directives.docStart)
            this.onError(token, "MISSING_CHAR", "Missing directives-end/doc-start indicator line");
          this.decorate(doc, false);
          if (this.doc)
            yield this.doc;
          this.doc = doc;
          this.atDirectives = false;
          break;
        }
        case "byte-order-mark":
        case "space":
          break;
        case "comment":
        case "newline":
          this.prelude.push(token.source);
          break;
        case "error": {
          const msg = token.source ? `${token.message}: ${JSON.stringify(token.source)}` : token.message;
          const error = new YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg);
          if (this.atDirectives || !this.doc)
            this.errors.push(error);
          else
            this.doc.errors.push(error);
          break;
        }
        case "doc-end": {
          if (!this.doc) {
            const msg = "Unexpected doc-end without preceding document";
            this.errors.push(new YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg));
            break;
          }
          this.doc.directives.docEnd = true;
          const end = resolveEnd(token.end, token.offset + token.source.length, this.doc.options.strict, this.onError);
          this.decorate(this.doc, true);
          if (end.comment) {
            const dc = this.doc.comment;
            this.doc.comment = dc ? `${dc}
${end.comment}` : end.comment;
          }
          this.doc.range[2] = end.offset;
          break;
        }
        default:
          this.errors.push(new YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", `Unsupported token ${token.type}`));
      }
    }
    /**
     * Call at end of input to yield any remaining document.
     *
     * @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
     * @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
     */
    *end(forceDoc = false, endOffset = -1) {
      if (this.doc) {
        this.decorate(this.doc, true);
        yield this.doc;
        this.doc = null;
      } else if (forceDoc) {
        const opts = Object.assign({ _directives: this.directives }, this.options);
        const doc = new Document(void 0, opts);
        if (this.atDirectives)
          this.onError(endOffset, "MISSING_CHAR", "Missing directives-end indicator line");
        doc.range = [0, endOffset, endOffset];
        this.decorate(doc, false);
        yield doc;
      }
    }
  };

  // node_modules/yaml/browser/dist/parse/cst.js
  var cst_exports = {};
  __export(cst_exports, {
    BOM: () => BOM,
    DOCUMENT: () => DOCUMENT,
    FLOW_END: () => FLOW_END,
    SCALAR: () => SCALAR2,
    createScalarToken: () => createScalarToken,
    isCollection: () => isCollection2,
    isScalar: () => isScalar2,
    prettyToken: () => prettyToken,
    resolveAsScalar: () => resolveAsScalar,
    setScalarValue: () => setScalarValue,
    stringify: () => stringify2,
    tokenType: () => tokenType,
    visit: () => visit2
  });

  // node_modules/yaml/browser/dist/parse/cst-scalar.js
  function resolveAsScalar(token, strict = true, onError) {
    if (token) {
      const _onError = (pos, code, message) => {
        const offset = typeof pos === "number" ? pos : Array.isArray(pos) ? pos[0] : pos.offset;
        if (onError)
          onError(offset, code, message);
        else
          throw new YAMLParseError([offset, offset + 1], code, message);
      };
      switch (token.type) {
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar":
          return resolveFlowScalar(token, strict, _onError);
        case "block-scalar":
          return resolveBlockScalar({ options: { strict } }, token, _onError);
      }
    }
    return null;
  }
  function createScalarToken(value, context) {
    const { implicitKey = false, indent, inFlow = false, offset = -1, type = "PLAIN" } = context;
    const source = stringifyString({ type, value }, {
      implicitKey,
      indent: indent > 0 ? " ".repeat(indent) : "",
      inFlow,
      options: { blockQuote: true, lineWidth: -1 }
    });
    const end = context.end ?? [
      { type: "newline", offset: -1, indent, source: "\n" }
    ];
    switch (source[0]) {
      case "|":
      case ">": {
        const he = source.indexOf("\n");
        const head = source.substring(0, he);
        const body = source.substring(he + 1) + "\n";
        const props = [
          { type: "block-scalar-header", offset, indent, source: head }
        ];
        if (!addEndtoBlockProps(props, end))
          props.push({ type: "newline", offset: -1, indent, source: "\n" });
        return { type: "block-scalar", offset, indent, props, source: body };
      }
      case '"':
        return { type: "double-quoted-scalar", offset, indent, source, end };
      case "'":
        return { type: "single-quoted-scalar", offset, indent, source, end };
      default:
        return { type: "scalar", offset, indent, source, end };
    }
  }
  function setScalarValue(token, value, context = {}) {
    let { afterKey = false, implicitKey = false, inFlow = false, type } = context;
    let indent = "indent" in token ? token.indent : null;
    if (afterKey && typeof indent === "number")
      indent += 2;
    if (!type)
      switch (token.type) {
        case "single-quoted-scalar":
          type = "QUOTE_SINGLE";
          break;
        case "double-quoted-scalar":
          type = "QUOTE_DOUBLE";
          break;
        case "block-scalar": {
          const header = token.props[0];
          if (header.type !== "block-scalar-header")
            throw new Error("Invalid block scalar header");
          type = header.source[0] === ">" ? "BLOCK_FOLDED" : "BLOCK_LITERAL";
          break;
        }
        default:
          type = "PLAIN";
      }
    const source = stringifyString({ type, value }, {
      implicitKey: implicitKey || indent === null,
      indent: indent !== null && indent > 0 ? " ".repeat(indent) : "",
      inFlow,
      options: { blockQuote: true, lineWidth: -1 }
    });
    switch (source[0]) {
      case "|":
      case ">":
        setBlockScalarValue(token, source);
        break;
      case '"':
        setFlowScalarValue(token, source, "double-quoted-scalar");
        break;
      case "'":
        setFlowScalarValue(token, source, "single-quoted-scalar");
        break;
      default:
        setFlowScalarValue(token, source, "scalar");
    }
  }
  function setBlockScalarValue(token, source) {
    const he = source.indexOf("\n");
    const head = source.substring(0, he);
    const body = source.substring(he + 1) + "\n";
    if (token.type === "block-scalar") {
      const header = token.props[0];
      if (header.type !== "block-scalar-header")
        throw new Error("Invalid block scalar header");
      header.source = head;
      token.source = body;
    } else {
      const { offset } = token;
      const indent = "indent" in token ? token.indent : -1;
      const props = [
        { type: "block-scalar-header", offset, indent, source: head }
      ];
      if (!addEndtoBlockProps(props, "end" in token ? token.end : void 0))
        props.push({ type: "newline", offset: -1, indent, source: "\n" });
      for (const key of Object.keys(token))
        if (key !== "type" && key !== "offset")
          delete token[key];
      Object.assign(token, { type: "block-scalar", indent, props, source: body });
    }
  }
  function addEndtoBlockProps(props, end) {
    if (end)
      for (const st of end)
        switch (st.type) {
          case "space":
          case "comment":
            props.push(st);
            break;
          case "newline":
            props.push(st);
            return true;
        }
    return false;
  }
  function setFlowScalarValue(token, source, type) {
    switch (token.type) {
      case "scalar":
      case "double-quoted-scalar":
      case "single-quoted-scalar":
        token.type = type;
        token.source = source;
        break;
      case "block-scalar": {
        const end = token.props.slice(1);
        let oa = source.length;
        if (token.props[0].type === "block-scalar-header")
          oa -= token.props[0].source.length;
        for (const tok of end)
          tok.offset += oa;
        delete token.props;
        Object.assign(token, { type, source, end });
        break;
      }
      case "block-map":
      case "block-seq": {
        const offset = token.offset + source.length;
        const nl = { type: "newline", offset, indent: token.indent, source: "\n" };
        delete token.items;
        Object.assign(token, { type, source, end: [nl] });
        break;
      }
      default: {
        const indent = "indent" in token ? token.indent : -1;
        const end = "end" in token && Array.isArray(token.end) ? token.end.filter((st) => st.type === "space" || st.type === "comment" || st.type === "newline") : [];
        for (const key of Object.keys(token))
          if (key !== "type" && key !== "offset")
            delete token[key];
        Object.assign(token, { type, indent, source, end });
      }
    }
  }

  // node_modules/yaml/browser/dist/parse/cst-stringify.js
  var stringify2 = (cst) => "type" in cst ? stringifyToken(cst) : stringifyItem(cst);
  function stringifyToken(token) {
    switch (token.type) {
      case "block-scalar": {
        let res = "";
        for (const tok of token.props)
          res += stringifyToken(tok);
        return res + token.source;
      }
      case "block-map":
      case "block-seq": {
        let res = "";
        for (const item of token.items)
          res += stringifyItem(item);
        return res;
      }
      case "flow-collection": {
        let res = token.start.source;
        for (const item of token.items)
          res += stringifyItem(item);
        for (const st of token.end)
          res += st.source;
        return res;
      }
      case "document": {
        let res = stringifyItem(token);
        if (token.end)
          for (const st of token.end)
            res += st.source;
        return res;
      }
      default: {
        let res = token.source;
        if ("end" in token && token.end)
          for (const st of token.end)
            res += st.source;
        return res;
      }
    }
  }
  function stringifyItem({ start, key, sep, value }) {
    let res = "";
    for (const st of start)
      res += st.source;
    if (key)
      res += stringifyToken(key);
    if (sep)
      for (const st of sep)
        res += st.source;
    if (value)
      res += stringifyToken(value);
    return res;
  }

  // node_modules/yaml/browser/dist/parse/cst-visit.js
  var BREAK2 = /* @__PURE__ */ Symbol("break visit");
  var SKIP2 = /* @__PURE__ */ Symbol("skip children");
  var REMOVE2 = /* @__PURE__ */ Symbol("remove item");
  function visit2(cst, visitor) {
    if ("type" in cst && cst.type === "document")
      cst = { start: cst.start, value: cst.value };
    _visit(Object.freeze([]), cst, visitor);
  }
  visit2.BREAK = BREAK2;
  visit2.SKIP = SKIP2;
  visit2.REMOVE = REMOVE2;
  visit2.itemAtPath = (cst, path) => {
    let item = cst;
    for (const [field, index] of path) {
      const tok = item?.[field];
      if (tok && "items" in tok) {
        item = tok.items[index];
      } else
        return void 0;
    }
    return item;
  };
  visit2.parentCollection = (cst, path) => {
    const parent = visit2.itemAtPath(cst, path.slice(0, -1));
    const field = path[path.length - 1][0];
    const coll = parent?.[field];
    if (coll && "items" in coll)
      return coll;
    throw new Error("Parent collection not found");
  };
  function _visit(path, item, visitor) {
    let ctrl = visitor(item, path);
    if (typeof ctrl === "symbol")
      return ctrl;
    for (const field of ["key", "value"]) {
      const token = item[field];
      if (token && "items" in token) {
        for (let i = 0; i < token.items.length; ++i) {
          const ci = _visit(Object.freeze(path.concat([[field, i]])), token.items[i], visitor);
          if (typeof ci === "number")
            i = ci - 1;
          else if (ci === BREAK2)
            return BREAK2;
          else if (ci === REMOVE2) {
            token.items.splice(i, 1);
            i -= 1;
          }
        }
        if (typeof ctrl === "function" && field === "key")
          ctrl = ctrl(item, path);
      }
    }
    return typeof ctrl === "function" ? ctrl(item, path) : ctrl;
  }

  // node_modules/yaml/browser/dist/parse/cst.js
  var BOM = "\uFEFF";
  var DOCUMENT = "";
  var FLOW_END = "";
  var SCALAR2 = "";
  var isCollection2 = (token) => !!token && "items" in token;
  var isScalar2 = (token) => !!token && (token.type === "scalar" || token.type === "single-quoted-scalar" || token.type === "double-quoted-scalar" || token.type === "block-scalar");
  function prettyToken(token) {
    switch (token) {
      case BOM:
        return "<BOM>";
      case DOCUMENT:
        return "<DOC>";
      case FLOW_END:
        return "<FLOW_END>";
      case SCALAR2:
        return "<SCALAR>";
      default:
        return JSON.stringify(token);
    }
  }
  function tokenType(source) {
    switch (source) {
      case BOM:
        return "byte-order-mark";
      case DOCUMENT:
        return "doc-mode";
      case FLOW_END:
        return "flow-error-end";
      case SCALAR2:
        return "scalar";
      case "---":
        return "doc-start";
      case "...":
        return "doc-end";
      case "":
      case "\n":
      case "\r\n":
        return "newline";
      case "-":
        return "seq-item-ind";
      case "?":
        return "explicit-key-ind";
      case ":":
        return "map-value-ind";
      case "{":
        return "flow-map-start";
      case "}":
        return "flow-map-end";
      case "[":
        return "flow-seq-start";
      case "]":
        return "flow-seq-end";
      case ",":
        return "comma";
    }
    switch (source[0]) {
      case " ":
      case "	":
        return "space";
      case "#":
        return "comment";
      case "%":
        return "directive-line";
      case "*":
        return "alias";
      case "&":
        return "anchor";
      case "!":
        return "tag";
      case "'":
        return "single-quoted-scalar";
      case '"':
        return "double-quoted-scalar";
      case "|":
      case ">":
        return "block-scalar-header";
    }
    return null;
  }

  // node_modules/yaml/browser/dist/parse/lexer.js
  function isEmpty(ch) {
    switch (ch) {
      case void 0:
      case " ":
      case "\n":
      case "\r":
      case "	":
        return true;
      default:
        return false;
    }
  }
  var hexDigits = new Set("0123456789ABCDEFabcdef");
  var tagChars = new Set("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-#;/?:@&=+$_.!~*'()");
  var flowIndicatorChars = new Set(",[]{}");
  var invalidAnchorChars = new Set(" ,[]{}\n\r	");
  var isNotAnchorChar = (ch) => !ch || invalidAnchorChars.has(ch);
  var Lexer = class {
    constructor() {
      this.atEnd = false;
      this.blockScalarIndent = -1;
      this.blockScalarKeep = false;
      this.buffer = "";
      this.flowKey = false;
      this.flowLevel = 0;
      this.indentNext = 0;
      this.indentValue = 0;
      this.lineEndPos = null;
      this.next = null;
      this.pos = 0;
    }
    /**
     * Generate YAML tokens from the `source` string. If `incomplete`,
     * a part of the last line may be left as a buffer for the next call.
     *
     * @returns A generator of lexical tokens
     */
    *lex(source, incomplete = false) {
      if (source) {
        if (typeof source !== "string")
          throw TypeError("source is not a string");
        this.buffer = this.buffer ? this.buffer + source : source;
        this.lineEndPos = null;
      }
      this.atEnd = !incomplete;
      let next = this.next ?? "stream";
      while (next && (incomplete || this.hasChars(1)))
        next = yield* this.parseNext(next);
    }
    atLineEnd() {
      let i = this.pos;
      let ch = this.buffer[i];
      while (ch === " " || ch === "	")
        ch = this.buffer[++i];
      if (!ch || ch === "#" || ch === "\n")
        return true;
      if (ch === "\r")
        return this.buffer[i + 1] === "\n";
      return false;
    }
    charAt(n) {
      return this.buffer[this.pos + n];
    }
    continueScalar(offset) {
      let ch = this.buffer[offset];
      if (this.indentNext > 0) {
        let indent = 0;
        while (ch === " ")
          ch = this.buffer[++indent + offset];
        if (ch === "\r") {
          const next = this.buffer[indent + offset + 1];
          if (next === "\n" || !next && !this.atEnd)
            return offset + indent + 1;
        }
        return ch === "\n" || indent >= this.indentNext || !ch && !this.atEnd ? offset + indent : -1;
      }
      if (ch === "-" || ch === ".") {
        const dt = this.buffer.substr(offset, 3);
        if ((dt === "---" || dt === "...") && isEmpty(this.buffer[offset + 3]))
          return -1;
      }
      return offset;
    }
    getLine() {
      let end = this.lineEndPos;
      if (typeof end !== "number" || end !== -1 && end < this.pos) {
        end = this.buffer.indexOf("\n", this.pos);
        this.lineEndPos = end;
      }
      if (end === -1)
        return this.atEnd ? this.buffer.substring(this.pos) : null;
      if (this.buffer[end - 1] === "\r")
        end -= 1;
      return this.buffer.substring(this.pos, end);
    }
    hasChars(n) {
      return this.pos + n <= this.buffer.length;
    }
    setNext(state) {
      this.buffer = this.buffer.substring(this.pos);
      this.pos = 0;
      this.lineEndPos = null;
      this.next = state;
      return null;
    }
    peek(n) {
      return this.buffer.substr(this.pos, n);
    }
    *parseNext(next) {
      switch (next) {
        case "stream":
          return yield* this.parseStream();
        case "line-start":
          return yield* this.parseLineStart();
        case "block-start":
          return yield* this.parseBlockStart();
        case "doc":
          return yield* this.parseDocument();
        case "flow":
          return yield* this.parseFlowCollection();
        case "quoted-scalar":
          return yield* this.parseQuotedScalar();
        case "block-scalar":
          return yield* this.parseBlockScalar();
        case "plain-scalar":
          return yield* this.parsePlainScalar();
      }
    }
    *parseStream() {
      let line = this.getLine();
      if (line === null)
        return this.setNext("stream");
      if (line[0] === BOM) {
        yield* this.pushCount(1);
        line = line.substring(1);
      }
      if (line[0] === "%") {
        let dirEnd = line.length;
        let cs = line.indexOf("#");
        while (cs !== -1) {
          const ch = line[cs - 1];
          if (ch === " " || ch === "	") {
            dirEnd = cs - 1;
            break;
          } else {
            cs = line.indexOf("#", cs + 1);
          }
        }
        while (true) {
          const ch = line[dirEnd - 1];
          if (ch === " " || ch === "	")
            dirEnd -= 1;
          else
            break;
        }
        const n = (yield* this.pushCount(dirEnd)) + (yield* this.pushSpaces(true));
        yield* this.pushCount(line.length - n);
        this.pushNewline();
        return "stream";
      }
      if (this.atLineEnd()) {
        const sp = yield* this.pushSpaces(true);
        yield* this.pushCount(line.length - sp);
        yield* this.pushNewline();
        return "stream";
      }
      yield DOCUMENT;
      return yield* this.parseLineStart();
    }
    *parseLineStart() {
      const ch = this.charAt(0);
      if (!ch && !this.atEnd)
        return this.setNext("line-start");
      if (ch === "-" || ch === ".") {
        if (!this.atEnd && !this.hasChars(4))
          return this.setNext("line-start");
        const s = this.peek(3);
        if ((s === "---" || s === "...") && isEmpty(this.charAt(3))) {
          yield* this.pushCount(3);
          this.indentValue = 0;
          this.indentNext = 0;
          return s === "---" ? "doc" : "stream";
        }
      }
      this.indentValue = yield* this.pushSpaces(false);
      if (this.indentNext > this.indentValue && !isEmpty(this.charAt(1)))
        this.indentNext = this.indentValue;
      return yield* this.parseBlockStart();
    }
    *parseBlockStart() {
      const [ch0, ch1] = this.peek(2);
      if (!ch1 && !this.atEnd)
        return this.setNext("block-start");
      if ((ch0 === "-" || ch0 === "?" || ch0 === ":") && isEmpty(ch1)) {
        const n = (yield* this.pushCount(1)) + (yield* this.pushSpaces(true));
        this.indentNext = this.indentValue + 1;
        this.indentValue += n;
        return "block-start";
      }
      return "doc";
    }
    *parseDocument() {
      yield* this.pushSpaces(true);
      const line = this.getLine();
      if (line === null)
        return this.setNext("doc");
      let n = yield* this.pushIndicators();
      switch (line[n]) {
        case "#":
          yield* this.pushCount(line.length - n);
        // fallthrough
        case void 0:
          yield* this.pushNewline();
          return yield* this.parseLineStart();
        case "{":
        case "[":
          yield* this.pushCount(1);
          this.flowKey = false;
          this.flowLevel = 1;
          return "flow";
        case "}":
        case "]":
          yield* this.pushCount(1);
          return "doc";
        case "*":
          yield* this.pushUntil(isNotAnchorChar);
          return "doc";
        case '"':
        case "'":
          return yield* this.parseQuotedScalar();
        case "|":
        case ">":
          n += yield* this.parseBlockScalarHeader();
          n += yield* this.pushSpaces(true);
          yield* this.pushCount(line.length - n);
          yield* this.pushNewline();
          return yield* this.parseBlockScalar();
        default:
          return yield* this.parsePlainScalar();
      }
    }
    *parseFlowCollection() {
      let nl, sp;
      let indent = -1;
      do {
        nl = yield* this.pushNewline();
        if (nl > 0) {
          sp = yield* this.pushSpaces(false);
          this.indentValue = indent = sp;
        } else {
          sp = 0;
        }
        sp += yield* this.pushSpaces(true);
      } while (nl + sp > 0);
      const line = this.getLine();
      if (line === null)
        return this.setNext("flow");
      if (indent !== -1 && indent < this.indentNext && line[0] !== "#" || indent === 0 && (line.startsWith("---") || line.startsWith("...")) && isEmpty(line[3])) {
        const atFlowEndMarker = indent === this.indentNext - 1 && this.flowLevel === 1 && (line[0] === "]" || line[0] === "}");
        if (!atFlowEndMarker) {
          this.flowLevel = 0;
          yield FLOW_END;
          return yield* this.parseLineStart();
        }
      }
      let n = 0;
      while (line[n] === ",") {
        n += yield* this.pushCount(1);
        n += yield* this.pushSpaces(true);
        this.flowKey = false;
      }
      n += yield* this.pushIndicators();
      switch (line[n]) {
        case void 0:
          return "flow";
        case "#":
          yield* this.pushCount(line.length - n);
          return "flow";
        case "{":
        case "[":
          yield* this.pushCount(1);
          this.flowKey = false;
          this.flowLevel += 1;
          return "flow";
        case "}":
        case "]":
          yield* this.pushCount(1);
          this.flowKey = true;
          this.flowLevel -= 1;
          return this.flowLevel ? "flow" : "doc";
        case "*":
          yield* this.pushUntil(isNotAnchorChar);
          return "flow";
        case '"':
        case "'":
          this.flowKey = true;
          return yield* this.parseQuotedScalar();
        case ":": {
          const next = this.charAt(1);
          if (this.flowKey || isEmpty(next) || next === ",") {
            this.flowKey = false;
            yield* this.pushCount(1);
            yield* this.pushSpaces(true);
            return "flow";
          }
        }
        // fallthrough
        default:
          this.flowKey = false;
          return yield* this.parsePlainScalar();
      }
    }
    *parseQuotedScalar() {
      const quote = this.charAt(0);
      let end = this.buffer.indexOf(quote, this.pos + 1);
      if (quote === "'") {
        while (end !== -1 && this.buffer[end + 1] === "'")
          end = this.buffer.indexOf("'", end + 2);
      } else {
        while (end !== -1) {
          let n = 0;
          while (this.buffer[end - 1 - n] === "\\")
            n += 1;
          if (n % 2 === 0)
            break;
          end = this.buffer.indexOf('"', end + 1);
        }
      }
      const qb = this.buffer.substring(0, end);
      let nl = qb.indexOf("\n", this.pos);
      if (nl !== -1) {
        while (nl !== -1) {
          const cs = this.continueScalar(nl + 1);
          if (cs === -1)
            break;
          nl = qb.indexOf("\n", cs);
        }
        if (nl !== -1) {
          end = nl - (qb[nl - 1] === "\r" ? 2 : 1);
        }
      }
      if (end === -1) {
        if (!this.atEnd)
          return this.setNext("quoted-scalar");
        end = this.buffer.length;
      }
      yield* this.pushToIndex(end + 1, false);
      return this.flowLevel ? "flow" : "doc";
    }
    *parseBlockScalarHeader() {
      this.blockScalarIndent = -1;
      this.blockScalarKeep = false;
      let i = this.pos;
      while (true) {
        const ch = this.buffer[++i];
        if (ch === "+")
          this.blockScalarKeep = true;
        else if (ch > "0" && ch <= "9")
          this.blockScalarIndent = Number(ch) - 1;
        else if (ch !== "-")
          break;
      }
      return yield* this.pushUntil((ch) => isEmpty(ch) || ch === "#");
    }
    *parseBlockScalar() {
      let nl = this.pos - 1;
      let indent = 0;
      let ch;
      loop: for (let i2 = this.pos; ch = this.buffer[i2]; ++i2) {
        switch (ch) {
          case " ":
            indent += 1;
            break;
          case "\n":
            nl = i2;
            indent = 0;
            break;
          case "\r": {
            const next = this.buffer[i2 + 1];
            if (!next && !this.atEnd)
              return this.setNext("block-scalar");
            if (next === "\n")
              break;
          }
          // fallthrough
          default:
            break loop;
        }
      }
      if (!ch && !this.atEnd)
        return this.setNext("block-scalar");
      if (indent >= this.indentNext) {
        if (this.blockScalarIndent === -1)
          this.indentNext = indent;
        else {
          this.indentNext = this.blockScalarIndent + (this.indentNext === 0 ? 1 : this.indentNext);
        }
        do {
          const cs = this.continueScalar(nl + 1);
          if (cs === -1)
            break;
          nl = this.buffer.indexOf("\n", cs);
        } while (nl !== -1);
        if (nl === -1) {
          if (!this.atEnd)
            return this.setNext("block-scalar");
          nl = this.buffer.length;
        }
      }
      let i = nl + 1;
      ch = this.buffer[i];
      while (ch === " ")
        ch = this.buffer[++i];
      if (ch === "	") {
        while (ch === "	" || ch === " " || ch === "\r" || ch === "\n")
          ch = this.buffer[++i];
        nl = i - 1;
      } else if (!this.blockScalarKeep) {
        do {
          let i2 = nl - 1;
          let ch2 = this.buffer[i2];
          if (ch2 === "\r")
            ch2 = this.buffer[--i2];
          const lastChar = i2;
          while (ch2 === " ")
            ch2 = this.buffer[--i2];
          if (ch2 === "\n" && i2 >= this.pos && i2 + 1 + indent > lastChar)
            nl = i2;
          else
            break;
        } while (true);
      }
      yield SCALAR2;
      yield* this.pushToIndex(nl + 1, true);
      return yield* this.parseLineStart();
    }
    *parsePlainScalar() {
      const inFlow = this.flowLevel > 0;
      let end = this.pos - 1;
      let i = this.pos - 1;
      let ch;
      while (ch = this.buffer[++i]) {
        if (ch === ":") {
          const next = this.buffer[i + 1];
          if (isEmpty(next) || inFlow && flowIndicatorChars.has(next))
            break;
          end = i;
        } else if (isEmpty(ch)) {
          let next = this.buffer[i + 1];
          if (ch === "\r") {
            if (next === "\n") {
              i += 1;
              ch = "\n";
              next = this.buffer[i + 1];
            } else
              end = i;
          }
          if (next === "#" || inFlow && flowIndicatorChars.has(next))
            break;
          if (ch === "\n") {
            const cs = this.continueScalar(i + 1);
            if (cs === -1)
              break;
            i = Math.max(i, cs - 2);
          }
        } else {
          if (inFlow && flowIndicatorChars.has(ch))
            break;
          end = i;
        }
      }
      if (!ch && !this.atEnd)
        return this.setNext("plain-scalar");
      yield SCALAR2;
      yield* this.pushToIndex(end + 1, true);
      return inFlow ? "flow" : "doc";
    }
    *pushCount(n) {
      if (n > 0) {
        yield this.buffer.substr(this.pos, n);
        this.pos += n;
        return n;
      }
      return 0;
    }
    *pushToIndex(i, allowEmpty) {
      const s = this.buffer.slice(this.pos, i);
      if (s) {
        yield s;
        this.pos += s.length;
        return s.length;
      } else if (allowEmpty)
        yield "";
      return 0;
    }
    *pushIndicators() {
      let n = 0;
      loop: while (true) {
        switch (this.charAt(0)) {
          case "!":
            n += yield* this.pushTag();
            n += yield* this.pushSpaces(true);
            continue loop;
          case "&":
            n += yield* this.pushUntil(isNotAnchorChar);
            n += yield* this.pushSpaces(true);
            continue loop;
          case "-":
          // this is an error
          case "?":
          // this is an error outside flow collections
          case ":": {
            const inFlow = this.flowLevel > 0;
            const ch1 = this.charAt(1);
            if (isEmpty(ch1) || inFlow && flowIndicatorChars.has(ch1)) {
              if (!inFlow)
                this.indentNext = this.indentValue + 1;
              else if (this.flowKey)
                this.flowKey = false;
              n += yield* this.pushCount(1);
              n += yield* this.pushSpaces(true);
              continue loop;
            }
          }
        }
        break loop;
      }
      return n;
    }
    *pushTag() {
      if (this.charAt(1) === "<") {
        let i = this.pos + 2;
        let ch = this.buffer[i];
        while (!isEmpty(ch) && ch !== ">")
          ch = this.buffer[++i];
        return yield* this.pushToIndex(ch === ">" ? i + 1 : i, false);
      } else {
        let i = this.pos + 1;
        let ch = this.buffer[i];
        while (ch) {
          if (tagChars.has(ch))
            ch = this.buffer[++i];
          else if (ch === "%" && hexDigits.has(this.buffer[i + 1]) && hexDigits.has(this.buffer[i + 2])) {
            ch = this.buffer[i += 3];
          } else
            break;
        }
        return yield* this.pushToIndex(i, false);
      }
    }
    *pushNewline() {
      const ch = this.buffer[this.pos];
      if (ch === "\n")
        return yield* this.pushCount(1);
      else if (ch === "\r" && this.charAt(1) === "\n")
        return yield* this.pushCount(2);
      else
        return 0;
    }
    *pushSpaces(allowTabs) {
      let i = this.pos - 1;
      let ch;
      do {
        ch = this.buffer[++i];
      } while (ch === " " || allowTabs && ch === "	");
      const n = i - this.pos;
      if (n > 0) {
        yield this.buffer.substr(this.pos, n);
        this.pos = i;
      }
      return n;
    }
    *pushUntil(test) {
      let i = this.pos;
      let ch = this.buffer[i];
      while (!test(ch))
        ch = this.buffer[++i];
      return yield* this.pushToIndex(i, false);
    }
  };

  // node_modules/yaml/browser/dist/parse/line-counter.js
  var LineCounter = class {
    constructor() {
      this.lineStarts = [];
      this.addNewLine = (offset) => this.lineStarts.push(offset);
      this.linePos = (offset) => {
        let low = 0;
        let high = this.lineStarts.length;
        while (low < high) {
          const mid = low + high >> 1;
          if (this.lineStarts[mid] < offset)
            low = mid + 1;
          else
            high = mid;
        }
        if (this.lineStarts[low] === offset)
          return { line: low + 1, col: 1 };
        if (low === 0)
          return { line: 0, col: offset };
        const start = this.lineStarts[low - 1];
        return { line: low, col: offset - start + 1 };
      };
    }
  };

  // node_modules/yaml/browser/dist/parse/parser.js
  function includesToken(list, type) {
    for (let i = 0; i < list.length; ++i)
      if (list[i].type === type)
        return true;
    return false;
  }
  function findNonEmptyIndex(list) {
    for (let i = 0; i < list.length; ++i) {
      switch (list[i].type) {
        case "space":
        case "comment":
        case "newline":
          break;
        default:
          return i;
      }
    }
    return -1;
  }
  function isFlowToken(token) {
    switch (token?.type) {
      case "alias":
      case "scalar":
      case "single-quoted-scalar":
      case "double-quoted-scalar":
      case "flow-collection":
        return true;
      default:
        return false;
    }
  }
  function getPrevProps(parent) {
    switch (parent.type) {
      case "document":
        return parent.start;
      case "block-map": {
        const it = parent.items[parent.items.length - 1];
        return it.sep ?? it.start;
      }
      case "block-seq":
        return parent.items[parent.items.length - 1].start;
      /* istanbul ignore next should not happen */
      default:
        return [];
    }
  }
  function getFirstKeyStartProps(prev) {
    if (prev.length === 0)
      return [];
    let i = prev.length;
    loop: while (--i >= 0) {
      switch (prev[i].type) {
        case "doc-start":
        case "explicit-key-ind":
        case "map-value-ind":
        case "seq-item-ind":
        case "newline":
          break loop;
      }
    }
    while (prev[++i]?.type === "space") {
    }
    return prev.splice(i, prev.length);
  }
  function arrayPushArray(target, source) {
    if (source.length < 1e5)
      Array.prototype.push.apply(target, source);
    else
      for (let i = 0; i < source.length; ++i)
        target.push(source[i]);
  }
  function fixFlowSeqItems(fc) {
    if (fc.start.type === "flow-seq-start") {
      for (const it of fc.items) {
        if (it.sep && !it.value && !includesToken(it.start, "explicit-key-ind") && !includesToken(it.sep, "map-value-ind")) {
          if (it.key)
            it.value = it.key;
          delete it.key;
          if (isFlowToken(it.value)) {
            if (it.value.end)
              arrayPushArray(it.value.end, it.sep);
            else
              it.value.end = it.sep;
          } else
            arrayPushArray(it.start, it.sep);
          delete it.sep;
        }
      }
    }
  }
  var Parser = class {
    /**
     * @param onNewLine - If defined, called separately with the start position of
     *   each new line (in `parse()`, including the start of input).
     */
    constructor(onNewLine) {
      this.atNewLine = true;
      this.atScalar = false;
      this.indent = 0;
      this.offset = 0;
      this.onKeyLine = false;
      this.stack = [];
      this.source = "";
      this.type = "";
      this.lexer = new Lexer();
      this.onNewLine = onNewLine;
    }
    /**
     * Parse `source` as a YAML stream.
     * If `incomplete`, a part of the last line may be left as a buffer for the next call.
     *
     * Errors are not thrown, but yielded as `{ type: 'error', message }` tokens.
     *
     * @returns A generator of tokens representing each directive, document, and other structure.
     */
    *parse(source, incomplete = false) {
      if (this.onNewLine && this.offset === 0)
        this.onNewLine(0);
      for (const lexeme of this.lexer.lex(source, incomplete))
        yield* this.next(lexeme);
      if (!incomplete)
        yield* this.end();
    }
    /**
     * Advance the parser by the `source` of one lexical token.
     */
    *next(source) {
      this.source = source;
      if (this.atScalar) {
        this.atScalar = false;
        yield* this.step();
        this.offset += source.length;
        return;
      }
      const type = tokenType(source);
      if (!type) {
        const message = `Not a YAML token: ${source}`;
        yield* this.pop({ type: "error", offset: this.offset, message, source });
        this.offset += source.length;
      } else if (type === "scalar") {
        this.atNewLine = false;
        this.atScalar = true;
        this.type = "scalar";
      } else {
        this.type = type;
        yield* this.step();
        switch (type) {
          case "newline":
            this.atNewLine = true;
            this.indent = 0;
            if (this.onNewLine)
              this.onNewLine(this.offset + source.length);
            break;
          case "space":
            if (this.atNewLine && source[0] === " ")
              this.indent += source.length;
            break;
          case "explicit-key-ind":
          case "map-value-ind":
          case "seq-item-ind":
            if (this.atNewLine)
              this.indent += source.length;
            break;
          case "doc-mode":
          case "flow-error-end":
            return;
          default:
            this.atNewLine = false;
        }
        this.offset += source.length;
      }
    }
    /** Call at end of input to push out any remaining constructions */
    *end() {
      while (this.stack.length > 0)
        yield* this.pop();
    }
    get sourceToken() {
      const st = {
        type: this.type,
        offset: this.offset,
        indent: this.indent,
        source: this.source
      };
      return st;
    }
    *step() {
      const top = this.peek(1);
      if (this.type === "doc-end" && top?.type !== "doc-end") {
        while (this.stack.length > 0)
          yield* this.pop();
        this.stack.push({
          type: "doc-end",
          offset: this.offset,
          source: this.source
        });
        return;
      }
      if (!top)
        return yield* this.stream();
      switch (top.type) {
        case "document":
          return yield* this.document(top);
        case "alias":
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar":
          return yield* this.scalar(top);
        case "block-scalar":
          return yield* this.blockScalar(top);
        case "block-map":
          return yield* this.blockMap(top);
        case "block-seq":
          return yield* this.blockSequence(top);
        case "flow-collection":
          return yield* this.flowCollection(top);
        case "doc-end":
          return yield* this.documentEnd(top);
      }
      yield* this.pop();
    }
    peek(n) {
      return this.stack[this.stack.length - n];
    }
    *pop(error) {
      const token = error ?? this.stack.pop();
      if (!token) {
        const message = "Tried to pop an empty stack";
        yield { type: "error", offset: this.offset, source: "", message };
      } else if (this.stack.length === 0) {
        yield token;
      } else {
        const top = this.peek(1);
        if (token.type === "block-scalar") {
          token.indent = "indent" in top ? top.indent : 0;
        } else if (token.type === "flow-collection" && top.type === "document") {
          token.indent = 0;
        }
        if (token.type === "flow-collection")
          fixFlowSeqItems(token);
        switch (top.type) {
          case "document":
            top.value = token;
            break;
          case "block-scalar":
            top.props.push(token);
            break;
          case "block-map": {
            const it = top.items[top.items.length - 1];
            if (it.value) {
              top.items.push({ start: [], key: token, sep: [] });
              this.onKeyLine = true;
              return;
            } else if (it.sep) {
              it.value = token;
            } else {
              Object.assign(it, { key: token, sep: [] });
              this.onKeyLine = !it.explicitKey;
              return;
            }
            break;
          }
          case "block-seq": {
            const it = top.items[top.items.length - 1];
            if (it.value)
              top.items.push({ start: [], value: token });
            else
              it.value = token;
            break;
          }
          case "flow-collection": {
            const it = top.items[top.items.length - 1];
            if (!it || it.value)
              top.items.push({ start: [], key: token, sep: [] });
            else if (it.sep)
              it.value = token;
            else
              Object.assign(it, { key: token, sep: [] });
            return;
          }
          /* istanbul ignore next should not happen */
          default:
            yield* this.pop();
            yield* this.pop(token);
        }
        if ((top.type === "document" || top.type === "block-map" || top.type === "block-seq") && (token.type === "block-map" || token.type === "block-seq")) {
          const last = token.items[token.items.length - 1];
          if (last && !last.sep && !last.value && last.start.length > 0 && findNonEmptyIndex(last.start) === -1 && (token.indent === 0 || last.start.every((st) => st.type !== "comment" || st.indent < token.indent))) {
            if (top.type === "document")
              top.end = last.start;
            else
              top.items.push({ start: last.start });
            token.items.splice(-1, 1);
          }
        }
      }
    }
    *stream() {
      switch (this.type) {
        case "directive-line":
          yield { type: "directive", offset: this.offset, source: this.source };
          return;
        case "byte-order-mark":
        case "space":
        case "comment":
        case "newline":
          yield this.sourceToken;
          return;
        case "doc-mode":
        case "doc-start": {
          const doc = {
            type: "document",
            offset: this.offset,
            start: []
          };
          if (this.type === "doc-start")
            doc.start.push(this.sourceToken);
          this.stack.push(doc);
          return;
        }
      }
      yield {
        type: "error",
        offset: this.offset,
        message: `Unexpected ${this.type} token in YAML stream`,
        source: this.source
      };
    }
    *document(doc) {
      if (doc.value)
        return yield* this.lineEnd(doc);
      switch (this.type) {
        case "doc-start": {
          if (findNonEmptyIndex(doc.start) !== -1) {
            yield* this.pop();
            yield* this.step();
          } else
            doc.start.push(this.sourceToken);
          return;
        }
        case "anchor":
        case "tag":
        case "space":
        case "comment":
        case "newline":
          doc.start.push(this.sourceToken);
          return;
      }
      const bv = this.startBlockValue(doc);
      if (bv)
        this.stack.push(bv);
      else {
        yield {
          type: "error",
          offset: this.offset,
          message: `Unexpected ${this.type} token in YAML document`,
          source: this.source
        };
      }
    }
    *scalar(scalar) {
      if (this.type === "map-value-ind") {
        const prev = getPrevProps(this.peek(2));
        const start = getFirstKeyStartProps(prev);
        let sep;
        if (scalar.end) {
          sep = scalar.end;
          sep.push(this.sourceToken);
          delete scalar.end;
        } else
          sep = [this.sourceToken];
        const map2 = {
          type: "block-map",
          offset: scalar.offset,
          indent: scalar.indent,
          items: [{ start, key: scalar, sep }]
        };
        this.onKeyLine = true;
        this.stack[this.stack.length - 1] = map2;
      } else
        yield* this.lineEnd(scalar);
    }
    *blockScalar(scalar) {
      switch (this.type) {
        case "space":
        case "comment":
        case "newline":
          scalar.props.push(this.sourceToken);
          return;
        case "scalar":
          scalar.source = this.source;
          this.atNewLine = true;
          this.indent = 0;
          if (this.onNewLine) {
            let nl = this.source.indexOf("\n") + 1;
            while (nl !== 0) {
              this.onNewLine(this.offset + nl);
              nl = this.source.indexOf("\n", nl) + 1;
            }
          }
          yield* this.pop();
          break;
        /* istanbul ignore next should not happen */
        default:
          yield* this.pop();
          yield* this.step();
      }
    }
    *blockMap(map2) {
      const it = map2.items[map2.items.length - 1];
      switch (this.type) {
        case "newline":
          this.onKeyLine = false;
          if (it.value) {
            const end = "end" in it.value ? it.value.end : void 0;
            const last = Array.isArray(end) ? end[end.length - 1] : void 0;
            if (last?.type === "comment")
              end?.push(this.sourceToken);
            else
              map2.items.push({ start: [this.sourceToken] });
          } else if (it.sep) {
            it.sep.push(this.sourceToken);
          } else {
            it.start.push(this.sourceToken);
          }
          return;
        case "space":
        case "comment":
          if (it.value) {
            map2.items.push({ start: [this.sourceToken] });
          } else if (it.sep) {
            it.sep.push(this.sourceToken);
          } else {
            if (this.atIndentedComment(it.start, map2.indent)) {
              const prev = map2.items[map2.items.length - 2];
              const end = prev?.value?.end;
              if (Array.isArray(end)) {
                arrayPushArray(end, it.start);
                end.push(this.sourceToken);
                map2.items.pop();
                return;
              }
            }
            it.start.push(this.sourceToken);
          }
          return;
      }
      if (this.indent >= map2.indent) {
        const atMapIndent = !this.onKeyLine && this.indent === map2.indent;
        const atNextItem = atMapIndent && (it.sep || it.explicitKey) && this.type !== "seq-item-ind";
        let start = [];
        if (atNextItem && it.sep && !it.value) {
          const nl = [];
          for (let i = 0; i < it.sep.length; ++i) {
            const st = it.sep[i];
            switch (st.type) {
              case "newline":
                nl.push(i);
                break;
              case "space":
                break;
              case "comment":
                if (st.indent > map2.indent)
                  nl.length = 0;
                break;
              default:
                nl.length = 0;
            }
          }
          if (nl.length >= 2)
            start = it.sep.splice(nl[1]);
        }
        switch (this.type) {
          case "anchor":
          case "tag":
            if (atNextItem || it.value) {
              start.push(this.sourceToken);
              map2.items.push({ start });
              this.onKeyLine = true;
            } else if (it.sep) {
              it.sep.push(this.sourceToken);
            } else {
              it.start.push(this.sourceToken);
            }
            return;
          case "explicit-key-ind":
            if (!it.sep && !it.explicitKey) {
              it.start.push(this.sourceToken);
              it.explicitKey = true;
            } else if (atNextItem || it.value) {
              start.push(this.sourceToken);
              map2.items.push({ start, explicitKey: true });
            } else {
              this.stack.push({
                type: "block-map",
                offset: this.offset,
                indent: this.indent,
                items: [{ start: [this.sourceToken], explicitKey: true }]
              });
            }
            this.onKeyLine = true;
            return;
          case "map-value-ind":
            if (it.explicitKey) {
              if (!it.sep) {
                if (includesToken(it.start, "newline")) {
                  Object.assign(it, { key: null, sep: [this.sourceToken] });
                } else {
                  const start2 = getFirstKeyStartProps(it.start);
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start: start2, key: null, sep: [this.sourceToken] }]
                  });
                }
              } else if (it.value) {
                map2.items.push({ start: [], key: null, sep: [this.sourceToken] });
              } else if (includesToken(it.sep, "map-value-ind")) {
                this.stack.push({
                  type: "block-map",
                  offset: this.offset,
                  indent: this.indent,
                  items: [{ start, key: null, sep: [this.sourceToken] }]
                });
              } else if (isFlowToken(it.key) && !includesToken(it.sep, "newline")) {
                const start2 = getFirstKeyStartProps(it.start);
                const key = it.key;
                const sep = it.sep;
                sep.push(this.sourceToken);
                delete it.key;
                delete it.sep;
                this.stack.push({
                  type: "block-map",
                  offset: this.offset,
                  indent: this.indent,
                  items: [{ start: start2, key, sep }]
                });
              } else if (start.length > 0) {
                it.sep = it.sep.concat(start, this.sourceToken);
              } else {
                it.sep.push(this.sourceToken);
              }
            } else {
              if (!it.sep) {
                Object.assign(it, { key: null, sep: [this.sourceToken] });
              } else if (it.value || atNextItem) {
                map2.items.push({ start, key: null, sep: [this.sourceToken] });
              } else if (includesToken(it.sep, "map-value-ind")) {
                this.stack.push({
                  type: "block-map",
                  offset: this.offset,
                  indent: this.indent,
                  items: [{ start: [], key: null, sep: [this.sourceToken] }]
                });
              } else {
                it.sep.push(this.sourceToken);
              }
            }
            this.onKeyLine = true;
            return;
          case "alias":
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar": {
            const fs = this.flowScalar(this.type);
            if (atNextItem || it.value) {
              map2.items.push({ start, key: fs, sep: [] });
              this.onKeyLine = true;
            } else if (it.sep) {
              this.stack.push(fs);
            } else {
              Object.assign(it, { key: fs, sep: [] });
              this.onKeyLine = true;
            }
            return;
          }
          default: {
            const bv = this.startBlockValue(map2);
            if (bv) {
              if (bv.type === "block-seq") {
                if (!it.explicitKey && it.sep && !includesToken(it.sep, "newline")) {
                  yield* this.pop({
                    type: "error",
                    offset: this.offset,
                    message: "Unexpected block-seq-ind on same line with key",
                    source: this.source
                  });
                  return;
                }
              } else if (atMapIndent) {
                map2.items.push({ start });
              }
              this.stack.push(bv);
              return;
            }
          }
        }
      }
      yield* this.pop();
      yield* this.step();
    }
    *blockSequence(seq2) {
      const it = seq2.items[seq2.items.length - 1];
      switch (this.type) {
        case "newline":
          if (it.value) {
            const end = "end" in it.value ? it.value.end : void 0;
            const last = Array.isArray(end) ? end[end.length - 1] : void 0;
            if (last?.type === "comment")
              end?.push(this.sourceToken);
            else
              seq2.items.push({ start: [this.sourceToken] });
          } else
            it.start.push(this.sourceToken);
          return;
        case "space":
        case "comment":
          if (it.value)
            seq2.items.push({ start: [this.sourceToken] });
          else {
            if (this.atIndentedComment(it.start, seq2.indent)) {
              const prev = seq2.items[seq2.items.length - 2];
              const end = prev?.value?.end;
              if (Array.isArray(end)) {
                arrayPushArray(end, it.start);
                end.push(this.sourceToken);
                seq2.items.pop();
                return;
              }
            }
            it.start.push(this.sourceToken);
          }
          return;
        case "anchor":
        case "tag":
          if (it.value || this.indent <= seq2.indent)
            break;
          it.start.push(this.sourceToken);
          return;
        case "seq-item-ind":
          if (this.indent !== seq2.indent)
            break;
          if (it.value || includesToken(it.start, "seq-item-ind"))
            seq2.items.push({ start: [this.sourceToken] });
          else
            it.start.push(this.sourceToken);
          return;
      }
      if (this.indent > seq2.indent) {
        const bv = this.startBlockValue(seq2);
        if (bv) {
          this.stack.push(bv);
          return;
        }
      }
      yield* this.pop();
      yield* this.step();
    }
    *flowCollection(fc) {
      const it = fc.items[fc.items.length - 1];
      if (this.type === "flow-error-end") {
        let top;
        do {
          yield* this.pop();
          top = this.peek(1);
        } while (top?.type === "flow-collection");
      } else if (fc.end.length === 0) {
        switch (this.type) {
          case "comma":
          case "explicit-key-ind":
            if (!it || it.sep)
              fc.items.push({ start: [this.sourceToken] });
            else
              it.start.push(this.sourceToken);
            return;
          case "map-value-ind":
            if (!it || it.value)
              fc.items.push({ start: [], key: null, sep: [this.sourceToken] });
            else if (it.sep)
              it.sep.push(this.sourceToken);
            else
              Object.assign(it, { key: null, sep: [this.sourceToken] });
            return;
          case "space":
          case "comment":
          case "newline":
          case "anchor":
          case "tag":
            if (!it || it.value)
              fc.items.push({ start: [this.sourceToken] });
            else if (it.sep)
              it.sep.push(this.sourceToken);
            else
              it.start.push(this.sourceToken);
            return;
          case "alias":
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar": {
            const fs = this.flowScalar(this.type);
            if (!it || it.value)
              fc.items.push({ start: [], key: fs, sep: [] });
            else if (it.sep)
              this.stack.push(fs);
            else
              Object.assign(it, { key: fs, sep: [] });
            return;
          }
          case "flow-map-end":
          case "flow-seq-end":
            fc.end.push(this.sourceToken);
            return;
        }
        const bv = this.startBlockValue(fc);
        if (bv)
          this.stack.push(bv);
        else {
          yield* this.pop();
          yield* this.step();
        }
      } else {
        const parent = this.peek(2);
        if (parent.type === "block-map" && (this.type === "map-value-ind" && parent.indent === fc.indent || this.type === "newline" && !parent.items[parent.items.length - 1].sep)) {
          yield* this.pop();
          yield* this.step();
        } else if (this.type === "map-value-ind" && parent.type !== "flow-collection") {
          const prev = getPrevProps(parent);
          const start = getFirstKeyStartProps(prev);
          fixFlowSeqItems(fc);
          const sep = fc.end.splice(1, fc.end.length);
          sep.push(this.sourceToken);
          const map2 = {
            type: "block-map",
            offset: fc.offset,
            indent: fc.indent,
            items: [{ start, key: fc, sep }]
          };
          this.onKeyLine = true;
          this.stack[this.stack.length - 1] = map2;
        } else {
          yield* this.lineEnd(fc);
        }
      }
    }
    flowScalar(type) {
      if (this.onNewLine) {
        let nl = this.source.indexOf("\n") + 1;
        while (nl !== 0) {
          this.onNewLine(this.offset + nl);
          nl = this.source.indexOf("\n", nl) + 1;
        }
      }
      return {
        type,
        offset: this.offset,
        indent: this.indent,
        source: this.source
      };
    }
    startBlockValue(parent) {
      switch (this.type) {
        case "alias":
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar":
          return this.flowScalar(this.type);
        case "block-scalar-header":
          return {
            type: "block-scalar",
            offset: this.offset,
            indent: this.indent,
            props: [this.sourceToken],
            source: ""
          };
        case "flow-map-start":
        case "flow-seq-start":
          return {
            type: "flow-collection",
            offset: this.offset,
            indent: this.indent,
            start: this.sourceToken,
            items: [],
            end: []
          };
        case "seq-item-ind":
          return {
            type: "block-seq",
            offset: this.offset,
            indent: this.indent,
            items: [{ start: [this.sourceToken] }]
          };
        case "explicit-key-ind": {
          this.onKeyLine = true;
          const prev = getPrevProps(parent);
          const start = getFirstKeyStartProps(prev);
          start.push(this.sourceToken);
          return {
            type: "block-map",
            offset: this.offset,
            indent: this.indent,
            items: [{ start, explicitKey: true }]
          };
        }
        case "map-value-ind": {
          this.onKeyLine = true;
          const prev = getPrevProps(parent);
          const start = getFirstKeyStartProps(prev);
          return {
            type: "block-map",
            offset: this.offset,
            indent: this.indent,
            items: [{ start, key: null, sep: [this.sourceToken] }]
          };
        }
      }
      return null;
    }
    atIndentedComment(start, indent) {
      if (this.type !== "comment")
        return false;
      if (this.indent <= indent)
        return false;
      return start.every((st) => st.type === "newline" || st.type === "space");
    }
    *documentEnd(docEnd) {
      if (this.type !== "doc-mode") {
        if (docEnd.end)
          docEnd.end.push(this.sourceToken);
        else
          docEnd.end = [this.sourceToken];
        if (this.type === "newline")
          yield* this.pop();
      }
    }
    *lineEnd(token) {
      switch (this.type) {
        case "comma":
        case "doc-start":
        case "doc-end":
        case "flow-seq-end":
        case "flow-map-end":
        case "map-value-ind":
          yield* this.pop();
          yield* this.step();
          break;
        case "newline":
          this.onKeyLine = false;
        // fallthrough
        case "space":
        case "comment":
        default:
          if (token.end)
            token.end.push(this.sourceToken);
          else
            token.end = [this.sourceToken];
          if (this.type === "newline")
            yield* this.pop();
      }
    }
  };

  // node_modules/yaml/browser/dist/public-api.js
  function parseOptions(options) {
    const prettyErrors = options.prettyErrors !== false;
    const lineCounter = options.lineCounter || prettyErrors && new LineCounter() || null;
    return { lineCounter, prettyErrors };
  }
  function parseAllDocuments(source, options = {}) {
    const { lineCounter, prettyErrors } = parseOptions(options);
    const parser = new Parser(lineCounter?.addNewLine);
    const composer = new Composer(options);
    const docs = Array.from(composer.compose(parser.parse(source)));
    if (prettyErrors && lineCounter)
      for (const doc of docs) {
        doc.errors.forEach(prettifyError(source, lineCounter));
        doc.warnings.forEach(prettifyError(source, lineCounter));
      }
    if (docs.length > 0)
      return docs;
    return Object.assign([], { empty: true }, composer.streamInfo());
  }
  function parseDocument(source, options = {}) {
    const { lineCounter, prettyErrors } = parseOptions(options);
    const parser = new Parser(lineCounter?.addNewLine);
    const composer = new Composer(options);
    let doc = null;
    for (const _doc of composer.compose(parser.parse(source), true, source.length)) {
      if (!doc)
        doc = _doc;
      else if (doc.options.logLevel !== "silent") {
        doc.errors.push(new YAMLParseError(_doc.range.slice(0, 2), "MULTIPLE_DOCS", "Source contains multiple documents; please use YAML.parseAllDocuments()"));
        break;
      }
    }
    if (prettyErrors && lineCounter) {
      doc.errors.forEach(prettifyError(source, lineCounter));
      doc.warnings.forEach(prettifyError(source, lineCounter));
    }
    return doc;
  }
  function parse(src, reviver, options) {
    let _reviver = void 0;
    if (typeof reviver === "function") {
      _reviver = reviver;
    } else if (options === void 0 && reviver && typeof reviver === "object") {
      options = reviver;
    }
    const doc = parseDocument(src, options);
    if (!doc)
      return null;
    doc.warnings.forEach((warning) => warn(doc.options.logLevel, warning));
    if (doc.errors.length > 0) {
      if (doc.options.logLevel !== "silent")
        throw doc.errors[0];
      else
        doc.errors = [];
    }
    return doc.toJS(Object.assign({ reviver: _reviver }, options));
  }
  function stringify3(value, replacer, options) {
    let _replacer = null;
    if (typeof replacer === "function" || Array.isArray(replacer)) {
      _replacer = replacer;
    } else if (options === void 0 && replacer) {
      options = replacer;
    }
    if (typeof options === "string")
      options = options.length;
    if (typeof options === "number") {
      const indent = Math.round(options);
      options = indent < 1 ? void 0 : indent > 8 ? { indent: 8 } : { indent };
    }
    if (value === void 0) {
      const { keepUndefined } = options ?? replacer ?? {};
      if (!keepUndefined)
        return void 0;
    }
    if (isDocument(value) && !_replacer)
      return value.toString(options);
    return new Document(value, _replacer, options).toString(options);
  }
  return __toCommonJS(sdb_yaml_entry_exports);
})();
/* @src src/imports.js */
// Everything the plugin takes from Obsidian (provided by Obsidian at run time, nothing bundled).
const { Plugin, TFile, Component, MarkdownRenderChild, MarkdownRenderer, Platform, setIcon, Modal, Menu, Notice, ItemView, FileView, MarkdownView, PluginSettingTab, Setting, Scope } = require('obsidian');
/* @src src/core/model.js */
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
/* @src src/core/problems.js */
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
/* @src src/core/patterns.js */
// Regex presets for text fields. The plugin anchors every pattern itself: ^(?:regex)$.

const SDB_PATTERN_PRESETS = {
  email: { regex: '[^\\s@]+@[^\\s@]+\\.[^\\s@]+', message: 'Enter an email address, such as name@example.com' },
  url: { regex: 'https?://[^\\s]+', message: 'Enter a web address starting with http:// or https://' },
  phone_international: {
    regex: '\\+[1-9][0-9]{6,14}',
    message: 'Enter an international number starting with +, such as +447700900123',
  },
  uk_postcode: { regex: '[A-Z]{1,2}[0-9][A-Z0-9]? ?[0-9][A-Z]{2}', message: 'Enter a UK postcode, such as SW1A 1AA' },
  us_zip: { regex: '[0-9]{5}(?:-[0-9]{4})?', message: 'Enter a US ZIP code, such as 12345 or 12345-6789' },
  uk_phone: { regex: '(?:0|\\+44 ?)[1-9](?: ?[0-9]){8,9}', message: 'Enter a UK phone number, such as 07700 900123' },
};

/** Compile a preset name or { regex, message }. Returns { re, message } or { error }. */
function sdbCompilePattern(entry, ignoreCase) {
  let regex;
  let message = null;
  if (typeof entry === 'string') {
    if (!Object.prototype.hasOwnProperty.call(SDB_PATTERN_PRESETS, entry)) {
      const names = Object.keys(SDB_PATTERN_PRESETS);
      // A name that is the start of a preset (uk_post) counts as close, as well as a typo.
      const near = names.find((n) => entry.length >= 3 && n.startsWith(entry)) || sdbClosest(entry, names);
      return { error: `Unknown pattern preset '${entry}'` + (near ? `; did you mean '${near}'?` : '') };
    }
    regex = SDB_PATTERN_PRESETS[entry].regex;
    message = SDB_PATTERN_PRESETS[entry].message;
  } else if (entry && typeof entry === 'object' && typeof entry.regex === 'string') {
    regex = entry.regex;
    message = typeof entry.message === 'string' ? entry.message : null;
  } else {
    return { error: 'is not a preset name or a regex' };
  }
  try {
    return { re: new RegExp(`^(?:${regex})$`, ignoreCase ? 'i' : ''), message };
  } catch (e) {
    return { error: `isn't a valid regular expression: ${e.message}` };
  }
}
/* @src src/core/dates.js */
// Date and date-time checks. Pattern plus calendar arithmetic; never the Date object's parser.

function sdbIsLeapYear(y) {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

/** `YYYY-MM-DD` and a real calendar day. */
function sdbIsDate(s) {
  if (typeof s !== 'string') return false;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1) return false;
  const days = [31, sdbIsLeapYear(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mo - 1];
  return d <= days;
}

/** `YYYY-MM-DD HH:MM` or `YYYY-MM-DD HH:MM:SS`, 24-hour. */
function sdbIsDateTime(s) {
  if (typeof s !== 'string') return false;
  const m = /^(\d{4}-\d{2}-\d{2}) (\d{2}):(\d{2})(?::(\d{2}))?$/.exec(s);
  if (!m || !sdbIsDate(m[1])) return false;
  return Number(m[2]) <= 23 && Number(m[3]) <= 59 && (m[4] === undefined || Number(m[4]) <= 59);
}
/* @src src/core/field-types/text.js */
// Field type: text. Options: max_length, patterns, ignore_case, message, multiline.

sdbFieldTypes.text = {
  options: ['max_length', 'patterns', 'ignore_case', 'message', 'multiline'],

  checkDef(def) {
    const o = def.options || {};
    const out = [];
    if (o.max_length !== undefined && !(Number.isInteger(o.max_length) && o.max_length > 0)) {
      out.push('max_length must be a whole number above 0');
    }
    if (o.ignore_case !== undefined && typeof o.ignore_case !== 'boolean') out.push('ignore_case must be true or false');
    if (o.multiline !== undefined && typeof o.multiline !== 'boolean') out.push('multiline must be true or false');
    if (o.message !== undefined && typeof o.message !== 'string') out.push('message must be text');
    if (o.patterns !== undefined) {
      if (!Array.isArray(o.patterns) || o.patterns.length === 0) {
        out.push('patterns must be a list');
      } else {
        o.patterns.forEach((p, i) => {
          const c = sdbCompilePattern(p, o.ignore_case === true);
          if (!c.error) return;
          out.push(typeof p === 'string' && c.error.startsWith('Unknown') ? c.error : `Pattern ${i + 1} ${c.error}`);
        });
      }
    }
    return out;
  },

  check(raw, def) {
    const o = def.options || {};
    let s;
    if (typeof raw === 'string') s = raw;
    else if (typeof raw === 'number' && Number.isFinite(raw)) s = String(raw);
    else return { ok: false, message: 'must be text' };
    if (o.max_length !== undefined && [...s].length > o.max_length) {
      return { ok: false, message: `must be at most ${o.max_length} characters` };
    }
    if (Array.isArray(o.patterns) && o.patterns.length > 0) {
      const compiled = o.patterns.map((p) => sdbCompilePattern(p, o.ignore_case === true)).filter((c) => c.re);
      if (compiled.length > 0 && !compiled.some((c) => c.re.test(s))) {
        let message = typeof o.message === 'string' && o.message ? o.message : null;
        if (!message) {
          const custom = o.patterns.map((p, i) => (typeof p === 'string' ? null : sdbCompilePattern(p, false).message)).filter(Boolean);
          const all = custom.length > 0 ? custom : compiled.map((c) => c.message).filter(Boolean);
          message = all.length > 0 ? all.join('; ') : "doesn't match the expected format";
        }
        return { ok: false, message };
      }
    }
    return { ok: true, value: s };
  },
};
/* @src src/core/field-types/numbers.js */
// Field types: number, float, autoindex, boolean. Values are strict: a string is never a number.

function sdbCheckRange(o, isInt, kind) {
  const out = [];
  for (const k of ['min', 'max']) {
    if (o[k] === undefined) continue;
    if (isInt ? !Number.isInteger(o[k]) : !(typeof o[k] === 'number' && Number.isFinite(o[k]))) out.push(`${k} must be ${kind}`);
  }
  if (out.length === 0 && o.min !== undefined && o.max !== undefined && o.min > o.max) out.push('min is more than max');
  return out;
}

function sdbInRange(v, o) {
  if (typeof o.min === 'number' && v < o.min) return { ok: false, message: `must be at least ${o.min}` };
  if (typeof o.max === 'number' && v > o.max) return { ok: false, message: `must be at most ${o.max}` };
  return { ok: true, value: v };
}

sdbFieldTypes.number = {
  options: ['min', 'max'],

  checkDef(def) {
    return sdbCheckRange(def.options || {}, true, 'a whole number');
  },

  check(raw, def) {
    if (!(typeof raw === 'number' && Number.isInteger(raw))) return { ok: false, message: 'must be a whole number' };
    if (!Number.isSafeInteger(raw)) return { ok: false, message: `must be a whole number from ${-Number.MAX_SAFE_INTEGER} to ${Number.MAX_SAFE_INTEGER}` };
    return sdbInRange(raw === 0 ? 0 : raw, def.options || {});
  },
};

sdbFieldTypes.float = {
  options: ['min', 'max', 'decimals'],

  checkDef(def) {
    const o = def.options || {};
    const out = sdbCheckRange(o, false, 'a number');
    if (o.decimals !== undefined && !(Number.isInteger(o.decimals) && o.decimals >= 0 && o.decimals <= 10)) {
      out.push('decimals must be a whole number from 0 to 10');
    }
    return out;
  },

  check(raw, def) {
    const o = def.options || {};
    if (!(typeof raw === 'number' && Number.isFinite(raw))) return { ok: false, message: 'must be a number' };
    if (Number.isInteger(o.decimals) && Number(raw.toFixed(o.decimals)) !== raw) {
      return { ok: false, message: `must have at most ${o.decimals} decimal place${o.decimals === 1 ? '' : 's'}` };
    }
    return sdbInRange(raw === 0 ? 0 : raw, o);
  },
};

sdbFieldTypes.autoindex = {
  options: [],
  checkDef() { return []; },
  check(raw) {
    if (!(typeof raw === 'number' && Number.isSafeInteger(raw) && raw >= 1)) return { ok: false, message: 'must be a whole number above 0' };
    return { ok: true, value: raw };
  },
};

sdbFieldTypes.boolean = {
  options: [],
  checkDef() { return []; },
  check(raw) {
    if (typeof raw !== 'boolean') return { ok: false, message: 'must be true or false' };
    return { ok: true, value: raw };
  },
};
/* @src src/core/field-types/lists.js */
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
/* @src src/core/field-types/dates.js */
// Field types: date, datetime. Values are kept exactly as typed.

sdbFieldTypes.date = {
  options: ['min', 'max'],

  checkDef(def) {
    const o = def.options || {};
    const out = [];
    for (const k of ['min', 'max']) {
      if (o[k] !== undefined && !sdbIsDate(o[k])) out.push(`${k} must be a date, YYYY-MM-DD`);
    }
    return out;
  },

  check(raw, def) {
    const o = def.options || {};
    if (!sdbIsDate(raw)) return { ok: false, message: 'must be a date, YYYY-MM-DD' };
    // Valid YYYY-MM-DD strings sort the same as the dates they name.
    if (sdbIsDate(o.min) && raw < o.min) return { ok: false, message: `must be on or after ${o.min}` };
    if (sdbIsDate(o.max) && raw > o.max) return { ok: false, message: `must be on or before ${o.max}` };
    return { ok: true, value: raw };
  },
};

sdbFieldTypes.datetime = {
  options: [],
  checkDef() { return []; },
  check(raw) {
    if (!sdbIsDateTime(raw)) return { ok: false, message: 'must be a date and time, YYYY-MM-DD HH:MM or YYYY-MM-DD HH:MM:SS' };
    return { ok: true, value: raw };
  },
};
/* @src src/core/field-types/links.js */
// Field types: ref, link, image. A link value is only ever [[Note]] or [[Note|text]]: never Markdown (SPEC §8).

const SDB_LINK_RE = /^\[\[([^\[\]|\n]+)(?:\|([^\[\]|\n]+))?\]\]$/;
const SDB_IMAGE_EXT = /\.(png|jpe?g|gif|webp|svg)$/i;

// The primary-key field of a table, or null when the table is missing or has no usable key.
function sdbRefKeyField(db, tableName) {
  const t = db && db.tables && db.tables.get(tableName);
  if (!t || !t.primaryKey || !Array.isArray(t.fields)) return null;
  return t.fields.find((f) => f.name === t.primaryKey) || null;
}

// A vault path must stay inside the vault: not absolute, no drive prefix, no '..' segment.
function sdbSafeVaultPath(p) {
  return !(/^[\\/]/.test(p) || /^[A-Za-z]:/.test(p) || p.split(/[\\/]/).includes('..'));
}

sdbFieldTypes.ref = {
  options: ['table', 'display', 'on_delete'],

  checkDef(def, db) {
    const o = def.options || {};
    if (typeof o.table !== 'string' || o.table === '') return ['needs a table'];
    const target = db && db.tables && db.tables.get(o.table);
    if (!target) return [`refers to a missing table '${o.table}'`];
    const out = [];
    if (o.on_delete !== undefined && o.on_delete !== 'restrict') {
      out.push(`on_delete: ${o.on_delete} isn't supported yet; only restrict is`);
    }
    if (o.display !== undefined && !(target.fields || []).some((f) => f.name === o.display)) {
      out.push(`display names a missing field '${o.display}' in ${o.table}`);
    }
    return out;
  },

  // Whether the row exists is checked elsewhere, as a dangling-reference warning.
  check(raw, def, db) {
    const table = (def.options || {}).table;
    const fail = { ok: false, message: `must be the id of a row in ${table}` };
    const key = sdbRefKeyField(db, table);
    if (!key) return fail;
    if (key.type === 'autoindex' || key.type === 'number') {
      return typeof raw === 'number' && Number.isInteger(raw) ? { ok: true, value: raw } : fail;
    }
    if (key.type === 'text') {
      if (typeof raw === 'string') return { ok: true, value: raw };
      if (typeof raw === 'number' && Number.isFinite(raw)) return { ok: true, value: String(raw) };
    }
    return fail;
  },
};

sdbFieldTypes.link = {
  options: [],
  checkDef() { return []; },
  check(raw) {
    if (typeof raw !== 'string' || !SDB_LINK_RE.test(raw)) {
      return { ok: false, message: 'must be a link to a note, such as [[Note]] or [[Note|text]]' };
    }
    return { ok: true, value: raw };
  },
};

sdbFieldTypes.image = {
  options: [],
  checkDef() { return []; },
  check(raw) {
    const other = { ok: false, message: 'must be a vault link such as [[cover.jpg]], a vault path, or an https URL' };
    const badExt = { ok: false, message: 'must be a png, jpg, gif, webp or svg image' };
    if (typeof raw !== 'string' || raw === '') return other;
    if (/^https:\/\/\S+$/i.test(raw)) return { ok: true, value: raw };
    if (/^http:\/\//i.test(raw)) return { ok: false, message: 'web images must use https' };
    let path = raw;
    const m = SDB_LINK_RE.exec(raw);
    if (m) {
      if (m[2] !== undefined) return other;
      path = m[1];
    } else if (raw.includes('[[') || raw.includes(']]') || raw.includes('://')) {
      return other;
    }
    if (!sdbSafeVaultPath(path)) return other;
    return SDB_IMAGE_EXT.test(path) ? { ok: true, value: raw } : badExt;
  },
};
/* @src src/core/parse.js */
// Parse: YAML text into the model (DESIGN §5, §6.1), with a source position for every table, field, row, cell,
// query and view. It only builds the model and reports parse errors, aliases and wrong shapes; values, field
// options, names and the version are checked by validation.

const SDB_TOP_KEYS = ['version', 'tables', 'queries', 'views', 'default_table', 'default_query'];
const SDB_TABLE_KEYS = ['fields', 'rows', 'primary_key', 'next_id', 'label'];
const SDB_FIELD_LIFTED = ['type', 'label', 'required', 'unique', 'default'];
const SDB_QUERY_KEYS = ['description', 'sql', 'view'];
const SDB_ALIAS_MESSAGE = "Anchors and aliases (& and *) aren't supported";
const SDB_KEY_MESSAGE = "Keys must be text: put quotes round this one, such as 'null'";
const SDB_TAG_MESSAGE = "Tagged values such as !!timestamp or !!set aren't supported; write the value as plain text";

/** Parse a database file. Returns a Database without status (sdbValidate sets it). */
function sdbParse(text, name, path) {
  const source = String(text);
  const db = {
    name, path, version: undefined, tables: new Map(), queries: new Map(), views: new Map(),
    defaultTable: undefined, defaultQuery: undefined, problems: [], sourceHash: sdbHash(source), unknownKeys: [],
  };
  const lc = new YAML.LineCounter();
  const body = source.replace(/^\uFEFF/, '');
  const doc = YAML.parseDocument(body, { lineCounter: lc, uniqueKeys: true, prettyErrors: false });
  if (doc.errors.length) {
    for (const err of doc.errors) db.problems.push(sdbProblem('error', 'parse', sdbParseErrorMessage(err), sdbParseErrorPos(err, lc), []));
    return db;
  }
  const cx = { db, doc, lc, body, tainted: new Set() };
  if (doc.contents) sdbParseFindAliases(cx, doc.contents, []);
  const root = doc.contents;
  if (!YAML.isMap(root)) {
    sdbParseShapeError(cx, root, 'The file must be a map, starting with version: 1', []);
    return db;
  }
  for (const pair of root.items) {
    const key = sdbParseKey(pair);
    if (key === null) continue;
    const v = pair.value;
    if (!SDB_TOP_KEYS.includes(key)) db.unknownKeys.push({ key, pos: sdbParsePos(cx, pair.key) });
    // Collections that hold an alias are walked (the alias part is skipped inside); single values are skipped.
    else if (YAML.isAlias(v)) continue;
    else if (key === 'tables') sdbParseTables(cx, v);
    else if (key === 'queries') sdbParseQueries(cx, pair);
    else if (key === 'views') sdbParseViews(cx, pair);
    else if (sdbParseSkip(cx, v)) continue;
    else if (key === 'version') db.version = sdbParseJS(cx, v);
    else if (key === 'default_table') db.defaultTable = sdbParseJS(cx, v);
    else if (key === 'default_query') db.defaultQuery = sdbParseJS(cx, v);
  }
  return db;
}

// A YAML error's message, without a " at line X, column Y" suffix or code frame, should the library add one.
function sdbParseErrorMessage(err) {
  return String(err.message).replace(/ at line \d+, column \d+[\s\S]*$/, '');
}

function sdbParseErrorPos(err, lc) {
  if (Array.isArray(err.linePos) && err.linePos[0]) return err.linePos[0];
  return Array.isArray(err.pos) ? lc.linePos(err.pos[0]) : null;
}

// Report every alias, and mark each node holding one so the walk skips it. Nothing is expanded. Map keys are
// checked on the way.
function sdbParseFindAliases(cx, node, path) {
  if (YAML.isAlias(node)) {
    cx.db.problems.push(sdbProblem('error', 'schema', SDB_ALIAS_MESSAGE, sdbParsePos(cx, node), path));
    return true;
  }
  let found = false;
  if (YAML.isMap(node)) {
    sdbParseCheckKeys(cx, node, path);
    for (const pair of node.items) {
      const p = path.concat(YAML.isScalar(pair.key) ? String(pair.key.value) : '?');
      if (pair.key && sdbParseFindAliases(cx, pair.key, p)) found = true;
      if (pair.value && sdbParseFindAliases(cx, pair.value, p)) found = true;
    }
  } else if (YAML.isSeq(node)) {
    node.items.forEach((item, i) => {
      if (item && sdbParseFindAliases(cx, item, path.concat(i))) found = true;
    });
  }
  if (found) cx.tainted.add(node);
  return found;
}

// Every key in a map must be text (a null, list or map key would be dropped on save), and no two keys may read as
// the same text (1 and "1" would silently keep only the last).
function sdbParseCheckKeys(cx, map, path) {
  const seen = new Set();
  for (const pair of map.items) {
    if (YAML.isAlias(pair.key)) continue;
    const pos = sdbParsePos(cx, pair.key) || sdbParsePos(cx, pair.value) || sdbParsePos(cx, map);
    const key = sdbParseKey(pair);
    if (key === null) {
      cx.db.problems.push(sdbProblem('error', 'schema', SDB_KEY_MESSAGE, pos, path));
    } else if (seen.has(key)) {
      cx.db.problems.push(sdbProblem('error', 'parse', `The key '${key}' is used twice here`, pos, path.concat(key)));
    } else seen.add(key);
  }
}

// A value made only of text, numbers, booleans, null, lists and plain maps: not a Date, Set, Map or bytes from a tag.
function sdbParseIsPlain(v) {
  if (v === null || typeof v !== 'object') return true;
  if (Array.isArray(v)) return v.every(sdbParseIsPlain);
  const proto = Object.getPrototypeOf(v);
  return (proto === Object.prototype || proto === null) && Object.values(v).every(sdbParseIsPlain);
}

// The pair's key as text, or null when the key is missing, not a scalar, or holds an alias.
function sdbParseKey(pair) {
  if (!YAML.isScalar(pair.key) || pair.key.value === null || pair.key.value === undefined) return null;
  return String(pair.key.value);
}

function sdbParsePos(cx, node) {
  return node && Array.isArray(node.range) ? cx.lc.linePos(node.range[0]) : null;
}

// A node's plain value; a missing node (key: with nothing after it) is null. A node that is or holds an alias is
// never converted (that would expand it), whatever the caller checked: it reads as undefined.
function sdbParseJS(cx, node) {
  if (!node) return null;
  if (sdbParseSkip(cx, node)) return undefined;
  const v = node.toJS(cx.doc);
  if (sdbParseIsPlain(v)) return v;
  cx.db.problems.push(sdbProblem('error', 'schema', SDB_TAG_MESSAGE, sdbParsePos(cx, node), []));
  return undefined;
}

function sdbParseIsNull(node) {
  return !node || (YAML.isScalar(node) && node.value === null);
}

// A node may be skipped when it is, or holds, an alias: that was reported already.
function sdbParseSkip(cx, node) {
  return YAML.isAlias(node) || cx.tainted.has(node);
}

function sdbParseShapeError(cx, node, message, path, fallback) {
  cx.db.problems.push(sdbProblem('error', 'schema', message, sdbParsePos(cx, node) || sdbParsePos(cx, fallback), path));
}

function sdbParseTables(cx, node) {
  if (sdbParseIsNull(node)) return;
  if (!YAML.isMap(node)) return sdbParseShapeError(cx, node, 'tables must be a map of table names', ['tables']);
  for (const pair of node.items) {
    const name = sdbParseKey(pair);
    if (name === null || YAML.isAlias(pair.value)) continue;
    if (!YAML.isMap(pair.value)) {
      sdbParseShapeError(cx, pair.value, `Table ${name} must be a map with fields and rows`, ['tables', name], pair.key);
      continue;
    }
    cx.db.tables.set(name, sdbParseTable(cx, name, pair));
  }
}

function sdbParseTable(cx, name, tablePair) {
  const t = { name, label: undefined, fields: [], primaryKey: null, nextId: undefined, rows: [], pos: sdbParsePos(cx, tablePair.key), unknownKeys: [] };
  for (const pair of tablePair.value.items) {
    const key = sdbParseKey(pair);
    if (key === null) continue;
    const v = pair.value;
    if (!SDB_TABLE_KEYS.includes(key)) t.unknownKeys.push({ key, pos: sdbParsePos(cx, pair.key) });
    else if (YAML.isAlias(v)) continue;
    else if (key === 'fields') sdbParseFields(cx, t, pair);
    else if (key === 'rows') sdbParseRows(cx, t, pair);
    else if (sdbParseSkip(cx, v)) continue;
    else if (key === 'primary_key') t.primaryKey = sdbParseJS(cx, v);
    else if (key === 'next_id') t.nextId = sdbParseJS(cx, v);
    else if (key === 'label') t.label = sdbParseJS(cx, v);
  }
  return t;
}

function sdbParseFields(cx, t, fieldsPair) {
  const node = fieldsPair.value;
  if (sdbParseIsNull(node)) return;
  if (!YAML.isMap(node)) {
    return sdbParseShapeError(cx, node, `${t.name}: fields must be a map of field names`, ['tables', t.name, 'fields'], fieldsPair.key);
  }
  for (const pair of node.items) {
    const name = sdbParseKey(pair);
    if (name === null || sdbParseSkip(cx, pair.value)) continue;
    const path = ['tables', t.name, 'fields', name];
    if (!YAML.isMap(pair.value)) {
      sdbParseShapeError(cx, pair.value, `${t.name}.${name}: a field must be a map, such as { type: text }`, path, pair.key);
      continue;
    }
    t.fields.push(sdbParseField(cx, name, pair));
  }
}

function sdbParseField(cx, name, fieldPair) {
  const f = {
    name, type: undefined, label: undefined, required: false, unique: false, default: undefined,
    options: {}, pos: sdbParsePos(cx, fieldPair.key), keyPos: {},
  };
  for (const pair of fieldPair.value.items) {
    const key = sdbParseKey(pair);
    if (key === null) continue;
    f.keyPos[key] = sdbParsePos(cx, pair.key);
    const value = sdbParseJS(cx, pair.value);
    if (SDB_FIELD_LIFTED.includes(key)) f[key] = value;
    else f.options[key] = value;
  }
  return f;
}

function sdbParseRows(cx, t, rowsPair) {
  const node = rowsPair.value;
  if (sdbParseIsNull(node)) return;
  if (!YAML.isSeq(node)) {
    return sdbParseShapeError(cx, node, `${t.name}: rows must be a list`, ['tables', t.name, 'rows'], rowsPair.key);
  }
  node.items.forEach((item, i) => {
    if (sdbParseSkip(cx, item)) return;
    if (!YAML.isMap(item)) {
      sdbParseShapeError(cx, item, `${t.name}: each row must be a map, such as { id: 1 }`, ['tables', t.name, 'rows', i], node);
      return;
    }
    const row = { values: {}, extra: {}, pos: sdbParsePos(cx, item), cellPos: {} };
    for (const pair of item.items) {
      const key = sdbParseKey(pair);
      if (key === null) continue;
      row.values[key] = sdbParseJS(cx, pair.value);
      row.cellPos[key] = sdbParsePos(cx, pair.value) || sdbParsePos(cx, pair.key);
    }
    t.rows.push(row);
  });
}

function sdbParseQueries(cx, queriesPair) {
  const node = queriesPair.value;
  if (sdbParseIsNull(node)) return;
  if (!YAML.isMap(node)) return sdbParseShapeError(cx, node, 'queries must be a map of query names', ['queries'], queriesPair.key);
  for (const pair of node.items) {
    const name = sdbParseKey(pair);
    if (name === null || sdbParseSkip(cx, pair.value)) continue;
    const q = { name, description: undefined, sql: undefined, view: undefined, pos: sdbParsePos(cx, pair.key), unknownKeys: [] };
    // A query that isn't a map keeps sql undefined; validation reports that it needs sql.
    for (const qp of YAML.isMap(pair.value) ? pair.value.items : []) {
      const key = sdbParseKey(qp);
      if (key === null) continue;
      if (!SDB_QUERY_KEYS.includes(key)) q.unknownKeys.push({ key, pos: sdbParsePos(cx, qp.key) });
      else q[key] = key === 'sql' ? sdbParseSql(cx, qp.value) : sdbParseJS(cx, qp.value);
    }
    if (typeof q.sql === 'string') q.sql = q.sql.trim();
    cx.db.queries.set(name, q);
  }
}

// A > folded block turns line breaks into spaces, so a -- comment would swallow the rest of the query. When the
// text has one, the block is read again as | literal, keeping its line breaks; otherwise it folds as usual.
function sdbParseSql(cx, node) {
  return sdbSqlFromNode(cx.body, node, sdbParseJS(cx, node));
}

/** value, or for a > folded scalar holding '--', the same block read as | literal from text (the YAML it came from). */
function sdbSqlFromNode(text, node, value) {
  if (typeof value !== 'string' || !value.includes('--') || !YAML.isScalar(node) || node.type !== 'BLOCK_FOLDED') return value;
  const literal = YAML.parse(text.slice(node.range[0], node.range[2]).replace(/^>/, '|'));
  return typeof literal === 'string' ? literal : value;
}

function sdbParseViews(cx, viewsPair) {
  const node = viewsPair.value;
  if (sdbParseIsNull(node)) return;
  if (!YAML.isMap(node)) return sdbParseShapeError(cx, node, 'views must be a map of view names', ['views'], viewsPair.key);
  for (const pair of node.items) {
    const name = sdbParseKey(pair);
    if (name === null || sdbParseSkip(cx, pair.value)) continue;
    cx.db.views.set(name, { name, settings: sdbParseJS(cx, pair.value), pos: sdbParsePos(cx, pair.key) });
  }
}
/* @src src/core/validate-schema.js */
// Schema validation (SPEC §3–§5): names, keys, field types and options, defaults, primary keys, saved queries and
// views. It appends problems to db.problems and sets each table's primaryKey. Rows are checked elsewhere.

const SDB_VIEW_TYPES = ['table', 'list', 'cards', 'template'];
const SDB_NO_UNIQUE_TYPES = ['boolean', 'tags', 'multichoice'];
const SDB_DEFAULT_WORDS = { date: 'today', datetime: 'now' };

/** Check the schema of a parsed database. Appends to db.problems; sets table.primaryKey. */
function sdbValidateSchema(db) {
  const add = (severity, message, pos, path) => db.problems.push(sdbProblem(severity, 'schema', message, pos, path));
  for (const u of db.unknownKeys) add('error', sdbUnknownKeyMessage(u.key, SDB_TOP_KEYS), u.pos, [u.key]);
  // Every primary key is set before any ref checkDef runs, so references can point forwards.
  const declared = new Map();
  for (const t of db.tables.values()) {
    declared.set(t.name, t.primaryKey);
    sdbSchemaSetKey(t);
  }
  for (const t of db.tables.values()) sdbSchemaTable(db, t, declared.get(t.name), add);
  for (const q of db.queries.values()) sdbSchemaQuery(q, add);
  for (const v of db.views.values()) {
    const type = v.settings && typeof v.settings === 'object' ? v.settings.type : undefined;
    if (!SDB_VIEW_TYPES.includes(type)) add('error', `Saved view '${v.name}' needs a type: table, list, cards or template`, v.pos, ['views', v.name]);
  }
  if (db.defaultTable !== undefined && db.defaultTable !== null && typeof db.defaultTable !== 'string') {
    add('error', 'default_table must be the name of a table', null, ['default_table']);
  } else if (typeof db.defaultTable === 'string' && !db.tables.has(db.defaultTable)) {
    add('warning', `default_table names a missing table '${db.defaultTable}'`, null, ['default_table']);
  }
  if (db.defaultQuery !== undefined && db.defaultQuery !== null && typeof db.defaultQuery !== 'string') {
    add('error', 'default_query must be the name of a saved query', null, ['default_query']);
  }
}

// primaryKey: the autoindex field's name (the first, if there are several), else primary_key, else null.
function sdbSchemaSetKey(t) {
  const auto = t.fields.find((f) => f.type === 'autoindex');
  if (auto) t.primaryKey = auto.name;
  else t.primaryKey = typeof t.primaryKey === 'string' && t.primaryKey !== '' ? t.primaryKey : null;
}

function sdbSchemaTable(db, t, declaredKey, add) {
  const tpath = ['tables', t.name];
  const say = (message, severity = 'error', pos = t.pos, path = tpath) => add(severity, `${t.name}: ${message}`, pos, path);
  if (!SDB_NAME_RE.test(t.name)) add('error', sdbSchemaBadName(t.name), t.pos, tpath);
  for (const u of t.unknownKeys) say(sdbUnknownKeyMessage(u.key, SDB_TABLE_KEYS), 'error', u.pos);
  if (t.label !== undefined && t.label !== null && typeof t.label !== 'string') say('label must be text');
  for (const f of t.fields) {
    if (!SDB_NAME_RE.test(f.name)) add('error', `${t.name}.${f.name}: ${sdbSchemaBadName(f.name)}`, f.pos, tpath.concat('fields', f.name));
    sdbSchemaField(db, t, f, add);
  }
  const autos = t.fields.filter((f) => f.type === 'autoindex').map((f) => f.name);
  if (autos.length > 1) say(`only one autoindex field per table (${autos.join(', ')})`);
  if (autos.length && declaredKey !== undefined && declaredKey !== null) say("primary_key isn't used with an autoindex field");
  else if (!autos.length) sdbSchemaPrimaryKey(t, say);
  if (!autos.length && t.nextId !== undefined) {
    say('next_id is only used with an autoindex field, and is dropped on the next save', 'warning');
  }
}

function sdbSchemaBadName(name) {
  return `'${name}' isn't a valid name: use letters, digits and _, starting with a letter`;
}

function sdbSchemaPrimaryKey(t, say) {
  if (t.primaryKey === null) return say('needs an autoindex field or a primary_key');
  const f = t.fields.find((x) => x.name === t.primaryKey);
  if (!f) return say(`primary_key names a missing field '${t.primaryKey}'`);
  if (f.type !== 'text' && f.type !== 'number') return say('the primary key must be a text or number field');
  if (f.required !== true || f.unique !== true) say(`the primary key field '${f.name}' must be required and unique`);
}

function sdbSchemaField(db, t, f, add) {
  const path = ['tables', t.name, 'fields', f.name];
  const say = (message, key) => add('error', `${t.name}.${f.name}: ${message}`, (key && f.keyPos[key]) || f.pos, path);
  const known = typeof f.type === 'string' && Object.prototype.hasOwnProperty.call(sdbFieldTypes, f.type);
  if (f.type === undefined || f.type === null) say('needs a type');
  else if (!known) {
    const near = sdbClosest(String(f.type), Object.keys(sdbFieldTypes));
    say(`Unknown field type '${f.type}'${near ? `; did you mean '${near}'?` : ''}`, 'type');
  }
  if (typeof f.required !== 'boolean') say('required must be true or false', 'required');
  if (typeof f.unique !== 'boolean') say('unique must be true or false', 'unique');
  if (f.label !== undefined && typeof f.label !== 'string') say('label must be text', 'label');
  if (!known) return;
  const type = sdbFieldTypes[f.type];
  const allowed = SDB_FIELD_LIFTED.concat(type.options);
  for (const key of Object.keys(f.options)) {
    if (!type.options.includes(key)) say(sdbUnknownKeyMessage(key, allowed), key);
  }
  const defProblems = type.checkDef(f, db);
  for (const m of defProblems) say(m);
  if (f.unique === true && SDB_NO_UNIQUE_TYPES.includes(f.type)) say(`unique isn't supported on ${f.type} fields`, 'unique');
  if (f.type === 'autoindex') {
    if (f.required === true || f.unique === true || f.default !== undefined) say('an autoindex field takes no options except label');
  } else if (defProblems.length === 0 && f.default !== undefined && f.default !== null && f.default !== SDB_DEFAULT_WORDS[f.type]) {
    const r = type.check(f.default, f, db);
    if (!r.ok) say(`default: ${r.message}`, 'default');
  }
}

function sdbSchemaQuery(q, add) {
  const path = ['queries', q.name];
  if (typeof q.sql !== 'string' || q.sql === '') add('error', `Saved query '${q.name}' needs sql`, q.pos, path);
  if (q.description !== undefined && q.description !== null && typeof q.description !== 'string') {
    add('error', `Saved query '${q.name}': description must be text`, q.pos, path);
  }
  if (q.view !== undefined && q.view !== null && !SDB_VIEW_TYPES.includes(q.view)) {
    add('error', `Saved query '${q.name}': view must be table, list, cards or template`, q.pos, path);
  }
  for (const u of q.unknownKeys) add('error', `Saved query '${q.name}': ${sdbUnknownKeyMessage(u.key, SDB_QUERY_KEYS)}`, u.pos, path);
}
/* @src src/core/validate-rows.js */
// Row validation (SPEC §4, §10; DESIGN §6.1): values, required, unknown row keys, then unique values and dangling
// references. Every finding here is a data warning: the file stays editable and the raw value is kept.

/** The type object for a field whose definition is sound, else null: a broken definition's check() is never run. */
function sdbUsableType(f, db) {
  if (typeof f.type !== 'string' || !Object.prototype.hasOwnProperty.call(sdbFieldTypes, f.type)) return null;
  const type = sdbFieldTypes[f.type];
  try {
    return type.checkDef(f, db).length === 0 ? type : null;
  } catch (e) {
    return null;
  }
}

/** The checked value of a cell, or undefined when it is empty, not valid, or its field can't be checked. */
function sdbValidValue(f, v, db) {
  const type = sdbUsableType(f, db);
  if (!type || sdbIsEmpty(v)) return undefined;
  const r = type.check(v, f, db);
  return r.ok ? r.value : undefined;
}

/** "row 3" (the row's primary-key value) or "row at line 12" when it has no valid key. */
function sdbRowLabel(t, row, db) {
  const f = t.primaryKey ? t.fields.find((x) => x.name === t.primaryKey) : null;
  const key = f ? sdbValidValue(f, row.values[f.name], db) : undefined;
  if (key !== undefined) return `row ${key}`;
  return row.pos ? `row at line ${row.pos.line}` : 'row';
}

/** Check every row's values against its fields. Unknown keys move to row.extra; empty values become null. */
function sdbValidateRows(db) {
  for (const t of db.tables.values()) {
    const types = new Map(t.fields.map((f) => [f.name, sdbUsableType(f, db)]));
    t.rows.forEach((row, i) => sdbValidateRow(db, t, types, row, i));
  }
}

function sdbValidateRow(db, t, types, row, i) {
  const rpath = ['tables', t.name, 'rows', i];
  const pending = [];
  const warn = (message, key) => pending.push([message, row.cellPos[key] || row.pos, key === undefined ? rpath : rpath.concat(key)]);
  for (const key of Object.keys(row.values)) {
    if (types.has(key)) continue;
    row.extra[key] = row.values[key];
    delete row.values[key];
    warn(`'${key}' isn't a field; it is kept as it is`, key);
  }
  for (const f of t.fields) {
    const raw = row.values[f.name];
    if (sdbIsEmpty(raw)) {
      row.values[f.name] = null;
      // The primary key's own problems are reported by the primary-key pass, as errors.
      if (f.required === true && f.name !== t.primaryKey) warn(`${f.name}: is required`, f.name);
      continue;
    }
    const type = types.get(f.name);
    if (!type) continue;
    const r = type.check(raw, f, db);
    if (r.ok) row.values[f.name] = r.value;
    else if (f.name !== t.primaryKey) warn(`${f.name}: ${r.message}`, f.name);
  }
  // The label is worked out after the key is checked, so it names the key's checked value.
  const label = `${t.name} ${sdbRowLabel(t, row, db)}`;
  for (const [message, pos, path] of pending) {
    const sep = message.startsWith("'") ? ': ' : ', ';
    db.problems.push(sdbProblem('warning', 'data', `${label}${sep}${message}`, pos, path));
  }
}

/** Unique clashes and dangling references, both warnings. Runs after primary-key repair. */
function sdbValidateIntegrity(db) {
  const keys = new Map();
  for (const t of db.tables.values()) {
    const f = t.primaryKey ? t.fields.find((x) => x.name === t.primaryKey) : null;
    const set = new Set();
    if (f) for (const row of t.rows) {
      const v = sdbValidValue(f, row.values[f.name], db);
      if (v !== undefined) set.add(v);
    }
    keys.set(t.name, set);
  }
  for (const t of db.tables.values()) {
    for (const f of t.fields) {
      if (f.unique === true && f.name !== t.primaryKey && !SDB_NO_UNIQUE_TYPES.includes(f.type)) sdbIntegrityUnique(db, t, f);
      if (f.type === 'ref') sdbIntegrityRef(db, t, f, keys);
    }
  }
}

function sdbIntegrityUnique(db, t, f) {
  const seen = new Map();
  t.rows.forEach((row, i) => {
    const v = sdbValidValue(f, row.values[f.name], db);
    if (v === undefined) return;
    if (!seen.has(v)) return seen.set(v, row);
    const message = `${t.name} ${sdbRowLabel(t, row, db)}, ${f.name}: same value as ${sdbRowLabel(t, seen.get(v), db)}`;
    db.problems.push(sdbProblem('warning', 'data', message, row.cellPos[f.name] || row.pos, ['tables', t.name, 'rows', i, f.name]));
  });
}

function sdbIntegrityRef(db, t, f, keys) {
  if (!sdbUsableType(f, db)) return;
  const target = f.options.table;
  const known = keys.get(target);
  t.rows.forEach((row, i) => {
    const v = sdbValidValue(f, row.values[f.name], db);
    if (v === undefined || known.has(v)) return;
    const message = `${t.name} ${sdbRowLabel(t, row, db)}, ${f.name}: refers to ${target} ${v}, which doesn't exist`;
    db.problems.push(sdbProblem('warning', 'data', message, row.cellPos[f.name] || row.pos, ['tables', t.name, 'rows', i, f.name]));
  });
}
/* @src src/core/validate.js */
// Validation passes in order (DESIGN §6.1): version, stop on a parse error, schema, rows, primary keys and repair,
// integrity, limits, saved queries and views (warnings only), then status. status is 'readonly' exactly when some problem is an error.

/** Validate a parsed database in place and return it. */
function sdbValidate(db) {
  const parseFailed = db.problems.some((p) => p.kind === 'parse');
  // A file that couldn't be parsed shows only its parse errors.
  if (!parseFailed) {
    sdbValidateVersion(db);
    sdbValidateSchema(db);
    sdbValidateRows(db);
    for (const t of db.tables.values()) sdbValidateKeys(db, t);
    sdbValidateIntegrity(db);
    sdbValidateLimits(db);
    sdbValidateQueries(db);
    sdbValidateViews(db);
  }
  db.status = db.problems.some((p) => p.severity === 'error') ? 'readonly' : 'ok';
  return db;
}

/** Parse and validate a database file. */
function sdbLoadDatabase(text, name, path) {
  return sdbValidate(sdbParse(text, name, path));
}

function sdbValidateVersion(db) {
  const add = (severity, message) => db.problems.push(sdbProblem(severity, 'version', message, null, ['version']));
  if (db.version === undefined) {
    db.version = 1;
    return add('warning', 'No version key: read as version 1, and version: 1 is written on the next save');
  }
  if (!Number.isInteger(db.version) || db.version < 1) return add('error', 'version must be a whole number, such as 1');
  if (db.version > SDB_FORMAT_VERSION) add('error', `This file is version ${db.version}; update Simple DB to open it`);
}

// Primary keys: empty or bad keys, duplicates, then (autoindex) missing ids and next_id. Duplicates are found
// before missing ids are given, so a given id can never be the cause of a clash.
function sdbValidateKeys(db, t) {
  const f = t.primaryKey ? t.fields.find((x) => x.name === t.primaryKey) : null;
  if (!f || !sdbUsableType(f, db)) return;
  const tpath = ['tables', t.name];
  const err = (message, pos, path) => db.problems.push(sdbProblem('error', 'schema', message, pos, path));
  const repair = (message, pos, path) => db.problems.push(sdbProblem('warning', 'repair', message, pos, path));
  const auto = f.type === 'autoindex';
  const seen = new Map();
  const missing = [];
  t.rows.forEach((row, i) => {
    const raw = row.values[f.name];
    const v = sdbValidValue(f, raw, db);
    if (v === undefined) {
      if (auto && sdbIsEmpty(raw)) return missing.push([row, i]);
      const line = row.pos ? `at line ${row.pos.line}` : `${i + 1}`;
      return err(`${t.name} row ${line}: the primary key '${f.name}' is empty or not valid`, row.cellPos[f.name] || row.pos, tpath.concat('rows', i));
    }
    if (!seen.has(v)) return seen.set(v, row);
    const lines = `lines ${sdbLineOf(seen.get(v))} and ${sdbLineOf(row)}`;
    err(`${t.name}: two rows have ${f.name} ${v} (${lines})`, row.pos, tpath.concat('rows', i));
  });
  if (!auto) return;
  let largest = 0;
  for (const v of seen.keys()) largest = Math.max(largest, v);
  const stale = !Number.isInteger(t.nextId) || t.nextId <= largest;
  let next = stale ? largest + 1 : t.nextId;
  for (const [row, i] of missing) {
    row.values[f.name] = next;
    repair(`${t.name} row at line ${sdbLineOf(row)} has no ${f.name}; it gets ${f.name} ${next} on the next save`, row.pos, tpath.concat('rows', i));
    next += 1;
  }
  t.nextId = next;
  if (stale) repair(`${t.name}: next_id raised to ${next} on the next save`, t.pos, tpath.concat('next_id'));
}

function sdbLineOf(row) {
  return row.pos ? row.pos.line : '?';
}

function sdbValidateLimits(db) {
  for (const t of db.tables.values()) {
    const add = (message) => db.problems.push(sdbProblem('warning', 'limit', message, t.pos, ['tables', t.name]));
    if (t.fields.length > SDB_MAX_FIELDS) add(`${t.name} has ${t.fields.length} fields; the limit is ${SDB_MAX_FIELDS}, so no more can be added`);
    if (t.rows.length > SDB_MAX_ROWS) add(`${t.name} has ${t.rows.length} rows; the limit is ${SDB_MAX_ROWS}, so no more can be added`);
  }
}
/* @src src/core/serialize.js */
// Serialize (DESIGN §6.2): the model to YAML text, generated rather than patched, so the same data always gives the
// same file. It writes whatever model it is given; refusing a read-only database is the save pipeline's job.

const SDB_YAML_OUT = { indent: 2, indentSeq: true, lineWidth: 0, minContentWidth: 0, singleQuote: false, flowCollectionPadding: true, doubleQuotedMinMultiLineLength: Infinity };
const SDB_QUOTE_START = /^[-+.\d]/;
const SDB_QUOTE_WORDS = /^(y|n|yes|no|on|off|true|false|null|~)$/i;

// The library pads flow lists and flow maps alike; the file format (SPEC §11) pads maps, { id: 1 }, but not lists,
// [fantasy]. A flow list renders unpadded and a flow map padded, whatever they sit inside.
class SdbFlowSeq extends YAML.YAMLSeq {
  toString(ctx, onComment, onChompKeep) {
    return super.toString(ctx && Object.assign({}, ctx, { flowCollectionPadding: '' }), onComment, onChompKeep);
  }
}
class SdbFlowMap extends YAML.YAMLMap {
  toString(ctx, onComment, onChompKeep) {
    return super.toString(ctx && Object.assign({}, ctx, { flowCollectionPadding: ' ' }), onComment, onChompKeep);
  }
}

/** The database as YAML text, ending with a newline. */
function sdbSerialize(db) {
  const doc = new YAML.Document();
  const root = new YAML.YAMLMap();
  const put = (map, key, node, blank) => {
    const k = new YAML.Scalar(key);
    if (blank && map.items.length > 0) k.spaceBefore = true;
    map.items.push(new YAML.Pair(k, node));
  };
  put(root, 'version', new YAML.Scalar(SDB_FORMAT_VERSION));
  if (db.defaultTable !== undefined && db.defaultTable !== null) put(root, 'default_table', sdbSerString(db.defaultTable), true);
  if (db.defaultQuery !== undefined && db.defaultQuery !== null) put(root, 'default_query', sdbSerString(db.defaultQuery), true);
  const tables = new YAML.YAMLMap();
  if (db.tables.size === 0) tables.flow = true;
  for (const t of db.tables.values()) put(tables, t.name, sdbSerTable(t), true);
  put(root, 'tables', tables, true);
  if (db.queries.size > 0) {
    const queries = new YAML.YAMLMap();
    for (const q of db.queries.values()) put(queries, q.name, sdbSerQuery(q), true);
    put(root, 'queries', queries, true);
  }
  if (db.views.size > 0) {
    const views = new YAML.YAMLMap();
    for (const v of db.views.values()) put(views, v.name, sdbSerValue(v.settings, false), false);
    put(root, 'views', views, true);
  }
  doc.contents = root;
  const out = doc.toString(SDB_YAML_OUT);
  return out.endsWith('\n') ? out : out + '\n';
}

const SDB_BLOCK_SAFE = (s) => /^\S/.test(s) && !/^[ \t]+$/m.test(s) && !/\n\n$/.test(s);

// A string scalar: the library's choice of style, but double-quoted when it could be read back as something else. Text
// of several lines stays readable as a block where that reads back exactly (outside rows and lists, no stray spaces),
// and is otherwise quoted on one line.
function sdbSerString(s, forceQuote) {
  const node = new YAML.Scalar(s);
  if (forceQuote || (s.includes('\n') && !SDB_BLOCK_SAFE(s)) || SDB_QUOTE_START.test(s) || SDB_QUOTE_WORDS.test(s)) node.type = YAML.Scalar.QUOTE_DOUBLE;
  return node;
}

// Any plain value. Lists are always flow; maps are flow when flow is true (and everything inside a flow map is too).
function sdbSerValue(v, flow) {
  if (typeof v === 'string') return sdbSerString(v, flow && v.includes('\n'));
  if (Array.isArray(v)) {
    const seq = new SdbFlowSeq();
    seq.flow = true;
    for (const item of v) seq.items.push(sdbSerValue(item, true));
    return seq;
  }
  if (v && typeof v === 'object') {
    const map = flow ? new SdbFlowMap() : new YAML.YAMLMap();
    map.flow = flow;
    for (const [k, x] of Object.entries(v)) map.items.push(new YAML.Pair(new YAML.Scalar(k), sdbSerValue(x, flow)));
    return map;
  }
  return new YAML.Scalar(v === undefined ? null : v);
}

function sdbSerMap(entries) {
  const map = new YAML.YAMLMap();
  for (const [k, node] of entries) map.items.push(new YAML.Pair(new YAML.Scalar(k), node));
  return map;
}

function sdbSerTable(t) {
  const keyField = t.primaryKey ? t.fields.find((f) => f.name === t.primaryKey) : null;
  const auto = !!keyField && keyField.type === 'autoindex';
  const entries = [];
  if (t.label !== undefined && t.label !== null) entries.push(['label', sdbSerString(String(t.label))]);
  if (t.primaryKey && !auto) entries.push(['primary_key', sdbSerString(t.primaryKey)]);
  if (auto) entries.push(['next_id', new YAML.Scalar(t.nextId)]);
  const fields = sdbSerMap(t.fields.map((f) => [f.name, sdbSerField(f)]));
  if (t.fields.length === 0) fields.flow = true;
  entries.push(['fields', fields]);
  const rows = new YAML.YAMLSeq();
  for (const row of sdbSerSortRows(t, keyField)) rows.items.push(sdbSerRow(t, row));
  if (t.rows.length === 0) rows.flow = true;
  entries.push(['rows', rows]);
  return sdbSerMap(entries);
}

function sdbSerField(f) {
  const entries = [['type', sdbSerString(String(f.type))]];
  if (f.label !== undefined && f.label !== null) entries.push(['label', sdbSerString(String(f.label))]);
  const type = sdbFieldTypes[f.type];
  for (const key of type ? type.options : []) {
    const v = f.options[key];
    if (v === undefined || v === null) continue;
    // patterns is a block list of block entries; every other list in a field is flow.
    if (key === 'patterns' && Array.isArray(v)) {
      const seq = new YAML.YAMLSeq();
      for (const p of v) seq.items.push(sdbSerValue(p, false));
      entries.push([key, seq]);
    } else entries.push([key, sdbSerValue(v, false)]);
  }
  if (f.required === true) entries.push(['required', new YAML.Scalar(true)]);
  if (f.unique === true) entries.push(['unique', new YAML.Scalar(true)]);
  if (f.default !== undefined && f.default !== null) entries.push(['default', sdbSerValue(f.default, false)]);
  return sdbSerMap(entries);
}

// Rows in primary-key order: numbers numerically, text by code point. Rows without a usable key keep file order, last.
function sdbSerSortRows(t, keyField) {
  if (!keyField) return t.rows.slice();
  const k = keyField.name;
  const has = (r) => typeof r.values[k] === 'number' || typeof r.values[k] === 'string';
  const cmp = (a, b) => {
    const x = a.values[k];
    const y = b.values[k];
    if (typeof x === 'number' && typeof y === 'number') return x - y;
    if (typeof x === 'number') return -1;
    if (typeof y === 'number') return 1;
    return sdbCompareCodePoints(x, y);
  };
  return t.rows.filter(has).sort(cmp).concat(t.rows.filter((r) => !has(r)));
}

function sdbSerRow(t, row) {
  const map = new SdbFlowMap();
  map.flow = true;
  const add = (k, node) => map.items.push(new YAML.Pair(new YAML.Scalar(k), node));
  for (const f of t.fields) {
    const v = row.values[f.name];
    if (v === null || v === undefined) continue;
    add(f.name, sdbSerCell(f, v));
  }
  for (const [k, v] of Object.entries(row.extra)) add(k, sdbSerValue(v, true));
  return map;
}

function sdbSerCell(f, v) {
  if (typeof v === 'string') return sdbSerString(v, f.type === 'date' || f.type === 'datetime' || v.includes('\n'));
  const decimals = f.type === 'float' ? f.options.decimals : undefined;
  if (typeof v === 'number' && Number.isInteger(decimals) && decimals > 0) {
    const node = new YAML.Scalar(v);
    node.minFractionDigits = decimals;
    return node;
  }
  return sdbSerValue(v, true);
}

function sdbSerQuery(q) {
  const entries = [];
  if (q.description !== undefined && q.description !== null) entries.push(['description', sdbSerString(String(q.description))]);
  if (typeof q.sql === 'string') {
    const sql = sdbSerString(q.sql);
    if (q.sql.includes('\n') && SDB_BLOCK_SAFE(q.sql)) sql.type = YAML.Scalar.BLOCK_LITERAL;
    entries.push(['sql', sql]);
  }
  if (q.view !== undefined && q.view !== null) entries.push(['view', sdbSerString(String(q.view))]);
  return sdbSerMap(entries);
}
/* @src src/core/mutate.js */
// Row mutations (DESIGN §9, SPEC §4–§5): find, insert, update and delete rows on a Database in place, inside a save's
// mutate callback. Deletes follow on_delete: restrict (the only rule in v1); keys other rows point at can't change.
// New tag values grow the field's options in the same save. Pure.

/** The row whose primary key is pk, or null. */
function sdbFindRow(table, pk) {
  if (!table || !table.primaryKey) return null;
  return table.rows.find((r) => r.values[table.primaryKey] === pk) || null;
}

// Every ref field that targets tableName: [{ table, field }].
function sdbRefsTo(db, tableName) {
  const out = [];
  for (const t of db.tables.values()) {
    for (const f of t.fields) {
      if (f.type === 'ref' && (f.options || {}).table === tableName) out.push({ table: t, field: f });
    }
  }
  return out;
}

/** Whether any ref field targeting tableName holds pk. */
function sdbKeyIsReferenced(db, tableName, pk) {
  return sdbRefsTo(db, tableName).some(({ table, field }) => table.rows.some((r) => r.values[field.name] === pk));
}

/** The values a new row starts with: fixed defaults, today and now resolved, and the next id. */
function sdbDefaultValues(db, tableName, now) {
  const t = db.tables.get(tableName);
  const out = {};
  for (const f of t.fields) {
    if (f.type === 'autoindex') {
      out[f.name] = Number.isInteger(t.nextId) ? t.nextId : 1;
      continue;
    }
    const d = f.default;
    if (d === undefined || d === null) continue;
    if (f.type === 'date' && d === 'today') out[f.name] = sdbTodayString(now);
    else if (f.type === 'datetime' && d === 'now') out[f.name] = sdbNowString(now);
    else out[f.name] = Array.isArray(d) ? d.slice() : d;
  }
  return out;
}

/** Append new values of tags fields to their options, creating the list when the field has none (SPEC §4). */
function sdbGrowTags(table, values) {
  for (const f of table.fields) {
    if (f.type !== 'tags' || !Array.isArray(values[f.name])) continue;
    if (!Array.isArray(f.options.options)) {
      // No options yet: start from the tags the rows already use, in row order, so none is left out.
      f.options.options = [];
      for (const r of table.rows) {
        const used = r.values[f.name];
        if (Array.isArray(used)) for (const v of used) if (typeof v === 'string' && !f.options.options.includes(v)) f.options.options.push(v);
      }
    }
    for (const v of values[f.name]) if (!f.options.options.includes(v)) f.options.options.push(v);
  }
}

function sdbTableOrThrow(db, tableName) {
  const t = db.tables.get(tableName);
  if (!t) throw new Error(`No table '${tableName}'`);
  return t;
}

/** Add a row; returns its primary key. An autoindex table gives it the next id. */
function sdbInsertRow(db, tableName, values) {
  const t = sdbTableOrThrow(db, tableName);
  if (t.rows.length >= SDB_MAX_ROWS) throw new Error(`${t.name} has ${SDB_MAX_ROWS} rows, the limit`);
  const keyField = t.fields.find((f) => f.name === t.primaryKey);
  const vals = {};
  for (const f of t.fields) {
    const v = values[f.name];
    if (f.type === 'autoindex' || sdbIsEmpty(v)) continue;
    vals[f.name] = Array.isArray(v) ? v.slice() : v;
  }
  if (keyField && keyField.type === 'autoindex') {
    const id = Number.isInteger(t.nextId) ? t.nextId : 1;
    vals[keyField.name] = id;
    t.nextId = id + 1;
  }
  sdbGrowTags(t, vals);
  t.rows.push({ values: vals, extra: {}, pos: null, cellPos: {} });
  return keyField ? vals[keyField.name] : null;
}

/** Change fields of the row with key pk; an empty value removes the field from the row. */
function sdbUpdateRow(db, tableName, pk, changes) {
  const t = sdbTableOrThrow(db, tableName);
  const row = sdbFindRow(t, pk);
  if (!row) throw new Error('That row no longer exists');
  const keyName = t.primaryKey;
  if (keyName && Object.prototype.hasOwnProperty.call(changes, keyName) && changes[keyName] !== pk) {
    const keyField = t.fields.find((f) => f.name === keyName);
    if (!keyField || keyField.type === 'autoindex' || sdbKeyIsReferenced(db, tableName, pk)) {
      throw new Error("The key can't change: other rows refer to this row");
    }
  }
  for (const f of t.fields) {
    if (!Object.prototype.hasOwnProperty.call(changes, f.name)) continue;
    const v = changes[f.name];
    if (sdbIsEmpty(v)) delete row.values[f.name];
    else row.values[f.name] = Array.isArray(v) ? v.slice() : v;
  }
  sdbGrowTags(t, changes);
}

/** What deleting a row would do: the row and the rows that block it (restrict). message: null when free to delete. */
function sdbPlanDelete(db, tableName, pk) {
  const t = sdbTableOrThrow(db, tableName);
  const row = sdbFindRow(t, pk);
  const blockers = [];
  for (const { table, field } of sdbRefsTo(db, tableName)) {
    const keys = table.rows
      .filter((r) => r.values[field.name] === pk && !(table === t && r === row))
      .map((r) => (table.primaryKey ? r.values[table.primaryKey] : null));
    if (keys.length) blockers.push({ table: table.name, field: field.name, keys });
  }
  const sentences = blockers.map((b) => {
    const n = b.keys.length;
    return `${n} ${n === 1 ? 'row' : 'rows'} in ${sdbTableLabel(db.tables.get(b.table))} ${n === 1 ? 'refers' : 'refer'} to this row in ${sdbTableLabel(t)}.`;
  });
  return { row, blockers, message: sentences.length ? `${sentences.join(' ')} Delete or reassign them first.` : null };
}

/**
 * Delete the row with key pk; refused while other rows refer to it. Returns what sdbRestoreRow needs to put it back:
 * { row, index, errors, fields } (errors: the problems the row already had, which don't stop an undo; fields: the columns
 * as they were).
 */
function sdbDeleteRow(db, tableName, pk) {
  const t = sdbTableOrThrow(db, tableName);
  const plan = sdbPlanDelete(db, tableName, pk);
  if (!plan.row) throw new Error('That row no longer exists');
  if (plan.message) throw new Error(plan.message);
  const { errors } = sdbCheckRowValues(db, tableName, plan.row.values, pk);
  const index = t.rows.indexOf(plan.row);
  t.rows.splice(index, 1);
  return { row: plan.row, index, errors, fields: t.fields.map(({ name, label, type }) => ({ name, label, type })) };
}

/**
 * Put a deleted row back where it was, with its key. The columns may have changed since: a value is converted as a
 * change of type would convert it, a new column gets its default, and a column that has gone is left out. Returns the
 * labels of the columns left out that had a value. Throws when the row no longer fits (SPEC §14.7).
 */
function sdbRestoreRow(db, tableName, { row, index, errors, fields }) {
  const t = sdbTableOrThrow(db, tableName);
  if (t.rows.length >= SDB_MAX_ROWS) throw new Error(`${sdbTableLabel(t)} has ${SDB_MAX_ROWS} rows, the limit`);
  if (t.primaryKey && sdbFindRow(t, row.values[t.primaryKey])) throw new Error('another row now has its place');
  const values = Object.assign({}, row.values);
  const same = new Set();
  for (const f of t.fields) {
    const old = fields.find((x) => x.name === f.name);
    if (old && old.type === f.type) same.add(f.name);
    else if (!old && f.default !== undefined && f.default !== null) values[f.name] = sdbDefaultFor(f, new Date());
    else if (old) {
      const r = sdbConvertValue(values[f.name], f, db);
      if (r.ok) values[f.name] = r.value;
    }
  }
  const gone = fields.filter((x) => !t.fields.some((f) => f.name === x.name));
  const lost = gone.filter((x) => !sdbIsEmpty(values[x.name])).map(sdbColumnLabel);
  for (const x of gone) delete values[x.name];
  const now = sdbCheckRowValues(db, tableName, values, null).errors;
  for (const f of t.fields) {
    if (same.has(f.name) && now[f.name] && now[f.name] !== errors[f.name]) throw new Error(`${sdbColumnLabel(f)}: ${now[f.name]}`);
  }
  t.rows.splice(Math.min(index, t.rows.length), 0, Object.assign({}, row, { values }));
  return lost;
}
/* @src src/core/row-check.js */
// Checking one row before it is saved (SPEC §4 "Validation on save", §5 integrity): the same rules as load-time
// validation, for a single row, so a form or an inline edit can refuse a bad value before writing. Pure.

/**
 * Check a row's raw values for tableName. pk: the row being edited, or null for a new row.
 * Returns { values (checked, empty → null), errors: { field: message } }.
 */
function sdbCheckRowValues(db, tableName, values, pk) {
  const t = db.tables.get(tableName);
  const out = { values: {}, errors: {} };
  if (!t) return out;
  const editing = pk === null || pk === undefined ? null : sdbFindRow(t, pk);
  for (const f of t.fields) {
    let raw = values[f.name];
    // Spaces alone count as empty; a text key is trimmed, so ' UK' can't sit beside 'UK'.
    if (typeof raw === 'string' && (raw.trim() === '' || (f.type === 'text' && f.name === t.primaryKey))) raw = raw.trim();
    if (f.type === 'autoindex') {
      out.values[f.name] = sdbIsEmpty(raw) ? null : raw;
      continue;
    }
    if (sdbIsEmpty(raw)) {
      out.values[f.name] = null;
      if (f.required === true || f.name === t.primaryKey) out.errors[f.name] = 'is required';
      continue;
    }
    const type = sdbUsableType(f, db);
    let value = raw;
    if (type) {
      const r = type.check(raw, f, db);
      if (!r.ok) {
        out.values[f.name] = raw;
        out.errors[f.name] = r.message;
        continue;
      }
      value = r.value;
    }
    out.values[f.name] = value;
    if ((f.unique === true || f.name === t.primaryKey) && !Array.isArray(value)) {
      const other = t.rows.find((r) => r !== editing && r.values[f.name] === value);
      if (other) {
        out.errors[f.name] = `already used by row ${t.primaryKey ? other.values[t.primaryKey] : '?'}`;
        continue;
      }
    }
    if (f.type === 'ref') {
      const targetName = (f.options || {}).table;
      if (!sdbFindRow(db.tables.get(targetName), value)) out.errors[f.name] = `no row in ${targetName} has this key`;
    }
  }
  return out;
}
/* @src src/core/convert.js */
// Converting values for a schema type change (SPEC §9 "Change a field's type"): each value is converted where it can
// be; one that can't is left as it was and listed, and validation flags it. Pure.

const SDB_TRUE_WORDS = ['true', 'yes', 'y', '1'];
const SDB_FALSE_WORDS = ['false', 'no', 'n', '0'];

// A candidate value for the new type, before the type's own check. undefined: no candidate.
function sdbConvertCandidate(v, type) {
  const text = Array.isArray(v) ? v.join(', ') : String(v);
  const trimmed = text.trim();
  switch (type) {
    case 'text':
    case 'image':
    case 'choice':
      return Array.isArray(v) ? text : typeof v === 'string' ? v : text;
    case 'link':
      if (typeof v !== 'string') return undefined;
      return v.startsWith('[[') ? v : `[[${trimmed}]]`;
    case 'number':
    case 'float':
    case 'autoindex': {
      if (typeof v === 'number') return v;
      if (typeof v !== 'string' || !/^[-+]?(\d+(\.\d*)?|\.\d+)$/.test(trimmed)) return undefined;
      return Number(trimmed);
    }
    case 'boolean': {
      if (typeof v === 'boolean') return v;
      const w = trimmed.toLowerCase();
      if (SDB_TRUE_WORDS.includes(w)) return true;
      if (SDB_FALSE_WORDS.includes(w)) return false;
      return undefined;
    }
    case 'tags':
    case 'multichoice':
      if (Array.isArray(v)) return v.map(String);
      return trimmed.split(',').map((s) => s.trim()).filter((s) => s !== '');
    case 'date':
      return typeof v === 'string' && sdbIsDateTime(v) ? v.slice(0, 10) : v;
    case 'datetime':
      return typeof v === 'string' && sdbIsDate(v) ? `${v} 00:00` : v;
    case 'ref': {
      if (typeof v === 'string' && /^[-+]?\d+$/.test(trimmed)) return Number(trimmed);
      return v;
    }
    default:
      return v;
  }
}

/** Convert a value to toField's type: { ok: true, value } or { ok: false } (the value is then kept as it was). */
function sdbConvertValue(value, toField, db) {
  if (value === null || value === undefined) return { ok: true, value: null };
  let candidate = sdbConvertCandidate(value, toField.type);
  if (candidate === undefined) return { ok: false };
  const type = sdbFieldTypes[toField.type];
  if (!type) return { ok: false };
  let r = type.check(candidate, toField, db);
  // A ref to a text key: a number that looked like a key goes back to text.
  if (!r.ok && toField.type === 'ref' && typeof candidate === 'number') {
    candidate = String(candidate);
    r = type.check(candidate, toField, db);
  }
  return r.ok ? { ok: true, value: r.value } : { ok: false };
}
/* @src src/core/schema-ops.js */
// Schema operations (SPEC §9 "Schema changes on tables with data", DESIGN §9.3): apply staged changes to a Database
// in place, in order. Keys that name a field or table follow a rename (primary_key, display, table, default_table,
// and saved queries and views when asked); a key field can't be removed or change type; an autoindex field comes
// only with a new table. The first refused operation throws, so a save never half-applies. Pure.

/** A FieldDef in the shape parse.js makes. */
function sdbNewField(spec) {
  return {
    name: spec.name, type: spec.type, label: typeof spec.label === 'string' && spec.label !== '' ? spec.label : undefined,
    required: spec.required === true, unique: spec.unique === true, default: spec.default,
    options: Object.assign({}, spec.options || {}), pos: null, keyPos: {},
  };
}

/** Apply ops to db in place. ctx: { now: Date, updateQueries: boolean }. Returns { failed } (values not converted). */
function sdbApplySchemaOps(db, ops, ctx = {}) {
  const run = { db, now: ctx.now || new Date(), updateQueries: ctx.updateQueries !== false, failed: [] };
  for (const op of ops) {
    const fn = SDB_SCHEMA_OPS[op.op];
    if (!fn) throw new Error(`Unknown change '${op.op}'`);
    fn(run, op);
  }
  return { failed: run.failed };
}

function sdbOpTable(db, name) {
  const t = db.tables.get(name);
  if (!t) throw new Error(`No table called ${name}`);
  return t;
}

function sdbOpField(t, name) {
  const f = t.fields.find((x) => x.name === name);
  if (!f) throw new Error(`${t.name} has no field called ${name}`);
  return f;
}

function sdbOpName(name) {
  if (typeof name !== 'string' || !SDB_NAME_RE.test(name)) throw new Error(sdbSchemaBadName(String(name)));
}

function sdbOpType(type) {
  if (type === 'autoindex') throw new Error('An autoindex field comes only with a new table');
  if (typeof type !== 'string' || !Object.prototype.hasOwnProperty.call(sdbFieldTypes, type)) throw new Error(`Unknown field type '${type}'`);
}

// A default as a row value: today and now resolved.
function sdbDefaultFor(f, now) {
  if (f.type === 'date' && f.default === 'today') return sdbTodayString(now);
  if (f.type === 'datetime' && f.default === 'now') return sdbNowString(now);
  return Array.isArray(f.default) ? f.default.slice() : f.default;
}

// Ref fields (in any table) that point at tableName: [{ table, field }].
function sdbOpRefsTo(db, tableName) {
  const out = [];
  for (const t of db.tables.values()) {
    for (const f of t.fields) if (f.type === 'ref' && (f.options || {}).table === tableName) out.push({ table: t, field: f });
  }
  return out;
}

// Saved query SQL after a rename, worked out against the schema as it is before the rename. Unbindable SQL stays.
function sdbOpRenamedQueries(run, rename) {
  if (!run.updateQueries) return [];
  const out = [];
  for (const q of run.db.queries.values()) {
    if (typeof q.sql !== 'string') continue;
    const next = sdbRenameInSql(run.db, q.sql, rename);
    if (next !== null && next !== q.sql) out.push([q, next]);
  }
  return out;
}

const SDB_SCHEMA_OPS = {
  addTable(run, op) {
    const db = run.db;
    sdbOpName(op.table);
    if (db.tables.has(op.table)) throw new Error(`There is already a table called ${op.table}`);
    const key = op.key || { name: 'id', type: 'autoindex' };
    sdbOpName(key.name);
    if (!['autoindex', 'text', 'number'].includes(key.type)) throw new Error('A table key is an autoindex, text or number field');
    const auto = key.type === 'autoindex';
    db.tables.set(op.table, {
      name: op.table, label: typeof op.label === 'string' && op.label ? op.label : undefined,
      fields: [sdbNewField({ name: key.name, type: key.type, required: !auto, unique: !auto })],
      primaryKey: key.name, nextId: auto ? 1 : undefined, rows: [], pos: null, unknownKeys: [],
    });
  },

  removeTable(run, op) {
    const db = run.db;
    const t = sdbOpTable(db, op.table);
    const refs = sdbOpRefsTo(db, t.name).filter((r) => r.table !== t).map((r) => `${r.table.name}.${r.field.name}`);
    if (refs.length) throw new Error(`${t.name} can't be removed: ${refs.join(', ')} ${refs.length === 1 ? 'refers' : 'refer'} to it`);
    db.tables.delete(t.name);
    if (db.defaultTable === t.name) db.defaultTable = undefined;
  },

  renameTable(run, op) {
    const db = run.db;
    const t = sdbOpTable(db, op.table);
    if (op.to === t.name) return;
    sdbOpName(op.to);
    if (db.tables.has(op.to)) throw new Error(`There is already a table called ${op.to}`);
    const queries = sdbOpRenamedQueries(run, { table: t.name, to: op.to });
    const old = t.name;
    const entries = [...db.tables.entries()].map(([k, v]) => (k === old ? [op.to, v] : [k, v]));
    db.tables.clear();
    for (const [k, v] of entries) db.tables.set(k, v);
    t.name = op.to;
    for (const { field } of sdbOpRefsTo(db, old)) field.options.table = op.to;
    if (db.defaultTable === old) db.defaultTable = op.to;
    for (const [q, sql] of queries) q.sql = sql;
  },

  addField(run, op) {
    const t = sdbOpTable(run.db, op.table);
    const spec = op.field || {};
    sdbOpName(spec.name);
    if (t.fields.some((f) => f.name === spec.name)) throw new Error(`${t.name} already has a field called ${spec.name}`);
    sdbOpType(spec.type);
    if (t.fields.length >= SDB_MAX_FIELDS) throw new Error(`${t.name} can't have more than ${SDB_MAX_FIELDS} fields`);
    const f = sdbNewField(spec);
    t.fields.push(f);
    if (f.default === undefined || f.default === null) return;
    for (const row of t.rows) if (sdbIsEmpty(row.values[f.name])) row.values[f.name] = sdbDefaultFor(f, run.now);
  },

  removeField(run, op) {
    const t = sdbOpTable(run.db, op.table);
    const f = sdbOpField(t, op.field);
    if (f.name === t.primaryKey) throw new Error(`${t.name}.${f.name} can't be removed: it is the table's key`);
    t.fields.splice(t.fields.indexOf(f), 1);
    for (const row of t.rows) delete row.values[f.name];
    for (const { field } of sdbOpRefsTo(run.db, t.name)) if (field.options.display === f.name) delete field.options.display;
  },

  renameField(run, op) {
    const t = sdbOpTable(run.db, op.table);
    const f = sdbOpField(t, op.field);
    if (op.to === f.name) return;
    sdbOpName(op.to);
    if (t.fields.some((x) => x.name === op.to)) throw new Error(`${t.name} already has a field called ${op.to}`);
    const queries = sdbOpRenamedQueries(run, { table: t.name, field: f.name, to: op.to });
    const old = f.name;
    for (const row of t.rows) {
      if (!Object.prototype.hasOwnProperty.call(row.values, old)) continue;
      row.values[op.to] = row.values[old];
      delete row.values[old];
    }
    f.name = op.to;
    if (t.primaryKey === old) t.primaryKey = op.to;
    for (const { field } of sdbOpRefsTo(run.db, t.name)) if (field.options.display === old) field.options.display = op.to;
    for (const [q, sql] of queries) q.sql = sql;
    if (!run.updateQueries) return;
    for (const v of run.db.views.values()) {
      const s = v.settings;
      if (!s || typeof s !== 'object') continue;
      if (Array.isArray(s.fields)) s.fields = s.fields.map((x) => (x === old ? op.to : x));
      if (Array.isArray(s.sort)) for (const item of s.sort) if (item && item.field === old) item.field = op.to;
    }
  },

  changeType(run, op) {
    const t = sdbOpTable(run.db, op.table);
    const f = sdbOpField(t, op.field);
    if (f.name === t.primaryKey) throw new Error(`${t.name}.${f.name} can't change type: it is the table's key`);
    sdbOpType(op.type);
    const next = Object.assign({}, f, { type: op.type, options: Object.assign({}, op.options || {}) });
    const keys = [];
    for (const row of t.rows) {
      const v = row.values[f.name];
      if (sdbIsEmpty(v)) continue;
      const r = sdbConvertValue(v, next, run.db);
      if (!r.ok) keys.push(t.primaryKey ? row.values[t.primaryKey] : null);
      else if (r.value === null) delete row.values[f.name];
      else row.values[f.name] = r.value;
    }
    f.type = op.type;
    f.options = next.options;
    if (f.default !== undefined && f.default !== null) {
      const word = f.default === 'today' || f.default === 'now';
      const fits = word ? SDB_DEFAULT_WORDS[f.type] === f.default : sdbConvertValue(f.default, f, run.db);
      if (word ? !fits : !fits.ok) f.default = undefined;
      else if (!word) f.default = fits.value;
    }
    if (keys.length) run.failed.push({ table: t.name, field: f.name, keys });
  },

  changeField(run, op) {
    const t = sdbOpTable(run.db, op.table);
    const f = sdbOpField(t, op.field);
    const set = op.set || {};
    if ('label' in set) f.label = typeof set.label === 'string' && set.label !== '' ? set.label : undefined;
    if ('required' in set) f.required = set.required === true;
    if ('unique' in set) f.unique = set.unique === true;
    if ('default' in set) f.default = set.default === '' || set.default === null ? undefined : set.default;
    if ('options' in set) f.options = Object.assign({}, set.options || {});
  },

  reorder(run, op) {
    const t = sdbOpTable(run.db, op.table);
    const order = Array.isArray(op.order) ? op.order : [];
    const same = order.length === t.fields.length && new Set(order).size === order.length && order.every((n) => t.fields.some((f) => f.name === n));
    if (!same) throw new Error(`The new order must list every field of ${t.name} once`);
    t.fields = order.map((n) => t.fields.find((f) => f.name === n));
  },
};

/** One line for the staged list. */
function sdbDescribeOp(op) {
  switch (op.op) {
    case 'addTable': return `Add table ${op.table}`;
    case 'removeTable': return `Remove table ${op.table}`;
    case 'renameTable': return `Rename table ${op.table} to ${op.to}`;
    case 'addField': return `Add field ${op.table}.${op.field.name} (${op.field.type})`;
    case 'removeField': return `Remove field ${op.table}.${op.field}`;
    case 'renameField': return `Rename field ${op.table}.${op.field} to ${op.to}`;
    case 'changeType': return `Change ${op.table}.${op.field} to ${op.type}`;
    case 'changeField': return `Change ${op.table}.${op.field}`;
    case 'reorder': return `Reorder fields of ${op.table}`;
    default: return op.op;
  }
}
/* @src src/core/schema-impact.js */
// The impact report for staged schema changes (SPEC §9: "The schema editor shows what each change affects before it
// is saved"). The changes are applied to a copy, which is written out and loaded again, so every load-time rule
// checks the result: a new error refuses the change (the file would become read-only), new warnings are listed, and
// each change adds its own lines (rows losing values, failed conversions, display cleared, queries and views). Pure.

const SDB_REPORT_WARNINGS = 10;

/** Analyse ops against db: { ok, items: [{ level, message }], db (the result, or null when refused) }. */
function sdbAnalyseSchemaOps(db, ops, ctx = {}) {
  const load = (d) => sdbLoadDatabase(sdbSerialize(d), db.name, db.path);
  const before = load(db);
  const step = load(db);
  const items = [];
  try {
    for (const op of ops) {
      items.push(...sdbOpImpact(step, op, ctx));
      const { failed } = sdbApplySchemaOps(step, [op], ctx);
      for (const f of failed) {
        const n = f.keys.length;
        items.push({ level: 'warn', message: `${f.table}.${f.field}: ${n} ${n === 1 ? "row couldn't" : "rows couldn't"} be converted and ${n === 1 ? 'is' : 'are'} kept as ${n === 1 ? 'it was' : 'they were'} (${n === 1 ? 'row' : 'rows'} ${f.keys.join(', ')})` });
      }
    }
  } catch (e) {
    return { ok: false, items: [{ level: 'refuse', message: e.message }], db: null };
  }
  const after = load(step);
  const known = new Set(before.problems.map((p) => p.message));
  const fresh = after.problems.filter((p) => !known.has(p.message));
  const refusals = fresh.filter((p) => p.severity === 'error').map((p) => ({ level: 'refuse', message: `This would make the file read-only: ${sdbProblemText(p)}` }));
  const warnings = fresh.filter((p) => p.severity !== 'error');
  for (const p of warnings.slice(0, SDB_REPORT_WARNINGS)) items.push({ level: 'warn', message: p.message });
  if (warnings.length > SDB_REPORT_WARNINGS) items.push({ level: 'warn', message: `…and ${warnings.length - SDB_REPORT_WARNINGS} more warnings` });
  return { ok: refusals.length === 0, items: refusals.concat(items), db: refusals.length ? null : after };
}

// Lines for one op, worked out on the schema as it is just before that op.
function sdbOpImpact(db, op, ctx) {
  const out = [];
  const t = db.tables.get(op.table);
  if (!t) return out;
  const update = ctx.updateQueries !== false;
  const rename = op.op === 'renameField' || op.op === 'renameTable';
  const field = op.op === 'removeField' || op.op === 'renameField' ? op.field : null;
  if (op.op === 'removeField') {
    const n = t.rows.filter((r) => !sdbIsEmpty(r.values[op.field])).length;
    if (n) out.push({ level: 'info', message: `${t.name}.${op.field}: ${n} ${n === 1 ? 'row loses its value' : 'rows lose their value'}` });
    for (const ref of sdbOpRefsTo(db, t.name)) {
      if (ref.field.options.display === op.field) {
        out.push({ level: 'info', message: `${ref.table.name}.${ref.field.name} will show keys, because its display field ${op.field} is removed` });
      }
    }
  }
  if (op.op === 'removeTable') {
    const n = t.rows.length;
    out.push({ level: 'info', message: `${t.name}: ${n} ${n === 1 ? 'row is' : 'rows are'} deleted` });
  }
  if (op.op === 'removeField' || op.op === 'removeTable' || rename) {
    const named = field ? `${t.name}.${field}` : t.name;
    for (const q of db.queries.values()) {
      const refs = typeof q.sql === 'string' ? sdbQueryRefs(db, q.sql) : null;
      if (!refs) continue;
      const uses = refs.some((r) => r.table === t.name && (field ? r.kind === 'field' && r.field === field : r.kind === 'table'));
      if (!uses) continue;
      out.push(rename && update
        ? { level: 'info', message: `Saved query '${q.name}' will be updated` }
        : { level: 'warn', message: `Saved query '${q.name}' uses ${named} and will break` });
    }
  }
  if (field) {
    for (const v of db.views.values()) {
      const s = v.settings && typeof v.settings === 'object' ? v.settings : {};
      const uses = (Array.isArray(s.fields) && s.fields.includes(field)) || (Array.isArray(s.sort) && s.sort.some((x) => x && x.field === field));
      if (!uses) continue;
      out.push(rename && update
        ? { level: 'info', message: `Saved view '${v.name}' will be updated` }
        : { level: 'warn', message: `Saved view '${v.name}' uses ${field} and will need changing` });
    }
  }
  return out;
}
/* @src src/core/simple-columns.js */
// Columns in the words of the simple path (SPEC §14): what a column is called on screen, and what a row is called.

/** A column's name on screen: its label, else its name in the file. */
function sdbColumnLabel(field) {
  return typeof field.label === 'string' && field.label !== '' ? field.label : field.name;
}

/** A table's name on screen: its label, else its name in the file. */
function sdbTableLabel(table) {
  return typeof table.label === 'string' && table.label !== '' ? table.label : table.name;
}

/** A row's name on screen: its first text column with a value, else its key. Ids aren't shown, so 'Row 3' is a last resort. */
function sdbRowTitle(table, row) {
  const f = table.fields.find((x) => x.type === 'text' && typeof row.values[x.name] === 'string' && row.values[x.name].trim() !== '');
  const text = f ? row.values[f.name].trim().split('\n')[0] : `Row ${table.primaryKey ? row.values[table.primaryKey] : ''}`;
  return text.length > 80 ? `${text.slice(0, 79)}…` : text;
}

/** What a column can hold, as the column menu offers it. Number covers number and float (see sdbSimpleType). */
const SDB_SIMPLE_TYPES = [
  { id: 'text', label: 'Text' }, { id: 'number', label: 'Number' }, { id: 'boolean', label: 'Yes or no' }, { id: 'date', label: 'Date' },
  { id: 'choice', label: 'Pick one' }, { id: 'tags', label: 'Tags' }, { id: 'image', label: 'Image' }, { id: 'link', label: 'Link to a note' },
];
const SDB_OTHER_TYPE_LABELS = {
  datetime: 'Date and time', multichoice: 'Several from a list', ref: 'Link to another table', autoindex: 'Row number',
};

/** The simple type a field's type counts as: float is a number with decimal places. */
function sdbSimpleType(field) {
  return field.type === 'float' ? 'number' : field.type;
}

/** What a column holds, in the words of the simple path. */
function sdbTypeLabel(field) {
  const t = SDB_SIMPLE_TYPES.find((x) => x.id === sdbSimpleType(field));
  return t ? t.label : SDB_OTHER_TYPE_LABELS[field.type] || String(field.type);
}

/** A name for the file made from what someone typed: "Rating (1-5)" is rating_1_5. fallback when no letters are left. */
function sdbSlug(label, fallback) {
  const s = String(label).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  if (s === '') return fallback;
  return /^[0-9]/.test(s) ? `n_${s}` : s;
}

/** A new column's (or table's) name in the file: never a word the query language uses, nor one of taken (ignoring case). */
function sdbColumnName(label, taken, fallback = 'column') {
  const used = new Set(taken.map((n) => n.toLowerCase()));
  const base = sdbSlug(label, fallback);
  let name = base;
  for (let n = 2; used.has(name) || SDB_QUERY_KEYWORDS.has(name.toUpperCase()); n++) name = `${base}_${n}`;
  return name;
}

/** Why label can't be the name of a column of table, or null. except: the column being renamed. */
function sdbLabelProblem(table, label, except) {
  const want = String(label).trim().toLowerCase();
  if (want === '') return 'Give the column a name';
  const clash = table.fields.find((f) => f.type !== 'autoindex' && (!except || f.name !== except.name) && sdbColumnLabel(f).toLowerCase() === want);
  return clash ? `There is already a column called ${sdbColumnLabel(clash)}` : null;
}

/** The different values in a column, as text, in row order; a list counts each of its items. */
function sdbDistinctValues(table, field) {
  const out = new Set();
  for (const row of table.rows) {
    const v = row.values[field.name];
    for (const x of Array.isArray(v) ? v : [v]) if (!sdbIsEmpty(x)) out.add(String(x).trim());
  }
  out.delete('');
  return [...out];
}

/**
 * The schema operations that make field hold what was chosen: choice is { type (a SDB_SIMPLE_TYPES id), decimals?,
 * multiline?, choices? }. [] when nothing changes. Options the simple path doesn't show are kept.
 */
function sdbSimpleTypeOps(table, field, choice) {
  const type = choice.type === 'number' && choice.decimals ? 'float' : choice.type;
  const old = field.options || {};
  const options = {};
  const keep = sdbSimpleType(field) === choice.type ? sdbFieldTypes[type].options : [];
  for (const k of keep) if (old[k] !== undefined) options[k] = old[k];
  if (type === 'text') {
    if (choice.multiline) options.multiline = true;
    else delete options.multiline;
  }
  if (type === 'choice') options.options = choice.choices.slice();
  const ops = [];
  if (type !== field.type) ops.push({ op: 'changeType', table: table.name, field: field.name, type, options });
  else if (JSON.stringify(options) !== JSON.stringify(old)) ops.push({ op: 'changeField', table: table.name, field: field.name, set: { options } });
  // A default that is no longer one of the choices would make the file read-only.
  if (type === 'choice' && field.type === 'choice' && field.default !== undefined && !options.options.includes(field.default)) {
    ops.unshift({ op: 'changeField', table: table.name, field: field.name, set: { default: null } });
  }
  return ops;
}
/* @src src/core/csv.js */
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
/* @src src/core/csv-import.js */
// CSV import rules (SPEC §9, the M9 design): map the header to fields, convert each cell as the form would, resolve
// refs by key then by display text, keep free autoindex ids, check each row like the form, and insert the valid rows.
// The preview runs this on a copy; the save runs it again on its own copy, so the two can't disagree. Pure.

const SDB_CSV_TRUE = ['true', 'yes', '1'];
const SDB_CSV_FALSE = ['false', 'no', '0'];

/** Each header's field: exact name, then name ignoring case, then label ignoring case. { mapping } or { message }. */
function sdbCsvMapping(t, header) {
  const low = (s) => String(s).toLowerCase();
  const find = (h) => t.fields.find((f) => f.name === h)
    || t.fields.find((f) => low(f.name) === low(h))
    || t.fields.find((f) => typeof f.label === 'string' && low(f.label) === low(h));
  const used = new Set();
  const mapping = [];
  for (const raw of header) {
    const column = String(raw).trim();
    const f = column === '' ? null : find(column);
    if (f && used.has(f.name)) return { message: `Column '${column}' appears twice` };
    if (f) used.add(f.name);
    mapping.push({ column, field: f ? f.name : null });
  }
  if (used.size === 0) {
    const semi = header.length === 1 && String(header[0]).includes(';') ? "; the file may use semicolons, which Simple DB doesn't read" : '';
    return { message: `No columns match the columns of ${sdbTableLabel(t)}${semi}` };
  }
  return { mapping };
}

/** A trimmed, non-empty cell as the value the form would read for this field type. */
function sdbCsvCell(field, cell) {
  if (field.type === 'number' || field.type === 'float') return sdbReadNumber(cell);
  if (field.type === 'boolean') {
    const w = cell.toLowerCase();
    if (SDB_CSV_TRUE.includes(w)) return true;
    if (SDB_CSV_FALSE.includes(w)) return false;
    return cell;
  }
  if (field.type === 'tags' || field.type === 'multichoice') return cell.split(';').map((s) => s.trim()).filter((s) => s !== '');
  return cell;
}

/** A ref cell: { key, text } from a matching key, else a single matching display text; or { error }. */
function sdbCsvRef(db, field, cell) {
  const label = sdbColumnLabel(field);
  const target = db.tables.get((field.options || {}).table);
  const keyField = target ? sdbRefKeyField(db, target.name) : null;
  if (!target || !keyField) return { error: `${label}: its table can't be used` };
  const shown = typeof field.options.display === 'string' ? target.fields.find((f) => f.name === field.options.display) : null;
  const textOf = (r) => {
    if (!shown) return String(r.values[keyField.name]);
    const v = r.values[shown.name];
    const t = v === null || v === undefined ? '' : sdbCellText({ field: shown, kind: sdbKindOf(shown, db), refDisplay: null }, v, 'YYYY-MM-DD').text;
    return t === '' ? String(r.values[keyField.name]) : t;
  };
  const numeric = keyField.type === 'autoindex' || keyField.type === 'number';
  const asKey = numeric ? sdbReadNumber(cell) : cell;
  const byKey = target.rows.find((r) => r.values[keyField.name] === asKey);
  if (byKey) return { key: asKey, text: textOf(byKey) };
  const hits = sdbRowsByKey(db, { table: target, keyField }).filter((r) => textOf(r) === cell);
  if (hits.length === 1) return { key: hits[0].values[keyField.name], text: cell };
  if (hits.length > 1) return { error: `${label}: matches ${hits.length} ${sdbTableLabel(target)}: ids ${hits.map((r) => r.values[keyField.name]).join(', ')}` };
  return { error: `${label}: no ${sdbTableLabel(target)} row has key or name '${cell}'` };
}

/**
 * Import rows (the header first) into tableName, changing db: each valid row is inserted in order, so later rows
 * see earlier ones. When the rows don't all fit, nothing is inserted and limit says why.
 */
function sdbCsvImportInto(db, tableName, rows, now) {
  const t = db.tables.get(tableName);
  if (!t) return { ok: false, message: `No table named ${tableName}` };
  const m = sdbCsvMapping(t, rows[0] || []);
  if (m.message) return { ok: false, message: m.message };
  const fieldsByName = new Map(t.fields.map((f) => [f.name, f]));
  const keyField = fieldsByName.get(t.primaryKey) || null;
  const auto = keyField && keyField.type === 'autoindex';
  const warnings = [];
  for (const c of m.mapping) {
    const f = c.field && fieldsByName.get(c.field);
    if (!f || f.type !== 'ref') continue;
    const target = db.tables.get((f.options || {}).table);
    const tk = target ? sdbRefKeyField(db, target.name) : null;
    if (tk && tk.type === 'autoindex') warnings.push(`Numbers in ${c.column} are matched as ids of rows already in ${sdbTableLabel(target)}`);
  }
  const startRows = t.rows.length;
  const room = Math.max(0, SDB_MAX_ROWS - startRows);
  const saved = { rows: t.rows.slice(), nextId: t.nextId, tags: t.fields.filter((f) => f.type === 'tags').map((f) => [f, Array.isArray(f.options.options) ? f.options.options.slice() : undefined]) };
  const out = [];
  let valid = 0;
  for (let i = 1; i < rows.length; i++) {
    const r = sdbCsvImportRow(db, t, m.mapping, rows[i], now, { auto, keyField, full: valid >= room });
    r.line = i;
    if (r.note) r.note = `Row ${i}: ${r.note}`;
    if (r.ok) valid++;
    out.push(r);
  }
  let limit = null;
  if (valid > room) {
    limit = `${sdbTableLabel(t)} has ${startRows} rows; only ${room} more fit, and the file has ${valid} valid rows`;
    t.rows = saved.rows;
    t.nextId = saved.nextId;
    for (const [f, opts] of saved.tags) {
      if (opts === undefined) delete f.options.options;
      else f.options.options = opts;
    }
  }
  return { ok: true, mapping: m.mapping, warnings, rows: out, valid, failed: out.length - valid, limit };
}

// One data row: convert, resolve refs, choose its key, check, and insert unless the table is full.
function sdbCsvImportRow(db, t, mapping, cells, now, ctx) {
  const res = { line: 0, ok: false, key: null, errors: [], resolved: [], note: null };
  const values = sdbDefaultValues(db, t.name, now);
  let idCell = null;
  const hasIdColumn = ctx.auto && mapping.some((c) => c.field === ctx.keyField.name);
  for (let c = 0; c < mapping.length; c++) {
    const name = mapping[c].field;
    if (!name) continue;
    const f = t.fields.find((x) => x.name === name);
    const cell = String(cells[c] === undefined ? '' : cells[c]).trim();
    if (f.type === 'autoindex') {
      idCell = cell;
      continue;
    }
    if (cell === '') continue;
    if (f.type === 'ref') {
      const ref = sdbCsvRef(db, f, cell);
      if (ref.error) res.errors.push(ref.error);
      else {
        values[name] = ref.key;
        res.resolved.push(`${sdbColumnLabel(f)} ${ref.key} → ${ref.text}`);
      }
      continue;
    }
    values[name] = sdbCsvCell(f, cell);
  }
  let keptId = null;
  if (ctx.auto) {
    const taken = (id) => t.rows.some((r) => r.values[ctx.keyField.name] === id);
    const n = idCell === null || idCell === '' ? null : sdbReadNumber(idCell);
    if (Number.isInteger(n) && n >= 1 && !taken(n)) keptId = n;
    else {
      let next = Number.isInteger(t.nextId) ? t.nextId : 1;
      while (taken(next)) next++;
      values[ctx.keyField.name] = next;
      if (hasIdColumn) {
        if (idCell === null || idCell === '') res.note = `no id, so it gets ${next}`;
        else if (Number.isInteger(n) && n >= 1) res.note = `id ${idCell} is taken, so it gets ${next}`;
        else res.note = `id ${idCell} isn't a whole number, so it gets ${next}`;
      }
    }
  } else if (ctx.keyField) {
    const k = values[ctx.keyField.name];
    if (!sdbIsEmpty(k) && t.rows.some((r) => r.values[ctx.keyField.name] === k)) res.errors.push(`${sdbColumnLabel(ctx.keyField)}: ${k} is already used`);
  }
  const check = sdbCheckRowValues(db, t.name, values, null);
  for (const f of t.fields) {
    if (!check.errors[f.name]) continue;
    const start = `${sdbColumnLabel(f)}: `;
    if ((f.type === 'ref' || f === ctx.keyField) && res.errors.some((e) => e.startsWith(start))) continue;
    res.errors.push(`${start}${check.errors[f.name]}`);
  }
  if (res.errors.length) {
    res.note = null;
    res.resolved = [];
    return res;
  }
  res.ok = true;
  if (ctx.full) {
    res.key = ctx.auto ? (keptId !== null ? keptId : values[ctx.keyField.name]) : (ctx.keyField ? check.values[ctx.keyField.name] : null);
    return res;
  }
  if (keptId !== null) {
    const before = Number.isInteger(t.nextId) ? t.nextId : 1;
    t.nextId = keptId;
    res.key = sdbInsertRow(db, t.name, check.values);
    t.nextId = Math.max(before, keptId + 1);
  } else if (ctx.auto) {
    t.nextId = values[ctx.keyField.name];
    res.key = sdbInsertRow(db, t.name, check.values);
  } else {
    res.key = sdbInsertRow(db, t.name, check.values);
  }
  return res;
}

/** The import's outcome against a copy of db (the real one is untouched). */
function sdbCsvPreview(db, tableName, rows, now) {
  return sdbCsvImportInto(sdbLoadDatabase(sdbSerialize(db), db.name, db.path), tableName, rows, now);
}

/** Whether two outcomes insert the same rows with the same keys. */
function sdbCsvSameOutcome(a, b) {
  if (!a || !b || !a.ok || !b.ok || a.valid !== b.valid || !!a.limit !== !!b.limit) return false;
  const ok = (x) => x.rows.filter((r) => r.ok).map((r) => `${r.line}:${r.key}`).join(',');
  return ok(a) === ok(b);
}
/* @src src/core/templates-data.js */
// Generated from templates/ by node tools/make-templates.mjs; never edit it here.
// The starter databases New database offers (SPEC §14.2): { id, title, description, text }.

const SDB_TEMPLATES = [
  {"id":"contacts","title":"Contacts","description":"People you know, with phone, email, address and birthday.","text":"version: 1\n\ndefault_table: people\n\ntables:\n  people:\n    label: People\n    next_id: 3\n    fields:\n      id:\n        type: autoindex\n      name:\n        type: text\n        label: Name\n        max_length: 100\n        required: true\n      category:\n        type: choice\n        label: Group\n        options: [Family, Friend, Work, Other]\n      phone:\n        type: text\n        label: Phone\n        max_length: 30\n      email:\n        type: text\n        label: Email\n        max_length: 120\n        patterns:\n          - email\n      address:\n        type: text\n        label: Address\n        max_length: 200\n      birthday:\n        type: date\n        label: Birthday\n      notes:\n        type: text\n        label: Notes\n        max_length: 500\n        multiline: true\n    rows:\n      - { id: 1, name: Alex Example, category: Friend, phone: \"01632 960123\", email: alex@example.com, birthday: \"1985-04-12\" }\n      - { id: 2, name: Sam Sample, category: Work, phone: \"01632 960456\", email: sam@example.com, notes: Met at the spring conference }\n\nqueries:\n  phone_list:\n    description: Everyone with a phone number, by name\n    sql: SELECT name, phone, email FROM people WHERE phone IS NOT NULL ORDER BY name\n    view: table\n"},
  {"id":"tasks","title":"Tasks","description":"Things to do, with a project, due date, priority and status.","text":"version: 1\n\ndefault_table: tasks\n\ntables:\n  tasks:\n    label: Tasks\n    next_id: 4\n    fields:\n      id:\n        type: autoindex\n      task:\n        type: text\n        label: Task\n        max_length: 150\n        required: true\n      project:\n        type: text\n        label: Project\n        max_length: 80\n      due:\n        type: date\n        label: Due\n      priority:\n        type: choice\n        label: Priority\n        options: [High, Medium, Low]\n        default: Medium\n      status:\n        type: choice\n        label: Status\n        options: [To do, Doing, Done]\n        default: To do\n      notes:\n        type: text\n        label: Notes\n        max_length: 500\n        multiline: true\n    rows:\n      - { id: 1, task: Book the boiler service, project: House, due: \"2027-01-15\", priority: High, status: To do }\n      - { id: 2, task: Sort holiday photos, project: Family, priority: Low, status: Doing }\n      - { id: 3, task: Renew library card, due: \"2026-12-20\", priority: Medium, status: Done }\n\nqueries:\n  open_tasks:\n    description: Tasks not done yet, by due date\n    sql: SELECT task, project, due, priority, status FROM tasks WHERE status != 'Done' ORDER BY due\n    view: table\n"},
  {"id":"books","title":"Books","description":"Books you own, are reading or want to read, with ratings.","text":"version: 1\n\ndefault_table: books\n\ntables:\n  books:\n    label: Books\n    next_id: 4\n    fields:\n      id:\n        type: autoindex\n      title:\n        type: text\n        label: Title\n        max_length: 150\n        required: true\n      author:\n        type: text\n        label: Author\n        max_length: 100\n      genre:\n        type: tags\n        label: Genre\n        options: [Fiction, Non-fiction, Sci-fi, Fantasy, Crime, Biography]\n      status:\n        type: choice\n        label: Status\n        options: [Want to read, Reading, Read]\n        default: Want to read\n      finished:\n        type: date\n        label: Finished\n      rating:\n        type: number\n        label: Rating (1-5)\n        min: 1\n        max: 5\n      notes:\n        type: text\n        label: Notes\n        max_length: 1000\n        multiline: true\n    rows:\n      - { id: 1, title: Pride and Prejudice, author: Jane Austen, genre: [Fiction], status: Read, finished: \"2026-08-14\", rating: 5 }\n      - { id: 2, title: The War of the Worlds, author: H. G. Wells, genre: [Fiction, Sci-fi], status: Reading }\n      - { id: 3, title: The Moonstone, author: Wilkie Collins, genre: [Crime], status: Want to read }\n\nqueries:\n  to_read:\n    description: Books you want to read\n    sql: SELECT title, author, genre FROM books WHERE status = 'Want to read' ORDER BY title\n    view: list\n"},
  {"id":"films_and_tv","title":"Films and TV","description":"Films and series to watch or already seen, and where to watch them.","text":"version: 1\n\ndefault_table: titles\n\ntables:\n  titles:\n    label: Films and TV\n    next_id: 4\n    fields:\n      id:\n        type: autoindex\n      title:\n        type: text\n        label: Title\n        max_length: 150\n        required: true\n      kind:\n        type: choice\n        label: Type\n        options: [Film, TV series]\n        default: Film\n      year:\n        type: number\n        label: Year\n        min: 1880\n        max: 2100\n      where_to_watch:\n        type: text\n        label: Where to watch\n        max_length: 60\n      status:\n        type: choice\n        label: Status\n        options: [Want to watch, Watching, Watched]\n        default: Want to watch\n      rating:\n        type: number\n        label: Rating (1-5)\n        min: 1\n        max: 5\n      notes:\n        type: text\n        label: Notes\n        max_length: 500\n        multiline: true\n    rows:\n      - { id: 1, title: Metropolis, kind: Film, year: 1927, where_to_watch: DVD, status: Watched, rating: 4 }\n      - { id: 2, title: The General, kind: Film, year: 1926, status: Want to watch }\n      - { id: 3, title: Doctor Who, kind: TV series, year: 1963, status: Watching }\n\nqueries:\n  to_watch:\n    description: Films and series still to watch\n    sql: SELECT title, kind, year, where_to_watch FROM titles WHERE status = 'Want to watch' ORDER BY title\n    view: list\n"},
  {"id":"recipes","title":"Recipes","description":"Recipes with cooking time, main ingredients, a photo and a link to the full recipe note.","text":"version: 1\n\ndefault_table: recipes\n\ntables:\n  recipes:\n    label: Recipes\n    next_id: 3\n    fields:\n      id:\n        type: autoindex\n      name:\n        type: text\n        label: Recipe\n        max_length: 120\n        required: true\n      meal:\n        type: choice\n        label: Meal\n        options: [Breakfast, Lunch, Dinner, Dessert, Snack]\n      minutes:\n        type: number\n        label: Time (minutes)\n        min: 1\n        max: 2880\n      serves:\n        type: number\n        label: Serves\n        min: 1\n        max: 100\n      ingredients:\n        type: text\n        label: Main ingredients\n        max_length: 500\n      recipe_note:\n        type: link\n        label: Recipe note\n      photo:\n        type: image\n        label: Photo\n    rows:\n      - { id: 1, name: Tomato soup, meal: Lunch, minutes: 35, serves: 4, ingredients: \"1 kg tomatoes, 1 onion, 2 garlic cloves, 500 ml stock\" }\n      - { id: 2, name: Pancakes, meal: Breakfast, minutes: 20, serves: 2, ingredients: \"100 g plain flour, 2 eggs, 300 ml milk\" }\n\nqueries:\n  quick_meals:\n    description: Recipes that take 30 minutes or less\n    sql: SELECT name, meal, minutes, serves FROM recipes WHERE minutes <= 30 ORDER BY minutes\n    view: cards\n"},
  {"id":"home_inventory","title":"Home inventory","description":"What you own, where it is and what it cost. Handy for insurance and warranties.","text":"version: 1\n\ndefault_table: items\n\ntables:\n  items:\n    label: Items\n    next_id: 3\n    fields:\n      id:\n        type: autoindex\n      item:\n        type: text\n        label: Item\n        max_length: 120\n        required: true\n      room:\n        type: text\n        label: Room\n        max_length: 60\n      bought:\n        type: date\n        label: Bought\n      price:\n        type: float\n        label: Price\n        min: 0\n        decimals: 2\n      serial_number:\n        type: text\n        label: Serial number\n        max_length: 80\n      warranty_until:\n        type: date\n        label: Warranty until\n      photo:\n        type: image\n        label: Photo\n      notes:\n        type: text\n        label: Notes\n        max_length: 500\n        multiline: true\n    rows:\n      - { id: 1, item: Washing machine, room: Kitchen, bought: \"2025-03-02\", price: 429.00, serial_number: EXAMPLE-001, warranty_until: \"2027-03-02\" }\n      - { id: 2, item: Desk lamp, room: Study, bought: \"2024-11-18\", price: 24.99 }\n\nqueries:\n  under_warranty:\n    description: Items still under warranty, soonest to run out first\n    sql: SELECT item, room, warranty_until FROM items WHERE warranty_until >= today ORDER BY warranty_until\n    view: table\n\n  total_value:\n    description: What everything cost, for insurance\n    sql: SELECT SUM(price) AS total, COUNT(*) AS items FROM items\n    view: table\n"},
  {"id":"expenses","title":"Expenses","description":"What you spent, when and on what.","text":"version: 1\n\ndefault_table: expenses\n\ntables:\n  expenses:\n    label: Expenses\n    next_id: 4\n    fields:\n      id:\n        type: autoindex\n      date:\n        type: date\n        label: Date\n        required: true\n        default: today\n      description:\n        type: text\n        label: Description\n        max_length: 120\n        required: true\n      amount:\n        type: float\n        label: Amount\n        min: 0\n        decimals: 2\n        required: true\n      category:\n        type: choice\n        label: Category\n        options: [Food, Home, Travel, Bills, Health, Fun, Other]\n      paid_by:\n        type: choice\n        label: Paid by\n        options: [Card, Cash, Bank transfer, Other]\n    rows:\n      - { id: 1, date: \"2026-12-01\", description: Weekly shop, amount: 62.40, category: Food, paid_by: Card }\n      - { id: 2, date: \"2026-12-03\", description: Train ticket, amount: 18.50, category: Travel, paid_by: Card }\n      - { id: 3, date: \"2026-12-05\", description: Electricity bill, amount: 74.00, category: Bills, paid_by: Bank transfer }\n\nqueries:\n  recent_expenses:\n    description: The last 20 expenses, newest first\n    sql: SELECT date, description, amount, category FROM expenses ORDER BY date DESC LIMIT 20\n    view: table\n\n  total_spent:\n    description: Everything spent so far, added up\n    sql: SELECT SUM(amount) AS total, COUNT(*) AS expenses FROM expenses\n    view: table\n"},
  {"id":"collection","title":"Collection","description":"Any collection: records, coins, stamps, wine, cards or models.","text":"version: 1\n\ndefault_table: items\n\ntables:\n  items:\n    label: Collection\n    next_id: 3\n    fields:\n      id:\n        type: autoindex\n      name:\n        type: text\n        label: Name\n        max_length: 120\n        required: true\n      maker:\n        type: text\n        label: Artist or maker\n        max_length: 100\n      year:\n        type: number\n        label: Year\n        min: 1\n        max: 2100\n      condition:\n        type: choice\n        label: Condition\n        options: [Mint, Good, Fair, Poor]\n      price_paid:\n        type: float\n        label: Price paid\n        min: 0\n        decimals: 2\n      value_now:\n        type: float\n        label: Value now\n        min: 0\n        decimals: 2\n      photo:\n        type: image\n        label: Photo\n      notes:\n        type: text\n        label: Notes\n        max_length: 500\n        multiline: true\n    rows:\n      - { id: 1, name: Penny Red stamp, year: 1854, condition: Fair, price_paid: 4.00, value_now: 6.00 }\n      - { id: 2, name: The Planets (LP), maker: Gustav Holst, year: 1971, condition: Good, price_paid: 8.50 }\n\nqueries:\n  by_maker:\n    description: The whole collection, by artist or maker\n    sql: SELECT name, maker, year, condition FROM items ORDER BY maker, name\n    view: cards\n\n  collection_value:\n    description: What was paid and what it is worth now\n    sql: SELECT SUM(price_paid) AS paid, SUM(value_now) AS worth_now FROM items\n    view: table\n"},
  {"id":"events","title":"Events and trips","description":"Appointments, outings, parties and travel plans.","text":"version: 1\n\ndefault_table: events\n\ntables:\n  events:\n    label: Events\n    next_id: 3\n    fields:\n      id:\n        type: autoindex\n      event:\n        type: text\n        label: Event\n        max_length: 120\n        required: true\n      kind:\n        type: choice\n        label: Type\n        options: [Appointment, Trip, Party, Meeting, Other]\n      starts:\n        type: datetime\n        label: Starts\n        required: true\n      ends:\n        type: datetime\n        label: Ends\n      place:\n        type: text\n        label: Place\n        max_length: 150\n      booked:\n        type: boolean\n        label: Booked\n        default: false\n      notes:\n        type: text\n        label: Notes\n        max_length: 1000\n        multiline: true\n    rows:\n      - { id: 1, event: Dentist, kind: Appointment, starts: \"2027-01-20 09:30\", place: High Street, booked: true }\n      - { id: 2, event: Weekend in York, kind: Trip, starts: \"2027-04-09 10:00\", ends: \"2027-04-11 18:00\", place: York, booked: false }\n\nqueries:\n  coming_up:\n    description: Events still to come, soonest first\n    sql: SELECT event, kind, starts, place, booked FROM events WHERE starts >= now ORDER BY starts\n    view: table\n"},
  {"id":"vehicle_log","title":"Vehicle log","description":"Services, repairs, tests and fuel for your car, van or bike.","text":"version: 1\n\ndefault_table: entries\n\ntables:\n  entries:\n    label: Entries\n    next_id: 3\n    fields:\n      id:\n        type: autoindex\n      date:\n        type: date\n        label: Date\n        required: true\n        default: today\n      vehicle:\n        type: text\n        label: Vehicle\n        max_length: 60\n        required: true\n      work:\n        type: choice\n        label: Type\n        options: [Service, Repair, Inspection, Tyres, Fuel, Insurance, Other]\n        required: true\n      mileage:\n        type: number\n        label: Mileage\n        min: 0\n        max: 2000000\n      cost:\n        type: float\n        label: Cost\n        min: 0\n        decimals: 2\n      next_due:\n        type: date\n        label: Next due\n      notes:\n        type: text\n        label: Notes\n        max_length: 500\n        multiline: true\n    rows:\n      - { id: 1, date: \"2026-06-10\", vehicle: Family car, work: Service, mileage: 48210, cost: 185.00, next_due: \"2027-06-10\" }\n      - { id: 2, date: \"2026-09-02\", vehicle: Family car, work: Inspection, mileage: 50120, cost: 45.00, next_due: \"2027-09-02\" }\n\nqueries:\n  due_next:\n    description: What is due next, soonest first\n    sql: SELECT vehicle, work, next_due FROM entries WHERE next_due >= today ORDER BY next_due\n    view: table\n\n  total_cost:\n    description: Everything spent on your vehicles\n    sql: SELECT SUM(cost) AS total FROM entries\n    view: table\n"},
];
/* @src src/core/new-database.js */
// The text of a new database file (SPEC §14.2): from a template, or blank. Pure; the dialog is src/ui/new-database.js.

/**
 * The file name (without .sdb) for a database called label, or null when it has no letter. Only a name with none of
 * a to z or 0 to 9 in it, such as 日本, becomes "database", numbered past the names in taken (a Map or Set).
 */
function sdbFileName(label, taken) {
  if (!/\p{L}/u.test(String(label))) return null;
  const slug = sdbSlug(label, null);
  if (slug) return slug;
  let name = 'database';
  for (let n = 2; taken && taken.has(name); n++) name = `database_${n}`;
  return name;
}

/** A template's file text with its table called label; without examples, no rows and ids from 1. */
function sdbTemplateText(template, { label, examples }) {
  const db = sdbLoadDatabase(template.text, template.id, `${template.id}.sdb`);
  const table = [...db.tables.values()][0];
  table.label = label;
  if (!examples) {
    table.rows = [];
    table.nextId = 1;
  }
  return sdbSerialize(db);
}

/** A file with one table called label: a hidden id, then columns ([{ name, label, type, options? }]), and no rows. */
function sdbTableText(label, columns) {
  const name = sdbColumnName(label, [], 'table');
  const db = sdbLoadDatabase(`version: 1\n\ndefault_table: ${name}\n\ntables:\n  ${name}:\n    fields:\n      id: { type: autoindex }\n    rows: []\n`, name, `${name}.sdb`);
  db.tables.get(name).label = label;
  sdbApplySchemaOps(db, columns.map((c) => ({
    op: 'addField', table: name, field: { name: c.name, type: c.type, label: c.label, options: c.options || {} },
  })), {});
  return sdbSerialize(db);
}

/** A blank database: one table called label with a text column, Name. */
function sdbBlankText(label) {
  return sdbTableText(label, [{ name: 'name', label: 'Name', type: 'text' }]);
}

// The narrowest type every cell of a CSV column fits, tried in this order. Long numbers, and ones with leading zeros
// such as 007, stay text, because a number would change them.
const SDB_CSV_GUESSES = [
  ['number', (s) => /^(0|-?[1-9]\d*)$/.test(s) && Number.isSafeInteger(Number(s))],
  ['float', (s) => /^-?(0|[1-9]\d*)(\.\d+)?$/.test(s) && s.replace(/\D/g, '').replace(/^0+/, '').length <= 15],
  ['date', (s) => sdbFieldTypes.date.check(s, { options: {} }).ok],
  ['boolean', (s) => /^(true|false|yes|no)$/i.test(s)],
];

/** The columns of a CSV file (rows, its headings first): [{ label, type, options? }]. */
function sdbGuessColumns(rows) {
  const cell = (row, i) => String(row[i] === undefined ? '' : row[i]).trim();
  let width = 0;
  for (const row of rows) for (let i = width; i < row.length; i++) if (cell(row, i) !== '') width = i + 1;
  const used = new Set();
  const out = [];
  for (let i = 0; i < width; i++) {
    const heading = cell(rows[0], i).replace(/\s+/g, ' ') || `Column ${i + 1}`;
    let label = heading;
    for (let n = 2; used.has(label.toLowerCase()); n++) label = `${heading} ${n}`;
    used.add(label.toLowerCase());
    const cells = rows.slice(1).map((row) => cell(row, i)).filter((s) => s !== '');
    const guess = cells.length ? SDB_CSV_GUESSES.find(([, fits]) => cells.every(fits)) : null;
    const column = { label, type: guess ? guess[0] : 'text' };
    if (!guess && cells.some((s) => s.includes('\n'))) column.options = { multiline: true };
    out.push(column);
  }
  return out;
}

/** A new database from a CSV file's rows, its headings first: { ok, text, columns, count } or { ok: false, message }. */
function sdbDatabaseFromCsv(label, rows, now) {
  const fail = (message) => ({ ok: false, message });
  if (rows.length === 0) return fail('This file is empty');
  const columns = sdbGuessColumns(rows);
  if (columns.length === 0) return fail('This file is empty');
  if (columns.length === 1 && columns[0].label.includes(';')) return fail("This file seems to use semicolons between its columns, which Simple DB doesn't read");
  if (columns.length > SDB_MAX_FIELDS - 1) return fail(`This file has ${columns.length} columns; a database can have ${SDB_MAX_FIELDS - 1}`);
  const count = rows.length - 1;
  if (count > SDB_MAX_ROWS) return fail(`This file has ${count} rows; a database can have ${SDB_MAX_ROWS}`);
  const taken = ['id'];
  for (const c of columns) {
    c.name = sdbColumnName(c.label, taken);
    taken.push(c.name);
  }
  const db = sdbLoadDatabase(sdbTableText(label, columns), 'csv', 'csv.sdb');
  const r = sdbCsvImportInto(db, db.defaultTable, [columns.map((c) => c.name), ...rows.slice(1)], now);
  if (!r.ok) return fail(r.message);
  const bad = r.rows.find((x) => !x.ok);
  if (bad) return fail(`Row ${bad.line}: ${bad.errors.join('; ')}`);
  return { ok: true, text: sdbSerialize(db), columns, count };
}
/* @src src/query/lexer.js */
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
/* @src src/query/parser.js */
// Query parser (DESIGN §7.1): recursive descent for exactly the SPEC §6 grammar, giving an AST with offsets.
// Precedence: OR < AND < NOT < predicate. Anything outside the subset gets a friendly error.

const SDB_AGGREGATES = ['COUNT', 'SUM', 'AVG', 'MIN', 'MAX'];

const SDB_QUERY_REFUSED = new Set(['GROUP', 'HAVING', 'DISTINCT', 'UNION', 'RIGHT', 'FULL', 'CROSS', 'INSERT', 'UPDATE', 'DELETE', 'CREATE', 'DROP', 'WITH']);

/** Parse a query into its AST. Throws SdbQueryError. */
function sdbParseQuery(sql) {
  const p = new SdbQueryParser(String(sql));
  return p.query();
}

class SdbQueryParser {
  constructor(sql) {
    this.sql = sql;
    this.toks = sdbLex(sql);
    this.i = 0;
  }

  peek(k = 0) {
    return this.toks[Math.min(this.i + k, this.toks.length - 1)];
  }

  next() {
    return this.toks[this.i++];
  }

  isKw(word, k = 0) {
    const t = this.peek(k);
    return t.type === 'kw' && t.value === word;
  }

  isPunct(c, k = 0) {
    const t = this.peek(k);
    return t.type === 'punct' && t.value === c;
  }

  accept(word) {
    return this.isKw(word) ? this.next() : null;
  }

  // The word as written, for messages and for keywords used as names after a dot.
  raw(t) {
    if (t.type === 'kw' || t.type === 'ident') return /^[A-Za-z_][A-Za-z0-9_]*/.exec(this.sql.slice(t.offset))[0];
    if (t.type === 'param') return `:${t.value}`;
    return String(t.value);
  }

  // Every error goes through here, so a refused word met anywhere is named as such.
  fail(message, t = this.peek()) {
    if (t.type === 'kw' && SDB_QUERY_REFUSED.has(t.value)) {
      throw new SdbQueryError(`${t.value === 'GROUP' ? 'GROUP BY' : t.value} is not supported in Simple DB queries`, t.offset);
    }
    throw new SdbQueryError(message, t.offset);
  }

  expectKw(word) {
    if (!this.accept(word)) this.fail(`Expected ${word}`);
  }

  expectPunct(c) {
    if (!this.isPunct(c)) this.fail(`Expected ${c}`);
    this.next();
  }

  query() {
    if (!this.isKw('SELECT')) throw new SdbQueryError('Simple DB queries start with SELECT', this.peek().offset);
    const selectTok = this.next();
    const q = { aggregates: [], star: null, columns: [], from: null, joins: [], where: null, orderBy: [], limit: null, offset: null, selectOffset: selectTok.offset };
    this.selectList(q);
    this.expectKw('FROM');
    q.from = this.tableRef();
    this.joins(q);
    if (this.accept('WHERE')) q.where = this.or();
    if (this.isKw('ORDER')) {
      if (q.aggregates.length) this.fail("Aggregates can't be used with ORDER BY or LIMIT");
      this.next();
      this.expectKw('BY');
      do {
        const ref = this.fieldRef();
        let desc = false;
        if (this.accept('DESC')) desc = true;
        else this.accept('ASC');
        q.orderBy.push({ ref, desc, offset: ref.offset });
      } while (this.isPunct(',') && this.next());
    }
    if (this.isKw('LIMIT')) {
      if (q.aggregates.length) this.fail("Aggregates can't be used with ORDER BY or LIMIT");
      this.next();
      q.limit = { n: this.wholeNumber('LIMIT'), offset: this.toks[this.i - 1].offset };
      if (this.accept('OFFSET')) q.offset = this.wholeNumber('OFFSET');
    }
    if (this.isPunct(';')) this.next();
    const t = this.peek();
    if (t.type !== 'eof') this.fail(`Unexpected '${this.raw(t)}' after the end of the query`);
    return q;
  }

  wholeNumber(word) {
    const t = this.peek();
    if (t.type !== 'number' || !Number.isInteger(t.value)) this.fail(`${word} needs a whole number`);
    this.next();
    return t.value;
  }

  selectList(q) {
    if (this.isPunct('*')) {
      q.star = this.next().offset;
      if (this.isPunct(',')) {
        this.next();
        this.fail("* can't be combined with other columns");
      }
      return;
    }
    const mixed = "Aggregates can't be mixed with plain fields; there is no GROUP BY";
    for (;;) {
      if (this.isPunct('*')) this.fail("* can't be combined with other columns");
      if (this.isAggregate()) {
        if (q.columns.length) this.fail(mixed);
        q.aggregates.push(this.aggregate());
        if (!this.isPunct(',')) return;
        this.next();
        continue;
      }
      if (q.aggregates.length) this.fail(mixed);
      // A keyword is read as a field name only where nothing else fits, so DISTINCT a still says DISTINCT.
      if (this.peek().type === 'kw' && !(this.isPunct(',', 1) || this.isKw('FROM', 1) || this.isKw('AS', 1) || this.isPunct('.', 1))) {
        this.fail('Expected a field name');
      }
      const ref = this.fieldRef();
      q.columns.push({ ref, alias: this.alias(), offset: ref.offset });
      if (!this.isPunct(',')) return;
      this.next();
    }
  }

  alias() {
    if (!this.accept('AS')) return null;
    const t = this.peek();
    if (t.type !== 'ident' && t.type !== 'kw') this.fail('Expected a name after AS');
    this.next();
    return this.raw(t);
  }

  // A table name, or a keyword where only a table name fits (a table may be called order).
  tableRef() {
    const t = this.peek();
    if (t.type !== 'ident' && t.type !== 'kw') this.fail('Expected a table name');
    this.next();
    let alias = null;
    let aliasOffset = null;
    const asWord = !!this.accept('AS');
    const a = this.peek();
    if (asWord && a.type !== 'ident' && a.type !== 'kw') this.fail('Expected a name after AS');
    if (a.type === 'ident' || (asWord && a.type === 'kw')) {
      aliasOffset = a.offset;
      alias = this.raw(this.next());
    }
    return { table: this.raw(t), alias, offset: t.offset, aliasOffset };
  }

  joins(q) {
    for (;;) {
      const start = this.peek();
      let left = false;
      if (this.isKw('JOIN')) this.next();
      else if (this.isKw('INNER') && this.isKw('JOIN', 1)) this.i += 2;
      else if (this.isKw('LEFT')) {
        this.next();
        this.accept('OUTER');
        this.expectKw('JOIN');
        left = true;
      } else return;
      if (q.joins.length === 2) this.fail('At most two joins are allowed', start);
      const j = { left, ...this.tableRef() };
      this.expectKw('ON');
      const onStart = this.peek().offset;
      const a = this.fieldRef();
      const op = this.peek();
      if (op.type !== 'op' || op.value !== '=') this.fail('Expected =');
      this.next();
      j.on = { a, b: this.fieldRef(), offset: onStart };
      q.joins.push(j);
    }
  }

  // COUNT (a keyword) or SUM, AVG, MIN, MAX (plain names, so fields may still be called max) followed by (.
  isAggregate() {
    const t = this.peek();
    if (!(t.type === 'kw' || t.type === 'ident') || !this.isPunct('(', 1)) return false;
    return SDB_AGGREGATES.includes(this.raw(t).toUpperCase());
  }

  // COUNT(*) or FN(field) [AS alias]: { fn, ref, alias, offset }.
  aggregate() {
    const t = this.next();
    const fn = this.raw(t).toUpperCase();
    this.expectPunct('(');
    let ref = null;
    if (this.isPunct('*')) {
      if (fn !== 'COUNT') this.fail('Only COUNT can take *');
      this.next();
    } else {
      if (fn === 'COUNT') this.fail('Only COUNT(*) is supported');
      ref = this.fieldRef();
    }
    this.expectPunct(')');
    return { fn, ref, alias: this.alias(), offset: t.offset };
  }

  // A field reference. Keywords are accepted as names here: callers only come here where a name must stand.
  fieldRef() {
    const t = this.peek();
    if (t.type !== 'ident' && t.type !== 'kw') this.fail('Expected a field name');
    if (this.isPunct('(', 1)) this.fail(`${this.raw(t).toUpperCase()}() is not supported in Simple DB queries`);
    this.next();
    if (!this.isPunct('.')) return { table: null, field: this.raw(t), offset: t.offset };
    this.next();
    const f = this.peek();
    if (f.type !== 'ident' && f.type !== 'kw') this.fail('Expected a field name');
    this.next();
    return { table: this.raw(t), field: this.raw(f), offset: f.offset, tableOffset: t.offset };
  }

  or() {
    let left = this.and();
    while (this.isKw('OR')) {
      const t = this.next();
      left = { op: 'or', left, right: this.and(), offset: t.offset };
    }
    return left;
  }

  and() {
    let left = this.not();
    while (this.isKw('AND')) {
      const t = this.next();
      left = { op: 'and', left, right: this.not(), offset: t.offset };
    }
    return left;
  }

  not() {
    if (this.isKw('NOT')) {
      const t = this.next();
      return { op: 'not', expr: this.not(), offset: t.offset };
    }
    if (this.isPunct('(')) {
      this.next();
      if (this.isKw('SELECT')) this.fail('Subqueries are not supported in Simple DB queries');
      const e = this.or();
      this.expectPunct(')');
      return e;
    }
    return this.predicate();
  }

  predicate() {
    const left = this.operand();
    const offset = left.offset !== undefined ? left.offset : left.ref.offset;
    const t = this.peek();
    if (t.type === 'op') {
      this.next();
      return { op: 'cmp', cmp: t.value, left, right: this.operand(), offset };
    }
    let not = false;
    if (this.isKw('NOT') && (this.isKw('LIKE', 1) || this.isKw('IN', 1) || this.isKw('BETWEEN', 1))) {
      this.next();
      not = true;
    }
    if (this.accept('LIKE')) return { op: 'like', not, left, pattern: this.operand(), offset };
    if (!not && this.accept('CONTAINS')) return { op: 'contains', left, value: this.operand(), offset };
    if (this.accept('IN')) {
      this.expectPunct('(');
      if (this.isKw('SELECT')) this.fail('Subqueries are not supported in Simple DB queries');
      const list = [this.operand()];
      while (this.isPunct(',')) {
        this.next();
        list.push(this.operand());
      }
      this.expectPunct(')');
      return { op: 'in', not, left, list, offset };
    }
    if (this.accept('BETWEEN')) {
      const low = this.operand();
      this.expectKw('AND');
      return { op: 'between', not, left, low, high: this.operand(), offset };
    }
    if (this.accept('IS')) {
      const isNot = !!this.accept('NOT');
      this.expectKw('NULL');
      return { op: 'isnull', not: isNot, left, offset };
    }
    return this.fail('Expected a comparison such as =, LIKE or IN');
  }

  operand() {
    const t = this.peek();
    if (t.type === 'ident') return { kind: 'field', ref: this.fieldRef() };
    if (t.type === 'string' || t.type === 'number') {
      this.next();
      return { kind: 'literal', value: t.value, offset: t.offset };
    }
    if (t.type === 'punct' && t.value === '-' && this.peek(1).type === 'number') {
      this.next();
      return { kind: 'literal', value: -this.next().value, offset: t.offset };
    }
    if (t.type === 'param') {
      this.next();
      return { kind: 'param', name: t.value, offset: t.offset };
    }
    if (t.type === 'kw') {
      if (t.value === 'TRUE' || t.value === 'FALSE') {
        this.next();
        return { kind: 'literal', value: t.value === 'TRUE', offset: t.offset };
      }
      if (t.value === 'NULL' || t.value === 'TODAY' || t.value === 'NOW') {
        this.next();
        return { kind: t.value.toLowerCase(), offset: t.offset };
      }
      // Any other keyword where a value stands is a field with that name, such as count or order.
      if (t.value !== 'SELECT') return { kind: 'field', ref: this.fieldRef() };
    }
    return this.fail('Expected a value');
  }
}
/* @src src/query/values.js */
// Value kinds for queries: how a field's values compare and sort. Every field type maps to one of six kinds, and
// each kind has one comparator. Text sorts case-insensitively, then by code point, so the order is the same on
// every device and never depends on locale.

const SDB_KIND_OF_TYPE = {
  number: 'number', float: 'number', autoindex: 'number', boolean: 'bool', text: 'text', choice: 'text', link: 'text',
  image: 'text', date: 'date', datetime: 'datetime', tags: 'list', multichoice: 'list',
};

/** The kind of a field: 'number', 'text', 'bool', 'date', 'datetime' or 'list'. A ref takes its target key's kind. */
function sdbKindOf(field, db) {
  if (field.type === 'ref') {
    const key = sdbRefKeyField(db, (field.options || {}).table);
    return key && (key.type === 'number' || key.type === 'autoindex') ? 'number' : 'text';
  }
  return Object.prototype.hasOwnProperty.call(SDB_KIND_OF_TYPE, field.type) ? SDB_KIND_OF_TYPE[field.type] : 'text';
}

/** Whether a value is a proper value of its kind (M1 keeps bad values as typed). */
function sdbValueFits(kind, v) {
  switch (kind) {
    case 'number': return typeof v === 'number' && Number.isFinite(v);
    case 'bool': return typeof v === 'boolean';
    case 'date': return sdbIsDate(v);
    case 'datetime': return sdbIsDateTime(v);
    case 'list': return Array.isArray(v) && v.every((x) => typeof x === 'string');
    default: return typeof v === 'string';
  }
}

/** A date or datetime as 'YYYY-MM-DD HH:MM:SS': a date is midnight, missing seconds are :00. */
function sdbDateTimeKey(s) {
  if (s.length === 10) return `${s} 00:00:00`;
  return s.length === 16 ? `${s}:00` : s;
}

function sdbCompareText(a, b) {
  return sdbCompareCodePoints(a.toLowerCase(), b.toLowerCase()) || sdbCompareCodePoints(a, b);
}

/** Compare two values that fit the kind: -1, 0 or 1. */
function sdbCompareKind(kind, a, b) {
  switch (kind) {
    case 'number':
    case 'bool':
      return a < b ? -1 : a > b ? 1 : 0;
    case 'date':
    case 'datetime':
      return sdbCompareCodePoints(sdbDateTimeKey(a), sdbDateTimeKey(b));
    case 'list': {
      for (let i = 0; i < Math.min(a.length, b.length); i++) {
        const c = sdbCompareText(a[i], b[i]);
        if (c) return c;
      }
      return a.length === b.length ? 0 : a.length < b.length ? -1 : 1;
    }
    default:
      return sdbCompareText(a, b);
  }
}

// 0: fits the kind, 1: a bad value kept as typed, 2: empty.
function sdbSortGroup(kind, v) {
  if (v === null || v === undefined) return 2;
  return sdbValueFits(kind, v) ? 0 : 1;
}

/** Ascending ORDER BY: fitting values in kind order, then bad values by their text, then empty values. */
function sdbSortCompare(kind, a, b) {
  const ga = sdbSortGroup(kind, a);
  const gb = sdbSortGroup(kind, b);
  if (ga !== gb) return ga < gb ? -1 : 1;
  if (ga === 0) return sdbCompareKind(kind, a, b);
  if (ga === 1) return sdbCompareCodePoints(String(a), String(b));
  return 0;
}

function sdbPad2(n) {
  return String(n).padStart(2, '0');
}

/** Today's date in local time, 'YYYY-MM-DD'. */
function sdbTodayString(now) {
  return `${now.getFullYear()}-${sdbPad2(now.getMonth() + 1)}-${sdbPad2(now.getDate())}`;
}

/** The current moment in local time, 'YYYY-MM-DD HH:MM:SS'. */
function sdbNowString(now) {
  return `${sdbTodayString(now)} ${sdbPad2(now.getHours())}:${sdbPad2(now.getMinutes())}:${sdbPad2(now.getSeconds())}`;
}
/* @src src/query/binder.js */
// Query binder (DESIGN §7.1, SPEC §5–§6): checks a parsed query against the schema. It resolves tables, aliases
// and fields, checks each JOIN is a ref field = the primary key it refers to, names the result columns, and
// resolves ORDER BY. Unknown names get a "did you mean" hint.

/** Bind an AST to a database. Throws SdbQueryError. ctx: { params, today, now } for WHERE (see conditions.js). */
function sdbBindQuery(db, ast, ctx) {
  return new SdbBinder(db, ast).bind(ctx || sdbDefaultQueryContext());
}

function sdbDefaultQueryContext() {
  const now = new Date();
  return { params: null, today: sdbTodayString(now), now: sdbNowString(now) };
}

function sdbHint(word, candidates) {
  const near = sdbClosest(word, candidates);
  return near ? ` (did you mean '${near}'?)` : '';
}

// "a or b", "a, b or c"
function sdbOrList(items) {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} or ${items[items.length - 1]}`;
}

class SdbBinder {
  constructor(db, ast) {
    this.db = db;
    this.ast = ast;
    this.tables = [];
  }

  bind(ctx) {
    this.ctx = ctx;
    const ast = this.ast;
    this.addTable(ast.from);
    const joins = ast.joins.map((j) => this.join(j));
    this.aggs = null;
    const columns = this.columns();
    const order = ast.orderBy.map((o) => this.orderItem(o, columns));
    const where = ast.where ? sdbBindCondition(ast.where, (ref) => this.resolve(ref), ctx) : null;
    return {
      tables: this.tables, joins, columns, aggregates: this.aggs, order, where,
      limit: ast.limit ? ast.limit.n : null, offset: ast.offset || 0, selectOffset: ast.selectOffset || 0,
    };
  }

  addTable(ref) {
    const table = this.db.tables.get(ref.table);
    if (!table) throw new SdbQueryError(`Unknown table '${ref.table}'${sdbHint(ref.table, [...this.db.tables.keys()])}`, ref.offset);
    const alias = ref.alias || ref.table;
    if (this.tables.some((t) => t.alias === alias)) {
      throw new SdbQueryError(`Two tables are called '${alias}'; give one a different AS name`, ref.aliasOffset !== null && ref.aliasOffset !== undefined ? ref.aliasOffset : ref.offset);
    }
    const keyField = table.primaryKey ? table.fields.find((f) => f.name === table.primaryKey) || null : null;
    this.tables.push({ alias, table, keyField, aliased: !!ref.alias });
    this.report('table', table.name, null, ref.offset, ref.table.length);
    return this.tables.length - 1;
  }

  // Tell ctx.onResolve (if any) where a table or field name stands in the SQL; schema renames use it (query/refs.js).
  report(kind, table, field, offset, length) {
    if (this.ctx && this.ctx.onResolve) this.ctx.onResolve(kind, table, field, offset, length);
  }

  // A field reference: { index, field, kind }.
  resolve(ref) {
    if (ref.table !== null && ref.table !== undefined) {
      const index = this.tables.findIndex((t) => t.alias === ref.table);
      const at = ref.tableOffset !== undefined ? ref.tableOffset : ref.offset;
      if (index < 0) throw new SdbQueryError(`Unknown table or alias '${ref.table}'`, at);
      const t = this.tables[index].table;
      const field = t.fields.find((f) => f.name === ref.field);
      if (!field) {
        throw new SdbQueryError(`Unknown field '${ref.field}' in ${t.name}${sdbHint(ref.field, t.fields.map((f) => f.name))}`, ref.offset);
      }
      // A qualifier that is the table's own name (no AS) is a table reference too, for renames.
      if (!this.tables[index].aliased) this.report('table', t.name, null, at, ref.table.length);
      this.report('field', t.name, field.name, ref.offset, ref.field.length);
      return { index, field, kind: sdbKindOf(field, this.db) };
    }
    const found = [];
    this.tables.forEach((t, index) => {
      const field = t.table.fields.find((f) => f.name === ref.field);
      if (field) found.push({ index, field });
    });
    if (found.length === 0) {
      const all = this.tables.flatMap((t) => t.table.fields.map((f) => f.name));
      throw new SdbQueryError(`Unknown field '${ref.field}'${sdbHint(ref.field, all)}`, ref.offset);
    }
    if (found.length > 1) {
      const aliases = found.map((x) => this.tables[x.index].alias);
      throw new SdbQueryError(`'${ref.field}' is in more than one table (${aliases.join(', ')}); write ${sdbOrList(aliases.map((a) => `${a}.${ref.field}`))}`, ref.offset);
    }
    this.report('field', this.tables[found[0].index].table.name, found[0].field.name, ref.offset, ref.field.length);
    return { index: found[0].index, field: found[0].field, kind: sdbKindOf(found[0].field, this.db) };
  }

  // ON a = b: one side a ref field, the other the primary key it refers to; one side the joined table, the other an
  // earlier one. many: the ref is on the earlier table; one: the ref is on the joined table.
  join(j) {
    const k = this.addTable(j);
    const a = this.resolve(j.on.a);
    const b = this.resolve(j.on.b);
    for (const [x, y] of [[a, b], [b, a]]) {
      const target = this.tables[y.index];
      const isRef = x.field.type === 'ref' && (x.field.options || {}).table === target.table.name;
      const isKey = target.keyField && y.field.name === target.keyField.name;
      const sides = (x.index === k && y.index < k) || (y.index === k && x.index < k);
      if (isRef && isKey && sides) {
        return { index: k, left: j.left, kind: x.index < k ? 'many' : 'one', refIndex: x.index, refField: x.field.name, keyIndex: y.index };
      }
    }
    throw new SdbQueryError('JOIN needs ON a ref field = the primary key it refers to, such as b.author_id = a.id', j.on.offset);
  }

  column(index, field, key, label) {
    const t = this.tables[index];
    return {
      key, label, source: { index, alias: t.alias, table: t.table.name, field: field.name },
      kind: sdbKindOf(field, this.db), editable: index === 0 && field.type !== 'autoindex',
    };
  }

  columns() {
    const ast = this.ast;
    if (ast.aggregates && ast.aggregates.length) {
      const made = ast.aggregates.map((g) => sdbAggregateColumn(this, g));
      const seen = new Map();
      ast.aggregates.forEach((g, i) => {
        const key = made[i].column.key;
        const written = g.ref ? `${g.fn}(${g.ref.table ? `${g.ref.table}.` : ''}${g.ref.field})` : 'COUNT(*)';
        if (seen.has(key)) throw new SdbQueryError(`Two columns are named '${key}' (${seen.get(key)}, ${written}); add AS to one`, g.offset);
        seen.set(key, written);
      });
      this.aggs = made.map((m) => m.agg);
      return made.map((m) => m.column);
    }
    const label = (f) => (typeof f.label === 'string' && f.label !== '' ? f.label : f.name);
    if (ast.star !== null && ast.star !== undefined) {
      // A row id nobody asked for by name: views leave it out (SPEC §14.3), templates and edits can still use it.
      const cols = this.tables.flatMap((t, index) => t.table.fields.map((f) => Object.assign(
        this.column(index, f, index === 0 ? f.name : `${t.alias}_${f.name}`, label(f)), f.type === 'autoindex' ? { hidden: true } : null)));
      // Joined columns are alias_field, but a FROM field can already have that name: say so rather than clash.
      const seen = new Map();
      for (const c of cols) {
        const written = `${c.source.alias}.${c.source.field}`;
        if (seen.has(c.key)) {
          throw new SdbQueryError(`SELECT * gives two columns named '${c.key}' (${seen.get(c.key)}, ${written}); list the columns, with AS for one of them`, ast.star);
        }
        seen.set(c.key, written);
      }
      return cols;
    }
    const seen = new Map();
    return ast.columns.map((c) => {
      const r = this.resolve(c.ref);
      const key = c.alias || r.field.name;
      const written = c.ref.table ? `${c.ref.table}.${c.ref.field}` : c.ref.field;
      if (seen.has(key)) {
        throw new SdbQueryError(`Two columns are named '${key}' (${seen.get(key)}, ${written}); add AS to one`, c.ref.offset);
      }
      seen.set(key, written);
      const col = this.column(r.index, r.field, key, c.alias || label(r.field));
      col.fromAs = !!c.alias;
      return col;
    });
  }

  orderItem(o, columns) {
    if (!o.ref.table) {
      const named = columns.find((c) => c.fromAs && c.key === o.ref.field && c.source);
      if (named) return { index: named.source.index, field: named.source.field, kind: named.kind, desc: o.desc };
    }
    const r = this.resolve(o.ref);
    return { index: r.index, field: r.field.name, kind: r.kind, desc: o.desc };
  }
}
/* @src src/query/aggregate.js */
// Aggregates (SPEC §6): COUNT(*), SUM, AVG, MIN and MAX over the rows that pass WHERE, giving one result row. The
// binder makes their columns here; the executor folds each row in with sdbAggregateStep and ends with sdbAggregateRow.

const SDB_AGGREGATE_TYPES = {
  SUM: { types: ['number', 'float'], words: 'a number or float' },
  AVG: { types: ['number', 'float'], words: 'a number or float' },
  MIN: { types: ['number', 'float', 'date', 'datetime'], words: 'a number, float, date or datetime' },
  MAX: { types: ['number', 'float', 'date', 'datetime'], words: 'a number, float, date or datetime' },
};

/**
 * The result column of one aggregate, and what the executor needs: { column, agg: { fn, index, field, kind } }.
 * MIN and MAX keep the field as source, so a date shows in the date format; none is editable.
 */
function sdbAggregateColumn(binder, g) {
  if (g.fn === 'COUNT') {
    const key = g.alias || 'count';
    return { column: { key, label: key, source: null, kind: 'number', editable: false }, agg: { fn: 'COUNT', index: null, field: null, kind: 'number' } };
  }
  const r = binder.resolve(g.ref);
  const rule = SDB_AGGREGATE_TYPES[g.fn];
  if (!rule.types.includes(r.field.type)) {
    throw new SdbQueryError(`${g.fn} needs ${rule.words} field; ${r.field.name} is ${r.field.type}`, g.ref.offset);
  }
  const key = g.alias || `${g.fn.toLowerCase()}_${r.field.name}`;
  const keepsField = g.fn === 'MIN' || g.fn === 'MAX';
  const t = binder.tables[r.index];
  const source = keepsField ? { index: r.index, alias: t.alias, table: t.table.name, field: r.field.name } : null;
  return {
    column: { key, label: key, source, kind: keepsField ? r.kind : 'number', editable: false },
    agg: { fn: g.fn, index: r.index, field: r.field.name, kind: r.kind },
  };
}

/** Fresh running state, one per aggregate. */
function sdbAggregateStart(aggs) {
  return aggs.map(() => ({ n: 0, sum: 0, best: null }));
}

/** Fold one joined tuple into the running state. Empty values and values that don't fit the kind are skipped. */
function sdbAggregateStep(aggs, state, tuple) {
  aggs.forEach((a, i) => {
    const s = state[i];
    if (a.fn === 'COUNT') {
      s.n++;
      return;
    }
    const row = tuple[a.index];
    const v = row ? row.values[a.field] : null;
    if (v === null || v === undefined || !sdbValueFits(a.kind, v)) return;
    s.n++;
    if (a.fn === 'SUM' || a.fn === 'AVG') s.sum += v;
    else if (s.best === null || sdbSortCompare(a.kind, v, s.best) * (a.fn === 'MIN' ? 1 : -1) < 0) s.best = v;
  });
}

/** A sum or average to 12 significant digits, so 0.1 + 0.2 is 0.3, not 0.30000000000000004. */
function sdbRoundNoise(x) {
  return Number(x.toPrecision(12));
}

/** The one result row's cells. With no values, SUM is 0 and AVG, MIN and MAX are empty. SUM and AVG keep 12 significant digits. */
function sdbAggregateRow(aggs, state) {
  return aggs.map((a, i) => {
    const s = state[i];
    if (a.fn === 'COUNT') return s.n;
    if (a.fn === 'SUM') return sdbRoundNoise(s.sum);
    if (a.fn === 'AVG') return s.n ? sdbRoundNoise(s.sum / s.n) : null;
    return s.best;
  });
}
/* @src src/query/conditions.js */
// WHERE conditions (SPEC §6, DESIGN §7.1): a parsed condition compiled once into a predicate over a tuple of rows.
// Three-valued logic as in SQL: a comparison with an empty or bad value is unknown (null), NOT unknown is unknown,
// and only true rows pass. Literals and parameters must match the kind of the field they meet.

const SDB_KIND_WORDS = { number: 'number', text: 'text', bool: 'true/false', date: 'date', datetime: 'date and time', list: 'list' };
const SDB_KIND_EXAMPLES = {
  number: 'a number such as 3', text: "text in single quotes, such as 'abc'", bool: 'true or false',
  date: "a date such as '2026-12-01', or today", datetime: "a date and time such as '2026-12-01 09:30', or now",
};
const SDB_PARAM_WORDS = { number: 'a number', text: 'text', bool: 'true or false', date: 'a date', datetime: 'a date and time' };

/** Compile a condition. resolve(ref) → { index, field, kind }; ctx: { params (null: don't check), today, now }. */
function sdbBindCondition(expr, resolve, ctx) {
  return new SdbConditionBinder(resolve, ctx).compile(expr);
}

class SdbConditionBinder {
  constructor(resolve, ctx) {
    this.resolve = resolve;
    this.ctx = ctx;
  }

  compile(e) {
    switch (e.op) {
      case 'or': return this.logic(e, true);
      case 'and': return this.logic(e, false);
      case 'not': {
        const inner = this.compile(e.expr);
        return (t) => sdbNot(inner(t));
      }
      case 'cmp': return this.cmp(e);
      case 'like': return this.like(e);
      case 'contains': return this.contains(e);
      case 'in': return this.inList(e);
      case 'between': return this.between(e);
      default: return this.isNull(e);
    }
  }

  // OR: true wins; AND: false wins; otherwise unknown beats the other value.
  logic(e, isOr) {
    const l = this.compile(e.left);
    const r = this.compile(e.right);
    return (t) => {
      const a = l(t);
      if (a === isOr) return isOr;
      const b = r(t);
      if (b === isOr) return isOr;
      return a === null || b === null ? null : !isOr;
    };
  }

  // An operand: { field: true, kind, name, get, offset } or { field: false, value, offset, op }.
  operand(o) {
    if (o.kind === 'field') {
      const r = this.resolve(o.ref);
      const name = r.field.name;
      return { field: true, kind: r.kind, name, offset: o.ref.offset, get: (t) => (t[r.index] ? sdbNullish(t[r.index].values[name]) : null) };
    }
    if (o.kind === 'null') throw new SdbQueryError('Use IS NULL or IS NOT NULL to test for an empty value', o.offset);
    if (o.kind === 'today') return { field: false, value: this.ctx.today, offset: o.offset, op: 'today' };
    if (o.kind === 'now') return { field: false, value: this.ctx.now, offset: o.offset, op: 'now' };
    if (o.kind === 'param') {
      if (this.ctx.params === null) return { field: false, value: undefined, offset: o.offset, op: 'param', name: o.name, unchecked: true };
      if (!Object.prototype.hasOwnProperty.call(this.ctx.params, o.name)) {
        throw new SdbQueryError(`No value for :${o.name}; add it under params`, o.offset);
      }
      return { field: false, value: this.ctx.params[o.name], offset: o.offset, op: 'param', name: o.name };
    }
    return { field: false, value: o.value, offset: o.offset, op: 'literal' };
  }

  // A value operand must fit the field's kind; date fields take today but not now.
  checkValue(f, v) {
    if (v.unchecked) return;
    const val = v.value;
    let ok;
    if (f.kind === 'date') ok = v.op !== 'now' && sdbIsDate(val);
    else if (f.kind === 'datetime') ok = sdbIsDateTime(val) || sdbIsDate(val);
    else ok = (v.op === 'literal' || v.op === 'param') && sdbValueFits(f.kind, val);
    if (ok) return;
    if (v.op === 'param') throw new SdbQueryError(`:${v.name} must be ${SDB_PARAM_WORDS[f.kind]} here`, v.offset);
    throw new SdbQueryError(`${f.name} is a ${SDB_KIND_WORDS[f.kind]} field: compare it with ${SDB_KIND_EXAMPLES[f.kind]}`, v.offset);
  }

  noList(f) {
    if (f.field && f.kind === 'list') {
      throw new SdbQueryError(`${f.name} is a list field: use CONTAINS, such as ${f.name} CONTAINS 'fantasy'`, f.offset);
    }
  }

  // The field side of a LIKE, IN, BETWEEN, IS NULL or CONTAINS.
  fieldSide(o, offset) {
    const f = this.operand(o);
    if (!f.field) throw new SdbQueryError('A comparison needs a field on one side', offset);
    return f;
  }

  cmp(e) {
    let a = this.operand(e.left);
    let b = this.operand(e.right);
    let op = e.cmp;
    this.noList(a);
    this.noList(b);
    if (!a.field && !b.field) throw new SdbQueryError('A comparison needs a field on one side', e.offset);
    if (!a.field) {
      [a, b] = [b, a];
      op = { '<': '>', '<=': '>=', '>': '<', '>=': '<=' }[op] || op;
    }
    const test = { '=': (c) => c === 0, '!=': (c) => c !== 0, '<': (c) => c < 0, '<=': (c) => c <= 0, '>': (c) => c > 0, '>=': (c) => c >= 0 }[op];
    const kind = a.kind;
    if (b.field) {
      if (b.kind !== kind) {
        throw new SdbQueryError(`${a.name} and ${b.name} can't be compared: a ${SDB_KIND_WORDS[kind]} field and a ${SDB_KIND_WORDS[b.kind]} field`, e.offset);
      }
      return (t) => {
        const x = a.get(t);
        const y = b.get(t);
        return sdbValueFits(kind, x) && sdbValueFits(kind, y) ? test(sdbCompareKind(kind, x, y)) : null;
      };
    }
    this.checkValue(a, b);
    const val = b.value;
    return (t) => {
      const x = a.get(t);
      return sdbValueFits(kind, x) ? test(sdbCompareKind(kind, x, val)) : null;
    };
  }

  like(e) {
    const f = this.fieldSide(e.left, e.offset);
    this.noList(f);
    if (!['text', 'date', 'datetime'].includes(f.kind)) {
      throw new SdbQueryError(`LIKE works on text; ${f.name} is a ${SDB_KIND_WORDS[f.kind]} field`, f.offset);
    }
    const p = this.operand(e.pattern);
    if (p.field || (!p.unchecked && typeof p.value !== 'string')) {
      if (p.op === 'param') throw new SdbQueryError(`:${p.name} must be text here`, p.offset);
      throw new SdbQueryError("LIKE needs a pattern in single quotes, such as '%Le Guin%'", p.offset);
    }
    const re = p.unchecked ? null : sdbLikeRegExp(p.value);
    return (t) => {
      const x = f.get(t);
      if (!re || !sdbValueFits(f.kind, x)) return null;
      return e.not ? !re.test(x) : re.test(x);
    };
  }

  contains(e) {
    const f = this.fieldSide(e.left, e.offset);
    if (f.kind !== 'list' && f.kind !== 'text') {
      throw new SdbQueryError(`CONTAINS works on text, tags and multichoice fields; ${f.name} is a ${SDB_KIND_WORDS[f.kind]} field`, f.offset);
    }
    const v = this.operand(e.value);
    if (v.field || (!v.unchecked && typeof v.value !== 'string')) {
      if (v.op === 'param') throw new SdbQueryError(`:${v.name} must be text here`, v.offset);
      throw new SdbQueryError(`CONTAINS needs text, such as ${f.name} CONTAINS 'fantasy'`, v.offset);
    }
    const want = v.unchecked ? null : v.value.toLowerCase();
    return (t) => {
      const x = f.get(t);
      if (want === null || !sdbValueFits(f.kind, x)) return null;
      // Text: any part of the value. A list: one whole item.
      return f.kind === 'text' ? x.toLowerCase().includes(want) : x.some((item) => item.toLowerCase() === want);
    };
  }

  inList(e) {
    const f = this.fieldSide(e.left, e.offset);
    this.noList(f);
    const vals = e.list.map((o) => {
      const v = this.operand(o);
      if (v.field) throw new SdbQueryError('IN takes values, not fields', v.offset);
      this.checkValue(f, v);
      return v.value;
    });
    return (t) => {
      const x = f.get(t);
      if (!sdbValueFits(f.kind, x)) return null;
      const hit = vals.some((v) => v !== undefined && sdbCompareKind(f.kind, x, v) === 0);
      return e.not ? !hit : hit;
    };
  }

  between(e) {
    const f = this.fieldSide(e.left, e.offset);
    this.noList(f);
    const [low, high] = [e.low, e.high].map((o) => {
      const v = this.operand(o);
      if (v.field) throw new SdbQueryError('BETWEEN takes values, not fields', v.offset);
      this.checkValue(f, v);
      return v.value;
    });
    return (t) => {
      const x = f.get(t);
      if (!sdbValueFits(f.kind, x) || low === undefined) return null;
      const inside = sdbCompareKind(f.kind, x, low) >= 0 && sdbCompareKind(f.kind, x, high) <= 0;
      return e.not ? !inside : inside;
    };
  }

  isNull(e) {
    const f = this.fieldSide(e.left, e.offset);
    return (t) => (f.get(t) === null) !== e.not;
  }
}

function sdbNot(v) {
  return v === null ? null : !v;
}

function sdbNullish(v) {
  return v === undefined ? null : v;
}

/** A LIKE pattern as a case-insensitive whole-value regex: % is any text, _ any one character, all else literal. */
function sdbLikeRegExp(pattern) {
  let src = '';
  for (const ch of pattern) {
    if (ch === '%') src += '.*';
    else if (ch === '_') src += '.';
    else src += ch.replace(/[\\^$.*+?()[\]{}|/-]/g, '\\$&');
  }
  return new RegExp(`^${src}$`, 'is');
}
/* @src src/query/executor.js */
// Query executor (DESIGN §7.1–§7.2): runs a bound query over the in-memory rows and builds the ResultSet. Joins use
// a Map built once per run; WHERE is applied as rows are produced, so the 10,000-row guard counts only rows that
// pass it; ORDER BY is a stable sort that keeps empty values last.

const SDB_MAX_RESULT_ROWS = 10000;

/**
 * Run a query: { ok: true, result } or { ok: false, message, line, col }. It never throws.
 * params fill :name parameters; options.now is the Date that today and now resolve from.
 */
function sdbRunQuery(db, sql, params = {}, options = {}) {
  try {
    const now = options.now || new Date();
    const ctx = { params: params || {}, today: sdbTodayString(now), now: sdbNowString(now) };
    return { ok: true, result: sdbExecute(db, sdbBindQuery(db, sdbParseQuery(sql), ctx)) };
  } catch (e) {
    return sdbQueryFailure(sql, e);
  }
}

function sdbQueryFailure(sql, e) {
  if (e instanceof SdbQueryError) {
    const { line, col } = sdbQueryPos(sql, e.offset);
    return { ok: false, message: sdbQueryErrorText(sql, e), line, col };
  }
  return { ok: false, message: `The query failed: ${e && e.message ? e.message : e}`, line: null, col: null };
}

// A table's rows in primary-key order: the base order that keeps output stable.
function sdbRowsByKey(db, t) {
  const rows = t.table.rows.slice();
  if (!t.keyField) return rows;
  const k = t.keyField.name;
  const kind = sdbKindOf(t.keyField, db);
  return rows.sort((a, b) => sdbSortCompare(kind, a.values[k], b.values[k]));
}

function sdbCellOf(row, field) {
  if (!row) return null;
  const v = row.values[field];
  if (v === undefined || v === null) return null;
  return Array.isArray(v) ? v.slice() : v;
}

function sdbExecute(db, bound) {
  const tables = bound.tables;
  const lookups = bound.joins.map((j) => sdbJoinLookup(db, tables, j));
  const out = [];
  const totals = bound.aggregates ? sdbAggregateStart(bound.aggregates) : null;
  let stop = false;
  const need = bound.order.length === 0 && bound.limit !== null ? bound.offset + bound.limit : Infinity;
  const emit = (tuple) => {
    if (bound.where && bound.where(tuple) !== true) return;
    if (totals) {
      sdbAggregateStep(bound.aggregates, totals, tuple);
      return;
    }
    out.push(tuple.slice());
    if (out.length > SDB_MAX_RESULT_ROWS) {
      throw new SdbQueryError('This query gives more than 10,000 rows; narrow it with WHERE or LIMIT', bound.selectOffset);
    }
    if (out.length >= need) stop = true;
  };
  const walk = (tuple, j) => {
    if (j === bound.joins.length) return emit(tuple);
    const join = bound.joins[j];
    const matches = lookups[j](tuple);
    if (matches.length === 0) {
      if (!join.left) return undefined;
      tuple[join.index] = null;
      return walk(tuple, j + 1);
    }
    for (const m of matches) {
      tuple[join.index] = m;
      walk(tuple, j + 1);
      if (stop) return undefined;
    }
    return undefined;
  };
  for (const row of sdbRowsByKey(db, tables[0])) {
    const tuple = tables.map(() => null);
    tuple[0] = row;
    walk(tuple, 0);
    if (stop) break;
  }
  if (totals) return sdbResultSet(bound, [{ pk: null, keys: {}, cells: sdbAggregateRow(bound.aggregates, totals) }]);
  if (bound.order.length) out.sort((a, b) => sdbCompareTuples(bound.order, a, b));
  const end = bound.limit === null ? out.length : bound.offset + bound.limit;
  const rows = out.slice(bound.offset, end).map((tuple) => sdbProjectRow(bound, tuple));
  return sdbResultSet(bound, rows);
}

// For join j, a function from a tuple to the joined rows. many: the ref is on an earlier table, so look the target
// up by key (at most one). one: the ref is on the joined table, so find every joined row whose ref holds the key.
function sdbJoinLookup(db, tables, join) {
  const joined = tables[join.index];
  const map = new Map();
  if (join.kind === 'many') {
    const k = joined.keyField.name;
    for (const row of joined.table.rows) {
      const v = row.values[k];
      if (v !== null && v !== undefined && !map.has(v)) map.set(v, row);
    }
    return (tuple) => {
      const from = tuple[join.refIndex];
      const v = from ? from.values[join.refField] : null;
      const hit = v === null || v === undefined ? undefined : map.get(v);
      return hit ? [hit] : [];
    };
  }
  for (const row of sdbRowsByKey(db, joined)) {
    const v = row.values[join.refField];
    if (v === null || v === undefined) continue;
    if (!map.has(v)) map.set(v, []);
    map.get(v).push(row);
  }
  const keyName = tables[join.keyIndex].keyField.name;
  return (tuple) => {
    const target = tuple[join.keyIndex];
    const v = target ? target.values[keyName] : null;
    return (v === null || v === undefined ? null : map.get(v)) || [];
  };
}

// ORDER BY: for DESC only the fitting values are reversed, so bad and empty values stay at the end.
function sdbCompareTuples(order, a, b) {
  for (const o of order) {
    const x = a[o.index] ? a[o.index].values[o.field] : null;
    const y = b[o.index] ? b[o.index].values[o.field] : null;
    let c = sdbSortCompare(o.kind, x, y);
    if (c && o.desc && sdbSortGroup(o.kind, x) === 0 && sdbSortGroup(o.kind, y) === 0) c = -c;
    if (c) return c;
  }
  return 0;
}

function sdbProjectRow(bound, tuple) {
  const keys = {};
  bound.tables.forEach((t, i) => {
    keys[t.alias] = t.keyField ? sdbCellOf(tuple[i], t.keyField.name) : null;
  });
  const main = bound.tables[0];
  return {
    pk: main.keyField ? sdbCellOf(tuple[0], main.keyField.name) : null,
    keys,
    cells: bound.columns.map((c) => sdbCellOf(tuple[c.source.index], c.source.field)),
  };
}

function sdbResultSet(bound, rows) {
  return {
    mainTable: bound.tables[0].table.name,
    columns: bound.columns.map((c) => ({ key: c.key, label: c.label, source: c.source, editable: c.editable, hidden: c.hidden })),
    rows,
  };
}

/** Check a query parses and binds, without running it or needing its parameters: null, or { message, line, col }. */
function sdbCheckQuery(db, sql) {
  try {
    const now = new Date();
    sdbBindQuery(db, sdbParseQuery(sql), { params: null, today: sdbTodayString(now), now: sdbNowString(now) });
    return null;
  } catch (e) {
    const f = sdbQueryFailure(sql, e);
    return { message: f.message, line: f.line, col: f.col };
  }
}

/** Saved queries that don't parse or bind are warnings (kind 'query'): they break only the blocks that use them. */
function sdbValidateQueries(db) {
  for (const q of db.queries.values()) {
    if (typeof q.sql !== 'string' || q.sql === '') continue;
    const err = sdbCheckQuery(db, q.sql);
    if (err) db.problems.push(sdbProblem('warning', 'query', `Saved query '${q.name}': ${err.message}`, q.pos, ['queries', q.name]));
  }
  const d = db.defaultQuery;
  if (typeof d !== 'string') return;
  const q = db.queries.get(d);
  if (!q) db.problems.push(sdbProblem('warning', 'query', `default_query names a missing query '${d}'`, null, ['default_query']));
  else if (typeof q.sql === 'string' && sdbQueryParams(q.sql).length) {
    db.problems.push(sdbProblem('warning', 'query', `default_query '${d}' needs parameters, so it can't open the database`, null, ['default_query']));
  }
}
/* @src src/query/refs.js */
// Where saved SQL names a table or a field (DESIGN §9.3), found by parsing and binding it, not by searching the text,
// so a rename changes only real references: never an alias, a string or a comment.

/** Every table and field reference in sql, with its real table: [{ kind, table, field?, start, end }], or null. */
function sdbQueryRefs(db, sql) {
  const refs = [];
  try {
    const now = new Date();
    const onResolve = (kind, table, field, offset, length) => {
      const ref = { kind, table, start: offset, end: offset + length };
      if (kind === 'field') ref.field = field;
      if (!refs.some((r) => r.start === ref.start && r.kind === ref.kind)) refs.push(ref);
    };
    sdbBindQuery(db, sdbParseQuery(sql), { params: null, today: sdbTodayString(now), now: sdbNowString(now), onResolve });
  } catch (e) {
    return null;
  }
  return refs.sort((a, b) => a.start - b.start);
}

/**
 * sql with the table `table` renamed to `to`, or (with field) that table's field renamed. Only the tokens the binder
 * resolved change; everything else stays as typed. null when the SQL can't be bound.
 */
function sdbRenameInSql(db, sql, { table, field, to }) {
  const refs = sdbQueryRefs(db, sql);
  if (!refs) return null;
  const hits = refs.filter((r) => (field ? r.kind === 'field' && r.table === table && r.field === field : r.kind === 'table' && r.table === table));
  let out = sql;
  for (const r of hits.sort((a, b) => b.start - a.start)) out = out.slice(0, r.start) + to + out.slice(r.end);
  return out;
}
/* @src src/block-config.js */
// sdb block settings (SPEC §7, §8; DESIGN §8.1): read and check the block's YAML, merge a saved layout and the
// saved query's default view under the block's own keys, and check saved views on load. Pure.

const SDB_VIEW_SHARED_KEYS = ['fields', 'sort', 'template', 'template_file', 'template_before', 'template_before_file',
  'template_after', 'template_after_file', 'template_empty', 'mobile_fallback', 'image_size'];
const SDB_BLOCK_KEYS = ['db', 'query', 'sql', 'params', 'view', 'editable', 'add_button', 'layout'].concat(SDB_VIEW_SHARED_KEYS);
const SDB_SAVED_VIEW_KEYS = ['type'].concat(SDB_VIEW_SHARED_KEYS);
const SDB_TEXT_KEYS = ['template', 'template_file', 'template_before', 'template_before_file', 'template_after',
  'template_after_file', 'template_empty'];

/** Read an sdb block's text: { ok: true, block } or { ok: false, message }. */
function sdbParseBlock(source) {
  const fail = (message) => ({ ok: false, message });
  const lc = new YAML.LineCounter();
  let doc;
  let obj;
  try {
    doc = YAML.parseDocument(String(source), { lineCounter: lc, uniqueKeys: true, prettyErrors: false });
    if (doc.errors.length) {
      const err = doc.errors[0];
      const pos = sdbParseErrorPos(err, lc);
      const where = pos ? `line ${pos.line}, column ${pos.col}: ` : '';
      return fail(`The sdb block isn't valid YAML: ${where}${sdbParseErrorMessage(err)}`);
    }
    if (!YAML.isMap(doc.contents)) return fail('The sdb block must be YAML keys, such as db: library');
    obj = doc.toJS();
  } catch (e) {
    return fail(`The sdb block isn't valid YAML: ${e && e.message ? e.message : e}`);
  }
  const problem = sdbCheckViewSettings(obj, SDB_BLOCK_KEYS, ' in the sdb block') || sdbCheckBlockKeys(obj);
  if (problem) return fail(problem);
  const block = Object.assign({}, obj);
  if (typeof block.sql === 'string') block.sql = sdbSqlFromNode(String(source), doc.get('sql', true), block.sql).trim();
  return { ok: true, block };
}

const sdbIsPlainMap = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const sdbHas = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

function sdbCheckBlockKeys(obj) {
  if (!sdbHas(obj, 'db')) return 'The sdb block needs db: with the database name';
  if (!sdbHas(obj, 'query') && !sdbHas(obj, 'sql')) return 'The sdb block needs query: (a saved query) or sql: (a query)';
  if (sdbHas(obj, 'query') && sdbHas(obj, 'sql')) return 'The sdb block has both query: and sql:; keep one';
  for (const k of ['db', 'query', 'sql', 'layout']) {
    if (sdbHas(obj, k) && typeof obj[k] !== 'string') return `${k} must be text`;
  }
  if (sdbHas(obj, 'params')) {
    const p = obj.params;
    if (!sdbIsPlainMap(p) || Object.values(p).some((v) => v !== null && typeof v === 'object')) {
      return 'params must be keys and values, such as country: UK';
    }
  }
  for (const k of ['editable', 'add_button']) {
    if (sdbHas(obj, k) && typeof obj[k] !== 'boolean') return `${k} must be true or false`;
  }
  return null;
}

/**
 * The first problem in view settings, or null: unknown keys (named with `where`, such as ' in the sdb block'),
 * then view, fields, sort, the template keys, mobile_fallback and image_size. Shared by blocks and saved views.
 */
function sdbCheckViewSettings(obj, allowedKeys, where) {
  for (const k of Object.keys(obj)) {
    if (allowedKeys.includes(k)) continue;
    const near = sdbClosest(k, allowedKeys);
    return `Unknown key '${k}'${where}${near ? `; did you mean '${near}'?` : ''}`;
  }
  if (sdbHas(obj, 'view') && !SDB_VIEW_TYPES.includes(obj.view)) return 'view must be table, list, cards or template';
  if (sdbHas(obj, 'fields') && !(Array.isArray(obj.fields) && obj.fields.every((f) => typeof f === 'string'))) {
    return 'fields must be a list of field names, such as [title, year]';
  }
  if (sdbHas(obj, 'sort')) {
    const ok = Array.isArray(obj.sort) && obj.sort.every((s) => sdbIsPlainMap(s) && typeof s.field === 'string'
      && Object.keys(s).every((k) => k === 'field' || k === 'order') && (s.order === undefined || s.order === 'asc' || s.order === 'desc'));
    if (!ok) return 'sort must be a list such as [{ field: year, order: desc }]';
  }
  for (const k of SDB_TEXT_KEYS) {
    if (sdbHas(obj, k) && typeof obj[k] !== 'string') return `${k} must be text`;
  }
  if (sdbHas(obj, 'mobile_fallback') && typeof obj.mobile_fallback !== 'boolean') return 'mobile_fallback must be true or false';
  if (sdbHas(obj, 'image_size')) {
    const v = obj.image_size;
    const ok = ['small', 'medium', 'large'].includes(v) || (Number.isInteger(v) && v >= 16 && v <= 1000);
    if (!ok) return 'image_size must be small, medium, large or a height in pixels from 16 to 1000';
  }
  return null;
}

/** The query and merged settings for a block: saved view (layout), then the saved query's view, then the block. */
function sdbResolveBlock(block, db) {
  const hint = (word, names) => {
    const near = sdbClosest(word, names);
    return near ? `; did you mean '${near}'?` : '';
  };
  const settings = {};
  if (block.layout !== undefined) {
    const v = db.views.get(block.layout);
    if (!v) return { ok: false, message: `No saved view '${block.layout}' in ${db.name}${hint(block.layout, [...db.views.keys()])}` };
    const saved = sdbIsPlainMap(v.settings) ? v.settings : {};
    // Checked here too (load only warns), so the block names the saved view rather than failing later, unclearly.
    const problem = sdbCheckViewSettings(saved, SDB_SAVED_VIEW_KEYS, '');
    if (problem) return { ok: false, message: `Saved view '${block.layout}' in ${db.name}: ${problem}` };
    for (const [k, val] of Object.entries(saved)) settings[k === 'type' ? 'view' : k] = val;
  }
  let sql = block.sql;
  if (block.query !== undefined) {
    const q = db.queries.get(block.query);
    if (!q) return { ok: false, message: `No saved query '${block.query}' in ${db.name}${hint(block.query, [...db.queries.keys()])}` };
    if (typeof q.sql !== 'string' || q.sql === '') return { ok: false, message: `Saved query '${block.query}' has no sql` };
    sql = q.sql;
    if (typeof q.view === 'string') settings.view = q.view;
  }
  for (const [k, val] of Object.entries(block)) {
    if (!['db', 'query', 'sql', 'params', 'layout'].includes(k)) settings[k] = val;
  }
  if (!SDB_VIEW_TYPES.includes(settings.view)) settings.view = 'table';
  for (const k of ['editable', 'add_button', 'mobile_fallback']) if (typeof settings[k] !== 'boolean') settings[k] = true;
  return { ok: true, sql, params: block.params || {}, settings };
}

/** Saved views with unknown keys or bad values are warnings (kind 'view'). A missing type is M1's schema error. */
function sdbValidateViews(db) {
  for (const v of db.views.values()) {
    if (!sdbIsPlainMap(v.settings)) continue;
    const problem = sdbCheckViewSettings(v.settings, SDB_SAVED_VIEW_KEYS, '');
    if (problem) db.problems.push(sdbProblem('warning', 'view', `Saved view '${v.name}': ${problem}`, v.pos, ['views', v.name]));
  }
}

/** A database name as YAML that reads back as that same text: bare when safe, quoted otherwise. */
function sdbYamlName(name) {
  const s = String(name);
  if (/^[A-Za-z0-9_][A-Za-z0-9_.-]*$/.test(s)) {
    try {
      if (YAML.parse(s) === s) return s;
    } catch (e) {
      // quoted below
    }
  }
  return JSON.stringify(s);
}

/** The block text for every row of a table. */
function sdbTableSource(dbName, tableName) {
  return `db: ${sdbYamlName(dbName)}\nsql: SELECT * FROM ${tableName}\n`;
}
/* @src src/core/insert-block.js */
// The block that Insert into note writes (SPEC §14.5): which comparisons a column offers, and the query for what was
// chosen. Names are written table.field, so a column named like a word of the query language still works. Pure.

const SDB_FILTERS = {
  text: [['is', 'is'], ['contains', 'contains']],
  link: [['is', 'is'], ['contains', 'contains']],
  number: [['is', 'is'], ['atLeast', 'is at least'], ['atMost', 'is at most']],
  date: [['is', 'is'], ['atLeast', 'is on or after'], ['atMost', 'is on or before']],
  boolean: [['yes', 'is yes'], ['no', 'is no']],
  choice: [['is', 'is'], ['isNot', 'is not']],
  tags: [['includes', 'includes']],
};

/** The comparisons a column offers: [{ id, label, needsValue }]. [] for one that can't be filtered on. */
function sdbFilterChoices(field) {
  const list = SDB_FILTERS[sdbSimpleType(field)] || [];
  return list.map(([id, label]) => ({ id, label, needsValue: id !== 'yes' && id !== 'no' }));
}

/** Whether rows can be put in order of a column: anything but lists, images and the hidden id. */
function sdbCanOrderBy(field) {
  return !['tags', 'multichoice', 'image', 'autoindex'].includes(field.type);
}

/** A value as the query writes it. Throws an Error to show when it can't be written. */
function sdbQueryValue(field, value) {
  if (sdbSimpleType(field) === 'number') {
    const n = typeof value === 'number' ? value : Number(String(value).trim() || NaN);
    if (!Number.isFinite(n)) throw new Error('Choose a number');
    // Never 1e-7: the query language has no exponents.
    return /e/.test(String(n)) ? n.toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: 20 }) : String(n);
  }
  const text = String(value);
  if (/[\r\n\u0085\u2028\u2029]/.test(text)) throw new Error('Choose a value on one line');
  return `'${text.replace(/'/g, "''")}'`;
}

function sdbFilterSql(tableName, { field, op, value }) {
  const name = `${tableName}.${field.name}`;
  if (op === 'yes') return `${name} = TRUE`;
  // A box never ticked, or a choice never made, is empty in the file, and a comparison leaves empty values out.
  if (op === 'no') return `(${name} = FALSE OR ${name} IS NULL)`;
  let v = value;
  if (field.type === 'link' && op === 'is' && sdbParseLink(v) === null) v = `[[${String(v).trim()}]]`;
  const q = sdbQueryValue(field, v);
  if (op === 'isNot') return `(${name} != ${q} OR ${name} IS NULL)`;
  return `${name} ${{ is: '=', atLeast: '>=', atMost: '<=', contains: 'CONTAINS', includes: 'CONTAINS' }[op]} ${q}`;
}

/** The query for what was chosen: filter { field, op, value } or null, order { field, desc } or null. */
function sdbInsertSql(tableName, filter, order) {
  const where = filter ? ` WHERE ${sdbFilterSql(tableName, filter)}` : '';
  return `SELECT * FROM ${tableName}${where}${order ? ` ORDER BY ${tableName}.${order.field.name}${order.desc ? ' DESC' : ''}` : ''}`;
}

/** The whole block, with its fences. view: 'table', 'list' or 'cards'. */
function sdbBuildInsertBlock({ dbName, tableName, view, filter, order }) {
  return `\`\`\`sdb\ndb: ${sdbYamlName(dbName)}\nsql: |-\n  ${sdbInsertSql(tableName, filter, order)}\nview: ${view}\n\`\`\`\n`;
}
/* @src src/ui/a11y.js */
// Keyboard and screen-reader helpers (SPEC §9 "Keyboard, screen readers and touch", DESIGN §12).

let sdbIdCount = 0;

/** A new element id, unique in the whole plugin: `${prefix}-${n}`. */
function sdbNextId(prefix) {
  sdbIdCount += 1;
  return `${prefix}-${sdbIdCount}`;
}

/**
 * Make el reachable with Tab and let Enter or Space act as a tap. Only keys aimed at el itself count, so keys typed
 * in an input inside it (an inline editor) don't act again.
 * role is set only when given: a cell, header, list item or card keeps its own meaning. focusKey names what el is
 * (see sdbFocusKey), so focus can come back to its new copy after the block redraws.
 */
function sdbActivatable(el, fn, role, focusKey) {
  el.setAttr('tabindex', '0');
  if (role) el.setAttr('role', role);
  if (focusKey !== undefined) el.setAttr('data-sdb-focus', focusKey);
  el.addEventListener('keydown', (e) => {
    if (e.target !== el || sdbComposing(e)) return;
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    fn(e);
  });
  return el;
}

/** The data-sdb-focus key of the element in root that has focus, or of the nearest one around it; null if none. */
function sdbFocusKey(root) {
  for (let n = root.ownerDocument.activeElement; n && n !== root; n = n.parentNode) {
    if (n.getAttr && n.getAttr('data-sdb-focus') !== null) {
      return sdbInside(root, n) ? n.getAttr('data-sdb-focus') : null;
    }
  }
  return null;
}

/** Focus the element in root whose data-sdb-focus is key, when there is one. */
function sdbRestoreFocus(root, key) {
  if (key === null || key === undefined) return;
  const walk = (el) => {
    for (const c of el.children) {
      if (c.getAttr && c.getAttr('data-sdb-focus') === key) return c;
      const hit = walk(c);
      if (hit) return hit;
    }
    return null;
  };
  const hit = walk(root);
  if (hit) hit.focus();
}
/* @src src/views/display.js */
// Display values (SPEC §8 "How values display"): the text a value shows in a view or template. A ref shows its
// target's display field, dates use the date format setting, lists join with ", ", and a bad value kept by M1 shows
// as typed and is marked bad. Pure.

/** False for null, undefined, '', false and []; true otherwise, 0 included (SPEC §8). */
function sdbHasValue(v) {
  return !(v === null || v === undefined || v === '' || v === false || (Array.isArray(v) && v.length === 0));
}

/** A date or datetime in the display format (YYYY MM DD HH mm ss); anything else as typed. */
function sdbFormatDate(v, format) {
  if (!sdbIsDate(v) && !sdbIsDateTime(v)) return String(v);
  const key = sdbDateTimeKey(v);
  const parts = { YYYY: key.slice(0, 4), MM: key.slice(5, 7), DD: key.slice(8, 10), HH: key.slice(11, 13), mm: key.slice(14, 16), ss: key.slice(17, 19) };
  return String(format || 'YYYY-MM-DD').replace(/YYYY|MM|DD|HH|mm|ss/g, (t) => parts[t]);
}

/** { target, alias } for a [[target]] or [[target|alias]] value, else null. */
function sdbParseLink(v) {
  if (typeof v !== 'string') return null;
  const m = SDB_LINK_RE.exec(v);
  return m ? { target: m[1], alias: m[2] === undefined ? null : m[2] } : null;
}

/**
 * One ColumnInfo per result column: its field, kind, and for a ref with a display field, key → display text (a date
 * display field in dateFormat).
 */
function sdbColumnInfo(db, rs, dateFormat = 'YYYY-MM-DD') {
  return rs.columns.map((c) => {
    const t = c.source ? db.tables.get(c.source.table) : null;
    const field = t ? t.fields.find((f) => f.name === c.source.field) || null : null;
    return { key: c.key, label: c.label, field, kind: field ? sdbKindOf(field, db) : 'number', refDisplay: sdbRefDisplay(db, field, dateFormat) };
  });
}

function sdbRefDisplay(db, field, dateFormat = 'YYYY-MM-DD') {
  if (!field || field.type !== 'ref') return null;
  const o = field.options || {};
  const target = db.tables.get(o.table);
  const keyField = sdbRefKeyField(db, o.table);
  if (!target || !keyField) return null;
  const shown = typeof o.display === 'string' ? target.fields.find((f) => f.name === o.display) : null;
  const map = new Map();
  for (const row of target.rows) {
    const k = row.values[keyField.name];
    if (k === null || k === undefined || map.has(k)) continue;
    if (!shown) {
      map.set(k, String(k));
      continue;
    }
    const v = row.values[shown.name];
    map.set(k, v === null || v === undefined ? String(k) : sdbCellText({ field: shown, kind: sdbKindOf(shown, db), refDisplay: null }, v, dateFormat).text);
  }
  return map;
}

/** { text, bad } for a value in a column. */
function sdbCellText(info, v, dateFormat) {
  if (v === null || v === undefined || v === '' || (Array.isArray(v) && v.length === 0)) return { text: '', bad: false };
  const kind = info.kind;
  if (!sdbValueFits(kind, v)) return { text: Array.isArray(v) ? v.join(', ') : String(v), bad: true };
  const type = info.field ? info.field.type : null;
  if (type === 'ref') {
    if (!info.refDisplay) return { text: String(v), bad: false };
    return info.refDisplay.has(v) ? { text: info.refDisplay.get(v), bad: false } : { text: String(v), bad: true };
  }
  if (type === 'link') {
    const link = sdbParseLink(v);
    return link ? { text: link.alias || link.target, bad: false } : { text: String(v), bad: true };
  }
  if (kind === 'bool') return { text: v ? '✓' : '✗', bad: false };
  if (kind === 'list') return { text: v.join(', '), bad: false };
  if (kind === 'date' || kind === 'datetime') return { text: sdbFormatDate(v, dateFormat), bad: false };
  return { text: String(v), bad: false };
}
/* @src src/template.js */
// Template engine (SPEC §8, DESIGN §8.5): {{field}}, {{field.text}}, {{#if field}}…{{/if}} (nested), {{edit}}, and in
// before, after and empty only {{count}} and {{page_count}}. A small purpose-built engine, not Handlebars. Values are
// escaped by the caller with sdbEscapeMarkdown; the template's own text is kept as written. Pure.

/** A problem in a template; the block shows its message. */
class SdbTemplateError extends Error {}

/**
 * A value as safe Markdown: line breaks become spaces, leading spaces and tabs go (at a line start they would make
 * a code block), and every ASCII punctuation character is backslash-escaped.
 */
function sdbEscapeMarkdown(s) {
  return String(s).replace(/\r\n|\r|\n/g, ' ').replace(/^[ \t]+/, '').replace(/[!-/:-@[-`{-~]/g, '\\$&');
}

/**
 * Compile a template part. part: 'template', 'template_before', 'template_after' or 'template_empty'.
 * columns: the result column keys. Throws SdbTemplateError.
 */
function sdbCompileTemplate(text, part, columns) {
  const root = [];
  const stack = [{ nodes: root, name: null }];
  const re = /\{\{\s*([^{}]*?)\s*\}\}/g;
  const rowPart = part === 'template';
  const outsideOnly = ['count', 'page_count'];
  const checkName = (name) => {
    if (rowPart) {
      if (columns.includes(name)) return;
      if (outsideOnly.includes(name)) throw new SdbTemplateError(`{{${name}}} works only in template_before, template_after and template_empty`);
      throw new SdbTemplateError(`Unknown field '${name}' in template; the query gives ${columns.join(', ')}`);
    }
    if (!outsideOnly.includes(name)) throw new SdbTemplateError(`${part} can use only {{count}} and {{page_count}}`);
  };
  let last = 0;
  let m;
  const src = String(text);
  while ((m = re.exec(src))) {
    const top = stack[stack.length - 1].nodes;
    if (m.index > last) top.push({ type: 'text', s: src.slice(last, m.index) });
    last = re.lastIndex;
    const tag = m[1];
    const ifMatch = /^#if\s+([A-Za-z_][A-Za-z0-9_]*)$/.exec(tag);
    if (ifMatch) {
      checkName(ifMatch[1]);
      const node = { type: 'if', name: ifMatch[1], body: [] };
      top.push(node);
      stack.push({ nodes: node.body, name: ifMatch[1] });
    } else if (tag === '/if') {
      if (stack.length === 1) throw new SdbTemplateError('{{/if}} has no {{#if}} before it');
      stack.pop();
    } else if (tag === 'edit' && rowPart && !columns.includes('edit')) {
      top.push({ type: 'edit' });
    } else if (/^[A-Za-z_][A-Za-z0-9_]*(\.text)?$/.test(tag)) {
      const raw = tag.endsWith('.text');
      const name = raw ? tag.slice(0, -5) : tag;
      if (raw && !rowPart) throw new SdbTemplateError(`${part} can use only {{count}} and {{page_count}}`);
      checkName(name);
      top.push({ type: 'value', name, raw });
    } else {
      throw new SdbTemplateError(`Unknown template tag {{${tag}}}`);
    }
  }
  if (last < src.length) stack[stack.length - 1].nodes.push({ type: 'text', s: src.slice(last) });
  if (stack.length > 1) throw new SdbTemplateError(`{{#if ${stack[stack.length - 1].name}}} has no {{/if}}`);
  return { part, nodes: root };
}

/** Render a compiled part. ctx: { text(name), raw(name), has(name), edit(), count, pageCount }. */
function sdbRenderTemplate(compiled, ctx) {
  const rowPart = compiled.part === 'template';
  const value = (name) => (name === 'count' ? ctx.count : ctx.pageCount);
  const has = (name) => (rowPart ? ctx.has(name) : sdbHasValue(value(name)));
  const walk = (nodes) => nodes.map((n) => {
    if (n.type === 'text') return n.s;
    if (n.type === 'edit') return ctx.edit();
    if (n.type === 'if') return has(n.name) ? walk(n.body) : '';
    if (!rowPart) return String(value(n.name));
    return n.raw ? ctx.raw(n.name) : ctx.text(n.name);
  }).join('');
  return walk(compiled.nodes);
}
/* @src src/core/grid-model.js */
// The grid's model (SPEC §14.3, DESIGN §8.6): which rows show and in what order, which cell is selected, and what has
// been typed but isn't in the file yet. Rows are sorted and filtered only when the sort or the search changes, so a row
// never jumps away while it is being edited. Pure.

/** The key of the empty last row, where a new row is typed. */
const SDB_DRAFT = Symbol('new row');

const SDB_NOT_SAVED = "That cell isn't saved yet.";

class SdbGridModel {
  /** options: { dateFormat }, for searching dates as they are shown. */
  constructor(tableName, options) {
    this.tableName = tableName;
    this.dateFormat = options.dateFormat;
    this.columns = [];
    this.rows = []; // keys in shown order
    this.cell = null; // { pk, field }
    this.sort = null; // { field, desc }
    this.search = '';
    this.full = false;
    this.canAdd = false;
    this.byKey = new Map(); // key → row
    this.renamed = new Map(); // new key → the key a row had, while a change to its key is being saved
    this.gone = new Map(); // key → where it was shown, for a row that comes back (Undo)
    this.typed = new Map(); // key → Map(field → { value } on its way to the file, or { raw, message } refused)
    this.draft = new Map(); // field → checked value
  }

  /** Take the database as it is now. Returns { lost }: the unsaved cells whose row or column has gone. */
  load(db) {
    const t = db.tables.get(this.tableName);
    const first = !this.db;
    const before = this.byKey;
    this.db = db;
    this.table = t;
    this.columns = t.fields.filter((f) => f.type !== 'autoindex');
    this.info = new Map(this.columns.map((f) => [f.name, {
      key: f.name, label: sdbColumnLabel(f), field: f, kind: sdbKindOf(f, db), refDisplay: sdbRefDisplay(db, f, this.dateFormat),
    }]));
    this.byKey = new Map();
    for (const row of sdbRowsByKey(db, { table: t, keyField: t.fields.find((f) => f.name === t.primaryKey) || null })) {
      // Only a read-only file can have rows with a missing or repeated key; each still gets a key of its own here.
      const pk = t.primaryKey ? row.values[t.primaryKey] : null;
      this.byKey.set(sdbIsEmpty(pk) || this.byKey.has(pk) ? Symbol('row') : pk, row);
    }
    this.full = t.rows.length >= SDB_MAX_ROWS;
    this.canAdd = db.status === 'ok' && !this.full && this.columns.length > 0;
    if (this.sort && !this.info.has(this.sort.field)) this.sort = null;
    if (first || db.status !== 'ok') this.arrange();
    else this.follow(before);
    const lost = this.dropLost();
    this.keepSelection();
    return { lost };
  }

  // Rows that have gone leave; new ones go at the end, and one that comes back goes where it was.
  follow(before) {
    for (const [to, from] of this.renamed) {
      if (!this.byKey.has(to) || this.byKey.has(from) || !before.has(from)) continue;
      this.rows = this.rows.map((pk) => (pk === from ? to : pk));
      if (this.typed.has(from)) this.typed.set(to, this.typed.get(from));
      this.typed.delete(from);
      if (this.cell && this.cell.pk === from) this.cell.pk = to;
      before.set(to, null);
      this.renamed.delete(to);
    }
    this.rows.forEach((pk, i) => {
      if (!this.byKey.has(pk)) this.gone.set(pk, i);
    });
    this.rows = this.rows.filter((pk) => this.byKey.has(pk));
    for (const pk of this.byKey.keys()) {
      if (before.has(pk)) continue;
      const i = this.gone.get(pk);
      if (i === undefined) this.rows.push(pk);
      else this.rows.splice(Math.min(i, this.rows.length), 0, pk);
      this.gone.delete(pk);
    }
  }

  // Sort and filter every row again.
  arrange() {
    const q = this.search;
    this.gone.clear();
    let rows = [...this.byKey.keys()];
    if (q !== '') rows = rows.filter((pk) => this.matches(this.byKey.get(pk), q));
    if (this.sort) {
      const { field, desc } = this.sort;
      const kind = this.info.get(field).kind;
      const value = (pk) => this.byKey.get(pk).values[field];
      rows.sort((a, b) => {
        const x = value(a);
        const y = value(b);
        const c = sdbSortCompare(kind, x, y);
        return desc && sdbSortGroup(kind, x) === 0 && sdbSortGroup(kind, y) === 0 ? -c : c;
      });
    }
    this.rows = rows;
  }

  matches(row, q) {
    return this.columns.some((f) => {
      const info = this.info.get(f.name);
      return info.kind !== 'bool' && sdbCellText(info, row.values[f.name], this.dateFormat).text.toLowerCase().includes(q);
    });
  }

  dropLost() {
    const lost = [];
    for (const [pk, cells] of this.typed) {
      for (const [field, e] of cells) {
        if (!e.done && (pk === SDB_DRAFT || this.byKey.has(pk)) && this.info.has(field)) continue;
        cells.delete(field);
        if (e.message) lost.push({ pk, field });
      }
      if (cells.size === 0) this.typed.delete(pk);
    }
    for (const field of [...this.draft.keys()]) {
      if (this.info.has(field)) continue;
      this.draft.delete(field);
      lost.push({ pk: SDB_DRAFT, field });
    }
    return lost;
  }

  // The selected cell, or the nearest one still there: the row now in its place, and the first column.
  keepSelection() {
    const all = this.allRows();
    if (all.length === 0 || this.columns.length === 0) {
      this.cell = null;
      return;
    }
    const old = this.cell;
    let pk = all[0];
    if (old && all.includes(old.pk)) pk = old.pk;
    else if (old) pk = all[Math.min(Math.max(this.at || 0, 0), all.length - 1)];
    this.select(pk, old && this.info.has(old.field) ? old.field : this.columns[0].name);
  }

  /** The keys of every row shown, with the empty last row when there is one. */
  allRows() {
    return this.canAdd ? this.rows.concat([SDB_DRAFT]) : this.rows;
  }

  setSort(field, desc) {
    this.sort = { field, desc: !!desc };
    this.arrange();
    this.keepSelection();
  }

  clearSort() {
    this.sort = null;
    this.arrange();
    this.keepSelection();
  }

  setSearch(text) {
    this.search = String(text).trim().toLowerCase();
    this.arrange();
    this.keepSelection();
  }

  select(pk, field) {
    this.cell = { pk, field };
    this.at = this.allRows().indexOf(pk);
  }

  /** Move the selection: left, right, up, down, next or previous. Returns the cell, or null when that leaves the grid. */
  move(key) {
    if (!this.cell) return null;
    const all = this.allRows();
    const last = this.columns.length - 1;
    let r = all.indexOf(this.cell.pk);
    let c = this.columns.findIndex((f) => f.name === this.cell.field);
    if (key === 'left') c = Math.max(0, c - 1);
    else if (key === 'right') c = Math.min(last, c + 1);
    else if (key === 'up') r = Math.max(0, r - 1);
    else if (key === 'down') r = Math.min(all.length - 1, r + 1);
    else if (key === 'next') {
      if (c < last) c++;
      else if (r < all.length - 1 || all[r] === SDB_DRAFT) {
        c = 0;
        r = Math.min(all.length - 1, r + 1);
      } else return null;
    } else if (key === 'previous') {
      if (c > 0) c--;
      else if (r > 0) {
        c = last;
        r--;
      } else return null;
    }
    this.select(all[r], this.columns[c].name);
    return this.cell;
  }

  entry(pk, field) {
    const cells = this.typed.get(pk);
    return (cells && cells.get(field)) || null;
  }

  put(pk, field, e) {
    if (!this.typed.has(pk)) this.typed.set(pk, new Map());
    this.typed.get(pk).set(field, e);
  }

  /** What a cell holds: the last value accepted for it, whether or not it has reached the file. */
  valueAt(pk, field) {
    if (pk === SDB_DRAFT) return this.draft.has(field) ? this.draft.get(field) : null;
    const e = this.entry(pk, field);
    if (e && !e.message) return e.value;
    return this.storedAt(pk, field);
  }

  /** What the file holds for a cell, as last loaded. */
  storedAt(pk, field) {
    const row = this.byKey.get(pk);
    return row && row.values[field] !== undefined ? row.values[field] : null;
  }

  /** What was typed in a cell and refused, with the reason; null when nothing was. */
  pendingAt(pk, field) {
    const e = this.entry(pk, field);
    return e && e.message ? e : null;
  }

  /** Check a value typed in a cell. Accepted, it shows at once; refused, it waits in the cell with the reason. */
  edit(pk, field, raw) {
    const values = {};
    for (const f of this.table.fields) {
      if (f.type !== 'autoindex') values[f.name] = this.valueAt(pk, f.name);
    }
    values[field] = raw;
    const isDraft = pk === SDB_DRAFT;
    const r = sdbCheckRowValues(this.db, this.tableName, values, isDraft ? null : pk);
    // An empty required cell in the new row is said when the row is left, not when the cell is.
    const empty = sdbIsEmpty(r.values[field]);
    if (r.errors[field] && !(isDraft && empty)) {
      const message = `${this.say(field, r.errors[field], empty)}. ${SDB_NOT_SAVED}`;
      this.put(pk, field, { raw, message });
      return { ok: false, message };
    }
    const value = r.values[field];
    this.discard(pk, field);
    if (!isDraft) this.put(pk, field, { value });
    else if (empty || (value === false && this.info.get(field).field.default !== true)) this.draft.delete(field);
    else this.draft.set(field, value);
    return { ok: true, value };
  }

  /** Keep something typed that can't even be read, such as half a date, as refused. */
  refuse(pk, field, raw, message) {
    this.put(pk, field, { raw, message: `${this.say(field, message, false)}. ${SDB_NOT_SAVED}` });
  }

  say(field, message, empty) {
    const label = this.info.get(field).label;
    return empty ? `${label} must be filled in` : `${label}: ${message}`;
  }

  /** Forget what was typed in a cell. */
  discard(pk, field) {
    const cells = this.typed.get(pk);
    if (!cells) return;
    cells.delete(field);
    if (cells.size === 0) this.typed.delete(pk);
  }

  /** value has reached the file: the cell reads from there again, unless something newer was typed. */
  saved(pk, field, value) {
    const e = this.entry(pk, field);
    if (!e || e.message || e.value !== value) return;
    // Until the file as it is now has been loaded here, the cell keeps showing the value.
    if (JSON.stringify(sdbNullish(this.storedAt(pk, field))) === JSON.stringify(sdbNullish(value))) this.discard(pk, field);
    else e.done = true;
  }

  /** value won't be saved: the cell shows the file again, unless something newer was typed. */
  discardValue(pk, field, value) {
    const e = this.entry(pk, field);
    if (e && !e.message && e.value === value) this.discard(pk, field);
  }

  /** Why a cell of a row isn't saved yet, for the first such cell; null when there is none. */
  unsaved() {
    for (const cells of this.typed.values()) for (const e of cells.values()) if (e.message) return e.message;
    return null;
  }

  /** value couldn't be saved: it stays in the cell, marked, unless something newer was typed. */
  failed(pk, field, value, message) {
    const e = this.entry(pk, field);
    if (e && !e.message && e.value === value && this.byKey.has(pk)) this.put(pk, field, { raw: value, message });
  }

  /** Everything typed in the empty last row, refused values included. */
  draftTyped() {
    const refused = [...(this.typed.get(SDB_DRAFT) || [])].filter(([, e]) => e.message).map(([field, e]) => [field, e.raw]);
    return { ...this.draftValues(), ...Object.fromEntries(refused) };
  }

  /** The values accepted in the empty last row so far. */
  draftValues() {
    return Object.fromEntries(this.draft);
  }

  /** Whether the new row can be saved: empty, ready (with its values, defaults filled in), or blocked (by a field, and why). */
  draftReady(now = new Date()) {
    const refused = this.typed.get(SDB_DRAFT);
    if (this.draft.size === 0 && !refused) return { state: 'empty' };
    for (const f of this.columns) {
      const e = this.pendingAt(SDB_DRAFT, f.name);
      if (e) return { state: 'blocked', field: f.name, message: e.message };
    }
    const r = sdbCheckRowValues(this.db, this.tableName, { ...sdbDefaultValues(this.db, this.tableName, now), ...this.draftValues() }, null);
    const values = {};
    for (const f of this.columns) {
      const empty = sdbIsEmpty(r.values[f.name]);
      if (r.errors[f.name]) return { state: 'blocked', field: f.name, message: this.say(f.name, r.errors[f.name], empty) };
      if (!empty) values[f.name] = r.values[f.name];
    }
    return { state: 'ready', values };
  }

  clearDraft() {
    this.draft.clear();
    this.typed.delete(SDB_DRAFT);
  }
}
/* @src src/views/shape.js */
// View shaping: which result columns show, in what order the rows sort, which page shows, and which view draws it
// (with the phone fallback from table to cards, SPEC §8). Pure.

/**
 * Shape a ResultSet for a view. settings: the block's merged settings; state: { view?, sort?: { key, desc }, page };
 * env: { rowsPerPage, cardFallbackColumns, isPhone }. Throws SdbTemplateError for an unknown field or sort field.
 */
function sdbShapeView(rs, info, settings, state, env) {
  const keys = rs.columns.map((c) => c.key);
  const indexOf = (name, where) => {
    const i = keys.indexOf(name);
    if (i < 0) throw new SdbTemplateError(`Unknown field '${name}' in ${where}; the query gives ${keys.join(', ')}`);
    return i;
  };
  let columns = keys.map((_, i) => i);
  if (Array.isArray(settings.fields)) columns = settings.fields.map((f) => indexOf(f, 'fields'));
  else if (rs.columns.some((c) => !c.hidden)) columns = columns.filter((i) => !rs.columns[i].hidden);
  let order = [];
  if (state.sort) order = [{ index: indexOf(state.sort.key, 'sort'), desc: !!state.sort.desc }];
  else if (Array.isArray(settings.sort)) order = settings.sort.map((s) => ({ index: indexOf(s.field, 'sort'), desc: s.order === 'desc' }));
  let rows = rs.rows;
  if (order.length) {
    rows = rows.slice().sort((a, b) => {
      for (const o of order) {
        const kind = info[o.index].kind;
        const x = a.cells[o.index];
        const y = b.cells[o.index];
        let c = sdbSortCompare(kind, x, y);
        if (c && o.desc && sdbSortGroup(kind, x) === 0 && sdbSortGroup(kind, y) === 0) c = -c;
        if (c) return c;
      }
      return 0;
    });
  }
  const total = rows.length;
  const per = Math.max(1, env.rowsPerPage || 50);
  const pageCount = Math.max(1, Math.ceil(total / per));
  const page = Math.min(Math.max(1, Math.floor(state.page || 1)), pageCount);
  let view = state.view || settings.view || 'table';
  let fellBack = false;
  if (view === 'table' && env.isPhone && settings.mobile_fallback !== false && columns.length > env.cardFallbackColumns) {
    view = 'cards';
    fellBack = true;
  }
  return { view, fellBack, imageSize: sdbImageSize(settings, view), columns, rows: rows.slice((page - 1) * per, page * per), page, pageCount, total, sort: state.sort || null };
}

/** The image size a view uses: the block's image_size, else small in tables and lists, large on cards, medium in templates. */
function sdbImageSize(settings, view) {
  if (settings.image_size !== undefined) return settings.image_size;
  return { cards: 'large', template: 'medium' }[view] || 'small';
}
/* @src src/note-write.js */
// The view switcher's write-back (SPEC §8, DESIGN §8.3): put `view: <type>` into the sdb code block in the note.
// It writes only when the block's lines still hold the text that was rendered, so an edit made meanwhile is never
// overwritten. One of the few files allowed to write to the vault.

/** The block's body lines with view set: replace a top-level view: line, else add one after db:, else at the top. */
function sdbSetBlockView(bodyLines, view) {
  const lines = bodyLines.slice();
  const line = `view: ${view}`;
  const at = lines.findIndex((l) => /^view\s*:/.test(l));
  if (at >= 0) {
    lines[at] = line;
    return lines;
  }
  const db = lines.findIndex((l) => /^db\s*:/.test(l));
  lines.splice(db >= 0 ? db + 1 : 0, 0, line);
  return lines;
}

// The line edit is only kept when the new body reads as the same block with the new view: flow-style blocks,
// folded values and quoted keys can't be edited line by line, so those switch for the session only.
function sdbSameBlockButView(oldBody, newBody, view) {
  const before = sdbParseBlock(oldBody);
  const after = sdbParseBlock(newBody);
  if (!before.ok || !after.ok || after.block.view !== view) return false;
  const rest = (b) => JSON.stringify(Object.keys(b).filter((k) => k !== 'view').sort().map((k) => [k, b[k]]));
  return rest(before.block) === rest(after.block);
}

/**
 * Write view: into the block whose opening fence is at section.lineStart in the note at sourcePath, if its lines
 * still hold source. The closing fence is found again in the text, since section can be stale after an earlier
 * write added a line. Returns whether it wrote; never throws.
 */
async function sdbWriteBlockView(app, sourcePath, section, source, view) {
  try {
    const file = app.vault.getAbstractFileByPath(sourcePath);
    if (!file || !(file instanceof TFile)) return false;
    let wrote = false;
    await app.vault.process(file, (data) => {
      const lines = data.split('\n');
      const end = sdbClosingFence(lines, section.lineStart);
      if (end < 0) return data;
      const body = lines.slice(section.lineStart + 1, end);
      const crlf = body.length > 0 && body[0].endsWith('\r');
      const plainBody = body.map((l) => l.replace(/\r$/, ''));
      if (plainBody.join('\n') !== String(source).replace(/\r?\n$/, '')) return data;
      const lines2 = sdbSetBlockView(plainBody, view);
      if (!sdbSameBlockButView(plainBody.join('\n'), lines2.join('\n'), view)) return data;
      const next = lines2.map((l) => (crlf ? `${l}\r` : l));
      wrote = true;
      return lines.slice(0, section.lineStart + 1).concat(next, lines.slice(end)).join('\n');
    });
    return wrote;
  } catch (e) {
    return false;
  }
}

/** The line of the fence closing the code block that opens at line start, or -1. */
function sdbClosingFence(lines, start) {
  const open = /^\s*(`{3,}|~{3,})/.exec(lines[start] || '');
  if (!open) return -1;
  const fence = open[1];
  for (let i = start + 1; i < lines.length; i++) {
    const m = /^\s*(`{3,}|~{3,})\s*$/.exec(lines[i].replace(/\r$/, ''));
    if (m && m[1][0] === fence[0] && m[1].length >= fence.length) return i;
  }
  return -1;
}
/* @src src/images/resolve.js */
// Showing images (SPEC §4 Images, DESIGN §10): an image value becomes an <img> source, or the reason it can't show.
// Vault files go through Obsidian's link resolution and resource paths; https URLs are used as they are unless
// "Block images from the web" is on. Images load lazily, and a missing, blocked or broken one is a placeholder whose
// tooltip says why. The file itself is never changed: views size it with CSS.

/**
 * Where an image value shows from: { src }, or { problem } with the reason it can't show, or null when the value
 * isn't a valid image value at all (the view shows it as a bad value).
 */
function sdbResolveImage(app, value, sourcePath, settings) {
  if (!sdbFieldTypes.image.check(value).ok) return null;
  if (/^https:\/\//i.test(value)) {
    return settings && settings.blockWebImages ? { problem: 'Web images are blocked in settings' } : { src: value };
  }
  const m = SDB_LINK_RE.exec(value);
  const target = m ? m[1] : value;
  const file = app.metadataCache.getFirstLinkpathDest(target, sourcePath || '');
  if (!file) return { problem: `File not found: ${target}` };
  if (!SDB_IMAGE_EXT.test(file.path)) return { problem: 'File type not allowed' };
  return { src: app.vault.getResourcePath(file) };
}

/** Size an image or its placeholder: a size class, or a height in pixels. */
function sdbSizeImage(el, size) {
  if (typeof size === 'number') el.style.height = `${size}px`;
  else el.addClass(`sdb-img-${size || 'small'}`);
}

/** The placeholder for an image that can't show; its tooltip and label say why. */
function sdbImagePlaceholder(parent, size, problem, before) {
  const span = parent.ownerDocument.createElement('span');
  span.addClass('sdb-img-missing');
  sdbSizeImage(span, size);
  span.setAttr('title', problem);
  span.setAttr('role', 'img');
  span.setAttr('aria-label', problem);
  setIcon(span, 'image-off');
  if (before) parent.insertBefore(span, before);
  else parent.appendChild(span);
  return span;
}

/** Draw an image value into parent at a size; env: { app, sourcePath, settings }. Returns the img or placeholder. */
function sdbRenderImage(parent, value, size, env, label) {
  const r = sdbResolveImage(env.app, value, env.sourcePath, env.settings) || { problem: 'Not a valid image value' };
  if (r.problem) return sdbImagePlaceholder(parent, size, r.problem);
  const img = parent.createEl('img', { cls: 'sdb-img', attr: { loading: 'lazy', decoding: 'async', alt: label || '' } });
  sdbSizeImage(img, size);
  img.addEventListener('error', () => {
    const at = img.parentNode;
    if (!at) return;
    sdbImagePlaceholder(at, size, "Couldn't load the image", img);
    at.removeChild(img);
  });
  img.setAttr('src', r.src);
  return img;
}
/* @src src/views/cells.js */
// Display cells (SPEC §8 "How values display", DESIGN §8.2): one value into a table cell, list line or card. A
// boolean is a checkbox (not tickable until M5), a list is chips, a link is an internal link built from its validated
// target, and a bad value shows as typed with the data-problem highlight. Text only ever goes in through setText.

/** Put one value into parent. env: { app, sourcePath, settings, imageSize }. An image value shows as the image. */
function sdbRenderCell(parent, info, value, env) {
  const { text, bad } = sdbCellText(info, value, env.settings.dateFormat);
  if (bad) {
    parent.createSpan({ cls: 'sdb-bad', text, attr: { title: sdbBadTitle(info) } });
    return;
  }
  if (text === '') return;
  if (info.field && info.field.type === 'image' && sdbFieldTypes.image.check(value).ok) {
    sdbRenderImage(parent, value, env.imageSize, env, info.label);
    return;
  }
  if (info.kind === 'bool') {
    const box = parent.createEl('input', { cls: 'sdb-check', attr: { type: 'checkbox' } });
    box.checked = value === true;
    box.disabled = true;
    return;
  }
  if (info.kind === 'list') {
    for (const item of value) parent.createSpan({ cls: 'sdb-chip', text: item });
    return;
  }
  const link = info.field && info.field.type === 'link' ? sdbParseLink(value) : null;
  if (link) {
    sdbRenderLink(parent, link, env);
    return;
  }
  parent.createSpan({ text });
}

/** An internal link to a note, built from a validated [[target|alias]]; a click opens the note. */
function sdbRenderLink(parent, link, env) {
  const a = parent.createEl('a', { cls: 'internal-link', text: link.alias || link.target, attr: { 'data-href': link.target, href: link.target } });
  // Like Obsidian's own links: a note that doesn't exist yet shows as unresolved, and opening it creates it.
  const cache = env.app.metadataCache;
  if (cache && cache.getFirstLinkpathDest && !cache.getFirstLinkpathDest(link.target, env.sourcePath)) a.addClass('is-unresolved');
  a.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation(); // the note opens, not the row form of the card or line around it
    env.app.workspace.openLinkText(link.target, env.sourcePath);
  });
  return a;
}

function sdbBadTitle(info) {
  const type = info.field ? info.field.type : null;
  if (type === 'ref') return `No row in ${(info.field.options || {}).table} has this key`;
  if (type === 'link') return 'Not a valid link: use [[Note]] or [[Note|text]]';
  return `Not a valid ${SDB_KIND_WORDS[info.kind] || 'text'} value`;
}
/* @src src/views/pager.js */
// The pager below a view (SPEC §8, DESIGN §8.5): previous and next page buttons and "Page P of N". It sits outside
// any rendered Markdown, so it never breaks a table a template builds.

/** Draw the pager, or nothing for a single page. onPage(p) is called with the page to show. */
function sdbRenderPager(parent, shaped, onPage) {
  if (shaped.pageCount <= 1) return null;
  const bar = parent.createDiv({ cls: 'sdb-pager' });
  const prev = bar.createEl('button', { cls: 'sdb-page-prev', text: '‹', attr: { 'aria-label': 'Previous page', 'data-sdb-focus': 'page:prev' } });
  bar.createSpan({ cls: 'sdb-page-text', text: `Page ${shaped.page} of ${shaped.pageCount}` });
  const next = bar.createEl('button', { cls: 'sdb-page-next', text: '›', attr: { 'aria-label': 'Next page', 'data-sdb-focus': 'page:next' } });
  prev.disabled = shaped.page <= 1;
  next.disabled = shaped.page >= shaped.pageCount;
  prev.addEventListener('click', () => {
    if (shaped.page > 1 && onPage) onPage(shaped.page - 1);
  });
  next.addEventListener('click', () => {
    if (shaped.page < shaped.pageCount && onPage) onPage(shaped.page + 1);
  });
  return bar;
}
/* @src src/views/table.js */
// Table view (SPEC §8, DESIGN §8.2, §8.4): one row per record, one column per shown field. Tapping a header asks the
// block to sort (ascending, descending, then off). Scrolls sideways inside the block when wide. With env.edit able
// to edit: FROM-table cells edit in place, checkboxes tick, joined and ref cells open their own row, and each row
// has a menu with Edit and Delete.

/** Draw the table and its pager. onSort(key) is called when a header is tapped; env.onPage(p) by the pager. */
function sdbRenderTable(parent, rs, info, shaped, env, onSort) {
  const edit = env.edit && env.edit.canEdit ? env.edit : null;
  const wrap = parent.createDiv({ cls: 'sdb-table-wrap' });
  const table = wrap.createEl('table', { cls: 'sdb-table' });
  const head = table.createEl('thead').createEl('tr');
  for (const c of shaped.columns) {
    const key = rs.columns[c].key;
    const sorted = shaped.sort && shaped.sort.key === key;
    const th = head.createEl('th', { text: rs.columns[c].label + (sorted ? (shaped.sort.desc ? ' ▼' : ' ▲') : '') });
    th.addClass('sdb-sortable');
    if (sorted) th.setAttr('aria-sort', shaped.sort.desc ? 'descending' : 'ascending');
    const sort = () => onSort && onSort(key);
    th.addEventListener('click', sort);
    sdbActivatable(th, sort, undefined, `th:${key}`);
  }
  const withMenu = edit && shaped.rows.some((r) => r.pk !== null && r.pk !== undefined);
  if (withMenu) head.createEl('th', { cls: 'sdb-row-menu-head' });
  const body = table.createEl('tbody');
  for (const row of shaped.rows) {
    const tr = body.createEl('tr');
    for (const c of shaped.columns) sdbRenderTableCell(tr.createEl('td'), info[c], row, rs.columns[c], c, env, edit);
    if (withMenu && row.pk !== null && row.pk !== undefined) {
      const td = tr.createEl('td', { cls: 'sdb-row-menu' });
      const button = td.createEl('button', { text: '⋯', attr: { 'aria-label': 'Row menu' } });
      button.addEventListener('click', (e) => sdbOpenRowMenu(e, edit, rs.mainTable, row.pk));
    } else if (withMenu) {
      tr.createEl('td');
    }
  }
  sdbRenderPager(parent, shaped, env.onPage);
  return wrap;
}

function sdbRenderTableCell(td, info, row, column, c, env, edit) {
  const value = row.cells[c];
  const source = column.source;
  const inPlace = edit && column.editable && row.pk !== null && row.pk !== undefined;
  if (info.kind === 'bool' && (inPlace || value !== null)) {
    const toggle = inPlace ? (checked) => edit.saveCell(row.pk, source.field, checked) : null;
    if (sdbValueFits('bool', value) || value === null) sdbRenderCheckbox(td, value, toggle, true).setAttr('data-sdb-focus', `check:${row.pk}:${c}`);
    else sdbRenderCell(td, info, value, env);
    if (edit && !inPlace) sdbOpenJoinedRow(td, row, source, edit, c);
    return;
  }
  sdbRenderCell(td, info, value, env);
  if (!edit) return;
  // A joined cell opens its own row; a ref cell's text opens the row it points at.
  if (sdbOpenJoinedRow(td, row, source, edit, c)) return;
  if (info.field && info.field.type === 'ref' && value !== null && info.refDisplay && info.refDisplay.has(value)) {
    const span = td.querySelector('span');
    if (span) {
      span.addClass('sdb-open-row');
      span.addEventListener('click', (e) => {
        e.stopPropagation();
        edit.openRow(info.field.options.table, value);
      });
      sdbActivatable(span, () => edit.openRow(info.field.options.table, value), 'button', `ref:${row.pk}:${c}`);
    }
  }
  // An image isn't edited in place: the row form has the image chooser and preview.
  if (inPlace && info.field && info.field.type === 'image') {
    td.addClass('sdb-open-row');
    const open = () => edit.openRow(edit.table, row.pk);
    td.addEventListener('click', open);
    sdbActivatable(td, open, undefined, `cell:${row.pk}:${c}`);
    return;
  }
  if (inPlace) {
    td.addClass('sdb-editable');
    const start = () => sdbEditCell(td, info, value, row, column, env);
    td.addEventListener('click', start);
    sdbActivatable(td, start, undefined, `cell:${row.pk}:${c}`);
  }
}

/** A joined column's cell opens the joined row when tapped. True when source is a joined table. */
function sdbOpenJoinedRow(td, row, source, edit, c) {
  if (!source || !(source.index > 0)) return false;
  const key = row.keys[source.alias];
  if (key !== null && key !== undefined) {
    td.addClass('sdb-open-row');
    const open = () => edit.openRow(source.table, key);
    td.addEventListener('click', open);
    sdbActivatable(td, open, undefined, `cell:${row.pk}:${c}`);
  }
  return true;
}
/* @src src/views/list.js */
// List view (SPEC §8): one line per record, the first shown field as the title, then up to two secondary fields.

/** Draw the list and its pager. */
function sdbRenderList(parent, rs, info, shaped, env) {
  const ul = parent.createEl('ul', { cls: 'sdb-list' });
  const [first, ...rest] = shaped.columns;
  const secondary = rest.slice(0, 2);
  for (const row of shaped.rows) {
    const li = ul.createEl('li', { cls: 'sdb-list-item' });
    if (env.edit && env.edit.canEdit && row.pk !== null && row.pk !== undefined) {
      li.addClass('sdb-open-row');
      const open = () => env.edit.openRow(rs.mainTable, row.pk);
      li.addEventListener('click', open);
      sdbActivatable(li, open, undefined, `row:${row.pk}`);
    }
    if (first !== undefined) sdbRenderViewCell(li.createSpan({ cls: 'sdb-list-title' }), rs, info, row, first, env);
    const shown = secondary.filter((c) => sdbHasValue(row.cells[c]) || row.cells[c] === false);
    if (shown.length === 0) continue;
    const sub = li.createSpan({ cls: 'sdb-list-sub' });
    shown.forEach((c, i) => {
      if (i > 0) sub.createSpan({ cls: 'sdb-list-sep', text: ' · ' });
      sdbRenderViewCell(sub.createSpan(), rs, info, row, c, env);
    });
  }
  sdbRenderPager(parent, shaped, env.onPage);
  return ul;
}
/* @src src/views/cards.js */
// Cards view (SPEC §8): one card per record, the first shown field as the title, then a label and value for each
// other shown field that has a value.

/** Draw the cards and their pager. */
function sdbRenderCards(parent, rs, info, shaped, env) {
  const grid = parent.createDiv({ cls: 'sdb-cards' });
  const [first, ...rest] = shaped.columns;
  for (const row of shaped.rows) {
    const card = grid.createDiv({ cls: 'sdb-card' });
    if (env.edit && env.edit.canEdit && row.pk !== null && row.pk !== undefined) {
      card.addClass('sdb-open-row');
      const open = () => env.edit.openRow(rs.mainTable, row.pk);
      card.addEventListener('click', open);
      sdbActivatable(card, open, undefined, `row:${row.pk}`);
      const menu = card.createEl('button', { cls: 'sdb-card-menu', text: '⋯', attr: { 'aria-label': 'Row menu' } });
      menu.addEventListener('click', (e) => {
        e.stopPropagation();
        sdbOpenRowMenu(e, env.edit, rs.mainTable, row.pk);
      });
    }
    if (first !== undefined) sdbRenderViewCell(card.createDiv({ cls: 'sdb-card-title' }), rs, info, row, first, env);
    for (const c of rest) {
      const v = row.cells[c];
      if (!sdbHasValue(v) && v !== false) continue;
      const field = card.createDiv({ cls: 'sdb-card-field' });
      field.createSpan({ cls: 'sdb-card-label', text: rs.columns[c].label });
      sdbRenderViewCell(field.createSpan({ cls: 'sdb-card-value' }), rs, info, row, c, env);
    }
  }
  sdbRenderPager(parent, shaped, env.onPage);
  return grid;
}
/* @src src/views/template-view.js */
// Template view (SPEC §8, DESIGN §8.5): template_before, the page's rows (joined with one newline) and
// template_after, rendered as one Markdown string so a table they build stays one table; template_empty (or
// "No rows") when there are no rows. Values are escaped. A link can't be written safely as Markdown, so it goes in as
// a marker that a post-pass swaps for a real link element. The pager sits below, outside the Markdown.

const SDB_TEMPLATE_PARTS = ['template', 'template_before', 'template_after', 'template_empty'];

/** Render the template view. texts: { template, template_before, template_after, template_empty } (strings). */
async function sdbRenderTemplateView(parent, rs, info, shaped, env, texts, component) {
  const keys = rs.columns.map((c) => c.key);
  const compiled = {};
  for (const part of SDB_TEMPLATE_PARTS) {
    if (typeof texts[part] === 'string') compiled[part] = sdbCompileTemplate(texts[part], part, keys);
  }
  if (!compiled.template) throw new SdbTemplateError('Add template: to this block to use the template view');
  const seed = Array.from({ length: 6 }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join('');
  const markers = new Map();
  let md;
  if (shaped.total === 0) {
    md = compiled.template_empty ? sdbRenderTemplate(compiled.template_empty, { count: 0, pageCount: 0 }) : 'No rows';
  } else {
    const outside = { count: shaped.total, pageCount: shaped.rows.length };
    let before = compiled.template_before ? sdbRenderTemplate(compiled.template_before, outside) : '';
    if (before !== '' && !before.endsWith('\n')) before += '\n';
    const after = compiled.template_after ? sdbRenderTemplate(compiled.template_after, outside) : '';
    const rows = shaped.rows.map((row) => sdbRenderTemplate(compiled.template, sdbTemplateRowContext(row, keys, info, env, markers, seed, rs.mainTable)));
    md = `${before}${rows.join('\n')}\n${after}`;
  }
  const div = parent.createDiv({ cls: 'sdb-template' });
  await MarkdownRenderer.render(env.app, md, div, env.sourcePath, component);
  sdbReplaceMarkers(div, markers, seed, env);
  sdbRenderPager(parent, shaped, env.onPage);
  return div;
}

function sdbTemplateRowContext(row, keys, info, env, markers, seed, mainTable) {
  const at = (name) => keys.indexOf(name);
  const marker = (entry) => {
    const token = `sdbm${seed}n${markers.size}z`;
    markers.set(token, entry);
    return token;
  };
  const canEdit = env.edit && env.edit.canEdit && row.pk !== null && row.pk !== undefined;
  return {
    text(name) {
      const i = at(name);
      const v = row.cells[i];
      const link = info[i].field && info[i].field.type === 'link' ? sdbParseLink(v) : null;
      if (link) return marker({ link });
      if (info[i].field && info[i].field.type === 'image' && sdbFieldTypes.image.check(v).ok) return marker({ image: { value: v, label: info[i].label } });
      return sdbEscapeMarkdown(sdbCellText(info[i], v, env.settings.dateFormat).text);
    },
    raw(name) {
      const v = row.cells[at(name)];
      if (v === null || v === undefined) return '';
      return sdbEscapeMarkdown(Array.isArray(v) ? v.join(', ') : String(v));
    },
    has: (name) => sdbHasValue(row.cells[at(name)]),
    // {{edit}}: an edit button when the block can edit (M5); nothing otherwise.
    edit: () => (canEdit ? marker({ edit: { table: mainTable, pk: row.pk } }) : ''),
  };
}

// Swap each marker in the rendered text for a link, edit button or image element; text around it stays text.
function sdbReplaceMarkers(root, markers, seed, env) {
  if (markers.size === 0) return;
  const walk = (node) => {
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType !== 3) {
        walk(child);
        continue;
      }
      const text = child.nodeValue;
      const re = new RegExp(`sdbm${seed}n\\d+z`, 'g');
      if (!re.test(text)) continue;
      re.lastIndex = 0;
      const parentNode = child.parentNode;
      const doc = parentNode.ownerDocument;
      let last = 0;
      let m;
      while ((m = re.exec(text))) {
        if (m.index > last) parentNode.insertBefore(doc.createTextNode(text.slice(last, m.index)), child);
        const entry = markers.get(m[0]);
        if (entry && entry.link) parentNode.insertBefore(sdbRenderLink(doc.createElement('span'), entry.link, env), child);
        else if (entry && entry.edit) parentNode.insertBefore(sdbEditButton(doc, entry.edit, env), child);
        else if (entry && entry.image) {
          const holder = doc.createElement('span');
          sdbRenderImage(holder, entry.image.value, env.imageSize, env, entry.image.label);
          parentNode.insertBefore(holder, child);
        }
        else parentNode.insertBefore(doc.createTextNode(m[0]), child);
        last = re.lastIndex;
      }
      if (last < text.length) parentNode.insertBefore(doc.createTextNode(text.slice(last)), child);
      parentNode.removeChild(child);
    }
  };
  walk(root);
}

// The {{edit}} button: opens that row's form.
function sdbEditButton(doc, target, env) {
  const b = doc.createElement('button');
  b.addClass('sdb-edit');
  b.setAttr('aria-label', 'Edit row');
  setIcon(b, 'pencil');
  b.addEventListener('click', (e) => {
    e.preventDefault();
    env.edit.openRow(target.table, target.pk);
  });
  return b;
}
/* @src src/ui/controls/basic.js */
// Field controls (DESIGN §9.1, §8.4): one input per field type, shared by the row form and inline editing. Each
// gives back the value as typed (checking it is sdbCheckRowValues' job), and calls onChange, onSubmit (Enter) and
// onCancel (Escape). Tags, multichoice and ref controls register themselves in sdbControlFactories from their files.

/** type → function (wrap, field, value, ctx, api) that builds the control and sets api.getValue/setValue/focus. */
const sdbControlFactories = {};

/** Build the control for a field in parent. ctx: { db, app, settings, onNew? }. Returns a Control. */
function sdbCreateControl(parent, field, value, ctx) {
  const wrap = parent.createDiv({ cls: 'sdb-control' });
  const listeners = { change: [], submit: [], cancel: [] };
  const api = {
    el: wrap,
    getValue: () => value,
    // A problem the value can't show, such as a half-typed date; null when there is none.
    problem: () => null,
    setValue: () => {},
    // Start again with text, as typing on a selected grid cell does; null for a control with nothing to type in.
    typeOver: null,
    // Take in what is typed but not entered yet, such as a tag without its Enter, before the value is read.
    finish: () => {},
    focus: () => {},
    // Called when the control goes away (its form closes, its inline editor ends): lets go of anything it holds.
    dispose: () => {},
    onChange: (cb) => listeners.change.push(cb),
    onSubmit: (cb) => listeners.submit.push(cb),
    onCancel: (cb) => listeners.cancel.push(cb),
    fire: (kind) => {
      for (const cb of listeners[kind]) cb();
    },
  };
  const factory = Object.prototype.hasOwnProperty.call(sdbControlFactories, field.type) ? sdbControlFactories[field.type] : sdbTextControl;
  factory(wrap, field, value, ctx, api);
  return api;
}

/** True while an input method (Japanese, Chinese, a phone keyboard's suggestions) is composing: keys are its own. */
function sdbComposing(e) {
  return e.isComposing === true || e.keyCode === 229;
}

/**
 * Wire an input to the control's callbacks: typing is a change, Enter submits, Escape cancels. onKey(e), when given,
 * sees each key first; returning true means it handled the key.
 */
function sdbWireInput(input, api, submitOnEnter = true, onKey = null) {
  input.addEventListener('input', () => api.fire('change'));
  input.addEventListener('change', () => api.fire('change'));
  input.addEventListener('keydown', (e) => {
    if (sdbComposing(e)) return;
    if (onKey && onKey(e)) return;
    if (e.key === 'Enter' && submitOnEnter) {
      e.preventDefault();
      api.fire('submit');
    } else if (e.key === 'Escape') {
      e.preventDefault();
      api.fire('cancel');
    }
  });
}

function sdbAsText(v) {
  return v === null || v === undefined ? '' : String(v);
}

function sdbTextControl(wrap, field, value, ctx, api) {
  // Several lines (SPEC §14.6): Enter is a new line and Mod+Enter submits; in a cell, Shift+Enter is the new line.
  const multi = (field.options || {}).multiline === true;
  const input = multi
    ? wrap.createEl('textarea', { cls: 'sdb-input sdb-multiline', attr: { rows: ctx.inline ? 2 : 3 } })
    : wrap.createEl('input', { cls: 'sdb-input', attr: { type: 'text' } });
  const max = (field.options || {}).max_length;
  if (Number.isInteger(max)) input.setAttr('maxlength', max);
  input.value = sdbAsText(value);
  const grow = () => {
    if (!multi) return;
    input.style.height = 'auto';
    if (input.scrollHeight) input.style.height = `${input.scrollHeight + 2}px`;
  };
  const submits = (e) => (ctx.inline ? !e.shiftKey : e.ctrlKey || e.metaKey);
  sdbWireInput(input, api, true, (e) => multi && e.key === 'Enter' && !submits(e));
  input.addEventListener('input', grow);
  input.addEventListener('focus', grow);
  api.getValue = () => input.value;
  api.setValue = (v) => {
    input.value = sdbAsText(v);
    grow();
  };
  api.typeOver = api.setValue;
  api.focus = () => input.focus();
}

/**
 * A typed number: spaces dropped, one comma read as a decimal point; anything else kept as typed; blank is ''.
 * A comma before exactly three digits (1,000) could be a thousands separator, so it is kept as typed, not guessed.
 */
function sdbReadNumber(text) {
  const t = String(text).replace(/\s+/g, '');
  if (t === '') return '';
  if (/^[-+]?\d{1,3}(,\d{3})+$/.test(t)) return text;
  const n = /^[-+]?\d+,\d+$/.test(t) ? t.replace(',', '.') : t;
  return /^[-+]?(\d+(\.\d*)?|\.\d+)$/.test(n) ? Number(n) : text;
}

function sdbNumberControl(wrap, field, value, ctx, api) {
  const input = wrap.createEl('input', { cls: 'sdb-input', attr: { type: 'text', inputmode: 'decimal' } });
  input.value = sdbAsText(value);
  sdbWireInput(input, api);
  api.getValue = () => sdbReadNumber(input.value);
  api.setValue = (v) => {
    input.value = sdbAsText(v);
  };
  api.typeOver = api.setValue;
  api.focus = () => input.focus();
}

function sdbBooleanControl(wrap, field, value, ctx, api) {
  const box = wrap.createEl('input', { cls: 'sdb-check', attr: { type: 'checkbox' } });
  box.checked = value === true;
  sdbWireInput(box, api);
  api.getValue = () => box.checked === true;
  api.setValue = (v) => {
    box.checked = v === true;
  };
  api.focus = () => box.focus();
}

function sdbChoiceControl(wrap, field, value, ctx, api) {
  const select = wrap.createEl('select', { cls: 'sdb-select dropdown' });
  select.createEl('option', { text: '', attr: { value: '' } });
  const options = (field.options || {}).options || [];
  for (const o of options) select.createEl('option', { text: o, attr: { value: o } });
  // A hand-entered value that isn't an option stays selectable, so the form never quietly changes it.
  if (typeof value === 'string' && value !== '' && !options.includes(value)) {
    select.createEl('option', { text: `${value} (not an option)`, attr: { value } });
  }
  select.value = sdbAsText(value);
  sdbWireInput(select, api);
  api.getValue = () => select.value;
  api.setValue = (v) => {
    select.value = sdbAsText(v);
  };
  api.focus = () => select.focus();
}

// One native date (or date and time) input: it opens a calendar and takes typing in the device's format (SPEC §4).
// Its value is YYYY-MM-DD, or with T and the time, stored with the T as a space. A half-typed entry (16/mm/yyyy, or a
// date without its time) reads as '' from the input, so the control reports it as a problem: a date is whole or
// empty, even when the field isn't required.
function sdbDateControl(wrap, field, value, ctx, api, withTime) {
  const valid = (s) => (withTime ? sdbIsDateTime(s) : sdbIsDate(s));
  const input = wrap.createEl('input', { cls: 'sdb-input sdb-date', attr: { type: withTime ? 'datetime-local' : 'date' } });
  const set = (v) => {
    input.value = typeof v === 'string' && valid(v) ? (withTime ? v.replace(' ', 'T') : v) : '';
  };
  set(value);
  sdbWireInput(input, api);
  // Typing part of a date may not change the value, so check again as keys go up and when leaving the box.
  input.addEventListener('keyup', () => api.fire('change'));
  input.addEventListener('blur', () => api.fire('change'));
  api.problem = () => (input.validity && input.validity.badInput
    ? (withTime ? 'Finish the date and time, or clear them' : 'Finish the date, or clear it')
    : null);
  api.getValue = () => (withTime ? input.value.replace('T', ' ') : input.value);
  api.setValue = set;
  api.focus = () => input.focus();
}

// A link field (SPEC §4 "Link fields"): a box that suggests vault notes as you type. The value is [[Note]]: text
// typed without brackets becomes a link to a note of that name, which may not exist yet.
function sdbLinkControl(wrap, field, value, ctx, api) {
  const input = wrap.createEl('input', { cls: 'sdb-input sdb-link-input', attr: { type: 'text', placeholder: 'A note, such as Le Guin' } });
  const list = wrap.createDiv({ cls: 'sdb-link-list', attr: { id: sdbNextId('sdb-link-list'), role: 'listbox', 'aria-label': `${field.name}: notes` } });
  input.setAttr('role', 'combobox');
  input.setAttr('aria-controls', list.getAttr('id'));
  input.setAttr('aria-autocomplete', 'list');
  input.setAttr('aria-expanded', 'false');
  // The highlighted suggestion, moved with Up and Down; -1 is none.
  let active = -1;
  let items = [];
  // While suggestions show, a keymap scope takes Escape, so Obsidian's modal Escape closes the list, not the form.
  // The same key then reaching the box (marked sdbHandled) is left alone.
  const keymap = ctx.app && ctx.app.keymap && typeof ctx.app.keymap.pushScope === 'function' ? ctx.app.keymap : null;
  let scope = null;
  const shown = (v) => {
    const link = sdbParseLink(v);
    return link && link.alias === null ? link.target : sdbAsText(v);
  };
  input.value = shown(value);
  const notes = () => {
    const files = ctx.app && ctx.app.vault && ctx.app.vault.getMarkdownFiles ? ctx.app.vault.getMarkdownFiles() : [];
    return files.map((f) => f.basename).filter((n, i, all) => all.indexOf(n) === i).sort(sdbCompareText);
  };
  const mark = () => {
    items.forEach((it, i) => it.el.toggleClass('is-active', i === active));
    input.setAttr('aria-activedescendant', active >= 0 ? items[active].el.getAttr('id') : null);
  };
  const close = () => {
    if (scope) keymap.popScope(scope);
    scope = null;
    list.empty();
    items = [];
    active = -1;
    input.setAttr('aria-expanded', 'false');
    mark();
  };
  const pick = (name) => {
    input.value = name;
    close();
    api.fire('change');
  };
  const draw = () => {
    close();
    const q = input.value.trim().toLowerCase();
    if (q === '' || q.startsWith('[[')) return;
    for (const name of notes().filter((n) => n.toLowerCase().includes(q)).slice(0, 8)) {
      const el = list.createDiv({ cls: 'sdb-link-option', text: name, attr: { id: sdbNextId('sdb-link-option'), role: 'option' } });
      el.addEventListener('click', () => pick(name));
      items.push({ el, name });
    }
    input.setAttr('aria-expanded', items.length > 0 ? 'true' : 'false');
    if (items.length > 0 && keymap) {
      scope = new Scope();
      scope.register([], 'Escape', (evt) => {
        evt.sdbHandled = true;
        close();
        return false;
      });
      keymap.pushScope(scope);
    }
  };
  input.addEventListener('input', draw);
  sdbWireInput(input, api, true, (e) => {
    if (e.sdbHandled) return true;
    if (items.length === 0) return false;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      active = active < 0 ? (step > 0 ? 0 : items.length - 1) : (active + step + items.length) % items.length;
      mark();
      return true;
    }
    if (e.key === 'Enter' && active >= 0) {
      e.preventDefault();
      pick(items[active].name);
      return true;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation(); // not on to Obsidian's modal Escape, which would close the form
      close();
      return true;
    }
    return false;
  });
  api.dispose = close;
  api.getValue = () => {
    const t = input.value.trim();
    if (t === '') return '';
    return t.startsWith('[[') ? t : `[[${t}]]`;
  };
  api.setValue = (v) => {
    input.value = shown(v);
    close();
  };
  api.typeOver = (text) => {
    input.value = text;
    draw();
  };
  api.focus = () => input.focus();
}

function sdbReadOnlyControl(wrap, field, value, ctx, api) {
  wrap.createSpan({ cls: 'sdb-readonly', text: sdbAsText(value) });
  api.getValue = () => value;
}

Object.assign(sdbControlFactories, {
  text: sdbTextControl,
  link: sdbLinkControl,
  image: sdbImageControl,
  number: sdbNumberControl,
  float: sdbNumberControl,
  boolean: sdbBooleanControl,
  choice: sdbChoiceControl,
  date: (w, f, v, c, a) => sdbDateControl(w, f, v, c, a, false),
  datetime: (w, f, v, c, a) => sdbDateControl(w, f, v, c, a, true),
  autoindex: sdbReadOnlyControl,
});
/* @src src/ui/controls/lists.js */
// List controls: tags (chips plus a box to add more, new values allowed) and multichoice (a checkbox per option).

let sdbTagListCount = 0;

// Tags: Enter or a comma adds the trimmed text; an option typed in another case becomes that option; duplicates and
// empty text are ignored. Enter on an empty box submits. A comma is also caught as typed text, because Android
// keyboards often send keydown without the key; keys while an input method is composing are left to it.
sdbControlFactories.tags = (wrap, field, value, ctx, api) => {
  let list = Array.isArray(value) ? value.slice() : [];
  const options = () => (field.options || {}).options || [];
  const chips = wrap.createDiv({ cls: 'sdb-chips' });
  const listId = `sdb-tags-${++sdbTagListCount}`;
  const input = wrap.createEl('input', { cls: 'sdb-tag-input sdb-input', attr: { type: 'text', placeholder: 'Add a tag', list: listId } });
  const datalist = wrap.createEl('datalist', { attr: { id: listId } });
  for (const o of options()) datalist.createEl('option', { attr: { value: o } });
  const draw = () => {
    chips.empty();
    for (const v of list) {
      const chip = chips.createSpan({ cls: 'sdb-chip', text: v });
      const remove = chip.createEl('button', { cls: 'sdb-chip-remove', text: '×', attr: { 'aria-label': `Remove ${v}` } });
      remove.addEventListener('click', (e) => {
        e.preventDefault();
        list = list.filter((x) => x !== v);
        draw();
        api.fire('change');
      });
    }
  };
  const add = (text) => {
    const t = String(text).trim();
    if (t === '') return;
    const same = (x) => x.toLowerCase() === t.toLowerCase();
    const v = options().find(same) || list.find(same) || t;
    if (!list.includes(v)) list.push(v);
    draw();
    api.fire('change');
  };
  input.addEventListener('keydown', (e) => {
    if (sdbComposing(e)) return undefined;
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      if (e.key === 'Enter' && input.value.trim() === '') return api.fire('submit');
      add(input.value);
      input.value = '';
    } else if (e.key === 'Escape') {
      e.preventDefault();
      api.fire('cancel');
    }
    return undefined;
  });
  input.addEventListener('input', () => {
    if (!input.value.includes(',')) return;
    const parts = input.value.split(',');
    const rest = parts.pop();
    for (const p of parts) add(p);
    input.value = rest.trimStart();
  });
  input.addEventListener('change', () => {
    if (input.value.trim() !== '') {
      add(input.value);
      input.value = '';
    }
  });
  draw();
  api.getValue = () => list.slice();
  api.finish = () => {
    add(input.value);
    input.value = '';
  };
  api.typeOver = (text) => {
    input.value = text;
  };
  api.setValue = (v) => {
    list = Array.isArray(v) ? v.slice() : [];
    draw();
  };
  api.focus = () => input.focus();
};

// Multichoice: one checkbox per option; the value is the ticked options in options order.
sdbControlFactories.multichoice = (wrap, field, value, ctx, api) => {
  const options = (field.options || {}).options || [];
  const box = wrap.createDiv({ cls: 'sdb-multi' });
  const inputs = options.map((o) => {
    const label = box.createEl('label', { cls: 'sdb-multi-option' });
    const input = label.createEl('input', { attr: { type: 'checkbox' } });
    input.checked = Array.isArray(value) && value.includes(o);
    label.createSpan({ text: o });
    sdbWireInput(input, api, false);
    return input;
  });
  api.getValue = () => options.filter((o, i) => inputs[i].checked);
  api.setValue = (v) => inputs.forEach((input, i) => {
    input.checked = Array.isArray(v) && v.includes(options[i]);
  });
  api.focus = () => inputs[0] && inputs[0].focus();
};
/* @src src/ui/controls/ref.js */
// The ref picker (SPEC §5, DESIGN §9.1): a search box over the target table's rows by display text, the rows as a
// list to tap, and "New <label>…" last when the form allows it. Two targets with the same display text both show
// their key, such as "John Smith (#2)".

/** The target rows as [{ key, text }], in key order, with ` (#key)` added to display texts that repeat. */
function sdbRefEntries(db, field, dateFormat = 'YYYY-MM-DD') {
  const o = field.options || {};
  const target = db.tables.get(o.table);
  const keyField = sdbRefKeyField(db, o.table);
  if (!target || !keyField) return [];
  const shown = typeof o.display === 'string' ? target.fields.find((f) => f.name === o.display) : null;
  const rows = sdbRowsByKey(db, { table: target, keyField });
  const entries = rows.map((r) => {
    const key = r.values[keyField.name];
    let text = '';
    if (shown) text = sdbCellText({ field: shown, kind: sdbKindOf(shown, db), refDisplay: null }, r.values[shown.name], dateFormat).text;
    return { key, text: text === '' ? String(key) : text };
  }).filter((e) => e.key !== null && e.key !== undefined);
  const counts = new Map();
  for (const e of entries) counts.set(e.text, (counts.get(e.text) || 0) + 1);
  for (const e of entries) if (counts.get(e.text) > 1) e.text = `${e.text} (#${e.key})`;
  return entries;
}

sdbControlFactories.ref = (wrap, field, value, ctx, api) => {
  const targetName = (field.options || {}).table;
  let selected = value === null || value === undefined ? '' : value;
  // The highlighted option, moved with Up and Down while typing in the box; -1 is none, so Enter saves the form.
  let active = -1;
  // Whether the text in the box still has to lead to a choice, and whether leaving with it was tried.
  let typing = false;
  let unmatched = false;
  let options = [];
  const search = wrap.createEl('input', { cls: 'sdb-ref-search sdb-input', attr: { type: 'text', placeholder: 'Search' } });
  const list = wrap.createDiv({ cls: 'sdb-ref-list', attr: { id: sdbNextId('sdb-ref-list'), role: 'listbox', 'aria-label': field.name } });
  search.setAttr('role', 'combobox');
  search.setAttr('aria-controls', list.getAttr('id'));
  search.setAttr('aria-autocomplete', 'list');
  const mark = () => {
    options.forEach((o, i) => o.el.toggleClass('is-active', i === active));
    search.setAttr('aria-activedescendant', active >= 0 ? options[active].el.getAttr('id') : null);
    if (active >= 0 && options[active].el.scrollIntoView) options[active].el.scrollIntoView({ block: 'nearest' });
  };
  const option = (text, cls, pick) => {
    const el = list.createDiv({ cls, text, attr: { id: sdbNextId('sdb-ref-option'), role: 'option' } });
    el.addEventListener('click', pick);
    options.push({ el, pick });
    return el;
  };
  const draw = () => {
    list.empty();
    options = [];
    active = -1;
    const q = search.value.trim().toLowerCase();
    for (const e of sdbRefEntries(ctx.db, field, (ctx.settings && ctx.settings.dateFormat) || undefined)) {
      if (q && !e.text.toLowerCase().includes(q)) continue;
      const item = option(e.text, 'sdb-ref-option', () => {
        typing = false;
        selected = e.key;
        draw();
        api.fire('change');
      });
      item.setAttr('aria-selected', e.key === selected ? 'true' : 'false');
      if (e.key === selected) item.addClass('is-selected');
    }
    if (ctx.onNew) {
      const target = ctx.db.tables.get(targetName);
      const label = target && typeof target.label === 'string' && target.label ? target.label : targetName;
      option(`New ${label}…`, 'sdb-ref-option sdb-ref-new', () => ctx.onNew(targetName, (pk) => {
        selected = pk;
        draw();
        api.fire('change');
      }));
    }
    search.setAttr('aria-expanded', options.length > 0 ? 'true' : 'false');
    mark();
  };
  search.addEventListener('input', () => {
    typing = true;
    unmatched = false;
    draw();
  });
  search.addEventListener('keydown', (e) => {
    if (sdbComposing(e)) return;
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && options.length > 0) {
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      active = active < 0 ? (step > 0 ? 0 : options.length - 1) : (active + step + options.length) % options.length;
      mark();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      api.fire('cancel');
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (active >= 0) options[active].pick();
      else api.fire('submit');
    }
  });
  draw();
  api.getValue = () => selected;
  api.setValue = (v) => {
    selected = v === null || v === undefined ? '' : v;
    draw();
  };
  api.typeOver = (text) => {
    search.value = text;
    typing = true;
    draw();
  };
  // Leaving a cell with text in the box: the one row it matches is the choice; otherwise one has to be picked.
  api.finish = () => {
    const q = search.value.trim().toLowerCase();
    if (!typing || q === '') return;
    const all = sdbRefEntries(ctx.db, field, (ctx.settings && ctx.settings.dateFormat) || undefined).filter((e) => e.text.toLowerCase().includes(q));
    const exact = all.filter((e) => e.text.toLowerCase() === q);
    const hit = exact.length === 1 ? exact[0] : all.length === 1 ? all[0] : null;
    if (hit) {
      selected = hit.key;
      typing = false;
    } else unmatched = true;
  };
  api.problem = () => (unmatched && typing ? 'choose one from the list' : null);
  api.refresh = (db) => {
    ctx.db = db;
    draw();
  };
  api.focus = () => search.focus();
};
/* @src src/ui/controls/image.js */
// The image control (SPEC §4 Images): the text box for a vault link, path or https URL, a Choose… button listing the
// vault's image files, and a preview that says what is wrong when the image can't show (missing file, blocked web
// images). A value the field type refuses shows no preview: the form's own check message covers it.

/** The vault's image files, newest first: pick-list items whose value is the path. */
function sdbVaultImageItems(app) {
  return app.vault.getFiles()
    .filter((f) => SDB_IMAGE_EXT.test(f.path))
    .sort((a, b) => ((b.stat && b.stat.mtime) || 0) - ((a.stat && a.stat.mtime) || 0) || sdbCompareCodePoints(a.path, b.path))
    .map((f) => {
      const i = f.path.lastIndexOf('/');
      return { label: f.name, detail: i < 0 ? '' : f.path.slice(0, i), value: f.path };
    });
}

function sdbImageControl(wrap, field, value, ctx, api) {
  sdbTextControl(wrap, field, value, ctx, api);
  const choose = wrap.createEl('button', { cls: 'sdb-image-choose', text: 'Choose…', attr: { type: 'button' } });
  const preview = wrap.createDiv({ cls: 'sdb-image-preview' });
  const env = { app: ctx.app, sourcePath: (ctx.db && ctx.db.path) || '', settings: ctx.settings || {} };
  const draw = () => {
    preview.empty();
    const v = api.getValue();
    const r = sdbResolveImage(ctx.app, v, env.sourcePath, env.settings);
    if (!r) return;
    if (r.problem) preview.createDiv({ cls: 'sdb-image-problem', text: r.problem });
    else sdbRenderImage(preview, v, 'medium', env, field.label || field.name);
  };
  choose.addEventListener('click', () => {
    new SdbPickModal(ctx.app, {
      title: 'Choose an image',
      placeholder: 'Image file name',
      items: sdbVaultImageItems(ctx.app),
      actions: {
        primary: (path) => {
          api.setValue(`[[${path}]]`);
          api.fire('change');
        },
      },
      empty: 'No png, jpg, gif, webp or svg files in the vault',
    }).open();
  });
  api.onChange(draw);
  draw();
}
/* @src src/ui/conflict-modal.js */
// The conflict prompt (SPEC §9 "Safe saving", DESIGN §6.3): when the file changed on disk since it was loaded, ask
// Reload or Overwrite. sdbSaveOrAsk wraps every save from the UI with it.

class SdbConflictModal extends Modal {
  constructor(app, message, resolve) {
    super(app);
    this.message = message;
    this.resolve = resolve;
    this.choice = null;
  }

  onOpen() {
    this.modalEl.addClass('sdb-modal');
    this.titleEl.setText('The file changed');
    this.contentEl.createEl('p', { text: this.message });
    this.contentEl.createEl('p', { cls: 'sdb-muted', text: 'Reload shows what is in the file now; Overwrite saves your change over it.' });
    const buttons = this.contentEl.createDiv({ cls: 'modal-button-container' });
    const reload = buttons.createEl('button', { text: 'Reload' });
    const overwrite = buttons.createEl('button', { cls: 'mod-warning', text: 'Overwrite' });
    reload.addEventListener('click', () => this.pick('reload'));
    overwrite.addEventListener('click', () => this.pick('overwrite'));
  }

  pick(choice) {
    this.choice = choice;
    this.close();
  }

  onClose() {
    this.contentEl.empty();
    this.resolve(this.choice);
  }
}

/** plugin.save, asking Reload or Overwrite on a conflict. Reload drops the cached copy and re-renders its blocks. */
async function sdbSaveOrAsk(plugin, name, mutate) {
  const r = await plugin.save(name, mutate);
  if (r.ok || r.reason !== 'conflict') return r;
  const choice = await new Promise((resolve) => new SdbConflictModal(plugin.app, r.message, resolve).open());
  if (choice === 'overwrite') return plugin.save(name, mutate, { force: true });
  if (choice === 'reload') {
    const paths = plugin.registry.names.get(name);
    if (paths && paths.length === 1) plugin.registry.forget(paths[0]);
    plugin.registry.emit(name);
    return { ok: false, reason: 'reloaded', message: "Reloaded from the file; your change wasn't saved" };
  }
  return r;
}
/* @src src/ui/row-form.js */
// The row form (SPEC §9, DESIGN §9.1): one control per field in schema order, checked as you type with the same
// rules as the save; Save stays disabled until the changed fields are valid and while a save runs. An edit writes
// only the fields that were changed, so a change made elsewhere to another field is kept; one made to the same field
// asks Reload or Overwrite, and the save re-checks the values against the latest data. "New <label>…" in a ref picker
// opens a nested form (one level) that saves at once.

class SdbRowFormModal extends Modal {
  /** pk: the row to edit, or null for a new row. options: { nested, values (to start a new row with), onSaved(pk) }. */
  constructor(plugin, dbName, tableName, pk, options = {}) {
    super(plugin.app);
    this.plugin = plugin;
    this.dbName = dbName;
    this.tableName = tableName;
    this.pk = pk === undefined ? null : pk;
    this.options = options;
    this.busy = false;
    this.valid = false;
    this.saved = false;
    this.keptNested = [];
    this.saving = Promise.resolve();
    this.ready = new Promise((r) => {
      this.markReady = r;
    });
  }

  onOpen() {
    this.modalEl.addClass('sdb-modal');
    this.contentEl.addClass('sdb-form');
    this.load().catch((e) => this.showOnly(`Simple DB couldn't open this form: ${e && e.message ? e.message : e}`)).finally(() => this.markReady());
  }

  onClose() {
    this.disposeControls();
    if (this.options.onClosed) this.options.onClosed();
    if (!this.saved) for (const t of this.keptNested) new Notice(`The new row in ${t} was kept`);
  }

  // A message with only a Close button.
  showOnly(message) {
    this.contentEl.empty();
    this.contentEl.createEl('p', { cls: 'sdb-form-error', text: message, attr: { role: 'alert' } });
    const buttons = this.contentEl.createDiv({ cls: 'modal-button-container' });
    buttons.createEl('button', { text: 'Close' }).addEventListener('click', () => this.close());
  }

  async load() {
    const got = await this.plugin.registry.get(this.dbName);
    if (!got.ok) return this.showOnly(got.message);
    this.db = got.db;
    const file = got.path.split('/').pop();
    if (this.db.status === 'readonly') return this.showOnly(`${file} has problems, so it can't be changed`);
    this.table = this.db.tables.get(this.tableName);
    if (!this.table) return this.showOnly(`No table '${this.tableName}' in ${this.dbName}`);
    let values;
    let title = `New row in ${sdbTableLabel(this.table)}`;
    if (this.pk === null) {
      values = Object.assign(sdbDefaultValues(this.db, this.tableName, new Date()), this.options.values);
    } else {
      const row = sdbFindRow(this.table, this.pk);
      if (!row) return this.showOnly('That row no longer exists');
      values = Object.assign({}, row.values);
      title = sdbRowTitle(this.table, row);
    }
    this.titleEl.setText(title);
    this.build(values);
    return undefined;
  }

  // The form, filled from values. For an edit, values is also the snapshot a save compares the file with.
  build(values) {
    this.snapshot = Object.assign({}, values);
    this.disposeControls();
    const el = this.contentEl;
    el.empty();
    this.errorEl = el.createDiv({ cls: 'sdb-form-error', attr: { role: 'alert' } });
    this.controls = new Map();
    this.errorEls = new Map();
    this.inputs = new Map();
    const keyName = this.table.primaryKey;
    for (const f of this.table.fields) {
      if (f.type === 'autoindex') continue; // ids are given at the save and not shown (SPEC §14.3)
      const wide = f.type === 'text' && (f.options || {}).multiline === true;
      const box = el.createDiv({ cls: `sdb-field${wide ? ' sdb-field-wide' : ''}`, attr: { 'data-field': f.name } });
      const name = sdbColumnLabel(f);
      const label = box.createEl('label', { text: f.type === 'link' ? `${name} (link to a note)` : name, attr: { id: sdbNextId('sdb-label') } });
      const main = box.createDiv({ cls: 'sdb-field-main' });
      const errorId = sdbNextId('sdb-field-error');
      if (f.required === true || f.name === keyName) label.addClass('sdb-required');
      const locked = this.pk !== null && f.name === keyName && sdbKeyIsReferenced(this.db, this.tableName, this.pk);
      if (locked) {
        main.createSpan({ cls: 'sdb-readonly', text: String(this.pk) });
        main.createDiv({ cls: 'sdb-field-note', text: "The key can't change: other rows refer to this row" });
      } else {
        const ctx = { db: this.db, app: this.app, settings: this.plugin.settings };
        if (f.type === 'ref' && !this.options.nested) ctx.onNew = (table, select) => this.openNested(table, select);
        const control = sdbCreateControl(main, f, values[f.name], ctx);
        control.onChange(() => this.check());
        control.onSubmit(() => this.submit(false));
        control.onCancel(() => this.close());
        this.controls.set(f.name, control);
        this.labelControl(f.name, label, control.el, errorId);
      }
      this.errorEls.set(f.name, main.createDiv({ cls: 'sdb-field-error', attr: { id: errorId } }));
    }
    const buttons = el.createDiv({ cls: 'modal-button-container' });
    if (this.pk !== null) {
      const del = buttons.createEl('button', { cls: 'mod-warning sdb-form-delete', text: 'Delete' });
      del.addEventListener('click', async () => {
        if (this.busy || del.disabled) return;
        del.disabled = true;
        if (await this.plugin.deleteRow(this.dbName, this.tableName, this.pk)) this.close();
        else del.disabled = false;
      });
    }
    buttons.createEl('button', { text: 'Cancel' }).addEventListener('click', () => this.close());
    this.saveButtons = [];
    if (this.pk === null) {
      const again = buttons.createEl('button', { text: 'Save and add another' });
      again.addEventListener('click', () => this.submit(true));
      this.saveButtons.push(again);
    }
    const save = buttons.createEl('button', { cls: 'mod-cta', text: 'Save' });
    save.addEventListener('click', () => this.submit(false));
    this.saveButtons.push(save);
    this.initial = new Map([...this.controls].map(([name, c]) => [name, JSON.stringify(c.getValue())]));
    this.check();
  }

  // Fields the user changed (every field of a new row).
  changedFields() {
    const all = [...this.controls.keys()];
    if (this.pk === null) return all;
    return all.filter((name) => JSON.stringify(this.controls.get(name).getValue()) !== this.initial.get(name));
  }

  labels(names) {
    return names.map((n) => sdbColumnLabel(this.table.fields.find((f) => f.name === n) || { name: n })).join(', ');
  }

  collect() {
    const values = {};
    for (const [name, control] of this.controls) values[name] = control.getValue();
    const keyName = this.table.primaryKey;
    if (this.pk !== null && keyName && !this.controls.has(keyName)) values[keyName] = this.pk;
    return values;
  }

  disposeControls() {
    if (this.controls) for (const c of this.controls.values()) c.dispose();
  }

  // Screen readers: the label names the control's first input (or, for a multichoice, its group of boxes), and the
  // input is described by the field's error line.
  labelControl(name, label, controlEl, errorId) {
    const group = controlEl.querySelector('.sdb-multi');
    if (group) {
      group.setAttr('role', 'group');
      group.setAttr('aria-labelledby', label.getAttr('id'));
      return;
    }
    const input = controlEl.querySelector('input') || controlEl.querySelector('select') || controlEl.querySelector('textarea');
    if (!input) return;
    if (!input.getAttr('id')) input.setAttr('id', sdbNextId('sdb-input'));
    label.setAttr('for', input.getAttr('id'));
    input.setAttr('aria-describedby', errorId);
    this.inputs.set(name, input);
  }

  // Every field's problem shows; only the changed fields' problems (all, for a new row) block Save, so a bad value
  // kept from the file doesn't stop an unrelated edit.
  // A control's own problem (a half-typed date) always blocks, changed or not.
  check() {
    const r = sdbCheckRowValues(this.db, this.tableName, this.collect(), this.pk);
    const own = [];
    for (const [name, c] of this.controls) {
      const problem = c.problem();
      if (problem) {
        r.errors[name] = problem;
        own.push(name);
      }
    }
    for (const [name, errEl] of this.errorEls) {
      errEl.setText(r.errors[name] || '');
      const input = this.inputs.get(name);
      if (input) input.setAttr('aria-invalid', r.errors[name] ? 'true' : null);
    }
    const blocking = this.pk === null ? Object.keys(r.errors) : this.changedFields().filter((f) => r.errors[f]).concat(own);
    this.valid = blocking.length === 0;
    for (const b of this.saveButtons) b.disabled = !this.valid || this.busy;
    return r;
  }

  // One save at a time: a second click while saving does nothing.
  submit(again) {
    if (this.busy) return this.saving;
    const r = this.check();
    if (!this.valid) return this.saving;
    this.busy = true;
    for (const b of this.saveButtons) b.disabled = true;
    this.errorEl.setText('');
    this.saving = this.save(r.values, again).finally(() => {
      this.busy = false;
      if (this.controls) this.check();
    });
    return this.saving;
  }

  async save(values, again) {
    const changed = this.changedFields();
    const changes = {};
    for (const f of changed) changes[f] = values[f];
    let force = false;
    if (this.pk !== null) {
      const clash = await this.changedElsewhere(changed);
      if (clash === null) return this.errorEl.setText("The change wasn't saved: That row no longer exists");
      if (clash.length) {
        const choice = await new Promise((resolve) => new SdbConflictModal(this.app,
          `Someone else changed ${this.labels(clash)} in this row since the form opened`, resolve).open());
        if (choice === 'reload') return this.refill("Reloaded the row; your change wasn't saved");
        if (choice !== 'overwrite') return this.errorEl.setText("The change wasn't saved");
        force = true;
      }
    }
    let savedKey = this.pk;
    const mutate = this.pk === null
      ? (d) => {
        sdbThrowRowErrors(sdbCheckRowValues(d, this.tableName, values, null), Object.keys(values), this.table);
        savedKey = sdbInsertRow(d, this.tableName, values);
      }
      : (d) => {
        const row = sdbFindRow(d.tables.get(this.tableName), this.pk);
        if (!row) throw new Error('That row no longer exists');
        const moved = changed.filter((f) => JSON.stringify(sdbNullish(row.values[f])) !== JSON.stringify(sdbNullish(this.snapshot[f])));
        if (moved.length && !force) throw new Error(`Someone else changed ${this.labels(moved)} in this row; reload the form`);
        sdbThrowRowErrors(sdbCheckRowValues(d, this.tableName, Object.assign({}, row.values, changes), this.pk), changed, this.table);
        sdbUpdateRow(d, this.tableName, this.pk, changes);
        const keyName = this.table.primaryKey;
        if (keyName && changes[keyName] !== null && changes[keyName] !== undefined) savedKey = changes[keyName];
      };
    const res = await sdbSaveOrAsk(this.plugin, this.dbName, mutate);
    if (!res.ok) {
      if (res.reason === 'reloaded') return this.refill(res.message);
      return this.errorEl.setText(res.message);
    }
    this.saved = true;
    sdbStoreAfterSave(this.plugin, this.dbName, this.tableName, savedKey);
    if (this.options.onSaved) this.options.onSaved(savedKey);
    if (again) {
      this.saved = false;
      this.keptNested = [];
      this.db = res.db;
      this.table = this.db.tables.get(this.tableName);
      this.build(sdbDefaultValues(this.db, this.tableName, new Date()));
    } else {
      this.close();
    }
    return undefined;
  }

  // The changed fields that someone else changed since the form opened ([] when none), or null if the row is gone.
  async changedElsewhere(changed) {
    const got = await this.plugin.registry.get(this.dbName);
    if (!got.ok) return [];
    const row = sdbFindRow(got.db.tables.get(this.tableName), this.pk);
    if (!row) return null;
    return changed.filter((f) => JSON.stringify(sdbNullish(row.values[f])) !== JSON.stringify(sdbNullish(this.snapshot[f])));
  }

  // Fill the form again from the row as it is in the file now, and say why.
  async refill(message) {
    const got = await this.plugin.registry.get(this.dbName);
    if (got.ok) {
      this.db = got.db;
      this.table = this.db.tables.get(this.tableName);
      const row = this.pk === null ? null : sdbFindRow(this.table, this.pk);
      if (this.pk !== null && !row) return this.showOnly('That row no longer exists');
      this.build(row ? Object.assign({}, row.values) : sdbDefaultValues(this.db, this.tableName, new Date()));
    }
    this.errorEl.setText(message);
    return undefined;
  }

  // "New <label>…": a nested form for the target table; its save happens at once, then the picker selects the key.
  // One nested form at a time, so a double tap on "New …" doesn't open two.
  openNested(targetTable, select) {
    if (this.nestedForm) return this.nestedForm;
    const form = new SdbRowFormModal(this.plugin, this.dbName, targetTable, null, {
      nested: true,
      onClosed: () => {
        this.nestedForm = null;
      },
      onSaved: async (pk) => {
        this.keptNested.push(targetTable);
        const got = await this.plugin.registry.get(this.dbName);
        if (got.ok) {
          this.db = got.db;
          this.table = this.db.tables.get(this.tableName);
          for (const c of this.controls.values()) if (c.refresh) c.refresh(this.db);
        }
        select(pk);
      },
    });
    this.nestedForm = form;
    form.open();
    return form;
  }
}

/** Inside a save: throw the first problem among the named fields, with the column's label, so the save is refused. */
function sdbThrowRowErrors(check, names, table) {
  for (const n of names) {
    if (check.errors[n]) throw new Error(`${sdbColumnLabel(table.fields.find((f) => f.name === n) || { name: n })}: ${check.errors[n]}`);
  }
}
/* @src src/undo-delete.js */
// Undoing deletes (SPEC §14.7, DESIGN §9.2): the rows deleted since Obsidian started, kept in memory, so each can be put
// back long after its notice has gone. They are never written anywhere.

/** Remember a deleted row: { path (its file), tableName, title, removed (from sdbDeleteRow) }. */
function sdbKeepDeleted(plugin, item) {
  (plugin.deleted = plugin.deleted || []).push(item);
}

/** The row deleted last from the database in the file at path, or null. */
function sdbLastDeleted(plugin, path) {
  return (plugin.deleted || []).filter((x) => x.path === path).pop() || null;
}

/** Deleted rows follow their file to its new name. */
function sdbDeletedFollow(plugin, oldPath, path) {
  for (const x of plugin.deleted || []) if (x.path === oldPath) x.path = path;
}

/**
 * Put a deleted row back in one save. True when it was. A row that can't go back says why and goes behind the others,
 * so it doesn't keep them from being put back. say: tell the person it worked, when that isn't plain from the notice.
 */
async function sdbUndoDelete(plugin, item, say) {
  const at = plugin.deleted.indexOf(item);
  if (at < 0) return false; // already put back, or on its way
  plugin.deleted.splice(at, 1);
  const name = [...plugin.registry.names].find(([, paths]) => paths.includes(item.path));
  let lost = [];
  const res = name
    ? await sdbSaveOrAsk(plugin, name[0], (d) => {
      lost = sdbRestoreRow(d, item.tableName, item.removed);
    })
    : { ok: false, message: 'its database is no longer there' };
  if (!res.ok) {
    plugin.deleted.unshift(item);
    new Notice(`Couldn't undo: ${res.message.replace(/^The change wasn't saved: /, '')}`);
    return false;
  }
  if (lost.length) new Notice(`Put back ${item.title}, without ${lost.join(', ')}: deleted or renamed since`);
  else if (say) new Notice(`Put back ${item.title}`);
  return true;
}

/** Add "Undo delete: <row>" to a menu, when a row has been deleted from the database. before: run first, if given. */
function sdbAddUndoItem(menu, plugin, dbName, before) {
  const paths = plugin.registry.names.get(dbName) || [];
  const item = paths.length === 1 ? sdbLastDeleted(plugin, paths[0]) : null;
  if (!item) return;
  menu.addItem((i) => i.setTitle(`Undo delete: ${item.title}`).setIcon('undo-2').onClick(async () => {
    if (before) await before();
    await sdbUndoDelete(plugin, item, true);
  }));
}
/* @src src/ui/delete-modal.js */
// Deleting a row (SPEC §14.7, DESIGN §9.2): at once, in one save, with a notice offering Undo, which the ⋯ menus go on
// offering (undo-delete.js). It is refused while other rows refer to the row (on_delete: restrict, the only rule in v1), with those rows listed.

const SDB_UNDO_MS = 8000;

/** Delete a row and offer Undo. True when it was deleted; otherwise a modal or a notice has said why not. */
async function sdbDeleteRowWithUndo(plugin, dbName, tableName, pk) {
  const refuse = (message) => {
    new Notice(message);
    return false;
  };
  const got = await plugin.registry.get(dbName);
  if (!got.ok) return refuse(got.message);
  if (got.db.status === 'readonly') return refuse(`${got.path.split('/').pop()} has problems, so it can't be changed`);
  const table = got.db.tables.get(tableName);
  if (!table) return refuse(`No table '${tableName}' in ${dbName}`);
  const plan = sdbPlanDelete(got.db, tableName, pk);
  if (!plan.row) return refuse('That row no longer exists');
  if (plan.message) {
    new SdbDeleteRefusedModal(plugin.app, got.db, plan).open();
    return false;
  }
  const title = sdbRowTitle(table, plan.row);
  let removed = null;
  const res = await sdbSaveOrAsk(plugin, dbName, (d) => {
    removed = sdbDeleteRow(d, tableName, pk);
  });
  if (!res.ok) return refuse(res.message);
  const item = { path: got.path, tableName, title, removed };
  sdbKeepDeleted(plugin, item);
  const notice = new Notice(`Deleted ${title}`, SDB_UNDO_MS);
  const undo = notice.noticeEl.createEl('button', { cls: 'sdb-undo', text: 'Undo' });
  undo.addEventListener('click', async () => {
    if (undo.disabled) return;
    undo.disabled = true;
    notice.hide();
    await sdbUndoDelete(plugin, item, false);
  });
  return true;
}

/** Why a row can't be deleted: the rows that refer to it. */
class SdbDeleteRefusedModal extends Modal {
  constructor(app, db, plan) {
    super(app);
    this.db = db;
    this.plan = plan;
  }

  onOpen() {
    this.modalEl.addClass('sdb-modal');
    this.titleEl.setText("This row can't be deleted");
    this.contentEl.createEl('p', { text: this.plan.message });
    const ul = this.contentEl.createEl('ul', { cls: 'sdb-blockers' });
    for (const b of this.plan.blockers) {
      const t = this.db.tables.get(b.table);
      for (const key of b.keys) ul.createEl('li', { text: `${sdbTableLabel(t)}: ${sdbRowName(t, sdbFindRow(t, key))}` });
    }
    const bar = this.contentEl.createDiv({ cls: 'modal-button-container' });
    bar.createEl('button', { text: 'Close' }).addEventListener('click', () => this.close());
  }

  onClose() {
    this.contentEl.empty();
  }
}

/** A row's name for lists: its first text field with a value, else its key. */
function sdbRowName(table, row) {
  if (!row) return '';
  const f = table.fields.find((x) => x.type === 'text' && typeof row.values[x.name] === 'string' && row.values[x.name] !== '');
  return f ? row.values[f.name] : String(table.primaryKey ? row.values[table.primaryKey] : '');
}
/* @src src/views/edit.js */
// Editing from views (SPEC §8 "Editing in the view", §9; DESIGN §8.4): the EditContext a block gives its views, the
// row menu, and the inline cell editor. Only FROM-table columns edit in place; saves go through sdbSaveOrAsk.

/** What a view may do. canEdit is false for a read-only database or a block with editable: false. */
function sdbEditContext(plugin, dbName, db, mainTable, settings) {
  return {
    canEdit: db.status === 'ok' && settings.editable !== false,
    dbName,
    db,
    table: mainTable,
    plugin,
    openRow: (tableName, pk) => plugin.openRowForm(dbName, tableName, pk),
    deleteRow: (tableName, pk) => plugin.deleteRow(dbName, tableName, pk),
    addRow: () => plugin.openRowForm(dbName, mainTable, null),
    // Check the one field against the row as it is now, and again inside the save against the latest data.
    // Returns { ok: true, value } or { ok: false, message }.
    async saveCell(pk, field, raw) {
      const got = await plugin.registry.get(dbName);
      if (!got.ok) return { ok: false, message: got.message };
      const row = sdbFindRow(got.db.tables.get(mainTable), pk);
      if (!row) return { ok: false, message: 'That row no longer exists' };
      const first = sdbCheckRowValues(got.db, mainTable, Object.assign({}, row.values, { [field]: raw }), pk);
      if (first.errors[field]) return { ok: false, message: first.errors[field] };
      const res = await sdbSaveOrAsk(plugin, dbName, (d) => {
        const now = sdbFindRow(d.tables.get(mainTable), pk);
        if (!now) throw new Error('That row no longer exists');
        const r = sdbCheckRowValues(d, mainTable, Object.assign({}, now.values, { [field]: raw }), pk);
        if (r.errors[field]) throw new Error(r.errors[field]);
        sdbUpdateRow(d, mainTable, pk, { [field]: r.values[field] });
      });
      // A reload re-renders the block, which drops the cell and its message, so the message is a notice instead.
      if (res.reason === 'reloaded') new Notice(res.message);
      return res.ok ? { ok: true, value: first.values[field] } : { ok: false, message: res.message };
    },
  };
}

/** The row menu: Edit row, Delete row. */
function sdbOpenRowMenu(e, edit, tableName, pk) {
  const menu = new Menu();
  menu.addItem((i) => i.setTitle('Edit row').setIcon('pencil').onClick(() => edit.openRow(tableName, pk)));
  menu.addItem((i) => i.setTitle('Delete row').setIcon('trash').setWarning(true).onClick(() => edit.deleteRow(tableName, pk)));
  menu.showAtMouseEvent(e);
  return menu;
}

// Whether node is el or inside it.
function sdbInside(el, node) {
  for (let n = node; n; n = n.parentNode) if (n === el) return true;
  return false;
}

/**
 * Swap a cell for its field's control. Enter saves once (a second Enter while saving is ignored); leaving the
 * control saves, checked a moment later so a click inside it (a tag's remove button, a date picker) doesn't count; a
 * ref or a choice saves as soon as one is picked. An error keeps the editor open with the message under it; Escape
 * puts the cell back. Once saved the cell shows the new value (a re-render follows when the file changed).
 */
function sdbEditCell(td, info, value, row, column, env) {
  if (td.editing) return;
  td.editing = true;
  td.empty();
  const control = sdbCreateControl(td, info.field, value, { db: env.edit.db, app: env.app, settings: env.settings, inline: true });
  const errEl = td.createDiv({ cls: 'sdb-cell-error' });
  let saving = false;
  let done = false;
  // Back to showing the value. Focus inside the editor goes back to the cell, so the keyboard doesn't lose its place.
  const show = (v) => {
    const hadFocus = sdbInside(td, td.ownerDocument.activeElement);
    control.dispose();
    td.editing = false;
    td.empty();
    sdbRenderCell(td, info, v, env);
    if (hadFocus) td.focus();
  };
  const save = async () => {
    if (saving || done) return;
    const problem = control.problem();
    if (problem) {
      errEl.setText(problem);
      return;
    }
    saving = true;
    const res = await env.edit.saveCell(row.pk, column.source.field, control.getValue());
    saving = false;
    if (!res.ok) {
      errEl.setText(res.message);
      return;
    }
    done = true;
    show(res.value);
  };
  control.onSubmit(save);
  control.onCancel(() => {
    if (saving) return;
    done = true;
    show(value);
  });
  const type = info.field.type;
  if (type === 'ref' || type === 'choice') control.onChange(save);
  if (type !== 'ref') {
    for (const input of ['input', 'select', 'textarea'].flatMap((t) => [...control.el.querySelectorAll(t)])) {
      input.addEventListener('blur', () => setTimeout(() => {
        if (done || saving || sdbInside(control.el, control.el.ownerDocument.activeElement)) return;
        save();
      }, 150));
    }
  }
  control.focus();
}

/**
 * A checkbox for a boolean cell. With onToggle (checked → Promise<{ ok, message }>) it is tickable, ignores ticks
 * while a save runs, and undoes a tick that couldn't be saved, saying why. Its clicks stay its own. With wholeCell,
 * a tap anywhere in parent ticks it too, so a table cell is the touch target, not just the small box.
 */
function sdbRenderCheckbox(parent, value, onToggle, wholeCell = false) {
  const box = parent.createEl('input', { cls: 'sdb-check', attr: { type: 'checkbox' } });
  box.checked = value === true;
  box.disabled = !onToggle;
  if (!onToggle) return box;
  box.addEventListener('click', (e) => e.stopPropagation());
  let busy = false;
  const changed = async () => {
    if (busy) return;
    busy = true;
    box.disabled = true;
    const checked = box.checked === true;
    const res = await onToggle(checked);
    busy = false;
    box.disabled = false;
    const old = parent.querySelector('.sdb-cell-error');
    if (old) old.remove();
    if (!res.ok) {
      box.checked = !checked;
      parent.createDiv({ cls: 'sdb-cell-error', text: res.message });
    }
  };
  box.addEventListener('change', changed);
  if (wholeCell) {
    parent.addClass('sdb-tick-cell');
    parent.addEventListener('click', () => {
      if (busy) return;
      box.checked = !box.checked;
      changed();
    });
  }
  return box;
}

/** A value in a list line or card: a boolean of an editable column is a tickable checkbox (SPEC §8). */
function sdbRenderViewCell(parent, rs, info, row, c, env) {
  const edit = env.edit && env.edit.canEdit ? env.edit : null;
  const column = rs.columns[c];
  const value = row.cells[c];
  if (edit && info[c].kind === 'bool' && column.editable && row.pk !== null && row.pk !== undefined && (value === null || value === true || value === false)) {
    sdbRenderCheckbox(parent, value, (checked) => edit.saveCell(row.pk, column.source.field, checked));
    return;
  }
  sdbRenderCell(parent, info[c], value, env);
}
/* @src src/ui/grid-save.js */
// Saving from the grid (SPEC §14.3, DESIGN §8.6): one save per cell and one per new row, in the order they were made,
// each finding its row again by key in the file as it is then. Typing never waits for them.

const SDB_ROW_GONE = "That row was deleted elsewhere, so the change wasn't saved";

class SdbGridSaver {
  /** onSettled() is called after every save, to draw what it changed. */
  constructor(plugin, dbName, model, onSettled) {
    this.plugin = plugin;
    this.dbName = dbName;
    this.model = model;
    this.onSettled = onSettled;
    this.queue = Promise.resolve();
    this.moved = new Map(); // a key changed by an earlier save → what it became
  }

  add(job) {
    this.queue = this.queue.then(job).catch((e) => {
      new Notice(`The change wasn't saved: ${e && e.message ? e.message : e}`);
    }).then(() => this.onSettled());
    return this.queue;
  }

  /** Resolves when every save so far has finished. */
  idle() {
    return this.queue;
  }

  // The reason a save failed, without the words the grid adds itself.
  reason(res) {
    return String(res.message).replace(/^The change wasn't saved: /, '');
  }

  /**
   * Save a checked value. expected: what the cell may hold in the file for this to be an ordinary change (what it held
   * when it was edited, or a value typed just before); anything else was written by someone else, so ask first.
   */
  cell(pk, field, value, expected) {
    const model = this.model;
    const same = (a, b) => JSON.stringify(sdbNullish(a)) === JSON.stringify(sdbNullish(b));
    return this.add(async () => {
      const { tableName } = model;
      let key = pk;
      while (this.moved.has(key)) key = this.moved.get(key);
      const label = model.info.has(field) ? model.info.get(field).label : field;
      const isKey = model.table.primaryKey === field;
      if (isKey && !same(value, key)) model.renamed.set(value, key);
      let why = null;
      const save = (force) => sdbSaveOrAsk(this.plugin, this.dbName, (d) => {
        why = null;
        const t = d.tables.get(tableName);
        const row = t ? sdbFindRow(t, key) : null;
        if (!row) {
          why = 'gone';
          throw new Error(SDB_ROW_GONE);
        }
        if (!force && !same(row.values[field], value) && !expected.some((v) => same(row.values[field], v))) {
          why = 'changed';
          throw new Error(`Someone else changed ${label} in this row`);
        }
        const r = sdbCheckRowValues(d, tableName, Object.assign({}, row.values, { [field]: value }), key);
        if (r.errors[field]) throw new Error(`${label}: ${r.errors[field]}`);
        sdbUpdateRow(d, tableName, key, { [field]: r.values[field] });
      });
      let res = await save(false);
      if (!res.ok && why === 'changed' && res.reason === 'error') {
        const choice = await new Promise((resolve) => new SdbConflictModal(this.plugin.app, this.reason(res), resolve).open());
        if (choice === 'overwrite') res = await save(true);
        else if (choice === 'reload') res = { ok: false, reason: 'reloaded', message: "Reloaded the cell; your change wasn't saved" };
      }
      if (res.ok) {
        if (isKey && !same(value, key)) this.moved.set(key, value);
        model.saved(pk, field, value);
        return;
      }
      model.renamed.delete(value);
      if (why === 'gone' || res.reason === 'reloaded') {
        model.discardValue(pk, field, value);
        new Notice(why === 'gone' ? SDB_ROW_GONE : res.message);
        return;
      }
      model.failed(pk, field, value, `${this.reason(res)}. ${SDB_NOT_SAVED}`);
    });
  }

  /** Save a new row. onFailed(message) when it couldn't be. */
  row(values, onFailed) {
    const { model } = this;
    return this.add(async () => {
      const res = await sdbSaveOrAsk(this.plugin, this.dbName, (d) => {
        const { tableName } = model;
        const t = sdbTableOrThrow(d, tableName);
        sdbThrowRowErrors(sdbCheckRowValues(d, tableName, values, null), t.fields.map((f) => f.name), t);
        sdbInsertRow(d, tableName, values);
      });
      if (!res.ok) onFailed(this.reason(res));
    });
  }
}
/* @src src/ui/grid.js */
// The grid (SPEC §14.3, DESIGN §8.6): every row of a table as cells to type in, with an empty last row for a new one.
// SdbGridModel holds what is shown and selected, SdbGridSaver saves; grid-edit.js has the open editor and
// this file draws and handles keys and taps. Drawing touches only the rows that changed, so the scroll position and the editor survive a save.

class SdbGrid extends Component {
  /** opts: { dbName, tableName, onHeading(field, event)?, onAddColumn(event)? }. Set onLeave for Escape on a cell. */
  constructor(plugin, el, opts) {
    super();
    this.plugin = plugin;
    this.el = el;
    this.opts = opts;
    this.dbName = opts.dbName;
    this.tableName = opts.tableName;
    this.model = new SdbGridModel(opts.tableName, { dateFormat: plugin.settings.dateFormat });
    this.saver = new SdbGridSaver(plugin, opts.dbName, this.model, () => this.settled());
    this.editor = null;
    this.stale = null;
    this.draftNote = null; // { field, message }: why the new row can't be saved yet
    this.failed = []; // new rows that couldn't be saved, waiting for the empty row: { typed, message }
    this.inForm = false; // the new row is open as a form
    this.drawn = new Map(); // key → { tr, cells: Map(field → { td, sign }) }
    this.onLeave = null;
  }

  onload() {
    this.register(this.plugin.registry.onChange((name) => {
      if (name === this.dbName) this.refresh();
    }));
  }

  onunload() {
    // Said once every save has finished, since one may fail with nobody left to see it in its cell.
    this.flush().then(() => {
      const why = this.unsaved();
      if (why) new Notice(`Not everything typed in ${sdbTableLabel(this.model.table)} was saved. ${why}`);
    });
  }

  /** Why something typed isn't saved, or null. */
  unsaved() {
    return this.model.unsaved() || (this.draftNote && this.draftNote.message) || (this.failed.length ? this.failed[0].message : null);
  }

  /** The database's file was renamed: everything from now on goes to it under its new name. */
  rename(dbName) {
    this.dbName = dbName;
    this.saver.dbName = dbName;
  }

  /** Draw the database as it is now in the registry. Resolves when drawn. */
  async refresh() {
    const got = await this.plugin.registry.get(this.dbName);
    if (got.ok && got.db.tables.has(this.tableName)) this.draw(got.db);
  }

  /** Draw db. While a cell is being edited it waits until the editor closes. */
  draw(db) {
    if (this.editor) {
      this.stale = db;
      return;
    }
    this.stale = null;
    const { lost } = this.model.load(db);
    if (lost.length) new Notice("Something typed here wasn't saved: its row or column was deleted");
    this.render();
  }

  // A save finished: show what it did. The registry's own change event usually has already.
  settled() {
    if (this.editor || !this.table) return;
    this.render();
  }

  // ---- Drawing

  render() {
    const m = this.model;
    const had = this.hasFocus();
    const columns = JSON.stringify([m.canAdd, m.db.status, m.columns.map((f) => [f.name, f.type, sdbColumnLabel(f), f.required === true])]);
    if (columns !== this.columnSign) {
      this.columnSign = columns;
      this.build();
    }
    this.markSort();
    const keep = new Set(m.allRows());
    for (const [pk, r] of [...this.drawn]) {
      if (keep.has(pk)) continue;
      r.tr.remove();
      this.drawn.delete(pk);
    }
    let i = 0;
    for (const pk of keep) {
      const tr = this.renderRow(pk);
      if (this.body.childNodes[i] !== tr) this.body.insertBefore(tr, this.body.childNodes[i] || null);
      i++;
    }
    this.foot.empty();
    if (m.search !== '' && m.rows.length === 0) this.foot.createDiv({ cls: 'sdb-grid-none sdb-muted', text: 'No rows match the search' });
    if (m.full) this.foot.createDiv({ cls: 'sdb-grid-limit sdb-muted', text: `${sdbTableLabel(m.table)} has ${SDB_MAX_ROWS} rows, the limit` });
    this.markSelected();
    if (had) this.focusCell();
  }

  // The table and its headings; the rows are added by render.
  build() {
    const m = this.model;
    this.el.empty();
    this.drawn.clear();
    this.canEdit = m.db.status === 'ok';
    const wrap = this.el.createDiv({ cls: 'sdb-grid-wrap' });
    this.table = wrap.createEl('table', { cls: 'sdb-grid', attr: { role: 'grid', 'aria-label': sdbTableLabel(m.table) } });
    const tr = this.table.createEl('thead').createEl('tr', { attr: { role: 'row' } });
    this.headings = new Map();
    m.columns.forEach((f, i) => {
      const th = tr.createEl('th', { attr: { role: 'columnheader', scope: 'col' } });
      const b = th.createEl('button', { cls: 'sdb-grid-heading', attr: { tabindex: i === 0 ? '0' : '-1' } });
      const open = (e) => this.opts.onHeading && this.opts.onHeading(f.name, e);
      b.addEventListener('click', open);
      b.addEventListener('keydown', (e) => this.onHeadingKey(e, f.name));
      this.headings.set(f.name, { th, b });
    });
    const end = tr.createEl('th', { cls: 'sdb-grid-end' });
    if (this.canEdit && this.opts.onAddColumn) {
      const full = m.table.fields.length >= SDB_MAX_FIELDS;
      const add = end.createEl('button', { cls: 'sdb-grid-add', text: '+', attr: { 'aria-label': 'Add a column', title: full ? `A database can have ${SDB_MAX_FIELDS} columns, counting one hidden id` : 'Add a column' } });
      add.disabled = full;
      add.addEventListener('click', (e) => this.opts.onAddColumn(e));
      if (full) end.createDiv({ cls: 'sdb-grid-limit sdb-muted', text: `${SDB_MAX_FIELDS} columns, the limit, counting one hidden id` });
    }
    this.body = this.table.createEl('tbody');
    this.body.addEventListener('focusout', () => this.onFocusOut());
    this.body.addEventListener('mousedown', (e) => this.onPress(e));
    this.foot = this.el.createDiv({ cls: 'sdb-grid-foot' });
  }

  markSort() {
    const s = this.model.sort;
    for (const [field, { th, b }] of this.headings) {
      const on = s && s.field === field;
      b.setText(this.model.info.get(field).label + (on ? (s.desc ? ' ▼' : ' ▲') : ''));
      th.setAttr('aria-sort', on ? (s.desc ? 'descending' : 'ascending') : null);
    }
  }

  renderRow(pk) {
    let r = this.drawn.get(pk);
    if (!r) {
      const draft = pk === SDB_DRAFT;
      const tr = this.el.ownerDocument.createElement('tr');
      tr.setAttr('role', 'row');
      tr.addClass(draft ? 'sdb-grid-new' : 'sdb-grid-row');
      r = { tr, cells: new Map() };
      for (const f of this.model.columns) {
        const td = tr.createEl('td', { attr: { role: 'gridcell', tabindex: '-1' } });
        td.addEventListener('click', (e) => this.onClick(e, pk, f.name));
        td.addEventListener('keydown', (e) => this.onKey(e, pk, f.name));
        r.cells.set(f.name, { td, sign: null });
      }
      r.end = tr.createEl('td', { cls: 'sdb-grid-end' });
      if (this.canEdit && !draft) {
        const b = r.end.createEl('button', { cls: 'sdb-grid-menu', text: '⋯', attr: { 'aria-label': 'Row menu', tabindex: '-1' } });
        b.addEventListener('click', (e) => this.openMenu(e, pk));
        tr.addEventListener('contextmenu', (e) => {
          if (this.editor) return;
          e.preventDefault();
          this.openMenu(e, pk);
        });
      }
      this.drawn.set(pk, r);
    }
    for (const f of this.model.columns) this.renderCell(pk, f.name);
    if (pk === SDB_DRAFT) this.renderClear(r);
    return r.tr;
  }

  // The button that empties a new row someone has started, for changing their mind.
  renderClear(r) {
    const started = this.model.draftReady().state !== 'empty';
    if (started === !!r.end.childNodes.length) return;
    r.end.empty();
    if (!started) return;
    r.end.createEl('button', { cls: 'sdb-grid-menu', text: '×', attr: { 'aria-label': 'Clear the new row', title: 'Clear the new row', tabindex: '-1' } })
      .addEventListener('click', () => {
        this.closeEditor();
        this.draftNote = null;
        this.model.clearDraft();
        this.nextFailed();
        this.render();
      });
  }

  // One cell, when what it shows has changed.
  renderCell(pk, field) {
    const m = this.model;
    const cell = this.drawn.get(pk).cells.get(field);
    const info = m.info.get(field);
    const waiting = m.pendingAt(pk, field);
    const note = pk === SDB_DRAFT && this.draftNote && this.draftNote.field === field ? this.draftNote.message : null;
    const message = waiting ? waiting.message : note;
    const value = waiting ? waiting.raw : m.valueAt(pk, field);
    const hint = pk === SDB_DRAFT && field === m.columns[0].name && m.draftReady().state === 'empty';
    const shown = sdbCellText(info, value, m.dateFormat);
    const sign = JSON.stringify([value, shown, message, hint]);
    if (sign === cell.sign) return;
    cell.sign = sign;
    const { td } = cell;
    td.empty();
    td.setAttr('aria-invalid', message ? 'true' : null);
    td.setAttr('aria-describedby', null);
    if (waiting) td.createSpan({ cls: 'sdb-bad', text: Array.isArray(value) ? value.join(', ') : sdbAsText(value) });
    else if (info.kind === 'bool' && (value === null || typeof value === 'boolean')) {
      const box = td.createEl('input', { cls: 'sdb-check', type: 'checkbox', attr: { tabindex: '-1', 'aria-label': info.label } });
      box.checked = value === true;
      box.disabled = !this.canEdit;
    } else {
      sdbRenderCell(td, info, value, { app: this.plugin.app, sourcePath: '', settings: this.plugin.settings, imageSize: 'small' });
      for (const a of td.querySelectorAll('a')) a.setAttr('tabindex', '-1');
    }
    if (hint) td.createSpan({ cls: 'sdb-grid-hint sdb-muted', text: 'New row' });
    if (message) this.showError(td, message);
  }

  showError(td, message) {
    const old = td.querySelector('.sdb-cell-error');
    if (old) old.remove();
    const id = sdbNextId('sdb-grid-error');
    td.createDiv({ cls: 'sdb-cell-error', text: message, attr: { id, role: 'alert' } });
    td.setAttr('aria-invalid', 'true');
    td.setAttr('aria-describedby', id);
  }

  // ---- Selection and focus

  tdOf(cell) {
    const r = cell ? this.drawn.get(cell.pk) : null;
    return r && r.cells.has(cell.field) ? r.cells.get(cell.field).td : null;
  }

  hasFocus() {
    return !!this.body && sdbInside(this.body, this.el.ownerDocument.activeElement);
  }

  markSelected() {
    const td = this.tdOf(this.model.cell);
    if (this.selectedTd && this.selectedTd !== td) {
      this.selectedTd.setAttr('tabindex', '-1');
      this.selectedTd.removeClass('is-selected');
    }
    this.selectedTd = td;
    if (!td) return;
    td.setAttr('tabindex', '0');
    td.addClass('is-selected');
  }

  focusCell() {
    const td = this.tdOf(this.model.cell);
    if (td) td.focus();
  }

  select(pk, field) {
    this.model.select(pk, field);
    this.markSelected();
  }

  /** Select the first row's cell in a column and go there. */
  selectColumn(field) {
    const pk = this.model.allRows()[0];
    if (pk === undefined || !this.model.info.has(field)) return;
    this.select(pk, field);
    this.focusCell();
  }

  /** Go to the selected cell, from the search box for instance. */
  focus() {
    this.focusCell();
  }

  setSearch(text) {
    this.commit(false);
    this.model.setSearch(text);
    this.render();
  }

  setSort(field, desc) {
    this.commit(false);
    this.model.setSort(field, desc);
    this.render();
  }

  clearSort() {
    this.commit(false);
    this.model.clearSort();
    this.render();
  }

  // ---- Keys and taps

  onHeadingKey(e, field) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    const names = [...this.headings.keys()];
    if (step) {
      const to = names[names.indexOf(field) + step];
      if (to === undefined) return;
      e.preventDefault();
      this.focusHeading(to);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      this.selectColumn(field);
    }
  }

  focusHeading(field) {
    for (const [name, { b }] of this.headings) b.setAttr('tabindex', name === field ? '0' : '-1');
    this.headings.get(field).b.focus();
  }

  onClick(e, pk, field) {
    const ed = this.editor;
    if (ed && ed.pk === pk && ed.field === field) return;
    this.commit(false);
    if (!this.tdOf({ pk, field })) return; // what was being edited elsewhere took this row away
    this.goTo(pk, field);
    if (!this.canEdit) return;
    if (this.kindOf(field) === 'bool') this.toggle(pk, field);
    else this.edit(pk, field);
  }

  kindOf(field) {
    const { type } = this.model.info.get(field).field;
    return type === 'boolean' ? 'bool' : type === 'image' ? 'image' : 'cell';
  }

  onKey(e, pk, field) {
    // AltGr and Option type letters such as ł; any other key with Alt is someone else's.
    const letter = e.altKey && e.key.length === 1 && e.key !== ' ';
    if (sdbComposing(e) || (e.altKey && !letter)) return;
    if (this.editor) {
      // The focus can land on the cell around the typing box: the keys still belong to the editor.
      if (e.target === this.editor.td) this.editor.control.focus();
      if (e.target === this.editor.td && e.key === 'Escape') {
        e.preventDefault();
        this.editor.control.fire('cancel');
        return;
      }
      if (e.target === this.editor.td && e.key === 'Enter') {
        e.preventDefault();
        this.editor.control.fire('submit');
        return;
      }
      if (e.key !== 'Tab') return; // the control's own keys; it reports Enter and Escape itself
      e.preventDefault();
      if (this.commit(true)) this.go(e.shiftKey ? 'previous' : 'next');
      return;
    }
    // A key that has just closed the editor (Enter, Escape) still passes through its cell; it isn't for the grid too.
    if (e.target !== this.tdOf({ pk, field })) return;
    const { key } = e;
    const arrow = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }[key];
    if (key === 'Tab') {
      if (this.go(e.shiftKey ? 'previous' : 'next')) e.preventDefault();
    } else if ((e.ctrlKey && !letter) || e.metaKey) {
      // Obsidian's shortcuts, and the system's.
    } else if (arrow) {
      e.preventDefault();
      if (arrow === 'up' && pk === this.model.allRows()[0]) this.focusHeading(field);
      else this.go(arrow);
    } else if (key === 'Escape') {
      e.preventDefault();
      if (this.onLeave) this.onLeave();
    } else if (!this.canEdit) {
      // Nothing to type in.
    } else if (key === ' ' || key === 'Enter') {
      e.preventDefault();
      if (this.kindOf(field) === 'bool') this.toggle(pk, field);
      else if (key === 'Enter') this.edit(pk, field);
    } else if (key.length === 1 && this.kindOf(field) !== 'bool') {
      this.edit(pk, field, key, e);
    }
  }

  /** Move the selection; false when that leaves the grid. */
  go(move) {
    const from = this.model.cell;
    const wrapped = move === 'next' && from && from.pk === SDB_DRAFT && from.field === this.model.columns[this.model.columns.length - 1].name;
    if (wrapped) this.leaveDraft();
    const to = this.model.move(move);
    if (!to) {
      this.leaveDraft();
      return false;
    }
    if (from.pk === SDB_DRAFT && to.pk !== SDB_DRAFT) this.leaveDraft();
    // A new row that can't be saved yet, with Tab at its end: go to the cell that needs filling in.
    if (wrapped && this.draftNote) this.model.select(SDB_DRAFT, this.draftNote.field);
    this.markSelected();
    this.focusCell();
    return true;
  }

  goTo(pk, field) {
    const from = this.model.cell;
    this.select(pk, field);
    if (from && from.pk === SDB_DRAFT && pk !== SDB_DRAFT) this.leaveDraft();
    this.focusCell();
  }

  openMenu(e, pk) {
    this.commit(false);
    const row = this.model.byKey.get(pk);
    if (!row) return;
    this.goTo(pk, this.model.cell.field);
    const menu = new Menu();
    menu.addItem((i) => i.setTitle('Open as form').setIcon('pencil').onClick(() => this.plugin.openRowForm(this.dbName, this.tableName, pk)));
    menu.addItem((i) => i.setTitle('Delete row').setIcon('trash').setWarning(true).onClick(async () => {
      await this.saver.idle();
      await this.plugin.deleteRow(this.dbName, this.tableName, pk);
    }));
    menu.showAtMouseEvent(e);
  }
}
/* @src src/ui/grid-edit.js */
// Editing in the grid (SPEC §14.3, DESIGN §8.6): the open cell editor, the new row, and what Enter, Tab and leaving do.
// The rest of SdbGrid is in grid.js.

Object.assign(SdbGrid.prototype, {
  toggle(pk, field) {
    this.accept(pk, field, this.model.valueAt(pk, field) !== true);
    this.renderRow(pk);
  },

  // Check a value, and save it if it is right. Returns the model's answer.
  accept(pk, field, raw) {
    const expected = pk === SDB_DRAFT ? [] : [this.model.storedAt(pk, field), this.model.valueAt(pk, field)];
    const r = this.model.edit(pk, field, raw);
    if (pk === SDB_DRAFT) this.draftNote = null;
    else if (r.ok) this.saver.cell(pk, field, r.value, expected);
    return r;
  },

  /** Open a cell's editor. With a typed character, it starts with that instead of the value. */
  edit(pk, field, typed, e) {
    if (this.kindOf(field) === 'image') {
      if (e) e.preventDefault();
      this.openForm(pk);
      return;
    }
    const m = this.model;
    const { td } = this.drawn.get(pk).cells.get(field);
    const waiting = m.pendingAt(pk, field);
    const info = m.info.get(field);
    td.empty();
    td.addClass('is-editing');
    const control = sdbCreateControl(td, info.field, waiting ? waiting.raw : m.valueAt(pk, field), { db: m.db, app: this.plugin.app, settings: this.plugin.settings, inline: true });
    const ed = { pk, field, td, control, waiting: !!waiting, start: JSON.stringify(control.getValue()) };
    this.editor = ed;
    if (waiting) this.showError(td, waiting.message);
    control.onSubmit(() => {
      if (this.editor === ed && this.commit(true)) this.afterEnter(pk);
    });
    control.onCancel(() => {
      if (this.editor !== ed) return;
      if (m.pendingAt(pk, field)) m.discard(pk, field); // a value on its way to the file goes on
      this.finishEditing();
      this.focusCell();
    });
    for (const input of ['input', 'select', 'textarea'].flatMap((t) => [...control.el.querySelectorAll(t)])) {
      if (!input.getAttr('aria-label')) input.setAttr('aria-label', info.label);
    }
    control.focus();
    if (typed !== undefined && control.typeOver) {
      e.preventDefault();
      control.typeOver(typed);
    }
  },

  // Focus has left a cell. Checked a moment later, so moving inside the editor (a date picker) or to the next cell
  // doesn't count as leaving.
  onFocusOut() {
    setTimeout(() => {
      const ed = this.editor;
      if (ed && !sdbInside(ed.td, ed.td.ownerDocument.activeElement)) this.commit(false);
      if (this.loaded && !this.editor && !this.hasFocus()) this.leaveDraft();
    }, 150);
  },

  // A press on a suggestion, a tag's × or the cell around the editor leaves the typing box focused; a click still counts.
  onPress(e) {
    const ed = this.editor;
    if (ed && sdbInside(ed.td, e.target) && !['INPUT', 'SELECT', 'OPTION', 'TEXTAREA'].includes(String(e.target.tagName).toUpperCase())) e.preventDefault();
  },

  // Enter saves and moves down; in the new row it finishes that row and starts another.
  afterEnter(pk) {
    if (pk !== SDB_DRAFT) {
      this.go('down');
      return;
    }
    this.leaveDraft();
    this.select(SDB_DRAFT, this.draftNote ? this.draftNote.field : this.model.columns[0].name);
    this.focusCell();
  },

  openForm(pk) {
    if (pk !== SDB_DRAFT) {
      this.plugin.openRowForm(this.dbName, this.tableName, pk);
      return;
    }
    // Until the form closes, the row is the form's: leaving the grid for it doesn't save the row too.
    this.inForm = true;
    const values = this.model.draftTyped();
    this.plugin.openRowForm(this.dbName, this.tableName, null, {
      values,
      onSaved: () => {
        this.draftNote = null;
        this.model.clearDraft();
        this.nextFailed();
        this.render();
      },
      onClosed: () => {
        this.inForm = false;
      },
    });
  },

  /**
   * Finish the open editor: an accepted value is saved and shown. A refused one keeps the editor open with the reason
   * when stay is true (Enter, Tab), and otherwise waits in its cell, marked. True when the editor has closed.
   */
  commit(stay) {
    const ed = this.editor;
    if (!ed) return true;
    const { pk, field, control } = ed;
    control.finish();
    const problem = control.problem();
    const raw = control.getValue();
    let message = null;
    if (problem) {
      this.model.refuse(pk, field, raw, problem);
      message = this.model.pendingAt(pk, field).message;
    } else if (ed.waiting || JSON.stringify(raw) !== ed.start) {
      const r = this.accept(pk, field, raw);
      if (!r.ok) message = r.message;
    }
    if (message && stay) {
      ed.waiting = true;
      this.showError(ed.td, message);
      return false;
    }
    this.finishEditing();
    return true;
  },

  // Put the cell back in place of its editor, without checking what was typed.
  closeEditor() {
    const ed = this.editor;
    if (!ed) return;
    this.editor = null;
    ed.control.dispose();
    ed.td.empty();
    ed.td.removeClass('is-editing');
    const r = this.drawn.get(ed.pk);
    if (r && r.cells.has(ed.field)) r.cells.get(ed.field).sign = null;
  },

  // Close the editor and draw: the row, or everything when the database changed while it was open.
  finishEditing() {
    const { pk } = this.editor;
    const had = this.hasFocus();
    this.closeEditor();
    if (pk === SDB_DRAFT) this.nextFailed();
    if (this.stale) this.draw(this.stale);
    else this.renderRow(pk);
    if (had) this.focusCell();
  },

  /** Save the new row if it is ready. If a cell is missing or wrong, the row stays and that cell says so. */
  leaveDraft() {
    if (this.inForm) return 'form';
    const ready = this.model.draftReady();
    this.draftNote = null;
    if (ready.state === 'blocked') this.draftNote = { field: ready.field, message: ready.message };
    if (ready.state === 'ready') {
      const typed = this.model.draftValues();
      this.model.clearDraft();
      this.saver.row(ready.values, (message) => this.rowFailed(typed, message));
    }
    this.nextFailed();
    if (this.drawn.has(SDB_DRAFT)) this.renderRow(SDB_DRAFT);
    return ready.state;
  },

  // A new row that couldn't be saved goes back into the empty row. When another has been started there, or is being
  // typed, it waits for that one to finish, so the two never mix.
  rowFailed(typed, message) {
    this.failed.push({ typed, message });
    if (!this.nextFailed() && this.loaded) new Notice(`The new row wasn't saved: ${message}. It comes back after this one`);
  },

  nextFailed() {
    const busy = this.editor && this.editor.pk === SDB_DRAFT;
    if (this.failed.length === 0 || busy || !this.model.canAdd || this.model.draftReady().state !== 'empty') return false;
    const { typed, message } = this.failed.shift();
    for (const [field, value] of Object.entries(typed)) this.model.draft.set(field, value);
    this.draftNote = { field: this.model.columns[0].name, message: `${message}. This row isn't saved yet.` };
    return true;
  },

  /** Finish what is being typed, save a new row that is ready, and wait for every save. */
  flush() {
    if (!this.model.db) return Promise.resolve();
    this.commit(false);
    this.leaveDraft();
    return this.saver.idle();
  },
});
/* @src src/ui/validate-panel.js */
// "Validate database" (SPEC §9): every problem in the file with its line, errors first, in a modal (a side panel in
// DESIGN §4; a modal works the same on phones). Recheck loads the file again.

class SdbValidateModal extends Modal {
  constructor(plugin, dbName) {
    super(plugin.app);
    this.plugin = plugin;
    this.dbName = dbName;
    this.ready = Promise.resolve();
  }

  onOpen() {
    this.modalEl.addClass('sdb-modal');
    this.ready = this.show();
  }

  async show() {
    const el = this.contentEl;
    el.empty();
    const got = await this.plugin.registry.get(this.dbName);
    if (!got.ok) {
      this.titleEl.setText('Validate database');
      el.createEl('p', { cls: 'sdb-form-error', attr: { role: 'alert' }, text: got.message });
      return;
    }
    const file = got.path.split('/').pop();
    this.titleEl.setText(`Problems in ${file}`);
    const problems = got.db.problems.filter((p) => p.severity === 'error').concat(got.db.problems.filter((p) => p.severity !== 'error'));
    if (problems.length === 0) el.createEl('p', { cls: 'sdb-no-problems', text: 'No problems found' });
    const list = el.createDiv({ cls: 'sdb-problems' });
    for (const p of problems) {
      list.createDiv({ cls: `sdb-problem sdb-problem-${p.severity === 'error' ? 'error' : 'warning'}`, text: sdbProblemText(p) });
    }
    const buttons = el.createDiv({ cls: 'modal-button-container' });
    buttons.createEl('button', { text: 'Recheck' }).addEventListener('click', () => {
      this.plugin.registry.forget(got.path);
      this.plugin.registry.emit(this.dbName);
      this.ready = this.show();
    });
    buttons.createEl('button', { text: 'Close' }).addEventListener('click', () => this.close());
  }
}
/* @src src/ui/schema-scan.js */
// Notes whose sdb blocks will break after a schema change (SPEC §9: code blocks in notes are never rewritten, so the
// schema editor lists them). A block's inline SQL is bound against the schema as it is now, so only real uses of a
// table or field count.

/** [{ path, table, field? }] for blocks on dbName whose inline SQL uses one of names ([{ table, field? }]). */
async function sdbFindBlocksUsing(app, dbName, db, names) {
  const out = [];
  for (const f of app.vault.getMarkdownFiles()) {
    let text;
    try {
      text = await app.vault.cachedRead(f);
    } catch (e) {
      continue;
    }
    for (const m of text.matchAll(/^```sdb[^\n]*\r?\n([\s\S]*?)^```/gm)) {
      const parsed = sdbParseBlock(m[1]);
      if (!parsed.ok || parsed.block.db !== dbName || typeof parsed.block.sql !== 'string') continue;
      const refs = sdbQueryRefs(db, parsed.block.sql);
      if (!refs) continue;
      for (const n of names) {
        const used = refs.some((r) => r.table === n.table && (n.field ? r.kind === 'field' && r.field === n.field : r.kind === 'table'));
        if (used && !out.some((o) => o.path === f.path && o.table === n.table && o.field === n.field)) {
          out.push(n.field ? { path: f.path, table: n.table, field: n.field } : { path: f.path, table: n.table });
        }
      }
    }
  }
  return out;
}
/* @src src/ui/field-editor.js */
// The field editor in the schema editor: name, type, label, required, unique, default, and the options of the type
// (SPEC §4). It works out the staged changes: a new field, or for an existing one a rename, a type change and the
// other settings. Text patterns are shown, and kept, but edited in the YAML for v1.

const SDB_EDITABLE_TYPES = ['text', 'number', 'float', 'boolean', 'choice', 'tags', 'multichoice', 'date', 'datetime', 'ref', 'link', 'image'];

/** Draw the editor for field (null: a new field) of table. onStage(ops) stages the changes; onCancel closes it. */
function sdbRenderFieldEditor(parent, field, db, table, onStage, onCancel) {
  const box = parent.createDiv({ cls: 'sdb-field-editor' });
  box.createEl('h4', { text: field ? `Change ${table.name}.${field.name}` : `New field in ${table.name}` });
  const isKey = !!field && field.name === table.primaryKey;
  const old = field || { name: '', type: 'text', label: undefined, required: false, unique: false, default: undefined, options: {} };
  const inputs = {};
  const row = (label, el) => {
    const r = box.createDiv({ cls: 'sdb-field' });
    r.createEl('label', { text: label });
    r.appendChild(el);
    return r;
  };
  const text = (key, value, label) => {
    const i = box.ownerDocument.createElement('input');
    i.addClass('sdb-input');
    i.setAttr('type', 'text');
    i.setAttr('data-key', key);
    i.value = value === undefined || value === null ? '' : String(value);
    inputs[key] = i;
    return row(label, i);
  };
  const check = (key, value, label) => {
    const r = box.createDiv({ cls: 'sdb-field sdb-field-inline' });
    const l = r.createEl('label');
    const i = l.createEl('input', { attr: { type: 'checkbox', 'data-key': key } });
    i.checked = value === true;
    l.createSpan({ text: label });
    inputs[key] = i;
  };
  const select = (key, values, value, label) => {
    const s = box.ownerDocument.createElement('select');
    s.addClass('dropdown');
    s.setAttr('data-key', key);
    for (const v of values) s.createEl('option', { text: v === '' ? '(none)' : v, attr: { value: v } });
    s.value = value === undefined || value === null ? '' : value;
    inputs[key] = s;
    return row(label, s);
  };
  text('name', old.name, 'Name');
  const types = isKey ? [old.type] : SDB_EDITABLE_TYPES;
  select('type', types, old.type, 'Type');
  if (isKey) inputs.type.disabled = true;
  text('label', old.label, 'Label (optional)');
  check('required', old.required, 'Required');
  check('unique', old.unique, 'Unique');
  text('default', Array.isArray(old.default) ? old.default.join(', ') : old.default, 'Default (optional)');
  const optionsBox = box.createDiv({ cls: 'sdb-type-options' });
  const drawOptions = () => {
    optionsBox.empty();
    for (const k of ['options', 'max_length', 'min', 'max', 'decimals', 'table', 'display']) delete inputs[k];
    const type = inputs.type.value;
    const o = type === old.type ? old.options || {} : {};
    const optText = (key, value, label) => {
      const r = optionsBox.createDiv({ cls: 'sdb-field' });
      r.createEl('label', { text: label });
      const i = r.createEl('input', { cls: 'sdb-input', attr: { type: 'text', 'data-key': key } });
      i.value = value === undefined || value === null ? '' : String(value);
      inputs[key] = i;
    };
    if (['choice', 'tags', 'multichoice'].includes(type)) optText('options', (o.options || []).join(', '), 'Options, separated by commas');
    if (type === 'text') optText('max_length', o.max_length, 'Maximum length (optional)');
    if (['number', 'float', 'date'].includes(type)) {
      optText('min', o.min, 'Minimum (optional)');
      optText('max', o.max, 'Maximum (optional)');
    }
    if (type === 'float') optText('decimals', o.decimals, 'Decimal places (optional)');
    if (type === 'text' && Array.isArray(o.patterns)) {
      optionsBox.createDiv({ cls: 'sdb-field-note', text: `Patterns: ${o.patterns.map((p) => (typeof p === 'string' ? p : p.pattern || '?')).join(', ')} (edit them in the file)` });
    }
    if (type === 'ref') {
      const r = optionsBox.createDiv({ cls: 'sdb-field' });
      r.createEl('label', { text: 'Refers to table' });
      const t = r.createEl('select', { cls: 'dropdown', attr: { 'data-key': 'table' } });
      for (const name of db.tables.keys()) t.createEl('option', { text: name, attr: { value: name } });
      t.value = o.table || [...db.tables.keys()][0] || '';
      inputs.table = t;
      const d = optionsBox.createDiv({ cls: 'sdb-field' });
      d.createEl('label', { text: 'Show this field instead of the key (optional)' });
      const sel = d.createEl('select', { cls: 'dropdown', attr: { 'data-key': 'display' } });
      const fillDisplay = () => {
        sel.empty();
        sel.createEl('option', { text: '(none)', attr: { value: '' } });
        const target = db.tables.get(t.value);
        for (const f of target ? target.fields : []) sel.createEl('option', { text: f.name, attr: { value: f.name } });
      };
      fillDisplay();
      sel.value = o.display || '';
      inputs.display = sel;
      t.addEventListener('change', fillDisplay);
    }
  };
  drawOptions();
  inputs.type.addEventListener('change', drawOptions);
  const errorEl = box.createDiv({ cls: 'sdb-form-error', attr: { role: 'alert' } });
  const bar = box.createDiv({ cls: 'modal-button-container' });
  bar.createEl('button', { text: 'Cancel' }).addEventListener('click', onCancel);
  bar.createEl('button', { cls: 'mod-cta', text: 'Stage change' }).addEventListener('click', () => {
    const name = inputs.name.value.trim();
    if (!SDB_NAME_RE.test(name)) return errorEl.setText(sdbSchemaBadName(name));
    const read = sdbReadFieldEditor(inputs, old);
    const ops = sdbFieldEditorOps(table.name, field, name, read);
    if (ops.length === 0) return onCancel();
    return onStage(ops);
  });
}

// The settings as typed: { type, label, required, unique, default, options }.
function sdbReadFieldEditor(inputs, old) {
  const type = inputs.type.value;
  const num = (s) => (s.trim() === '' ? undefined : /^[-+]?(\d+(\.\d*)?|\.\d+)$/.test(s.trim()) ? Number(s.trim()) : s.trim());
  const list = (s) => s.split(',').map((x) => x.trim()).filter((x) => x !== '');
  const options = type === old.type ? Object.assign({}, old.options || {}) : {};
  for (const k of ['options', 'max_length', 'min', 'max', 'decimals', 'table', 'display']) if (k in inputs) delete options[k];
  if (inputs.options) {
    const l = list(inputs.options.value);
    if (l.length) options.options = l;
  }
  for (const k of ['max_length', 'decimals']) if (inputs[k] && num(inputs[k].value) !== undefined) options[k] = num(inputs[k].value);
  for (const k of ['min', 'max']) {
    if (!inputs[k] || inputs[k].value.trim() === '') continue;
    options[k] = type === 'date' ? inputs[k].value.trim() : num(inputs[k].value);
  }
  if (inputs.table) options.table = inputs.table.value;
  if (inputs.display && inputs.display.value !== '') options.display = inputs.display.value;
  if (type === 'ref' && old.type === 'ref' && old.options && old.options.on_delete) options.on_delete = old.options.on_delete;
  const d = inputs.default.value.trim();
  let def;
  if (d !== '') {
    if (type === 'number' || type === 'float') def = num(d);
    else if (type === 'boolean') def = d.toLowerCase() === 'true' ? true : d.toLowerCase() === 'false' ? false : d;
    else if (type === 'tags' || type === 'multichoice') def = list(d);
    else def = d;
  }
  return { type, label: inputs.label.value.trim() || undefined, required: inputs.required.checked === true, unique: inputs.unique.checked === true, default: def, options };
}

// The ops for the editor's result: addField, or renameField / changeType / changeField for an existing field.
function sdbFieldEditorOps(tableName, field, name, read) {
  if (!field) return [{ op: 'addField', table: tableName, field: Object.assign({ name }, read) }];
  const ops = [];
  if (name !== field.name) ops.push({ op: 'renameField', table: tableName, field: field.name, to: name });
  const same = (a, b) => JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b);
  if (read.type !== field.type) ops.push({ op: 'changeType', table: tableName, field: name, type: read.type, options: read.options });
  const set = {};
  for (const k of ['label', 'required', 'unique', 'default']) if (!same(read[k], field[k])) set[k] = read[k];
  if (read.type === field.type && !same(read.options, field.options)) set.options = read.options;
  if (Object.keys(set).length) ops.push({ op: 'changeField', table: tableName, field: name, set });
  return ops;
}

/** The new-table editor: a name and the key (an id autoindex, or a text or number key field). */
function sdbRenderTableEditor(parent, db, onStage, onCancel) {
  const box = parent.createDiv({ cls: 'sdb-table-editor' });
  box.createEl('h4', { text: 'New table' });
  const field = (label) => {
    const r = box.createDiv({ cls: 'sdb-field' });
    r.createEl('label', { text: label });
    return r;
  };
  const name = field('Name').createEl('input', { cls: 'sdb-input', attr: { type: 'text', 'data-key': 'name' } });
  const keyType = field('Key').createEl('select', { cls: 'dropdown', attr: { 'data-key': 'key_type' } });
  for (const [value, text] of [['autoindex', 'A number given to each row (autoindex)'], ['text', 'A text key you type'], ['number', 'A number key you type']]) {
    keyType.createEl('option', { text, attr: { value } });
  }
  keyType.value = 'autoindex';
  const keyName = field('Key field name').createEl('input', { cls: 'sdb-input', attr: { type: 'text', 'data-key': 'key_name' } });
  keyName.value = 'id';
  const errorEl = box.createDiv({ cls: 'sdb-form-error', attr: { role: 'alert' } });
  const bar = box.createDiv({ cls: 'modal-button-container' });
  bar.createEl('button', { text: 'Cancel' }).addEventListener('click', onCancel);
  bar.createEl('button', { cls: 'mod-cta', text: 'Stage change' }).addEventListener('click', () => {
    const table = name.value.trim();
    const key = keyName.value.trim();
    for (const n of [table, key]) if (!SDB_NAME_RE.test(n)) return errorEl.setText(sdbSchemaBadName(n));
    if (db.tables.has(table)) return errorEl.setText(`There is already a table called ${table}`);
    return onStage([{ op: 'addTable', table, key: { name: key, type: keyType.value } }]);
  });
}
/* @src src/ui/schema-editor.js */
// The schema editor (SPEC §9, DESIGN §9.3): one database's tables as tabs, each table's fields, and changes staged as
// a list of operations. After every change the impact report says what it affects, and Apply saves them all in one
// save. A modal, like the other editing windows, full-screen on phones.

class SdbSchemaModal extends Modal {
  constructor(plugin, dbName, tableName) {
    super(plugin.app);
    this.plugin = plugin;
    this.dbName = dbName;
    this.current = tableName || null;
    this.ops = [];
    this.updateQueries = true;
    this.mode = null; // null: the table; 'field': the field editor; 'table': the new-table editor; 'renameTable'
    this.editing = null;
    this.scanItems = [];
    this.saving = Promise.resolve();
    this.scanning = Promise.resolve();
    this.ready = Promise.resolve();
  }

  onOpen() {
    this.modalEl.addClass('sdb-modal');
    this.ready = this.load();
  }

  async load() {
    const got = await this.plugin.registry.get(this.dbName);
    if (!got.ok) return this.message(got.message);
    this.file = got.path.split('/').pop();
    this.titleEl.setText(`Schema of ${this.file}`);
    if (got.db.status === 'readonly') {
      return this.message(`${this.file} has problems, so its schema can't be changed here; fix them in the file first (see Validate database)`);
    }
    this.db = got.db;
    if (!this.current || !this.db.tables.has(this.current)) this.current = this.db.tables.size ? [...this.db.tables.keys()][0] : null;
    if (!this.current) this.mode = 'table';
    this.analyse();
    this.draw();
    return undefined;
  }

  message(text) {
    this.contentEl.empty();
    this.contentEl.createEl('p', { text });
    this.contentEl.createDiv({ cls: 'modal-button-container' }).createEl('button', { text: 'Close' }).addEventListener('click', () => this.close());
  }

  analyse() {
    this.report = sdbAnalyseSchemaOps(this.db, this.ops, { now: new Date(), updateQueries: this.updateQueries });
    this.draft = this.report.db || this.db;
    if (this.current && !this.draft.tables.has(this.current)) this.current = this.draft.tables.size ? [...this.draft.tables.keys()][0] : null;
  }

  stage(ops) {
    for (const op of ops) {
      this.ops.push(op);
      if (op.op === 'renameTable' && op.table === this.current) this.current = op.to;
      if (op.op === 'addTable') this.current = op.table;
    }
    this.mode = null;
    this.editing = null;
    this.analyse();
    this.draw();
    this.scan();
  }

  unstage(i) {
    this.ops.splice(i, 1);
    this.analyse();
    this.draw();
    this.scan();
  }

  // Notes whose sdb blocks use a removed or renamed table or field (never rewritten; listed).
  scan() {
    const names = [];
    for (const op of this.ops) {
      if (op.op === 'removeTable' || op.op === 'renameTable') names.push({ table: op.table });
      if (op.op === 'removeField' || op.op === 'renameField') names.push({ table: op.table, field: op.field });
    }
    if (!names.length) {
      this.scanItems = [];
      this.scanning = Promise.resolve();
      return this.scanning;
    }
    this.scanning = sdbFindBlocksUsing(this.app, this.dbName, this.db, names).then((hits) => {
      this.scanItems = hits.map((h) => ({
        level: 'warn', message: `${h.path} has an sdb block that uses ${h.field ? `${h.table}.${h.field}` : h.table}, which won't work after this change`,
      }));
      this.draw();
    });
    return this.scanning;
  }

  draw() {
    const el = this.contentEl;
    el.empty();
    const root = el.createDiv({ cls: 'sdb-schema' });
    this.errorEl = root.createDiv({ cls: 'sdb-form-error', attr: { role: 'alert' } });
    const tabs = root.createDiv({ cls: 'sdb-schema-tabs' });
    for (const name of this.draft.tables.keys()) {
      const tab = tabs.createEl('button', { cls: 'sdb-schema-tab', text: name });
      if (name === this.current && this.mode !== 'table') tab.addClass('is-active');
      tab.addEventListener('click', () => {
        this.current = name;
        this.mode = null;
        this.draw();
      });
    }
    tabs.createEl('button', { cls: 'sdb-schema-new-table', text: 'New table' }).addEventListener('click', () => {
      this.mode = 'table';
      this.draw();
    });
    if (this.mode === 'table') {
      sdbRenderTableEditor(root, this.draft, (ops) => this.stage(ops), () => this.cancelMode());
    } else if (this.mode === 'field' && this.current) {
      const t = this.draft.tables.get(this.current);
      sdbRenderFieldEditor(root, this.editing, this.draft, t, (ops) => this.stage(ops), () => this.cancelMode());
    } else if (this.current) {
      this.drawTable(root, this.draft.tables.get(this.current));
    }
    this.drawStaged(root);
    this.drawButtons(root);
  }

  cancelMode() {
    this.mode = this.current ? null : 'table';
    this.editing = null;
    this.draw();
  }

  drawTable(root, t) {
    const head = root.createDiv({ cls: 'sdb-schema-head' });
    head.createDiv({ cls: 'sdb-field-meter', text: `${t.fields.length} of ${SDB_MAX_FIELDS} fields` });
    this.drawTableActions(head, t);
    const list = root.createDiv({ cls: 'sdb-schema-fields' });
    const names = t.fields.map((f) => f.name);
    t.fields.forEach((f, i) => {
      const isKey = f.name === t.primaryKey;
      const row = list.createDiv({ cls: 'sdb-schema-field', attr: { 'data-field': f.name } });
      row.createSpan({ cls: 'sdb-schema-name', text: f.label ? `${f.name} (${f.label})` : f.name });
      row.createSpan({ cls: 'sdb-schema-type', text: isKey ? `${f.type} · key` : f.type });
      const actions = row.createDiv({ cls: 'sdb-schema-actions' });
      actions.createEl('button', { text: 'Edit' }).addEventListener('click', () => {
        this.editing = f;
        this.mode = 'field';
        this.draw();
      });
      const move = (to) => {
        const order = names.slice();
        [order[i], order[to]] = [order[to], order[i]];
        this.stage([{ op: 'reorder', table: t.name, order }]);
      };
      const up = actions.createEl('button', { text: '↑', attr: { 'aria-label': 'Move up' } });
      up.disabled = i === 0;
      up.addEventListener('click', () => i > 0 && move(i - 1));
      const down = actions.createEl('button', { text: '↓', attr: { 'aria-label': 'Move down' } });
      down.disabled = i === names.length - 1;
      down.addEventListener('click', () => i < names.length - 1 && move(i + 1));
      if (!isKey) {
        actions.createEl('button', { cls: 'mod-warning', text: 'Remove' })
          .addEventListener('click', () => this.stage([{ op: 'removeField', table: t.name, field: f.name }]));
      }
    });
    const add = root.createEl('button', { cls: 'sdb-schema-add-field', text: 'Add field' });
    add.disabled = t.fields.length >= SDB_MAX_FIELDS;
    add.addEventListener('click', () => {
      this.editing = null;
      this.mode = 'field';
      this.draw();
    });
  }

  // Rename and remove the current table (the rename asks for the new name in place).
  drawTableActions(head, t) {
    if (this.mode === 'renameTable') {
      const box = head.createEl('input', { cls: 'sdb-input sdb-rename-table', attr: { type: 'text' } });
      box.value = t.name;
      head.createEl('button', { cls: 'mod-cta', text: 'Stage rename' }).addEventListener('click', () => {
        const to = box.value.trim();
        if (!SDB_NAME_RE.test(to)) return this.errorEl.setText(sdbSchemaBadName(to));
        return this.stage([{ op: 'renameTable', table: t.name, to }]);
      });
      head.createEl('button', { text: 'Cancel' }).addEventListener('click', () => this.cancelMode());
      return;
    }
    head.createEl('button', { text: 'Rename table' }).addEventListener('click', () => {
      this.mode = 'renameTable';
      this.draw();
    });
    head.createEl('button', { cls: 'mod-warning', text: 'Remove table' })
      .addEventListener('click', () => this.stage([{ op: 'removeTable', table: t.name }]));
  }

  drawStaged(root) {
    const staged = root.createDiv({ cls: 'sdb-staged' });
    staged.createEl('h4', { text: 'Changes' });
    if (!this.ops.length) staged.createDiv({ cls: 'sdb-muted', text: 'No changes yet' });
    this.ops.forEach((op, i) => {
      const line = staged.createDiv({ cls: 'sdb-staged-op' });
      line.createSpan({ text: sdbDescribeOp(op) });
      line.createEl('button', { cls: 'sdb-unstage', text: '×', attr: { 'aria-label': 'Undo this change' } })
        .addEventListener('click', () => this.unstage(i));
    });
    if (this.ops.some((op) => op.op === 'renameField' || op.op === 'renameTable')) {
      const label = staged.createEl('label', { cls: 'sdb-update-queries' });
      const box = label.createEl('input', { attr: { type: 'checkbox' } });
      box.checked = this.updateQueries;
      label.createSpan({ text: 'Also update saved queries and views' });
      box.addEventListener('change', () => {
        this.updateQueries = box.checked === true;
        this.analyse();
        this.draw();
      });
    }
    const impact = root.createDiv({ cls: 'sdb-impact' });
    for (const item of this.report.items.concat(this.scanItems)) {
      impact.createDiv({ cls: `sdb-impact-item sdb-impact-${item.level}`, text: item.message });
    }
  }

  drawButtons(root) {
    const bar = root.createDiv({ cls: 'modal-button-container' });
    bar.createEl('button', { text: 'Cancel' }).addEventListener('click', () => this.close());
    const apply = bar.createEl('button', { cls: 'mod-cta', text: 'Apply' });
    apply.disabled = this.ops.length === 0 || !this.report.ok;
    apply.addEventListener('click', () => {
      if (apply.disabled) return;
      apply.disabled = true;
      const ops = this.ops.slice();
      const ctx = { now: new Date(), updateQueries: this.updateQueries };
      this.saving = sdbSaveOrAsk(this.plugin, this.dbName, (d) => {
        sdbApplySchemaOps(d, ops, ctx);
      }).then((res) => {
        if (res.ok) {
          new Notice('Schema saved');
          this.close();
        } else {
          this.errorEl.setText(res.message);
          apply.disabled = false;
        }
      });
    });
  }
}
/* @src src/ui/picker.js */
// The pick list (DESIGN §11): one modal for choosing a database, a table or a saved query. Typing filters; Enter runs
// the main action on the highlighted row, Shift+Enter opens its tab and Mod+Enter edits the schema, when those are given.
// Rows also carry small Open and Edit schema buttons, for phones, which have no Shift key. A plain Modal, not
// SuggestModal, because the extra keys need the highlighted item, which SuggestModal doesn't expose.

class SdbPickModal extends Modal {
  /**
   * opts: { title, placeholder, items: [{ label, detail?, warning?, value }],
   *         actions: { primary, open?, schema? }, empty, primaryHint? }
   */
  constructor(app, opts) {
    super(app);
    this.opts = opts;
    this.actions = opts.actions || {};
    this.shown = opts.items.slice();
    this.selected = 0;
  }

  onOpen() {
    this.modalEl.addClass('sdb-modal', 'sdb-pick');
    if (this.opts.title) this.titleEl.setText(this.opts.title);
    const el = this.contentEl;
    el.empty();
    this.input = el.createEl('input', { cls: 'sdb-pick-input', type: 'text', attr: { placeholder: this.opts.placeholder || '' } });
    this.listEl = el.createDiv({ cls: 'sdb-pick-list', attr: { id: sdbNextId('sdb-pick-list'), role: 'listbox', 'aria-label': this.opts.title || this.opts.placeholder || 'Choices' } });
    this.input.setAttr('role', 'combobox');
    this.input.setAttr('aria-controls', this.listEl.getAttr('id'));
    this.input.setAttr('aria-autocomplete', 'list');
    el.createDiv({ cls: 'sdb-pick-help', text: this.helpText() });
    this.input.addEventListener('input', () => this.filter());
    this.input.addEventListener('keydown', (e) => this.onKey(e));
    this.filter();
    this.input.focus();
  }

  helpText() {
    const parts = [`↵ ${this.opts.primaryHint || 'choose'}`];
    if (this.actions.open) parts.push('shift ↵ open');
    if (this.actions.schema) parts.push('ctrl/cmd ↵ edit schema');
    return parts.join(' · ');
  }

  filter() {
    const q = String(this.input.value || '').toLowerCase();
    const hit = (s) => typeof s === 'string' && s.toLowerCase().includes(q);
    this.shown = this.opts.items.filter((it) => q === '' || hit(it.label) || hit(it.detail));
    this.selected = 0;
    this.renderList();
  }

  renderList() {
    const list = this.listEl;
    list.empty();
    this.rows = [];
    if (this.opts.items.length === 0) {
      list.createDiv({ cls: 'sdb-pick-empty', text: this.opts.empty || 'Nothing to choose' });
      return;
    }
    this.shown.forEach((it, i) => {
      const row = list.createDiv({ cls: 'sdb-pick-row', attr: { id: sdbNextId('sdb-pick-row'), role: 'option', 'aria-selected': 'false' } });
      const text = row.createDiv({ cls: 'sdb-pick-text' });
      text.createDiv({ cls: 'sdb-pick-label', text: it.label });
      if (it.detail) text.createDiv({ cls: 'sdb-pick-detail', text: it.detail });
      if (it.warning) text.createDiv({ cls: 'sdb-pick-warning', text: it.warning });
      row.addEventListener('click', () => this.run('primary', it));
      for (const [name, label] of [['open', 'Open database'], ['schema', 'Edit schema']]) {
        if (!this.actions[name]) continue;
        const b = row.createEl('button', { cls: `sdb-pick-${name}`, text: name === 'open' ? 'Open' : 'Schema', attr: { 'aria-label': label } });
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          this.run(name, it);
        });
      }
      this.rows.push(row);
    });
    this.markSelected();
  }

  // The highlighted row, for sight (is-selected) and for screen readers (aria-selected, aria-activedescendant).
  markSelected() {
    this.rows.forEach((r, j) => {
      r.toggleClass('is-selected', j === this.selected);
      r.setAttr('aria-selected', j === this.selected ? 'true' : 'false');
    });
    const row = this.rows[this.selected];
    this.input.setAttr('aria-activedescendant', row ? row.getAttr('id') : null);
  }

  highlight(i) {
    if (this.shown.length === 0) return;
    this.selected = (i + this.shown.length) % this.shown.length;
    this.markSelected();
    const row = this.rows[this.selected];
    if (row && row.scrollIntoView) row.scrollIntoView({ block: 'nearest' });
  }

  onKey(e) {
    if (sdbComposing(e)) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      this.highlight(this.selected + (e.key === 'ArrowDown' ? 1 : -1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const it = this.shown[this.selected];
      if (!it) return;
      const name = e.shiftKey ? 'open' : e.ctrlKey || e.metaKey ? 'schema' : 'primary';
      this.run(name, it);
    }
  }

  run(name, it) {
    const fn = this.actions[name];
    if (!fn) return;
    this.close();
    fn(it.value);
  }
}
/* @src src/ui/column-menu.js */
// Changing columns from their headings (SPEC §14.4, DESIGN §9.5): the heading's menu, and the dialog for what a column
// holds, which also adds one. The schema operations do the work; what they would do is said here in the grid's words.

const SDB_COLUMN_CHANGED = 'The database changed while this was open; check again';

function sdbPlural(n, one, many) {
  return `${n} ${n === 1 ? one : many}`;
}

/** Open the menu under a column's heading. opts: { dbName, tableName, field, grid }. */
function sdbOpenColumnMenu(plugin, e, { dbName, tableName, field, grid }) {
  const { model } = grid;
  const info = model.info.get(field);
  if (!info) return null;
  const canEdit = model.db.status === 'ok';
  const isKey = model.table.primaryKey === field;
  const menu = new Menu();
  const add = (title, icon, run, warning = false) => menu.addItem((i) => i.setTitle(title).setIcon(icon).setWarning(warning).onClick(run));
  // What is being typed is saved first, so a change never works on values about to change.
  const after = (run) => async () => {
    await grid.flush();
    run();
  };
  const at = { dbName, tableName, field };
  if (canEdit) add('Rename', 'pencil', after(() => sdbRenameColumn(plugin, at)));
  if (canEdit && !isKey) add('What it holds', 'list-checks', after(() => new SdbColumnModal(plugin, at).open()));
  add('Sort A to Z', 'arrow-down-a-z', () => grid.setSort(field, false));
  add('Sort Z to A', 'arrow-up-a-z', () => grid.setSort(field, true));
  if (model.sort) add('Clear sort', 'x', () => grid.clearSort());
  if (canEdit && !isKey) add('Delete column', 'trash', after(() => sdbDeleteColumn(plugin, at)), true);
  menu.showAtMouseEvent(e);
  return menu;
}

/** The database, table and field named, as they are now; null after a notice when any has gone. */
async function sdbColumnNow(plugin, { dbName, tableName, field }) {
  const db = await sdbGetOrNotice(plugin, dbName, { readable: true });
  const table = db ? db.tables.get(tableName) : null;
  const f = table ? table.fields.find((x) => x.name === field) : null;
  if (db && !f) new Notice('That column no longer exists');
  return f ? { db, table, field: f } : null;
}

/** Rename: changes the label only, so its name in the file, and every note that uses it, stay as they are. */
async function sdbRenameColumn(plugin, at) {
  const now = await sdbColumnNow(plugin, at);
  if (!now) return;
  new SdbNameModal(plugin.app, {
    title: 'Rename column',
    value: sdbColumnLabel(now.field),
    action: 'Rename',
    onSubmit: async (text) => {
      const label = text.trim();
      const res = await sdbSaveOrAsk(plugin, at.dbName, (d) => {
        const t = sdbOpTable(d, at.tableName);
        const problem = sdbLabelProblem(t, label, { name: at.field });
        if (problem) throw new Error(problem);
        sdbApplySchemaOps(d, [{ op: 'changeField', table: t.name, field: at.field, set: { label } }]);
      });
      return res.ok ? null : sdbPlainReason(res);
    },
  }).open();
}

/** Delete column: says what goes with it, then asks. */
async function sdbDeleteColumn(plugin, at, note) {
  const now = await sdbColumnNow(plugin, at);
  if (!now) return;
  const { db, table, field } = now;
  const label = sdbColumnLabel(field);
  const filled = (t) => t.rows.filter((r) => !sdbIsEmpty(r.values[field.name])).length;
  const n = filled(table);
  const lines = [n ? `${sdbPlural(n, 'row has', 'rows have')} something in it, and it will be gone for good.` : 'It is empty.'];
  if (note) lines.unshift(note);
  const queries = [...db.queries.values()].filter((q) => typeof q.sql === 'string'
    && (sdbQueryRefs(db, q.sql) || []).some((r) => r.kind === 'field' && r.table === table.name && r.field === field.name)).map((q) => q.name);
  if (queries.length) lines.push(`${queries.length === 1 ? 'A saved query uses it and' : 'Saved queries use it and'} will stop working: ${queries.join(', ')}.`);
  for (const ref of sdbOpRefsTo(db, table.name)) {
    if (ref.field.options.display === field.name) lines.push(`${sdbTableLabel(ref.table)} shows it in ${sdbColumnLabel(ref.field)}, which will show row numbers instead.`);
  }
  const notes = [...new Set((await sdbFindBlocksUsing(plugin.app, at.dbName, db, [{ table: table.name, field: field.name }])).map((x) => x.path.replace(/\.md$/, '')))];
  if (notes.length) lines.push(`${notes.length === 1 ? 'A note uses it and' : 'Notes use it and'} will show an error until you change ${notes.length === 1 ? 'it' : 'them'}: ${notes.join(', ')}.`);
  new SdbConfirmModal(plugin.app, `Delete ${label}?`, lines, 'Delete', async () => {
    let changed = false;
    const res = await sdbSaveOrAsk(plugin, at.dbName, (d) => {
      const t = sdbOpTable(d, at.tableName);
      changed = filled(t) !== n;
      if (changed) throw new Error(SDB_COLUMN_CHANGED);
      sdbApplySchemaOps(d, [{ op: 'removeField', table: t.name, field: field.name }]);
    });
    if (res.ok) return;
    if (changed) sdbDeleteColumn(plugin, at, `${SDB_COLUMN_CHANGED}.`);
    else new Notice(`${label} wasn't deleted: ${sdbPlainReason(res)}`);
  }).open();
}

/** Why a save failed, without the words that say it did. */
function sdbPlainReason(res) {
  return String(res.message).replace(/^The change wasn't saved: /, '');
}

/**
 * What ops would do to a column: { ok, misfits (values that won't fit it), broken (saved queries that stop working) },
 * or { ok: false, message }.
 */
function sdbColumnImpact(db, tableName, fieldName, ops) {
  const r = sdbAnalyseSchemaOps(db, ops);
  if (!r.ok) return { ok: false, message: r.items[0].message };
  const table = r.db.tables.get(tableName);
  const f = table.fields.find((x) => x.name === fieldName);
  const type = sdbFieldTypes[f.type];
  const misfits = table.rows.filter((row) => !sdbIsEmpty(row.values[fieldName]) && !type.check(row.values[fieldName], f, r.db).ok).length;
  const broken = [...db.queries.values()].filter((q) => typeof q.sql === 'string' && !sdbCheckQuery(db, q.sql) && sdbCheckQuery(r.db, q.sql)).map((q) => q.name);
  return { ok: true, misfits, broken };
}

/** What a column holds; with field null, a new column. opts: { dbName, tableName (null: make the table too), field, onDone(name)? }. */
class SdbColumnModal extends Modal {
  constructor(plugin, opts) {
    super(plugin.app);
    this.plugin = plugin;
    this.opts = opts;
    this.adding = opts.field === null;
    this.shownImpact = null;
    this.ready = Promise.resolve();
  }

  onOpen() {
    this.modalEl.addClass('sdb-modal');
    this.contentEl.addClass('sdb-form');
    this.ready = this.load();
  }

  onClose() {
    this.contentEl.empty();
  }

  async load() {
    const { dbName, tableName, field } = this.opts;
    const db = await sdbGetOrNotice(this.plugin, dbName, { readable: true });
    const table = db && tableName !== null ? db.tables.get(tableName) : null;
    const f = table && !this.adding ? table.fields.find((x) => x.name === field) : null;
    if (!db || (tableName !== null && !table) || (!this.adding && !f)) {
      if (db) new Notice('That column no longer exists');
      this.close();
      return;
    }
    this.table = table;
    this.field = f;
    this.titleEl.setText(this.adding ? 'Add a column' : `What ${sdbColumnLabel(f)} holds`);
    if (f && !SDB_SIMPLE_TYPES.some((t) => t.id === sdbSimpleType(f))) this.drawFixed(f);
    else this.build();
  }

  // A type the simple path doesn't offer: named, and changed elsewhere.
  drawFixed(f) {
    const el = this.contentEl;
    const more = sdbAdvanced(this.plugin) ? 'Change it in Edit schema, in the ⋯ menu.' : 'To change it, turn on Show advanced features in the settings, then use Edit schema.';
    el.createEl('p', { text: `${sdbTypeLabel(f)}. ${more}` });
    el.createDiv({ cls: 'modal-button-container' }).createEl('button', { text: 'Close' }).addEventListener('click', () => this.close());
  }

  line(label, make) {
    const box = this.contentEl.createDiv({ cls: 'sdb-field' });
    const id = sdbNextId('sdb-column');
    box.createEl('label', { text: label, attr: { for: id } });
    const input = make(box.createDiv({ cls: 'sdb-field-main' }));
    input.setAttr('id', id);
    return { box, input };
  }

  build() {
    const f = this.field;
    if (this.adding) {
      this.name = this.line('Name', (el) => el.createEl('input', { cls: 'sdb-input', type: 'text' })).input;
      this.name.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' || sdbComposing(e)) return;
        e.preventDefault();
        this.submit();
      });
    }
    this.type = this.line('What it holds', (el) => el.createEl('select', { cls: 'sdb-select dropdown' })).input;
    for (const t of SDB_SIMPLE_TYPES) this.type.createEl('option', { text: t.label, attr: { value: t.id } });
    this.type.value = f ? sdbSimpleType(f) : 'text';
    const tick = (label, on) => {
      const { box, input } = this.line(label, (el) => el.createEl('input', { cls: 'sdb-check', type: 'checkbox' }));
      input.checked = on;
      input.addEventListener('change', () => this.look());
      return { box, input };
    };
    this.multiline = tick('Several lines', !!f && (f.options || {}).multiline === true);
    this.decimals = tick('Decimal places', !!f && f.type === 'float');
    this.choices = this.line('Choices, one on each line', (el) => el.createEl('textarea', { cls: 'sdb-input sdb-multiline', attr: { rows: 5 } }));
    this.choices.input.value = (f ? (f.type === 'choice' ? f.options.options || [] : sdbDistinctValues(this.table, f)) : []).join('\n');
    this.type.addEventListener('change', () => this.look());
    this.choices.input.addEventListener('change', () => this.look());
    this.impactEl = this.contentEl.createDiv({ cls: 'sdb-column-impact' });
    this.errorEl = this.contentEl.createDiv({ cls: 'sdb-form-error', attr: { role: 'alert' } });
    const bar = this.contentEl.createDiv({ cls: 'modal-button-container' });
    bar.createEl('button', { text: 'Cancel' }).addEventListener('click', () => this.close());
    this.go = bar.createEl('button', { cls: 'mod-cta', text: this.adding ? 'Add' : 'Change' });
    this.go.addEventListener('click', () => this.submit());
    this.looking = this.look();
    (this.name || this.type).focus();
  }

  // What is chosen, for sdbSimpleTypeOps.
  choice() {
    const choices = [...new Set(this.choices.input.value.split('\n').map((s) => s.trim()).filter((s) => s !== ''))];
    return { type: this.type.value, multiline: this.multiline.input.checked, decimals: this.decimals.input.checked, choices };
  }

  // The operations for the choice on db. For a new column its name is worked out on db, so a name taken meanwhile isn't used twice.
  ops(db) {
    const choice = this.choice();
    if (!this.adding) {
      const t = sdbOpTable(db, this.opts.tableName);
      return { table: t.name, name: this.field.name, ops: sdbSimpleTypeOps(t, sdbOpField(t, this.field.name), choice) };
    }
    const label = this.name.value.trim();
    const ops = [];
    let table = this.opts.tableName;
    if (table === null) {
      table = sdbColumnName(this.opts.dbName, [...db.tables.keys()], 'table');
      ops.push({ op: 'addTable', table });
    }
    const t = db.tables.get(table) || { fields: [] };
    const problem = sdbLabelProblem(t, label, null);
    if (problem) throw new Error(problem);
    if (t.fields.length >= SDB_MAX_FIELDS) throw new Error(`A database can have ${SDB_MAX_FIELDS} columns, counting one hidden id`);
    const name = sdbColumnName(label, t.fields.length ? t.fields.map((x) => x.name) : ['id']);
    const field = { name, label, type: 'text', options: {} };
    const made = sdbSimpleTypeOps({ name: table, rows: [] }, field, choice)[0];
    if (made) Object.assign(field, { type: made.type || field.type, options: made.options || made.set.options });
    ops.push({ op: 'addField', table, field });
    return { table, name, ops };
  }

  // Show the options for the type chosen, and what changing to it would do.
  async look() {
    const { type, choices } = this.choice();
    const hide = (x, on) => x.box.toggleClass('sdb-hidden', on);
    hide(this.multiline, type !== 'text');
    hide(this.decimals, type !== 'number');
    hide(this.choices, type !== 'choice');
    this.errorEl.setText('');
    if (this.adding || (type === 'choice' && choices.length === 0)) {
      this.impactEl.setText('');
      return;
    }
    const got = await this.plugin.registry.get(this.opts.dbName);
    if (!got.ok) return;
    try {
      this.show(this.impact(got.db));
    } catch (e) {
      this.errorEl.setText(e.message);
    }
  }

  impact(db) {
    const { table, name, ops } = this.ops(db);
    return ops.length ? sdbColumnImpact(db, table, name, ops) : { ok: true, misfits: 0, broken: [] };
  }

  show(impact) {
    this.shownImpact = JSON.stringify(impact);
    const lines = [];
    if (!impact.ok) lines.push(impact.message);
    else {
      if (impact.misfits) {
        const what = this.type.value === 'choice' ? sdbPlural(impact.misfits, "value isn't one of the choices", "values aren't among the choices")
          : sdbPlural(impact.misfits, `value doesn't fit ${sdbTypeLabel({ type: this.type.value })}`, `values don't fit ${sdbTypeLabel({ type: this.type.value })}`);
        lines.push(`${what} and will be kept as ${impact.misfits === 1 ? 'it is' : 'they are'}, marked as wrong.`);
      }
      if (impact.broken.length) lines.push(`${impact.broken.length === 1 ? 'A saved query' : 'Saved queries'} will stop working: ${impact.broken.join(', ')}.`);
    }
    this.impactEl.empty();
    for (const text of lines) this.impactEl.createEl('p', { text });
    this.go.disabled = !impact.ok;
  }

  submit() {
    if (this.go.disabled) return this.saving;
    this.go.disabled = true;
    this.saving = this.save().catch((e) => this.errorEl.setText(e && e.message ? e.message : String(e))).finally(() => {
      this.go.disabled = false;
    });
    return this.saving;
  }

  async save() {
    this.errorEl.setText('');
    const { type, choices } = this.choice();
    if (type === 'choice' && choices.length === 0) {
      this.errorEl.setText('Give at least one choice');
      return;
    }
    let made = null;
    let seen = null;
    const res = await sdbSaveOrAsk(this.plugin, this.opts.dbName, (d) => {
      made = this.ops(d);
      if (!this.adding) {
        // What was shown has to be what happens: the values, or the choices typed, may have changed since.
        seen = this.impact(d);
        if (JSON.stringify(seen) !== this.shownImpact) throw new Error(SDB_COLUMN_CHANGED);
        seen = null;
      }
      sdbApplySchemaOps(d, made.ops);
    });
    if (res.ok) {
      this.close();
      if (this.opts.onDone) await this.opts.onDone(made.name);
      return;
    }
    if (seen) this.show(seen);
    this.errorEl.setText(seen ? 'Check what this does, then choose Change again' : sdbPlainReason(res));
  }
}

/** Ask for a name. opts: { title, value, action, onSubmit(text) → a message to show, or null to close }. */
class SdbNameModal extends Modal {
  constructor(app, opts) {
    super(app);
    this.opts = opts;
  }

  onOpen() {
    this.modalEl.addClass('sdb-modal');
    this.contentEl.addClass('sdb-form');
    this.titleEl.setText(this.opts.title);
    const field = this.contentEl.createDiv({ cls: 'sdb-field' });
    const id = sdbNextId('sdb-name');
    field.createEl('label', { text: 'Name', attr: { for: id } });
    const main = field.createDiv({ cls: 'sdb-field-main' });
    const input = main.createEl('input', { cls: 'sdb-input', type: 'text', attr: { id } });
    input.value = this.opts.value;
    const error = main.createDiv({ cls: 'sdb-field-error', attr: { role: 'alert' } });
    const bar = this.contentEl.createDiv({ cls: 'modal-button-container' });
    bar.createEl('button', { text: 'Cancel' }).addEventListener('click', () => this.close());
    const go = bar.createEl('button', { cls: 'mod-cta', text: this.opts.action });
    const submit = async () => {
      if (go.disabled) return;
      go.disabled = true;
      const message = await this.opts.onSubmit(input.value);
      go.disabled = false;
      if (message) error.setText(message);
      else this.close();
    };
    go.addEventListener('click', submit);
    input.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || sdbComposing(e)) return;
      e.preventDefault();
      submit();
    });
    input.focus();
    input.select();
  }

  onClose() {
    this.contentEl.empty();
  }
}
/* @src src/ui/insert-note.js */
// Insert into note (SPEC §14.5): choose a database, how to show it, which rows and in what order, see the result, and
// put an sdb block in a note: the one being edited, else the one last edited, else the clipboard.

const SDB_PREVIEW_ROWS = 5;

/** Remember the last note worked in, so a database's own tab can insert into it. */
function sdbFollowNotes(plugin) {
  const { workspace } = plugin.app;
  const see = (view) => {
    if (view instanceof MarkdownView) plugin.lastNote = view;
  };
  see(workspace.getActiveViewOfType(MarkdownView));
  plugin.registerEvent(workspace.on('active-leaf-change', (leaf) => see(leaf && leaf.view)));
}

/** The note last worked in, if it is still open for editing; else null. */
function sdbLastNote(plugin) {
  const view = plugin.lastNote;
  if (!view || !view.file || !plugin.app.workspace.getLeavesOfType('markdown').some((l) => l.view === view)) return null;
  return view.getMode() === 'source' ? view : null; // in reading view nobody can see where the cursor is
}

/**
 * Insert a block into a note nobody is looking at: after the line the cursor is on, replacing nothing that is selected,
 * and never inside the note's properties or another block.
 */
function sdbInsertAfterLine(editor, text) {
  const count = editor.lineCount();
  let { line } = editor.getCursor('to');
  let fence = null;
  for (let i = 0; i < count; i++) {
    const s = editor.getLine(i);
    if (i === 0 && /^---\s*$/.test(s)) fence = '---';
    else if (fence === '---') {
      if (/^(---|\.\.\.)\s*$/.test(s)) fence = null;
    } else {
      const m = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(s);
      if (m && !fence) fence = m[1];
      else if (m && m[1][0] === fence[0] && m[1].length >= fence.length && m[2].trim() === '') fence = null;
    }
    if (i < line) continue;
    if (fence === null) {
      line = i;
      break;
    }
    line = i;
  }
  const at = editor.getLine(line);
  const put = at === '' ? text : `\n${line === count - 1 ? text : text.replace(/\n$/, '')}`;
  editor.replaceRange(put, { line, ch: at.length });
  editor.setCursor({ line: Math.min(line + put.split('\n').length - 1, editor.lineCount() - 1), ch: 0 });
}

/** Put a block in the editor given, else the last note, else on the clipboard. False when it could go nowhere. */
async function sdbPlaceBlock(plugin, editor, text) {
  if (editor) {
    sdbInsertQueryBlock(editor, text);
    return true;
  }
  const note = sdbLastNote(plugin);
  if (note) {
    sdbInsertAfterLine(note.editor, text);
    new Notice(`Inserted into ${note.file.basename}`);
    return true;
  }
  try {
    await navigator.clipboard.writeText(text);
  } catch (e) {
    return false;
  }
  new Notice('Copied. Paste it into a note');
  return true;
}

/** opts: { dbName, tableName } when they are known, view ('table', 'list' or 'cards'), editor (from the command). */
class SdbInsertModal extends Modal {
  constructor(plugin, opts = {}) {
    super(plugin.app);
    this.plugin = plugin;
    this.opts = opts;
    this.ready = Promise.resolve();
  }

  onOpen() {
    this.modalEl.addClass('sdb-modal');
    this.contentEl.addClass('sdb-form');
    this.titleEl.setText('Insert into note');
    const names = [...this.plugin.registry.names.keys()].sort();
    if (!this.opts.dbName && names.length === 0) {
      this.contentEl.createEl('p', { text: 'There are no databases yet. Use New database to make one.' });
      return;
    }
    if (!this.opts.dbName) {
      this.database = this.select(this.contentEl, 'Database', names.map((n) => [n, n]));
      this.database.addEventListener('change', () => this.chooseDatabase(this.database.value));
    }
    this.rest = this.contentEl.createDiv();
    this.ready = this.chooseDatabase(this.opts.dbName || names[0]);
  }

  onClose() {
    this.closed = true;
    this.dropValue();
    this.contentEl.empty();
  }

  line(parent, label, id = null) {
    const box = parent.createDiv({ cls: 'sdb-field' });
    box.createEl('label', { text: label, attr: id ? { for: id } : {} });
    return box.createDiv({ cls: 'sdb-field-main' });
  }

  select(parent, label, options) {
    const id = sdbNextId('sdb-insert');
    const s = this.line(parent, label, id).createEl('select', { cls: 'sdb-select dropdown', attr: { id } });
    this.fill(s, options);
    return s;
  }

  fill(select, options) {
    select.empty();
    for (const [value, text] of options) select.createEl('option', { text, attr: { value } });
    select.value = options.length ? options[0][0] : '';
  }

  async chooseDatabase(name) {
    this.asked = name;
    const got = await this.plugin.registry.get(name);
    if (this.closed || this.asked !== name) return;
    this.dropValue();
    this.rest.empty();
    const parse = got.ok ? got.db.problems.find((p) => p.kind === 'parse') : null;
    if (!got.ok || parse || got.db.tables.size === 0) {
      const message = !got.ok ? got.message : parse ? `${name}.sdb can't be read: ${sdbProblemText(parse)}` : `${name} has no columns yet`;
      this.rest.createDiv({ cls: 'sdb-error', text: message });
      return;
    }
    this.dbName = name;
    this.db = got.db;
    this.build();
  }

  build() {
    const { db, rest, opts } = this;
    const tables = [...db.tables.values()];
    const wanted = opts.tableName || db.defaultTable;
    this.table = db.tables.get(wanted) || tables[0];
    if (tables.length > 1) {
      const choose = this.select(rest, 'Table', tables.map((t) => [t.name, sdbTableLabel(t)]));
      choose.value = this.table.name;
      choose.addEventListener('change', () => {
        this.table = db.tables.get(choose.value);
        this.fillColumns();
      });
    }
    this.view = this.select(rest, 'Show as', [['table', 'Table'], ['list', 'List'], ['cards', 'Cards']]);
    this.view.value = opts.view || 'table';
    this.view.addEventListener('change', () => this.look());
    this.column = this.select(rest, 'Only some rows', []);
    this.column.addEventListener('change', () => this.chooseColumn());
    this.filterEl = rest.createDiv({ cls: 'sdb-insert-filter' });
    this.orderBy = this.select(rest, 'In order of', []);
    this.orderBy.addEventListener('change', () => this.look());
    const id = sdbNextId('sdb-insert');
    this.desc = this.line(rest, 'Highest or latest first', id).createEl('input', { cls: 'sdb-check', type: 'checkbox', attr: { id } });
    this.desc.addEventListener('change', () => this.look());
    this.countEl = rest.createDiv({ cls: 'sdb-insert-count', attr: { role: 'status' } });
    this.previewEl = rest.createDiv({ cls: 'sdb-insert-preview' });
    this.errorEl = rest.createDiv({ cls: 'sdb-form-error', attr: { role: 'alert' } });
    const bar = rest.createDiv({ cls: 'modal-button-container' });
    bar.createEl('button', { text: 'Cancel' }).addEventListener('click', () => this.close());
    this.go = bar.createEl('button', { cls: 'mod-cta', text: 'Insert' });
    this.go.addEventListener('click', () => this.submit());
    this.fillColumns();
  }

  field(select) {
    return this.table.fields.find((f) => f.name === select.value) || null;
  }

  fillColumns() {
    const names = (fields) => fields.map((f) => [f.name, sdbColumnLabel(f)]);
    this.fill(this.column, [['', 'All rows'], ...names(this.table.fields.filter((f) => sdbFilterChoices(f).length > 0))]);
    this.fill(this.orderBy, [['', 'As in the database'], ...names(this.table.fields.filter(sdbCanOrderBy))]);
    this.chooseColumn();
  }

  dropValue() {
    if (this.value && this.value.dispose) this.value.dispose();
    this.value = null;
  }

  chooseColumn() {
    this.dropValue();
    this.filterEl.empty();
    this.op = null;
    const f = this.field(this.column);
    if (f) {
      const choices = sdbFilterChoices(f);
      this.op = this.filterEl.createEl('select', { cls: 'sdb-select dropdown sdb-insert-op', attr: { 'aria-label': 'Comparison' } });
      this.fill(this.op, choices.map((c) => [c.id, c.label]));
      this.op.addEventListener('change', () => this.look());
      if (choices[0].needsValue) this.value = this.valueControl(f);
    }
    this.look();
  }

  // What to compare with: a list of what the column has for a list, its own control for a number or date, else text.
  valueControl(f) {
    const type = sdbSimpleType(f);
    if (type === 'number' || type === 'date') {
      const c = sdbCreateControl(this.filterEl, { ...f, options: {} }, null, { db: this.db, app: this.app, settings: this.plugin.settings });
      c.onChange(() => this.look());
      return { get: c.getValue, problem: c.problem, dispose: c.dispose };
    }
    if (type === 'choice' || type === 'tags') {
      const s = this.filterEl.createEl('select', { cls: 'sdb-select dropdown', attr: { 'aria-label': 'Value' } });
      const all = new Set([...((f.options || {}).options || []), ...sdbDistinctValues(this.table, f)]);
      this.fill(s, [['', 'Choose one'], ...[...all].map((v) => [v, v])]);
      s.addEventListener('change', () => this.look());
      return { get: () => s.value };
    }
    const input = this.filterEl.createEl('input', { cls: 'sdb-input', type: 'text', attr: { 'aria-label': 'Value' } });
    input.addEventListener('input', () => this.look());
    return { get: () => input.value };
  }

  /** What is chosen, or null while the filter still needs a value. Throws an Error to show when the value can't be used. */
  choice() {
    const f = this.field(this.column);
    let filter = null;
    if (f) {
      filter = { field: f, op: this.op.value, value: null };
      if (this.value) {
        const problem = this.value.problem ? this.value.problem() : null;
        if (problem) throw new Error(problem);
        filter.value = this.value.get();
        if (sdbIsEmpty(filter.value) || String(filter.value).trim() === '') return null;
      }
    }
    const by = this.field(this.orderBy);
    return { dbName: this.dbName, tableName: this.table.name, view: this.view.value, filter, order: by ? { field: by, desc: this.desc.checked } : null };
  }

  // Show the first rows of what would be inserted, and whether it can be.
  look() {
    this.desc.disabled = this.orderBy.value === '';
    this.errorEl.setText('');
    this.countEl.setText('');
    this.previewEl.empty();
    this.text = null;
    try {
      const choice = this.choice();
      if (choice) {
        this.preview(choice);
        this.text = sdbBuildInsertBlock(choice);
      } else this.countEl.setText('Choose a value to compare with');
    } catch (e) {
      this.errorEl.setText(e.message);
    }
    this.go.disabled = this.text === null;
  }

  preview(choice) {
    const run = sdbRunQuery(this.db, sdbInsertSql(choice.tableName, choice.filter, choice.order), {});
    if (!run.ok) throw new Error(run.message);
    const n = run.result.rows.length;
    this.countEl.setText(n === 0 ? 'No rows match' : sdbCountWord(n, 'row'));
    if (n === 0) return;
    const rs = { ...run.result, rows: run.result.rows.slice(0, SDB_PREVIEW_ROWS) };
    const { settings } = this.plugin;
    const info = sdbColumnInfo(this.db, rs, settings.dateFormat);
    const shaped = sdbShapeView(rs, info, {}, { view: choice.view, page: 1 }, { rowsPerPage: SDB_PREVIEW_ROWS, cardFallbackColumns: 0, isPhone: false });
    const env = { app: this.app, sourcePath: '', settings, imageSize: shaped.imageSize, edit: null, onPage: () => {} };
    if (choice.view === 'list') sdbRenderList(this.previewEl, rs, info, shaped, env);
    else if (choice.view === 'cards') sdbRenderCards(this.previewEl, rs, info, shaped, env);
    else sdbRenderTable(this.previewEl, rs, info, shaped, env, () => {});
  }

  async submit() {
    const { text } = this;
    if (!text) return;
    if (await sdbPlaceBlock(this.plugin, this.opts.editor, text)) this.close();
    else this.showText(text);
  }

  // The clipboard was refused: the block in a box, selected, to copy by hand.
  showText(text) {
    this.dropValue();
    this.contentEl.empty();
    this.contentEl.createEl('p', { text: "This couldn't be copied for you. Copy it, then paste it into a note." });
    const box = this.contentEl.createEl('textarea', { cls: 'sdb-input sdb-insert-text', attr: { rows: 7, readonly: 'true', 'aria-label': 'The block' } });
    box.value = text;
    this.contentEl.createDiv({ cls: 'modal-button-container' }).createEl('button', { text: 'Close' }).addEventListener('click', () => this.close());
    box.focus();
    box.select();
  }
}
/* @src src/ui/database-bar.js */
// The bar above a database in its tab (SPEC §14.3): a table chooser when there are several, search, the three ways to
// show the rows, Add row where there is no empty last row to type in, Insert into note,
// and the ⋯ menu.

const SDB_MODES = [['grid', 'Grid', 'table'], ['list', 'List', 'list'], ['cards', 'Cards', 'layout-grid']];

/** Draw the bar for view (a SdbDatabaseView) showing db. Returns { search } (the search box). */
function sdbDrawDatabaseBar(parent, view, db) {
  const bar = parent.createDiv({ cls: 'sdb-bar sdb-database-bar' });
  const { plugin } = view;
  if (db.tables.size > 1) {
    const choose = bar.createEl('select', { cls: 'sdb-select dropdown sdb-table-choice', attr: { 'aria-label': 'Table' } });
    for (const t of db.tables.values()) choose.createEl('option', { text: sdbTableLabel(t), attr: { value: t.name } });
    choose.value = view.table;
    choose.addEventListener('change', () => view.chooseTable(choose.value));
  }
  const search = bar.createEl('input', { cls: 'sdb-input sdb-search', type: 'search', attr: { placeholder: 'Search', 'aria-label': 'Search' } });
  search.value = view.search;
  let timer = null;
  search.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => view.setSearch(search.value), 120);
  });
  search.addEventListener('keydown', (e) => {
    if (sdbComposing(e) || (e.key !== 'Enter' && e.key !== 'ArrowDown')) return;
    e.preventDefault();
    clearTimeout(timer);
    view.setSearch(search.value);
    if (view.grid) view.grid.focus();
  });
  const table = db.tables.get(view.table);
  if (view.mode !== 'grid' && db.status === 'ok') {
    const add = bar.createEl('button', { cls: 'sdb-add', text: '+', attr: { 'aria-label': 'Add a row', title: 'Add a row' } });
    add.disabled = table.rows.length >= SDB_MAX_ROWS;
    add.addEventListener('click', () => plugin.openRowForm(view.dbName, view.table, null));
    if (add.disabled) bar.createSpan({ cls: 'sdb-add-limit sdb-muted', text: `${sdbTableLabel(table)} has ${SDB_MAX_ROWS} rows, the limit` });
  }
  for (const [mode, label, icon] of SDB_MODES) {
    const b = bar.createEl('button', { cls: 'sdb-switch', attr: { 'aria-label': label, title: label, 'aria-pressed': mode === view.mode ? 'true' : 'false' } });
    setIcon(b, icon);
    if (mode === view.mode) b.addClass('is-active');
    b.addEventListener('click', () => view.show(mode));
  }
  const insert = bar.createEl('button', { cls: 'sdb-insert', text: 'Insert into note' });
  insert.addEventListener('click', async () => {
    await view.flush();
    new SdbInsertModal(plugin, { dbName: view.dbName, tableName: view.table, view: view.mode === 'grid' ? 'table' : view.mode }).open();
  });
  const more = bar.createEl('button', { cls: 'sdb-more', text: '⋯', attr: { 'aria-label': 'More', title: 'More' } });
  more.addEventListener('click', (e) => sdbOpenDatabaseMenu(e, view, db));
  return { search };
}

/** The ⋯ menu: Import CSV, Export CSV, Undo delete when there is one, and Edit schema with advanced features on. */
function sdbOpenDatabaseMenu(e, view, db) {
  const { plugin, dbName, table } = view;
  const menu = new Menu();
  // What is being typed is saved first, so an export has it and an import doesn't race it.
  const add = (title, icon, run) => menu.addItem((i) => i.setTitle(title).setIcon(icon).onClick(async () => {
    await view.flush();
    run();
  }));
  if (db.status === 'ok') add('Import CSV', 'upload', () => sdbImportCsvCommand(plugin, { dbName, tableName: table }));
  add('Export CSV', 'download', () => sdbExportTable(plugin, dbName, table));
  if (db.status === 'ok') sdbAddUndoItem(menu, plugin, dbName, () => view.flush());
  if (sdbAdvanced(plugin) && db.status === 'ok') add('Edit schema', 'table-properties', () => plugin.openSchema(dbName, table));
  menu.showAtMouseEvent(e);
  return menu;
}
/* @src src/ui/database-view.js */
// The tab a .sdb file opens in (SPEC §10, §14.3; DESIGN §11): one table as a grid, a list or cards, under a bar with
// search. With advanced features on, a database whose file names a default_query opens on that query instead.

/** What a database opens on: { query } (default_query, advanced only), { table } or { empty: true }. */
function sdbOpeningChoice(db, advanced) {
  const q = advanced && typeof db.defaultQuery === 'string' ? db.queries.get(db.defaultQuery) : null;
  if (q && typeof q.sql === 'string' && q.sql.trim() !== '' && sdbQueryParams(q.sql).length === 0) return { query: q.name };
  if (typeof db.defaultTable === 'string' && db.tables.has(db.defaultTable)) return { table: db.defaultTable };
  const first = db.tables.keys().next();
  return first.done ? { empty: true } : { table: first.value };
}

const SDB_DATABASE_VIEW = 'sdb-database';

class SdbDatabaseView extends FileView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.title = null;
    this.drawing = 0;
    this.child = null; // the grid, or the block showing a query
    this.grid = null;
    this.reset();
  }

  // What the person has chosen, forgotten when another file opens.
  reset() {
    this.dbName = null;
    this.table = null;
    this.mode = Platform.isPhone ? 'list' : 'grid';
    this.search = '';
    this.sort = null; // { field, desc }
    this.allRows = false; // past the opening query, to the table
  }

  getViewType() {
    return SDB_DATABASE_VIEW;
  }

  getIcon() {
    return 'database';
  }

  getDisplayText() {
    if (this.title) return this.title;
    return this.file ? this.file.basename : 'Database';
  }

  canAcceptExtension(extension) {
    return extension === 'sdb';
  }

  onload() {
    if (super.onload) super.onload();
    this.register(this.plugin.registry.onChange((name) => {
      if (name === this.dbName) this.follow();
    }));
    // Quitting waits for what is being typed to be saved.
    this.registerEvent(this.app.workspace.on('quit', (tasks) => tasks.addPromise(this.flush())));
  }

  async onLoadFile() {
    this.clear();
    this.reset();
    await this.draw();
  }

  async onUnloadFile() {
    this.drawing++;
    this.clear();
  }

  async onRename() {
    await this.draw();
  }

  /** Finish what is being typed in the grid, and every save. */
  flush() {
    return this.grid ? this.grid.flush() : Promise.resolve();
  }

  // Unloading the grid saves what is being typed in it. keep: the grid stays, with what has been typed in it, and only
  // what is around it goes.
  clear(keep) {
    if (keep) {
      for (const el of [...this.contentEl.childNodes]) if (el !== this.gridEl) el.remove();
      this.model = null;
      this.title = null;
      return;
    }
    if (this.child) this.removeChild(this.child);
    this.child = null;
    this.grid = null;
    this.gridEl = null;
    this.model = null;
    this.title = null;
    this.contentEl.empty();
  }

  message(text) {
    return this.contentEl.createDiv({ cls: 'sdb-database-message', text });
  }

  // What the bar and banner are drawn from: when it changes, everything is drawn again.
  shell(db) {
    const t = db.tables.get(this.table);
    return JSON.stringify([db.status, db.problems.find((p) => p.severity === 'error') || null, [...db.tables.values()].map((x) => [x.name, x.label || null]),
      !!t && this.mode !== 'grid' && t.rows.length >= SDB_MAX_ROWS, sdbAdvanced(this.plugin)]);
  }

  // The database changed: the grid follows by itself, unless the tables or the file's state changed.
  async follow() {
    if (!this.shown) return this.draw();
    const got = await this.plugin.registry.get(this.dbName);
    if (!got.ok || this.shell(got.db) !== this.shown) return this.draw();
    if (this.model) this.drawRows(got.db);
    return undefined;
  }

  /** Draw the current file. A newer draw wins over one still waiting. */
  async draw() {
    const run = ++this.drawing;
    await this.plugin.whenReady;
    if (run !== this.drawing) return;
    const { file } = this;
    const { registry } = this.plugin;
    const inside = file && registry.isDatabasePath(file.path);
    const name = inside ? sdbDatabaseName(file.path) : null;
    const got = inside ? await registry.get(name) : null;
    if (run !== this.drawing) return;
    // A file renamed while its grid is open: what is being typed goes to it under its new name.
    if (this.grid && name && name !== this.dbName) this.grid.rename(name);
    const t = this.grid && got && got.ok && !got.db.problems.some((p) => p.kind === 'parse') ? got.db.tables.get(this.grid.tableName) : null;
    this.clear(!!t && this.grid.tableName === this.table);
    this.shown = null;
    this.dbName = name;
    this.contentEl.addClass('sdb-database');
    if (!file) return;
    if (!inside) this.message(`${file.name} is outside the database folder (${sdbFolderOf(this.plugin.settings)}/), so Simple DB doesn't read it`);
    else if (!got.ok) this.contentEl.createDiv({ cls: 'sdb-error', text: got.message });
    else this.drawDatabase(got.db);
    this.updateHeader();
  }

  drawDatabase(db) {
    const el = this.contentEl;
    const name = this.file.name;
    const parse = db.problems.find((p) => p.kind === 'parse');
    if (parse) {
      el.createDiv({ cls: 'sdb-error', text: `${name} can't be read: ${sdbProblemText(parse)}` });
      return;
    }
    const choice = sdbOpeningChoice(db, sdbAdvanced(this.plugin));
    // What goes above the grid is drawn before it, when the grid is already there.
    const top = el.createDiv({ cls: 'sdb-database-top' });
    if (this.gridEl) el.insertBefore(top, this.gridEl);
    if (db.status === 'readonly') sdbReadOnlyBanner(top, this.plugin, this.dbName, name, db);
    if (!this.grid && choice.empty) {
      this.drawEmpty(db);
      return;
    }
    if (!this.grid && choice.query && !this.allRows) {
      this.drawQuery(choice.query);
      return;
    }
    if (!db.tables.has(this.table)) {
      this.table = choice.table || sdbOpeningChoice(db, false).table;
      this.sort = null;
    }
    this.title = sdbTableLabel(db.tables.get(this.table));
    this.shown = this.shell(db);
    this.bar = sdbDrawDatabaseBar(top, this, db);
    if (this.gridEl) this.gridEl.toggleClass('sdb-hidden', this.mode !== 'grid');
    if (this.mode === 'grid') this.drawGrid(db);
    else {
      this.body = el.createDiv({ cls: 'sdb-database-body' });
      this.model = new SdbGridModel(this.table, { dateFormat: this.plugin.settings.dateFormat });
      this.drawRows(db);
    }
  }

  drawEmpty(db) {
    this.message('This database has no columns yet');
    if (db.status !== 'ok') return;
    const b = this.contentEl.createEl('button', { cls: 'mod-cta sdb-database-start', text: 'Add a column' });
    b.addEventListener('click', () => new SdbColumnModal(this.plugin, { dbName: this.dbName, tableName: null, field: null }).open());
  }

  // The default query, as a block in a note would show it, with a way on to the table itself.
  drawQuery(query) {
    this.title = `${query} (${this.dbName})`;
    const bar = this.contentEl.createDiv({ cls: 'sdb-bar' });
    bar.createEl('button', { cls: 'sdb-all-rows', text: 'All rows' }).addEventListener('click', () => {
      this.allRows = true;
      this.draw();
    });
    const source = `db: ${sdbYamlName(this.dbName)}\nquery: ${sdbYamlName(query)}\n`;
    this.child = this.addChild(new SdbBlock(this.plugin, source, this.contentEl.createDiv(), { sourcePath: '', getSectionInfo: () => null }));
  }

  drawGrid(db) {
    if (this.grid) {
      this.orderGrid();
      return;
    }
    this.gridEl = this.contentEl.createDiv({ cls: 'sdb-database-body sdb-database-grid' });
    const grid = new SdbGrid(this.plugin, this.gridEl, {
      dbName: this.dbName,
      tableName: this.table,
      onHeading: (field, e) => sdbOpenColumnMenu(this.plugin, e, { dbName: this.dbName, tableName: this.table, field, grid }),
      onAddColumn: () => this.addColumn(grid),
    });
    grid.onLeave = () => this.bar.search.focus();
    this.grid = grid;
    this.child = this.addChild(grid);
    grid.draw(db);
    this.orderGrid();
  }

  // The order and search chosen while the list or cards showed.
  orderGrid() {
    const { model } = this.grid;
    const s = this.sort;
    if (s && model.info.has(s.field) && JSON.stringify(s) !== JSON.stringify(model.sort)) this.grid.setSort(s.field, s.desc);
    if (this.search.trim().toLowerCase() !== model.search) this.grid.setSearch(this.search);
    this.sort = null;
  }

  async addColumn(grid) {
    await grid.flush();
    new SdbColumnModal(this.plugin, {
      dbName: this.dbName,
      tableName: this.table,
      field: null,
      onDone: async (name) => {
        await grid.refresh();
        grid.selectColumn(name);
      },
    }).open();
  }

  // The list or cards: the rows and order the grid's model gives, drawn as a block draws them.
  drawRows(db) {
    const { model, body } = this;
    model.load(db);
    if (this.sort && model.info.has(this.sort.field)) model.setSort(this.sort.field, this.sort.desc);
    model.setSearch(this.search);
    const key = sdbFocusKey(body);
    body.empty();
    const run = sdbRunQuery(db, `SELECT * FROM ${this.table}`, {});
    if (!run.ok) {
      body.createDiv({ cls: 'sdb-error', text: run.message });
      return;
    }
    // The query gives the rows in the order of the model's keys, so each key finds its row.
    const at = new Map([...model.byKey.keys()].map((pk, i) => [pk, run.result.rows[i]]));
    const rs = { ...run.result, rows: model.rows.map((pk) => at.get(pk)) };
    const { settings } = this.plugin;
    const info = sdbColumnInfo(db, rs, settings.dateFormat);
    const shaped = sdbShapeView(rs, info, {}, { view: this.mode, page: 1 }, { rowsPerPage: SDB_MAX_ROWS * 20, cardFallbackColumns: 0, isPhone: false });
    const env = {
      app: this.plugin.app, sourcePath: '', settings, imageSize: shaped.imageSize, edit: sdbEditContext(this.plugin, this.dbName, db, this.table, {}), onPage: () => {},
    };
    if (rs.rows.length === 0) body.createDiv({ cls: 'sdb-database-message', text: this.search.trim() === '' ? 'No rows yet' : 'No rows match the search' });
    else if (this.mode === 'list') sdbRenderList(body, rs, info, shaped, env);
    else sdbRenderCards(body, rs, info, shaped, env);
    sdbRestoreFocus(body, key);
  }

  /** Show the rows as a grid, list or cards. The search, the order and anything not saved yet in the grid stay. */
  async show(mode) {
    if (this.grid && this.mode === 'grid') {
      this.sort = this.grid.model.sort;
      await this.flush();
      const why = mode === 'grid' ? null : this.grid.unsaved();
      if (why) new Notice(`Something in the grid isn't saved yet, and waits there. ${why}`);
    }
    this.mode = mode;
    return this.draw();
  }

  async chooseTable(name) {
    await this.flush();
    this.clear();
    this.table = name;
    this.sort = null;
    this.search = '';
    return this.draw();
  }

  async setSearch(text) {
    if (text === this.search) return;
    this.search = text;
    if (this.grid && this.mode === 'grid') this.grid.setSearch(text);
    else if (this.model) {
      const got = await this.plugin.registry.get(this.dbName);
      if (got.ok && this.model) this.drawRows(got.db);
    }
  }

  updateHeader() {
    if (this.leaf && typeof this.leaf.updateHeader === 'function') this.leaf.updateHeader();
  }
}

/** The banner over a database that can't be changed, with the first problem and a way to see them all. */
function sdbReadOnlyBanner(parent, plugin, dbName, file, db) {
  const first = db.problems.find((p) => p.severity === 'error');
  const banner = parent.createDiv({ cls: 'sdb-banner' });
  banner.createSpan({ text: `${file} has problems, so it can't be changed: ${first ? sdbProblemText(first) : 'see Validate database'}` });
  banner.createEl('button', { cls: 'sdb-validate', text: 'Validate database' }).addEventListener('click', () => plugin.openValidate(dbName));
}

/** Open a database in its tab, or bring forward the tab already showing it. null (after a notice) if it can't. */
async function sdbOpenDatabase(plugin, name) {
  const paths = plugin.registry.names.get(name);
  if (!paths || paths.length !== 1) {
    const got = await plugin.registry.get(name);
    new Notice(got.ok ? `No database named ${name}` : got.message);
    return null;
  }
  const path = paths[0];
  const ws = plugin.app.workspace;
  const open = ws.getLeavesOfType(SDB_DATABASE_VIEW).find((l) => l.view && l.view.file && l.view.file.path === path);
  if (open) {
    ws.revealLeaf(open);
    return open.view;
  }
  const file = plugin.app.vault.getAbstractFileByPath(path);
  if (!(file instanceof TFile)) {
    new Notice(`No database named ${name}`);
    return null;
  }
  const leaf = ws.getLeaf('tab');
  await leaf.openFile(file);
  return leaf.view;
}
/* @src src/ui/csv-import.js */
// Import CSV into table (SPEC §9, the M9 design): choose a .csv, a database and a table, then a preview showing the
// mapping, warnings, failing rows, renumbered ids and resolved refs. Import saves the valid rows in one save, which
// runs the import again on the latest data and refuses if the outcome differs; the preview then redraws.

const SDB_CSV_CHANGED = 'The database changed while the preview was open; check the preview again';
const SDB_CSV_MAX_BYTES = 5 * 1024 * 1024;

class SdbCsvImportModal extends Modal {
  /** opts: { file (TFile), dbName, tableName, rows (the parsed CSV, header first) }. */
  constructor(plugin, opts) {
    super(plugin.app);
    this.plugin = plugin;
    this.opts = opts;
    this.preview = null;
    this.label = opts.tableName; // the table's name on screen, once the database is read
    this.saving = Promise.resolve();
    this.ready = Promise.resolve();
  }

  onOpen() {
    this.modalEl.addClass('sdb-modal', 'sdb-csv');
    this.drawTitle();
    this.ready = this.draw().catch((e) => this.fail(`Simple DB couldn't preview this import: ${e && e.message ? e.message : e}`));
  }

  drawTitle() {
    this.titleEl.setText(`Import ${this.opts.file.name} into ${this.label}`);
  }

  onClose() {
    this.contentEl.empty();
  }

  fail(text) {
    const el = this.contentEl;
    el.empty();
    el.createDiv({ cls: 'sdb-form-error', attr: { role: 'alert' }, text });
    this.buttons(null);
  }

  // The preview against the database as it is now.
  async draw() {
    const { dbName, tableName, rows } = this.opts;
    const got = await this.plugin.registry.get(dbName);
    if (!got.ok) return this.fail(got.message);
    const t = got.db.tables.get(tableName);
    if (t) this.label = sdbTableLabel(t);
    this.drawTitle();
    const nameOf = (field) => sdbColumnLabel(t.fields.find((f) => f.name === field));
    this.now = new Date();
    const pv = sdbCsvPreview(got.db, tableName, rows, this.now);
    this.preview = pv;
    if (!pv.ok) return this.fail(pv.message);
    const el = this.contentEl;
    el.empty();
    const word = (n, one, many) => `${n} ${n === 1 ? one : many}`;
    el.createDiv({ cls: 'sdb-csv-summary', text: `${word(pv.valid, 'row', 'rows')} ready, ${pv.failed} ${pv.failed === 1 ? 'fails' : 'fail'}` });
    const map = el.createDiv({ cls: 'sdb-csv-mapping' });
    for (const m of pv.mapping) if (m.field) map.createDiv({ text: `${nameOf(m.field)} ← ${m.column}` });
    const ignored = pv.mapping.filter((m) => !m.field).map((m) => m.column || '(no name)');
    if (ignored.length) map.createDiv({ cls: 'sdb-muted', text: `Ignored: ${ignored.join(', ')}` });
    for (const w of pv.warnings) el.createDiv({ cls: 'sdb-csv-warning', text: w });
    if (pv.limit) el.createDiv({ cls: 'sdb-csv-limit', text: pv.limit });
    const section = (cls, heading, lines) => {
      if (!lines.length) return;
      el.createDiv({ cls: 'sdb-csv-heading', text: heading });
      const box = el.createDiv({ cls: cls });
      for (const line of lines) box.createDiv({ text: line });
    };
    const bad = pv.rows.filter((r) => !r.ok);
    const ok = pv.rows.filter((r) => r.ok);
    section('sdb-csv-failed', 'Rows that fail', bad.map((r) => `Row ${r.line}: ${r.errors.join('; ')}`));
    section('sdb-csv-notes', 'Renumbered', ok.filter((r) => r.note).map((r) => r.note));
    const keyName = t.primaryKey ? nameOf(t.primaryKey) : 'key';
    section('sdb-csv-ready', 'Rows to import', ok.map((r) => `Row ${r.line}, ${keyName} ${r.key}${r.resolved.length ? `: ${r.resolved.join('; ')}` : ''}`));
    this.buttons(pv);
    return undefined;
  }

  buttons(pv) {
    const bar = this.contentEl.createDiv({ cls: 'modal-button-container' });
    bar.createEl('button', { text: 'Cancel' }).addEventListener('click', () => this.close());
    if (!pv) return;
    const go = bar.createEl('button', { cls: 'mod-cta', text: `Import ${sdbCountWord(pv.valid, 'row')}` });
    go.disabled = pv.valid === 0 || !!pv.limit;
    go.addEventListener('click', () => {
      if (go.disabled) return;
      go.disabled = true;
      this.saving = this.save(go);
    });
  }

  async save(go) {
    const { dbName, tableName, rows } = this.opts;
    const preview = this.preview;
    const now = this.now;
    const res = await sdbSaveOrAsk(this.plugin, dbName, (d) => {
      const r = sdbCsvImportInto(d, tableName, rows, now);
      if (!sdbCsvSameOutcome(r, preview)) throw new Error(SDB_CSV_CHANGED);
    });
    if (res.ok) {
      new Notice(`Imported ${sdbCountWord(preview.valid, 'row')} into ${this.label}`);
      this.close();
      return;
    }
    if (String(res.message).includes(SDB_CSV_CHANGED)) {
      await this.draw();
      const el = this.contentEl;
      el.insertBefore(el.createDiv({ cls: 'sdb-form-error', attr: { role: 'alert' }, text: SDB_CSV_CHANGED }), el.childNodes[0]);
      return;
    }
    go.disabled = false;
    this.contentEl.createDiv({ cls: 'sdb-form-error', attr: { role: 'alert' }, text: res.message });
  }
}

/** The vault's .csv files, newest first: their paths. */
function sdbCsvFiles(plugin) {
  const mtime = (f) => (f.stat && f.stat.mtime) || 0;
  return plugin.app.vault.getFiles().filter((f) => f.extension.toLowerCase() === 'csv')
    .sort((a, b) => mtime(b) - mtime(a) || sdbCompareCodePoints(a.path, b.path)).map((f) => f.path);
}

/** A CSV file's rows, its headings first: { ok, file, rows } or { ok: false, message }. */
async function sdbReadCsvFile(plugin, path) {
  const fail = (message) => ({ ok: false, message });
  const file = plugin.app.vault.getAbstractFileByPath(path);
  if (!file) return fail(`${path} no longer exists`);
  if (file.stat && file.stat.size > SDB_CSV_MAX_BYTES) return fail(`${file.name} is over 5 MB`);
  let text;
  try {
    text = await plugin.app.vault.read(file);
  } catch (e) {
    return fail(`${file.name} couldn't be read: ${e && e.message ? e.message : e}`);
  }
  if (text.length > SDB_CSV_MAX_BYTES) return fail(`${file.name} is over 5 MB`);
  const parsed = sdbParseCsv(text);
  return parsed.ok ? { ok: true, file, rows: parsed.rows } : fail(parsed.message);
}

/** Import CSV into table: a .csv (newest first), then a database and a table unless into names them, then the preview. */
function sdbImportCsvCommand(plugin, into) {
  new SdbPickModal(plugin.app, {
    title: into ? 'Import a CSV file' : 'Import CSV into table',
    placeholder: 'CSV file',
    items: sdbCsvFiles(plugin).map((path) => ({ label: path, value: path })),
    actions: { primary: (path) => sdbImportCsvFrom(plugin, path, into) },
    primaryHint: 'choose',
    empty: 'No CSV files in the vault',
  }).open();
}

async function sdbImportCsvFrom(plugin, path, into) {
  const read = await sdbReadCsvFile(plugin, path);
  if (!read.ok) {
    new Notice(read.message);
    return;
  }
  const { file, rows } = read;
  if (into) {
    new SdbCsvImportModal(plugin, { file, ...into, rows }).open();
    return;
  }
  sdbChooseDatabase(plugin, {
    title: `Import ${file.name} into`,
    primaryHint: 'choose',
    primary: async (dbName) => {
      const db = await sdbGetOrNotice(plugin, dbName, { readable: true });
      if (!db) return;
      if (db.status !== 'ok') {
        const got = await plugin.registry.get(dbName);
        new Notice(`${got.path.split('/').pop()} has problems, so it can't be changed; see Validate database`);
        return;
      }
      sdbWithTable(plugin, dbName, { preferDefault: false }, (tableName) => {
        new SdbCsvImportModal(plugin, { file, dbName, tableName, rows }).open();
      });
    },
  });
}
/* @src src/ui/new-database.js */
// New database (SPEC §14.2): pick a template, blank, or a CSV file, then see its columns, name it and create it. The
// new database opens in its tab.

class SdbNewDatabaseModal extends Modal {
  constructor(plugin) {
    super(plugin.app);
    this.plugin = plugin;
  }

  onOpen() {
    this.modalEl.addClass('sdb-modal', 'sdb-new');
    this.showPicker();
  }

  onClose() {
    this.contentEl.empty();
  }

  /** Everything a database can start from. */
  showPicker() {
    this.titleEl.setText('New database');
    const el = this.contentEl;
    el.empty();
    const list = el.createDiv({ cls: 'sdb-new-choices' });
    const add = (title, detail, onPick) => {
      const b = list.createEl('button', { cls: 'sdb-new-choice' });
      b.createDiv({ cls: 'sdb-new-title', text: title });
      b.createDiv({ cls: 'sdb-new-detail', text: detail });
      b.addEventListener('click', onPick);
    };
    for (const t of SDB_TEMPLATES) {
      const table = [...sdbLoadDatabase(t.text, t.id, `${t.id}.sdb`).tables.values()][0];
      add(t.title, t.description, () => this.showDetails({
        title: t.title,
        name: t.title,
        columns: table.fields.filter((f) => f.type !== 'autoindex'),
        examples: true,
        text: (label, examples) => ({ ok: true, text: sdbTemplateText(t, { label, examples }) }),
      }));
    }
    add('Blank', 'One column, Name. Add the rest yourself.', () => this.showDetails({
      title: 'Blank database',
      name: '',
      columns: [{ name: 'name', label: 'Name', type: 'text' }],
      examples: false,
      text: (label) => ({ ok: true, text: sdbBlankText(label) }),
    }));
    add('Start from a CSV file', 'A spreadsheet saved as CSV, somewhere in this vault.', () => this.showCsvFiles());
  }

  /** The CSV files in the vault, newest first. */
  showCsvFiles() {
    this.titleEl.setText('Start from a CSV file');
    const el = this.contentEl;
    el.empty();
    const files = sdbCsvFiles(this.plugin);
    if (files.length === 0) el.createEl('p', { text: 'There are no CSV files in this vault. Copy one in, then try again.' });
    const list = el.createDiv({ cls: 'sdb-new-files' });
    const error = el.createDiv({ cls: 'sdb-form-error', attr: { role: 'alert' } });
    for (const path of files) {
      list.createEl('button', { cls: 'sdb-new-choice', text: path }).addEventListener('click', async () => {
        const message = await this.showCsv(path);
        if (message) error.setText(`${path}: ${message}`);
      });
    }
    const bar = el.createDiv({ cls: 'modal-button-container' });
    bar.createEl('button', { text: 'Back' }).addEventListener('click', () => this.showPicker());
  }

  /** A CSV file's details, or the message saying why it can't be used. */
  async showCsv(path) {
    const read = await sdbReadCsvFile(this.plugin, path);
    if (!read.ok) return read.message;
    const made = sdbDatabaseFromCsv('csv', read.rows, new Date());
    if (!made.ok) return made.message;
    this.showDetails({
      title: 'Start from a CSV file',
      name: path.split('/').pop().replace(/\.csv$/i, '').replace(/_+/g, ' ').trim(),
      columns: made.columns,
      examples: false,
      note: `${sdbCountWord(made.count, 'row')} from ${path}. The file itself stays as it is.`,
      text: (label) => sdbDatabaseFromCsv(label, read.rows, new Date()),
    });
    return null;
  }

  /**
   * The chosen start, to name and create. choice: { title, name (suggested), columns, examples (offer the example
   * rows), note?, text(label, examples) → { ok, text } | { ok: false, message } }.
   */
  showDetails(choice) {
    this.titleEl.setText(choice.title);
    const el = this.contentEl;
    el.empty();
    const columns = el.createDiv({ cls: 'sdb-new-columns' });
    for (const c of choice.columns) columns.createDiv({ cls: 'sdb-new-column', text: `${sdbColumnLabel(c)}: ${sdbTypeLabel(c)}` });
    if (choice.note) el.createEl('p', { cls: 'sdb-muted', text: choice.note });
    const form = el.createDiv({ cls: 'sdb-form' });
    const field = form.createDiv({ cls: 'sdb-field' });
    const id = sdbNextId('sdb-new-name');
    field.createEl('label', { text: 'Name', attr: { for: id } });
    const main = field.createDiv({ cls: 'sdb-field-main' });
    const input = main.createEl('input', { cls: 'sdb-input', type: 'text', attr: { id, placeholder: 'Such as My books' } });
    input.value = choice.name;
    const file = main.createDiv({ cls: 'sdb-new-file' });
    const fileName = () => sdbFileName(input.value.trim(), this.plugin.registry.names);
    const showFile = () => {
      const name = fileName();
      file.setText(name ? `Saved as ${name}.sdb` : '');
    };
    input.addEventListener('input', showFile);
    showFile();
    let examples = null;
    if (choice.examples) {
      const label = form.createEl('label', { cls: 'sdb-new-examples' });
      examples = label.createEl('input', { cls: 'sdb-check', type: 'checkbox' });
      examples.checked = true;
      label.createSpan({ text: ' Include the example rows' });
    }
    const error = el.createDiv({ cls: 'sdb-form-error', attr: { role: 'alert' } });
    const bar = el.createDiv({ cls: 'modal-button-container' });
    bar.createEl('button', { text: 'Back' }).addEventListener('click', () => this.showPicker());
    const create = bar.createEl('button', { cls: 'mod-cta', text: 'Create' });
    const submit = async () => {
      if (create.disabled) return;
      const name = fileName();
      if (!name) {
        error.setText('Use at least one letter');
        return;
      }
      create.disabled = true;
      const made = choice.text(input.value.trim(), !!examples && examples.checked);
      const r = made.ok ? await sdbCreateDatabase(this.plugin, name, made.text) : made;
      create.disabled = false;
      if (!r.ok) {
        error.setText(r.message);
        return;
      }
      this.close();
      await sdbOpenDatabase(this.plugin, name);
    };
    create.addEventListener('click', submit);
    input.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || sdbComposing(e)) return;
      e.preventDefault();
      submit();
    });
    input.focus();
    input.select();
  }
}
/* @src src/settings.js */
// Settings (SPEC §10): the defaults, loading saved settings safely, and checking values typed in the settings tab
// (settings-tab.js). The keys are permanent once released.

const SDB_DEFAULT_SETTINGS = {
  databaseFolder: 'Databases/',
  showAdvanced: false,
  cardFallbackColumns: 5,
  rowsPerPage: 50,
  dateFormat: 'YYYY-MM-DD',
  downloadImages: false,
  attachmentFolder: '', // '' = Obsidian's attachment folder
  blockWebImages: false,
  defaultDatabase: '', // '' = none
  hiddenQuickEntry: [], // database names whose "Add row to" command is hidden
};

/** The defaults, overlaid with every known key in data whose type matches the default's. */
function sdbLoadSettings(data) {
  const out = {};
  const given = data && typeof data === 'object' ? data : {};
  for (const [key, def] of Object.entries(SDB_DEFAULT_SETTINGS)) {
    const v = given[key];
    if (Array.isArray(def)) out[key] = Array.isArray(v) ? v.filter((x) => typeof x === 'string') : def.slice();
    else if (typeof def === 'number') out[key] = sdbSettingInRange(key, v) ? v : def;
    else out[key] = typeof v === typeof def ? v : def;
  }
  return out;
}

/** Whole-number settings and their ranges, with the message shown when a value is out of range. */
const SDB_NUMBER_SETTINGS = {
  rowsPerPage: { max: 1000, message: 'Rows per page must be a whole number from 1 to 1000' },
  cardFallbackColumns: { max: 100, message: 'Columns must be a whole number from 1 to 100' },
};

function sdbSettingInRange(key, v) {
  const r = SDB_NUMBER_SETTINGS[key];
  return typeof v === 'number' && Number.isInteger(v) && v >= 1 && (!r || v <= r.max);
}

/** Cleans a typed folder: trims, '/' separators, no empty or '.' segments; '' means 'Databases'; '..' is refused. */
function sdbNormaliseFolder(raw) {
  const parts = String(raw == null ? '' : raw).trim().replace(/\\/g, '/').split('/').filter((p) => p !== '' && p !== '.');
  if (parts.includes('..')) return { ok: false, message: 'The folder must be inside the vault' };
  return { ok: true, folder: parts.length ? parts.join('/') : 'Databases' };
}

/** Checks a value typed in the settings tab; returns the value to store, or the message to show. */
function sdbCheckSetting(key, raw) {
  if (key === 'attachmentFolder') {
    if (String(raw == null ? '' : raw).trim() === '') return { ok: true, value: '' };
    const n = sdbNormaliseFolder(raw);
    return n.ok ? { ok: true, value: n.folder } : n;
  }
  if (key === 'databaseFolder') {
    const n = sdbNormaliseFolder(raw);
    return n.ok ? { ok: true, value: n.folder + '/' } : n;
  }
  if (SDB_NUMBER_SETTINGS[key]) {
    const t = String(raw).trim();
    const v = /^\d+$/.test(t) ? Number(t) : NaN;
    return sdbSettingInRange(key, v) ? { ok: true, value: v } : { ok: false, message: SDB_NUMBER_SETTINGS[key].message };
  }
  if (key === 'dateFormat') {
    const t = String(raw).trim();
    return t ? { ok: true, value: t } : { ok: false, message: 'Enter a date format, such as YYYY-MM-DD' };
  }
  return { ok: true, value: raw };
}

/** A copy of settings that shares no lists with them. */
function sdbCopySettings(settings) {
  return JSON.parse(JSON.stringify(settings));
}

/** The database folder as a vault path: no leading or trailing slash, '/' separators; empty means 'Databases'. */
function sdbFolderOf(settings) {
  const n = sdbNormaliseFolder(settings.databaseFolder);
  return n.ok ? n.folder : 'Databases';
}

/** Whether advanced features are shown (SPEC §14.1). It decides which buttons, commands and settings show, nothing else. */
function sdbAdvanced(plugin) {
  return plugin.settings.showAdvanced === true;
}
/* @src src/settings-tab.js */
// The settings tab (SPEC §10). Typed values are checked with sdbCheckSetting and saved on change (blur or Enter), not
// per keystroke, so a half-typed folder is never indexed; only the found-file count follows the typing. The image
// settings come after the display ones.

/** How many .sdb files are in the folder or below it. */
function sdbCountDatabaseFiles(app, folder) {
  const prefix = folder + '/';
  return app.vault.getFiles().filter((f) => f.path.startsWith(prefix) && /\.sdb$/.test(f.path)).length;
}

function sdbFileCountText(n) {
  if (n === 0) return 'No database files found';
  return n === 1 ? '1 database file found' : `${n} database files found`;
}

class SdbSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const el = this.containerEl;
    el.empty();
    const plugin = this.plugin;
    const s = plugin.settings;

    // A text setting checked and saved on change, with its error under it.
    const checked = (setting, key, shown, after) => {
      const error = setting.descEl.parentNode.createDiv({ cls: 'sdb-setting-error' });
      setting.addText((t) => {
        t.setValue(shown);
        t.inputEl.addEventListener('change', async () => {
          const r = sdbCheckSetting(key, t.inputEl.value);
          if (!r.ok) {
            error.setText(r.message);
            return;
          }
          error.setText('');
          await plugin.updateSettings({ [key]: r.value });
          if (after) after();
        });
      });
      return setting;
    };

    const folder = new Setting(el).setName('Database folder');
    const count = folder.descEl.createDiv({ cls: 'sdb-folder-count', text: sdbFileCountText(sdbCountDatabaseFiles(this.app, sdbFolderOf(s))) });
    checked(folder, 'databaseFolder', sdbFolderOf(s), () => this.display());
    folder.components[0].inputEl.addEventListener('input', (e) => {
      const n = sdbNormaliseFolder(e.target.value);
      count.setText(n.ok ? sdbFileCountText(sdbCountDatabaseFiles(this.app, n.folder)) : n.message);
    });

    checked(new Setting(el).setName('Date display format').setDesc('Such as YYYY-MM-DD or DD/MM/YYYY.'), 'dateFormat', s.dateFormat);
    new Setting(el).setName('Block images from the web')
      .setDesc('Each web image tells its website when the note is opened.')
      .addToggle((t) => t.setValue(s.blockWebImages).onChange((v) => plugin.updateSettings({ blockWebImages: v })));
    new Setting(el).setName('Show advanced features')
      .setDesc('Show the schema editor, several tables, saved queries, templates and more. These are experimental.')
      .addToggle((t) => t.setValue(s.showAdvanced).onChange(async (v) => {
        await plugin.updateSettings({ showAdvanced: v });
        this.display();
      }));
    if (sdbAdvanced(plugin)) this.displayAdvanced(el, checked);

    el.createEl('p', { cls: 'setting-item-description sdb-setting-note', text: 'Comments in database files are not kept when Simple DB saves them.' });
  }

  // The settings shown only with advanced features on (SPEC §10).
  displayAdvanced(el, checked) {
    const plugin = this.plugin;
    const s = plugin.settings;
    checked(new Setting(el).setName('Mobile card fallback above N columns').setDesc('On a phone, a table with more columns shows as cards.'),
      'cardFallbackColumns', String(s.cardFallbackColumns));
    checked(new Setting(el).setName('Rows per page'), 'rowsPerPage', String(s.rowsPerPage));

    new Setting(el).setName('Download and store images from URLs')
      .setDesc('After a row is saved, its web images are saved in the vault and the field links to the file.')
      .addToggle((t) => t.setValue(s.downloadImages).onChange((v) => plugin.updateSettings({ downloadImages: v })));
    checked(new Setting(el).setName('Attachments folder for stored images').setDesc("Empty means Obsidian's attachment folder."),
      'attachmentFolder', s.attachmentFolder);

    const names = plugin.registry.list().map((d) => d.name);
    new Setting(el).setName('Default database').setDesc('Open default database and the sidebar button use it; a note\'s simpledb property overrides it.')
      .addDropdown((d) => {
        d.addOption('', 'None');
        for (const n of names) d.addOption(n, n);
        if (s.defaultDatabase && !names.includes(s.defaultDatabase)) d.addOption(s.defaultDatabase, `${s.defaultDatabase} (not found)`);
        d.setValue(s.defaultDatabase);
        d.onChange((v) => plugin.updateSettings({ defaultDatabase: v }));
      });

    new Setting(el).setName('Add row commands').setHeading()
      .setDesc('Turning one on adds it to the command palette straight away.');
    for (const n of names) {
      new Setting(el).setName(n).addToggle((t) => t.setValue(!s.hiddenQuickEntry.includes(n)).onChange((on) => {
        const hidden = plugin.settings.hiddenQuickEntry.filter((x) => x !== n);
        if (!on) hidden.push(n);
        return plugin.updateSettings({ hiddenQuickEntry: hidden });
      }));
    }
  }
}
/* @src src/registry.js */
// The database registry (DESIGN §3, §6.4): the only thing that reads database files. It indexes database names to
// paths, refuses duplicate names (SPEC §3), loads each file on first use, caches it by path, and follows vault
// changes. Writing is the save pipeline's job.

class SdbRegistry {
  /** getSettings() returns the current settings, so a changed folder is used at the next index(). */
  constructor(app, getSettings) {
    this.app = app;
    this.getSettings = getSettings;
    this.names = new Map(); // name -> sorted paths
    this.cache = new Map(); // path -> { text, db }
    this.listeners = new Set();
    this.generation = new Map(); // path -> count of forgets, so a load that raced a change isn't cached
    this.ownWrites = new Map(); // path -> hashes of texts the save pipeline wrote, not yet seen as modify events
    this.saveQueue = new Map(); // path -> the last save's promise (save-pipeline.js)
  }

  /** Call cb(name) on every change to a database. Returns a function that stops it. */
  onChange(cb) {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  // A listener that throws is logged and skipped: it must never fail a save that is already written.
  emit(name) {
    for (const cb of [...this.listeners]) {
      try {
        cb(name);
      } catch (e) {
        console.error('Simple DB: a change listener failed', e);
      }
    }
  }

  /** The save pipeline calls this just before it writes the file, so the modify event that write causes is ignored. */
  noteOwnWrite(path, text) {
    const hashes = this.ownWrites.get(path) || [];
    hashes.push(sdbHash(text));
    this.ownWrites.set(path, hashes.slice(-8));
  }

  /** Follow vault changes to database files. plugin.registerEvent removes the handlers on unload. */
  listen(plugin) {
    const vault = this.app.vault;
    plugin.registerEvent(vault.on('create', (f) => this.onCreateOrDelete(f)));
    plugin.registerEvent(vault.on('delete', (f) => this.onCreateOrDelete(f)));
    plugin.registerEvent(vault.on('rename', (f, oldPath) => this.onRename(f, oldPath)));
    plugin.registerEvent(vault.on('modify', (f) => this.onModify(f)));
  }

  onCreateOrDelete(file) {
    if (!file || !this.isDatabasePath(file.path)) return;
    this.forget(file.path);
    this.index();
    this.emit(sdbDatabaseName(file.path));
  }

  // A rename counts when either path is a database path, so moving a file into or out of the folder is noticed.
  onRename(file, oldPath) {
    const paths = [oldPath, file && file.path].filter((p) => this.isDatabasePath(p));
    if (paths.length === 0) return;
    this.forget(oldPath);
    this.forget(file.path);
    this.index();
    for (const name of new Set(paths.map(sdbDatabaseName))) this.emit(name);
  }

  // The plugin's own writes are not changes. In real Obsidian the event, and this read, can finish after the next
  // queued save has stored newer text, so the text is matched against every write not yet seen, not just the cache.
  async onModify(file) {
    if (!file || !this.isDatabasePath(file.path)) return;
    if (this.cache.has(file.path)) {
      let hash = null;
      try {
        hash = sdbHash(await this.app.vault.read(file));
      } catch (e) {
        // Unreadable: treat it as a change, so the next get() reports the problem.
      }
      const own = this.ownWrites.get(file.path) || [];
      const i = own.indexOf(hash);
      if (i >= 0) {
        own.splice(i, 1);
        return;
      }
      const now = this.cache.get(file.path);
      if (now && hash === now.db.sourceHash) return;
    }
    this.forget(file.path);
    this.emit(sdbDatabaseName(file.path));
  }

  /** True for a .sdb file in the database folder or below it. */
  isDatabasePath(path) {
    const folder = sdbFolderOf(this.getSettings());
    return typeof path === 'string' && path.startsWith(folder + '/') && /\.sdb$/.test(path);
  }

  /** Rebuild the name index from the vault's files. */
  index() {
    const names = new Map();
    for (const f of this.app.vault.getFiles()) {
      if (!(f instanceof TFile) || !this.isDatabasePath(f.path)) continue;
      if (!names.has(f.basename)) names.set(f.basename, []);
      names.get(f.basename).push(f.path);
    }
    for (const paths of names.values()) paths.sort(sdbCompareCodePoints);
    this.names = names;
  }

  /** Every database name with its paths, sorted by name. duplicate: more than one file has the name. */
  list() {
    return [...this.names.keys()].sort(sdbCompareCodePoints)
      .map((name) => ({ name, paths: this.names.get(name).slice(), duplicate: this.names.get(name).length > 1 }));
  }

  /**
   * The database called name: { ok: true, db, path }, or { ok: false, reason, message } with reason 'unknown',
   * 'duplicate' or 'read'. Loads it on first use.
   */
  async get(name) {
    const paths = this.names.get(name);
    const unknown = { ok: false, reason: 'unknown', message: `No database named ${name}` };
    if (!paths) return unknown;
    if (paths.length > 1) {
      const all = `${paths.slice(0, -1).join(', ')} and ${paths[paths.length - 1]}`;
      return { ok: false, reason: 'duplicate', message: `Two files are named ${name}: ${all}. Rename one of them.` };
    }
    const path = paths[0];
    let entry = this.cache.get(path);
    if (!entry) {
      const file = this.app.vault.getAbstractFileByPath(path);
      if (!(file instanceof TFile)) return unknown;
      const gen = this.generation.get(path) || 0;
      let text;
      try {
        text = await this.app.vault.cachedRead(file);
      } catch (e) {
        return { ok: false, reason: 'read', message: `${file.name} couldn't be read: ${e && e.message ? e.message : e}` };
      }
      // Another load may have finished while this one waited; a change during the read means the text is old.
      entry = this.cache.get(path);
      if (!entry) {
        entry = { text, db: sdbLoadDatabase(text, name, path) };
        if ((this.generation.get(path) || 0) === gen) this.cache.set(path, entry);
      }
    }
    return { ok: true, db: entry.db, path };
  }

  /** The cached { text, db } for a path, if loaded. */
  entry(path) {
    return this.cache.get(path);
  }

  store(path, text, db) {
    this.cache.set(path, { text, db });
  }

  forget(path) {
    this.cache.delete(path);
    this.generation.set(path, (this.generation.get(path) || 0) + 1);
  }
}

/** The database name of a path: the file name without its .sdb extension. */
function sdbDatabaseName(path) {
  return String(path).split('/').pop().replace(/\.sdb$/, '');
}
/* @src src/save-pipeline.js */
// The save pipeline (DESIGN §6.3, SPEC §9 "Safe saving"): the one way a database file is written. The change is made
// to a fresh copy, which is written out and loaded again to check it. Then the disk is checked for changes made
// elsewhere, the .bak is written, and the file is written in one call. Saves to one file run one after another.

/**
 * Apply mutate(copy) to the database called name and save it. Returns { ok: true, db } or
 * { ok: false, reason, message, problems? }. options.force skips the conflict check ("Overwrite").
 */
function sdbSave(registry, settings, name, mutate, options = {}) {
  const paths = registry.names.get(name);
  const key = paths && paths.length === 1 ? paths[0] : `name:${name}`;
  const queue = registry.saveQueue;
  const run = (queue.get(key) || Promise.resolve()).then(() => sdbSaveNow(registry, settings, name, mutate, options));
  // One failed save never stops the next one.
  const tail = run.catch(() => {});
  queue.set(key, tail);
  tail.then(() => {
    if (queue.get(key) === tail) queue.delete(key);
  });
  return run;
}

function sdbSaveFail(reason, message, problems) {
  return problems ? { ok: false, reason, message, problems } : { ok: false, reason, message };
}

async function sdbSaveNow(registry, settings, name, mutate, options) {
  const got = await registry.get(name);
  if (!got.ok) return sdbSaveFail(got.reason, got.message);
  const { path, db } = got;
  const file = path.split('/').pop();
  const firstError = (d) => d.problems.find((p) => p.severity === 'error');
  if (db.status === 'readonly') {
    return sdbSaveFail('readonly', `${file} can't be changed until its problems are fixed: ${sdbProblemText(firstError(db))}`);
  }
  const old = registry.entry(path);
  let text;
  let next;
  try {
    // The copy is the cached text loaded again: the same model, repairs included, and the cache is never touched.
    const copy = sdbLoadDatabase(old.text, name, path);
    await mutate(copy);
    text = sdbSerialize(copy);
    next = sdbLoadDatabase(text, name, path);
  } catch (e) {
    return sdbSaveFail('error', `The change wasn't saved: ${e && e.message ? e.message : e}`);
  }
  const errors = next.problems.filter((p) => p.severity === 'error');
  if (errors.length) return sdbSaveFail('invalid', `The change wasn't saved: ${sdbProblemText(errors[0])}`, errors);
  const over = sdbSaveOverLimit(db, next);
  if (over) return sdbSaveFail('limit', over);

  const tfile = registry.app.vault.getAbstractFileByPath(path);
  if (!(tfile instanceof TFile)) return sdbSaveFail('missing', `${file} no longer exists`);
  const vault = registry.app.vault;
  let disk;
  try {
    disk = await vault.read(tfile);
  } catch (e) {
    return sdbSaveFail('write', `${file} couldn't be saved: ${e && e.message ? e.message : e}`);
  }
  // Renamed or moved while it was read: the name may have changed too, so this save is refused, not made under the
  // old path (which would leave a stray .bak and a cache entry there).
  if (tfile.path !== path) return sdbSaveFail('moved', `${file} was renamed or moved while saving; try again`);
  // Never write over a file that can't be read now, whatever the caller asked (SPEC §9, R8).
  if (disk !== old.text) {
    const onDisk = sdbParse(disk, name, path).problems.find((p) => p.kind === 'parse');
    if (onDisk) return sdbSaveFail('unreadable', `${file} can't be read on disk, so it wasn't overwritten: ${sdbProblemText(onDisk)}`);
  }
  if (!options.force && sdbHash(disk) !== db.sourceHash) {
    return sdbSaveFail('conflict', `${file} changed on disk since it was loaded`);
  }
  if (text === disk) {
    registry.store(path, text, next);
    return { ok: true, db: next };
  }
  try {
    await vault.adapter.write(`${path}.bak`, disk);
    // Stored first, so the modify event this write causes matches the cache by hash and is ignored.
    registry.store(path, text, next);
    registry.noteOwnWrite(path, text);
    await vault.modify(tfile, text);
  } catch (e) {
    registry.store(path, old.text, old.db);
    return sdbSaveFail('write', `${file} couldn't be saved: ${e && e.message ? e.message : e}`);
  }
  registry.emit(name);
  return { ok: true, db: next };
}

// A table over a limit after the change, that grew: adding is refused, but a file already over a limit can still
// be edited (SPEC §2).
function sdbSaveOverLimit(before, after) {
  for (const t of after.tables.values()) {
    const was = before.tables.get(t.name);
    if (t.rows.length > SDB_MAX_ROWS && t.rows.length > (was ? was.rows.length : 0)) {
      return `${sdbTableLabel(t)} can't have more than ${SDB_MAX_ROWS} rows`;
    }
    if (t.fields.length > SDB_MAX_FIELDS && t.fields.length > (was ? was.fields.length : 0)) {
      return `${sdbTableLabel(t)} can't have more than ${SDB_MAX_FIELDS} columns`;
    }
  }
  return null;
}
/* @src src/images/download.js */
// Download and store (SPEC §4 Images, DESIGN §10): the only file that uses the network. A web image is fetched with
// requestUrl, its type is read from its leading bytes (never the content-type header), and it is written into the
// attachments folder under a name built only from local data: <db>-<table>-<pk>-<field>.<ext>. No part of the URL
// reaches the file name or path.

const SDB_IMAGE_MAX_BYTES = 10 * 1024 * 1024;

/** The image type of a file from its leading bytes: png, jpg, gif, webp, svg, or null for anything else. */
function sdbImageKind(bytes) {
  const b = bytes || new Uint8Array(0);
  const at = (i, ...xs) => xs.every((x, j) => b[i + j] === x);
  const ascii = (i, s) => at(i, ...[...s].map((c) => c.charCodeAt(0)));
  if (at(0, 0x89, 0x50, 0x4e, 0x47)) return 'png';
  if (at(0, 0xff, 0xd8, 0xff)) return 'jpg';
  if (ascii(0, 'GIF8')) return 'gif';
  if (ascii(0, 'RIFF') && ascii(8, 'WEBP')) return 'webp';
  // SVG: text that, after a BOM, whitespace, an XML declaration, comments and a doctype, starts with <svg.
  let t = String.fromCharCode(...b.subarray(0, 1024));
  if (t.startsWith('\xEF\xBB\xBF')) t = t.slice(3);
  const after = (text, end) => {
    const i = text.indexOf(end);
    return i < 0 ? '' : text.slice(i + end.length);
  };
  for (;;) {
    const before = t;
    t = t.replace(/^\s+/, '');
    if (t.startsWith('<?xml')) t = after(t, '?>');
    else if (t.startsWith('<!--')) t = after(t, '-->');
    else if (/^<!DOCTYPE/i.test(t)) t = after(t, '>');
    if (t === before) break;
  }
  return /^<svg[\s/>]/.test(t) ? 'svg' : null;
}

/** The file name, without extension, for a stored image: each part made safe, joined with '-'. */
function sdbImageFileBase(db, table, pk, field) {
  return [db, table, pk, field].map((x) => String(x).replace(/[^A-Za-z0-9_-]/g, '_')).join('-');
}

/** The folder stored images go in: the setting, or the folder Obsidian would use for an attachment of the database. */
async function sdbAttachmentFolder(plugin, dbPath, fileName) {
  const set = plugin.settings.attachmentFolder;
  if (typeof set === 'string' && set !== '') return set;
  const path = await plugin.app.fileManager.getAvailablePathForAttachment(fileName, dbPath);
  const i = String(path).lastIndexOf('/');
  return i < 0 ? '' : path.slice(0, i);
}

/** Fetch one web image and store it in the vault: { ok: true, path } or { ok: false, message }. */
async function sdbDownloadImage(plugin, url, base, dbPath) {
  let res;
  try {
    // Taken here rather than in imports.js, so network use stays in this one file (check.mjs).
    res = await require('obsidian').requestUrl({ url, throw: false });
  } catch (e) {
    return { ok: false, message: `Download failed: ${e && e.message ? e.message : e}` };
  }
  if (res.status !== 200) return { ok: false, message: `Download failed (status ${res.status})` };
  const buf = res.arrayBuffer;
  if (buf.byteLength > SDB_IMAGE_MAX_BYTES) return { ok: false, message: 'The image is over 10 MB' };
  const kind = sdbImageKind(new Uint8Array(buf));
  if (!kind) return { ok: false, message: 'Not a png, jpg, gif, webp or svg image' };
  const vault = plugin.app.vault;
  const folder = await sdbAttachmentFolder(plugin, dbPath, `${base}.${kind}`);
  if (folder !== '' && !vault.getAbstractFileByPath(folder)) {
    try {
      await vault.createFolder(folder);
    } catch (e) {
      // It may exist already; the write below says if it can't be used.
    }
  }
  const prefix = folder === '' ? '' : `${folder}/`;
  let path = `${prefix}${base}.${kind}`;
  for (let n = 2; vault.getAbstractFileByPath(path); n++) path = `${prefix}${base}-${n}.${kind}`;
  try {
    await vault.createBinary(path, buf);
  } catch (e) {
    return { ok: false, message: `${path} couldn't be written: ${e && e.message ? e.message : e}` };
  }
  return { ok: true, path };
}

/** Every https image value to store: [{ table, pk, field, url }], in one table (or all when null), some rows. */
function sdbWebImageJobs(db, tableName, pks) {
  const jobs = [];
  for (const t of db.tables.values()) {
    if (tableName !== null && tableName !== undefined && t.name !== tableName) continue;
    const fields = t.fields.filter((f) => f.type === 'image');
    if (!fields.length || !t.primaryKey) continue;
    for (const row of t.rows) {
      const pk = row.values[t.primaryKey];
      if (pks && !pks.includes(pk)) continue;
      for (const f of fields) {
        const v = row.values[f.name];
        if (typeof v === 'string' && /^https:\/\//i.test(v)) jobs.push({ table: t.name, pk, field: f.name, url: v });
      }
    }
  }
  return jobs;
}

/**
 * Store the web images of some rows (pks null: all rows; tableName null: every table), one download at a time, then
 * rewrite the fields in one save. A field that no longer holds the URL it had is left alone (its file is kept).
 * Returns { done, failed: [{ table, pk, message }] }.
 */
async function sdbDownloadRowImages(plugin, dbName, tableName, pks) {
  const got = await plugin.registry.get(dbName);
  if (!got.ok) return { done: 0, failed: [{ table: tableName, pk: null, message: got.message }] };
  const failed = [];
  const stored = [];
  for (const job of sdbWebImageJobs(got.db, tableName, pks)) {
    const r = await sdbDownloadImage(plugin, job.url, sdbImageFileBase(dbName, job.table, job.pk, job.field), got.path);
    if (r.ok) stored.push(Object.assign({ path: r.path }, job));
    else failed.push({ table: job.table, pk: job.pk, message: r.message });
  }
  if (!stored.length) return { done: 0, failed };
  let done = 0;
  const res = await plugin.save(dbName, (d) => {
    done = 0;
    for (const s of stored) {
      const row = sdbFindRow(d.tables.get(s.table), s.pk);
      if (!row || row.values[s.field] !== s.url) continue;
      sdbUpdateRow(d, s.table, s.pk, { [s.field]: `[[${s.path}]]` });
      done++;
    }
  });
  if (!res.ok) {
    for (const s of stored) failed.push({ table: s.table, pk: s.pk, message: res.message });
    return { done: 0, failed };
  }
  return { done, failed };
}

/** After a row is saved: with "download and store" on, store its web images; a failure keeps the URL and says why. */
function sdbStoreAfterSave(plugin, dbName, tableName, pk) {
  if (!plugin.settings.downloadImages) return Promise.resolve(null);
  return sdbDownloadRowImages(plugin, dbName, tableName, [pk]).then((r) => {
    for (const f of r.failed) new Notice(`Couldn't store the image for ${f.table} ${f.pk}: ${f.message}`);
    return r;
  });
}
/* @src src/csv-files.js */
// CSV export (SPEC §9): a table to <db>-<table>.csv next to the database, and a block's whole result to
// <note>-<db>.csv next to the note. Values are written as stored. A taken name gets -2, -3, …; nothing is overwritten.

/** Write header and rows to <folder>/<base>.csv (or the next free name), then say so. Returns { ok, path }. */
async function sdbExportRows(plugin, folder, base, header, rows) {
  const vault = plugin.app.vault;
  const at = (suffix) => `${folder ? `${folder}/` : ''}${base}${suffix}.csv`;
  let path = at('');
  for (let n = 2; vault.getAbstractFileByPath(path); n++) path = at(`-${n}`);
  try {
    await vault.create(path, sdbWriteCsv([header, ...rows]));
  } catch (e) {
    const message = `Couldn't write ${path}: ${e && e.message ? e.message : e}`;
    new Notice(message);
    return { ok: false, message };
  }
  new Notice(`Exported ${sdbCountWord(rows.length, 'row')} to ${path}`);
  return { ok: true, path };
}

/** The folder part of a vault path ('' at the root). */
function sdbParentFolder(path) {
  const i = String(path).lastIndexOf('/');
  return i < 0 ? '' : path.slice(0, i);
}

/** Export table to CSV: field names in schema order, one line per row in key order. Works on read-only databases. */
async function sdbExportTable(plugin, dbName, tableName) {
  const db = await sdbGetOrNotice(plugin, dbName, { readable: true });
  if (!db) return { ok: false, message: `Couldn't read ${dbName}` };
  const t = db.tables.get(tableName);
  if (!t) {
    new Notice(`No table named ${tableName} in ${dbName}`);
    return { ok: false, message: `No table named ${tableName} in ${dbName}` };
  }
  const got = await plugin.registry.get(dbName);
  const keyField = t.fields.find((f) => f.name === t.primaryKey) || null;
  const rows = sdbSerSortRows(t, keyField).map((r) => t.fields.map((f) => sdbCsvValue(f, r.values[f.name])));
  return sdbExportRows(plugin, sdbParentFolder(got.path), `${dbName}-${tableName}`, t.fields.map((f) => f.name), rows);
}

/**
 * Export CSV from a block: its columns (fields order if set) and every row in the order it shows them. Next to the
 * note; a database's tab, with no note, writes next to the database as Export table to CSV does.
 */
async function sdbExportBlock(plugin, block) {
  const data = block.exportData;
  if (!data) return { ok: false, message: 'Nothing to export' };
  const { info, shaped, dbName, mainTable } = data;
  const header = shaped.columns.map((i) => info[i].label);
  const rows = shaped.rows.map((r) => shaped.columns.map((i) => sdbCsvValue(info[i].field, r.cells[i])));
  const source = block.ctx.sourcePath || '';
  if (source === '') {
    const got = await plugin.registry.get(dbName);
    return sdbExportRows(plugin, got.ok ? sdbParentFolder(got.path) : '', `${dbName}-${mainTable}`, header, rows);
  }
  const name = source.split('/').pop().replace(/\.md$/, '');
  return sdbExportRows(plugin, sdbParentFolder(source), `${name}-${dbName}`, header, rows);
}
/* @src src/commands.js */
// Commands (SPEC §10, DESIGN §11): New database, Insert into note, Edit schema, Validate database, Insert query block,
// Open database list, Open default database, and one "Add row to <name>" per database. None has a default hotkey.
// Creating a database file is one of the few writes allowed outside the save pipeline (check.mjs); inserting a
// block goes through the editor, not the vault.

/** Create <folder>/<name>.sdb holding text, unless the name is taken: { ok, path } or { ok: false, message }. */
async function sdbCreateDatabase(plugin, name, text) {
  const n = String(name === undefined || name === null ? '' : name).trim();
  if (!SDB_NAME_RE.test(n)) return { ok: false, message: sdbSchemaBadName(n) };
  plugin.registry.index();
  if (plugin.registry.names.has(n)) return { ok: false, message: `There is already a database called ${n}` };
  const folder = sdbFolderOf(plugin.settings);
  const path = `${folder}/${n}.sdb`;
  const vault = plugin.app.vault;
  try {
    if (!vault.getAbstractFileByPath(folder)) await vault.createFolder(folder);
  } catch (e) {
    // The folder may exist already; creating the file below says if it can't be written.
  }
  try {
    await vault.create(path, text);
  } catch (e) {
    return { ok: false, message: `${path} couldn't be created: ${e && e.message ? e.message : e}` };
  }
  plugin.registry.index();
  return { ok: true, path };
}

/** The sdb block for a saved query ({ query }) or a whole table ({ table }), with its fences. */
function sdbQueryBlockText(dbName, choice) {
  const body = choice.query !== undefined ? `query: ${sdbYamlName(choice.query)}` : `sql: SELECT * FROM ${choice.table}`;
  return `\`\`\`sdb\ndb: ${sdbYamlName(dbName)}\n${body}\n\`\`\`\n`;
}

/** Insert a block at the cursor, replacing any selection; on a line with text before the cursor, on a new line. */
function sdbInsertQueryBlock(editor, text) {
  const at = editor.getCursor('from');
  const before = editor.getLine(at.line).slice(0, at.ch);
  editor.replaceSelection((before.trim() !== '' ? '\n' : '') + text);
}

/** Insert query block: choose a database, then one of its saved queries or tables. */
function sdbInsertQueryCommand(plugin, editor) {
  sdbChooseDatabase(plugin, {
    title: 'Insert query block',
    primaryHint: 'choose',
    primary: async (name) => {
      const db = await sdbGetOrNotice(plugin, name, { readable: true });
      if (!db) return;
      const items = [];
      for (const q of db.queries.values()) items.push({ label: q.name, detail: String(q.sql || '').split('\n')[0], value: { query: q.name } });
      for (const t of db.tables.keys()) items.push({ label: `All rows of ${t}`, value: { table: t } });
      if (items.length === 0) {
        new Notice(`${name} has no tables yet`);
        return;
      }
      new SdbPickModal(plugin.app, {
        title: `Insert a query from ${name}`,
        placeholder: 'Saved query or table',
        items,
        actions: { primary: (choice) => sdbInsertQueryBlock(editor, sdbQueryBlockText(name, choice)) },
        empty: `${name} has no tables yet`,
      }).open();
    },
  });
}

/**
 * Register "Add row to <name>" for each indexed database not yet registered and not hidden. Commands can't be
 * removed on every Obsidian version, so one whose database is hidden later drops out of the palette through
 * checkCallback, and one whose file has gone says so when run.
 */
function sdbSyncQuickEntry(plugin) {
  if (!plugin.quickEntry) plugin.quickEntry = new Set();
  const hidden = () => plugin.settings.hiddenQuickEntry || [];
  for (const name of plugin.registry.names.keys()) {
    if (plugin.quickEntry.has(name) || hidden().includes(name)) continue;
    plugin.quickEntry.add(name);
    plugin.addCommand({
      id: `add-row-${name}`,
      name: `Add row to ${name}`,
      checkCallback: (checking) => {
        if (!sdbAdvanced(plugin) || hidden().includes(name)) return false;
        if (!checking) sdbOpenEntry(plugin, name);
        return true;
      },
    });
  }
}

/** "1 web image", "2 web images". */
function sdbCountWord(n, word) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

/** A question (text: a line, or several) with Cancel and one action button; onConfirm runs after the modal closes. */
class SdbConfirmModal extends Modal {
  constructor(app, title, text, action, onConfirm) {
    super(app);
    this.title = title;
    this.text = text;
    this.action = action;
    this.onConfirm = onConfirm;
  }

  onOpen() {
    this.modalEl.addClass('sdb-modal');
    this.titleEl.setText(this.title);
    for (const text of [].concat(this.text)) this.contentEl.createEl('p', { text });
    const bar = this.contentEl.createDiv({ cls: 'modal-button-container' });
    bar.createEl('button', { text: 'Cancel' }).addEventListener('click', () => this.close());
    bar.createEl('button', { cls: 'mod-cta', text: this.action }).addEventListener('click', () => {
      this.close();
      this.onConfirm();
    });
  }
}

/** Download web images: store every web image in a database, after asking. It runs even with web images blocked. */
async function sdbDownloadWebImagesFor(plugin, name) {
  const db = await sdbGetOrNotice(plugin, name);
  if (!db) return;
  const got = await plugin.registry.get(name);
  if (db.status !== 'ok') {
    new Notice(`${got.path.split('/').pop()} has problems, so it can't be changed; see Validate database`);
    return;
  }
  const n = sdbWebImageJobs(db, null, null).length;
  if (n === 0) {
    new Notice(`No web images in ${name}`);
    return;
  }
  const folder = (await sdbAttachmentFolder(plugin, got.path, `${name}.png`)) || 'the vault folder';
  new SdbConfirmModal(plugin.app, 'Download web images', `Download ${sdbCountWord(n, 'web image')} from ${name} into ${folder}?`, 'Download', async () => {
    const r = await sdbDownloadRowImages(plugin, name, null, null);
    const failed = r.failed.length ? `; ${r.failed.length} failed: ${r.failed[0].message}` : '';
    new Notice(`Stored ${sdbCountWord(r.done, 'image')}${failed}`);
  }).open();
}

/** Register a command that shows only with advanced features on (SPEC §14.1), without needing a reload. */
function sdbAdvancedCommand(plugin, { id, name, run }) {
  plugin.addCommand({
    id,
    name,
    checkCallback: (checking) => {
      if (!sdbAdvanced(plugin)) return false;
      if (!checking) run();
      return true;
    },
  });
}

/** Register the plugin's commands. */
function sdbRegisterCommands(plugin) {
  plugin.addCommand({
    id: 'new-database',
    name: 'New database',
    callback: () => new SdbNewDatabaseModal(plugin).open(),
  });
  plugin.addCommand({
    id: 'insert-into-note',
    name: 'Insert into note',
    editorCallback: (editor) => new SdbInsertModal(plugin, { editor }).open(),
  });
  sdbAdvancedCommand(plugin, {
    id: 'edit-schema',
    name: 'Edit schema',
    run: () => sdbChooseDatabase(plugin, { title: 'Edit schema', primaryHint: 'edit schema', primary: (name) => sdbOpenSchemaFor(plugin, name) }),
  });
  plugin.addCommand({
    id: 'validate-database',
    name: 'Validate database',
    callback: () => sdbChooseDatabase(plugin, { title: 'Validate database', primaryHint: 'validate', primary: (name) => plugin.openValidate(name) }),
  });
  plugin.addCommand({
    id: 'insert-query-block',
    name: 'Insert query block',
    editorCheckCallback: (checking, editor) => {
      if (!sdbAdvanced(plugin)) return false;
      if (!checking) sdbInsertQueryCommand(plugin, editor);
      return true;
    },
  });
  sdbAdvancedCommand(plugin, {
    id: 'download-web-images',
    name: 'Download web images',
    run: () => sdbChooseDatabase(plugin, { title: 'Download web images', primaryHint: 'download', primary: (name) => sdbDownloadWebImagesFor(plugin, name) }),
  });
  plugin.addCommand({
    id: 'export-table-csv',
    name: 'Export table to CSV',
    callback: () => sdbChooseDatabase(plugin, {
      title: 'Export table to CSV',
      primaryHint: 'export',
      primary: (name) => sdbWithTable(plugin, name, { preferDefault: false }, (t) => sdbExportTable(plugin, name, t)),
    }),
  });
  plugin.addCommand({ id: 'import-csv', name: 'Import CSV into table', callback: () => sdbImportCsvCommand(plugin) });
  plugin.addCommand({ id: 'open-database-list', name: 'Open database list', callback: () => sdbOpenDatabaseList(plugin) });
  sdbAdvancedCommand(plugin, { id: 'open-default-database', name: 'Open default database', run: () => sdbOpenDefault(plugin) });
}
/* @src src/quick-entry.js */
// Opening a database from anywhere (SPEC §10, DESIGN §11): the database list, quick entry (the row form for the
// database's default table, or a table list), and the default database, which a note's simpledb
// property overrides. Problems with the chosen database are one notice, never an exception.

/**
 * The database "Open default database" uses: the active note's simpledb property, else the default database setting.
 * { name } when it names an indexed database; { pick: true, message? } to open the list instead.
 */
function sdbTargetDatabase(app, registry, settings) {
  const file = app.workspace.getActiveFile ? app.workspace.getActiveFile() : null;
  const cache = file ? app.metadataCache.getFileCache(file) : null;
  const fm = cache && cache.frontmatter;
  const known = (v) => typeof v === 'string' && registry.names.has(v.trim());
  if (fm && fm.simpledb !== undefined && fm.simpledb !== null) {
    const v = fm.simpledb;
    return known(v) ? { name: v.trim() } : { pick: true, message: `No database named ${String(v)}` };
  }
  const def = settings.defaultDatabase;
  if (typeof def === 'string' && def !== '') return known(def) ? { name: def } : { pick: true, message: `No database named ${def}` };
  return { pick: true };
}

/** One pick-list item per indexed database; a duplicate name carries a warning. */
function sdbDatabaseItems(registry) {
  return registry.list().map((d) => {
    const item = { label: d.name, detail: d.paths[0], value: d.name };
    if (d.duplicate) item.warning = `${d.paths.length} files have this name`;
    return item;
  });
}

/** Open the pick list of databases. opts: { title, primaryHint, primary, open?, schema? }. */
function sdbChooseDatabase(plugin, opts) {
  const actions = { primary: opts.primary };
  if (opts.open) actions.open = opts.open;
  if (opts.schema) actions.schema = opts.schema;
  const m = new SdbPickModal(plugin.app, {
    title: opts.title,
    placeholder: 'Database name',
    items: sdbDatabaseItems(plugin.registry),
    actions,
    primaryHint: opts.primaryHint,
    empty: `No databases in ${sdbFolderOf(plugin.settings)}`,
  });
  m.open();
  return m;
}

/** The database, or null after showing why it can't be used. readable: a file that can't be parsed counts too. */
async function sdbGetOrNotice(plugin, dbName, options = {}) {
  const got = await plugin.registry.get(dbName);
  if (!got.ok) {
    new Notice(got.message);
    return null;
  }
  const parse = options.readable ? got.db.problems.find((p) => p.kind === 'parse') : null;
  if (parse) {
    new Notice(`${got.path.split('/').pop()} can't be read: ${sdbProblemText(parse)}`);
    return null;
  }
  return got.db;
}

/**
 * Find the table to work on and call then(table): the default table when preferDefault and it exists, the only
 * table, or one chosen from a list. A database that can't be loaded or has no tables gives a notice.
 */
async function sdbWithTable(plugin, dbName, options, then) {
  const db = await sdbGetOrNotice(plugin, dbName, { readable: true });
  if (!db) return;
  const names = [...db.tables.keys()];
  if (names.length === 0) {
    new Notice(sdbAdvanced(plugin) ? `${dbName} has no tables yet; add one with Edit schema` : `${dbName} has no columns yet; open it to add one`);
    return;
  }
  if (options.preferDefault && typeof db.defaultTable === 'string' && db.tables.has(db.defaultTable)) {
    then(db.defaultTable);
    return;
  }
  if (names.length === 1) {
    then(names[0]);
    return;
  }
  new SdbPickModal(plugin.app, {
    title: `Choose a table in ${dbName}`,
    placeholder: 'Table name',
    items: names.map((n) => ({ label: n, detail: `${db.tables.get(n).rows.length} rows`, value: n })),
    actions: { primary: then },
    empty: `${dbName} has no tables`,
  }).open();
}

/** Quick entry: the row form for a new row in the database's default table (or a chosen one). */
function sdbOpenEntry(plugin, dbName) {
  return sdbWithTable(plugin, dbName, { preferDefault: true }, (t) => plugin.openRowForm(dbName, t, null));
}

/** Edit schema for a database, on its default table. */
async function sdbOpenSchemaFor(plugin, dbName) {
  const db = await sdbGetOrNotice(plugin, dbName);
  if (db) plugin.openSchema(dbName, db.defaultTable);
}

/**
 * The database list: Enter opens the database. With advanced features on, Enter adds a row, Shift+Enter opens the
 * database and Mod+Enter edits the schema.
 */
function sdbOpenDatabaseList(plugin) {
  if (!sdbAdvanced(plugin)) {
    return sdbChooseDatabase(plugin, { title: 'Open database', primaryHint: 'open', primary: (name) => sdbOpenDatabase(plugin, name) });
  }
  return sdbChooseDatabase(plugin, {
    title: 'Open database',
    primaryHint: 'add a row',
    primary: (name) => sdbOpenEntry(plugin, name),
    open: (name) => sdbOpenDatabase(plugin, name),
    schema: (name) => sdbOpenSchemaFor(plugin, name),
  });
}

/** Open default database: the target database in its tab, else the list (after a notice, if it was wrong). */
async function sdbOpenDefault(plugin) {
  const target = sdbTargetDatabase(plugin.app, plugin.registry, plugin.settings);
  if (target.name) return sdbOpenDatabase(plugin, target.name);
  if (target.message) new Notice(target.message);
  sdbOpenDatabaseList(plugin);
  return undefined;
}
/* @src src/block.js */
// The sdb code block (SPEC §7–§9, DESIGN §8.1): read the block, find the database, run the query and draw the view,
// with the bar (Add row, the view buttons and one menu), a banner over a read-only database, and the red error box for anything that stops it.
// Re-renders when its database or a template note changes, keeping its page, sort and view. Never throws.

/** A problem that stops the block; its message goes in the error box. */
class SdbBlockError extends Error {}

const SDB_SWITCHES = [['table', 'Table', 'table'], ['list', 'List', 'list'], ['cards', 'Cards', 'layout-grid'], ['template', 'Template', 'file-text']];
const SDB_TEMPLATE_HINT = 'Add template: to this block to use the template view';

class SdbBlock extends MarkdownRenderChild {
  constructor(plugin, source, el, ctx) {
    super(el);
    this.plugin = plugin;
    this.source = source;
    this.ctx = ctx;
    this.state = { page: 1 };
    this.dbName = null;
    this.templatePaths = new Set();
    this.hint = null;
    this.token = 0;
    this.rendering = Promise.resolve();
  }

  onload() {
    this.register(this.plugin.registry.onChange((name) => {
      if (this.dbName !== null && name === this.dbName) this.rerender();
    }));
    // A template note changed, renamed or deleted, or a missing one appeared (it may be the one the block names).
    const vault = this.plugin.app.vault;
    this.registerEvent(vault.on('modify', (f) => {
      if (f && this.templatePaths.has(f.path)) this.rerender();
    }));
    this.registerEvent(vault.on('rename', (f, oldPath) => {
      if (this.templatePaths.has(oldPath) || this.templateMissing) this.rerender();
    }));
    this.registerEvent(vault.on('delete', (f) => {
      if (f && this.templatePaths.has(f.path)) this.rerender();
    }));
    this.registerEvent(vault.on('create', () => {
      if (this.templateMissing) this.rerender();
    }));
    this.rerender();
  }

  // A render still running when the block unloads must not fill it afterwards.
  onunload() {
    this.token++;
    this.shown = null;
  }

  rerender() {
    this.rendering = this.render();
    return this.rendering;
  }

  // Builds into a fresh element and swaps it in, so an older render that finishes late never wins. Each render has
  // its own child component for what the Markdown renderer adds (embeds, other blocks), unloaded when replaced.
  async render() {
    const token = ++this.token;
    const out = this.containerEl.ownerDocument.createElement('div');
    out.addClass('sdb-block');
    const comp = this.addChild(new Component());
    try {
      await this.build(out, comp);
    } catch (e) {
      out.empty();
      const known = e instanceof SdbBlockError || e instanceof SdbTemplateError;
      out.createDiv({ cls: 'sdb-error', text: known ? e.message : `Simple DB couldn't show this block: ${e && e.message ? e.message : e}` });
    }
    if (token !== this.token) {
      this.removeChild(comp);
      return;
    }
    if (this.shown) this.removeChild(this.shown);
    this.shown = comp;
    const oldWrap = this.containerEl.querySelector('.sdb-table-wrap');
    const scroll = oldWrap ? oldWrap.scrollLeft : 0;
    const focusKey = sdbFocusKey(this.containerEl); // a keyboard user stays where they were
    this.containerEl.empty();
    this.containerEl.appendChild(out);
    sdbRestoreFocus(out, focusKey);
    const wrap = out.querySelector('.sdb-table-wrap');
    if (wrap) wrap.scrollLeft = scroll;
  }

  async build(out, comp) {
    const fail = (message) => {
      throw new SdbBlockError(message);
    };
    this.exportData = null;
    const parsed = sdbParseBlock(this.source);
    if (!parsed.ok) fail(parsed.message);
    const block = parsed.block;
    this.dbName = block.db;
    if (this.plugin.whenReady) await this.plugin.whenReady;
    const got = await this.plugin.registry.get(block.db);
    if (!got.ok) fail(got.message);
    const db = got.db;
    const file = got.path.split('/').pop();
    const parseProblem = db.problems.find((p) => p.kind === 'parse');
    if (parseProblem) fail(`${file} can't be read: ${sdbProblemText(parseProblem)}`);
    const resolved = sdbResolveBlock(block, db);
    if (!resolved.ok) fail(resolved.message);
    const settings = resolved.settings;
    this.hasTemplate = typeof settings.template === 'string' || typeof settings.template_file === 'string';
    this.writable = settings.editable !== false && db.status === 'ok';
    const texts = await this.readTemplates(settings, fail);
    const run = sdbRunQuery(db, resolved.sql, resolved.params);
    if (!run.ok) fail(run.message);
    const rs = run.result;
    const info = sdbColumnInfo(db, rs, this.plugin.settings.dateFormat);
    const plugin = this.plugin.settings;
    // A header sort on a column the query no longer gives (say, after a rename) is dropped, not an error.
    if (this.state.sort && !rs.columns.some((c) => c.key === this.state.sort.key)) this.state.sort = undefined;
    const shaped = sdbShapeView(rs, info, settings, this.state, {
      rowsPerPage: plugin.rowsPerPage, cardFallbackColumns: plugin.cardFallbackColumns, isPhone: !!Platform.isPhone,
    });
    // Export CSV writes every row the block shows, in its order: the same shaping on one page (the row guard caps
    // results at 10,000).
    const whole = sdbShapeView(rs, info, settings, { ...this.state, page: 1 }, { rowsPerPage: SDB_MAX_ROWS * 20, cardFallbackColumns: 0, isPhone: false });
    this.exportData = { rs, info, shaped: whole, dbName: block.db, mainTable: rs.mainTable };
    if (db.status === 'readonly') sdbReadOnlyBanner(out, this.plugin, block.db, file, db);
    const edit = sdbEditContext(this.plugin, block.db, db, rs.mainTable, settings);
    this.renderBar(out, shaped, edit, settings, db, rs);
    const env = {
      app: this.plugin.app, sourcePath: this.ctx.sourcePath, settings: plugin, edit, imageSize: shaped.imageSize,
      onPage: (p) => {
        this.state.page = p;
        this.rerender();
      },
    };
    if (shaped.view === 'list') sdbRenderList(out, rs, info, shaped, env);
    else if (shaped.view === 'cards') sdbRenderCards(out, rs, info, shaped, env);
    else if (shaped.view === 'template') await sdbRenderTemplateView(out, rs, info, shaped, env, texts, comp);
    else sdbRenderTable(out, rs, info, shaped, env, (key) => this.sortBy(key));
  }

  // Inline text wins over a template note; a note is found like a link (a #heading or |alias is ignored) and
  // followed for changes.
  async readTemplates(settings, fail) {
    this.templatePaths = new Set();
    this.templateMissing = false;
    const texts = {};
    for (const part of SDB_TEMPLATE_PARTS) {
      if (typeof settings[part] === 'string') {
        texts[part] = settings[part];
        continue;
      }
      const ref = settings[`${part}_file`];
      if (typeof ref !== 'string') continue;
      const name = ref.replace(/^\[\[/, '').replace(/\]\]$/, '').split('|')[0].split('#')[0].trim();
      const f = this.plugin.app.metadataCache.getFirstLinkpathDest(name, this.ctx.sourcePath);
      if (!f) {
        this.templateMissing = true;
        fail(`Template note '${name}' not found`);
      }
      if (f.extension !== 'md') fail(`Template note '${name}' isn't a Markdown note`);
      this.templatePaths.add(f.path);
      texts[part] = await this.plugin.app.vault.cachedRead(f);
    }
    return texts;
  }

  renderBar(out, shaped, edit, settings, db, rs) {
    const bar = out.createDiv({ cls: 'sdb-bar' });
    // Add row: only when editable, not turned off, and the result has rows to add to (not COUNT(*)).
    const counting = rs.columns.length === 1 && rs.columns[0].source === null;
    if (edit.canEdit && settings.add_button !== false && !counting) {
      const t = db.tables.get(rs.mainTable);
      const add = bar.createEl('button', { cls: 'sdb-add', text: 'Add row', attr: { 'aria-label': `Add a row to ${rs.mainTable}` } });
      if (t && t.rows.length >= SDB_MAX_ROWS) {
        add.disabled = true;
        // Said in the bar, not only in a tooltip, which phones never show.
        bar.createSpan({ cls: 'sdb-add-limit sdb-muted', text: `${t.name} has ${SDB_MAX_ROWS} rows, the limit` });
      } else {
        add.addEventListener('click', () => edit.addRow());
      }
    }
    for (const [view, label, icon] of SDB_SWITCHES) {
      if (view === 'template' && !this.hasTemplate && !sdbAdvanced(this.plugin)) continue;
      const b = bar.createEl('button', { cls: 'sdb-switch', attr: { 'aria-label': label, title: label } });
      setIcon(b, icon);
      if (view === shaped.view) b.addClass('is-active');
      b.addEventListener('click', () => this.switchTo(view));
    }
    const more = bar.createEl('button', { cls: 'sdb-more', text: '⋯', attr: { 'aria-label': 'More', title: 'More' } });
    more.addEventListener('click', (e) => this.openMenu(e, db, rs.mainTable));
    if (shaped.fellBack) bar.createDiv({ cls: 'sdb-note', text: 'Shown as cards on a phone' });
    if (this.hint) out.createDiv({ cls: 'sdb-hint', text: this.hint });
  }

  // Open database, Export CSV, Undo delete when there is one, and Edit schema with advanced features on, unless the database is read-only (its
  // problems are fixed in the file). A block drawn in the database's own tab has no need of Open database.
  openMenu(e, db, table) {
    const menu = new Menu();
    const add = (title, icon, run) => menu.addItem((i) => i.setTitle(title).setIcon(icon).onClick(run));
    if (this.ctx.sourcePath) add('Open database', 'database', () => sdbOpenDatabase(this.plugin, this.dbName));
    add('Export CSV', 'download', () => sdbExportBlock(this.plugin, this));
    if (db.status === 'ok') sdbAddUndoItem(menu, this.plugin, this.dbName);
    if (sdbAdvanced(this.plugin) && db.status === 'ok') add('Edit schema', 'table-properties', () => this.plugin.openSchema(this.dbName, table));
    menu.showAtMouseEvent(e);
  }

  // Ascending, then descending, then off.
  sortBy(key) {
    const s = this.state.sort;
    if (!s || s.key !== key) this.state.sort = { key, desc: false };
    else if (!s.desc) this.state.sort = { key, desc: true };
    else this.state.sort = undefined;
    this.rerender();
  }

  // Shows the view now; writes view: into the block only when allowed and the block is unchanged (DESIGN §8.3).
  async switchTo(view) {
    if (view === 'template' && !this.hasTemplate) {
      this.hint = SDB_TEMPLATE_HINT;
      return this.rerender();
    }
    this.hint = null;
    this.state.view = view;
    await this.rerender();
    if (!this.writable) return undefined;
    // Writes go one at a time, and only the latest switch is written, so quick switches can't leave the note on an
    // older view than the screen. After a write the block's own text is the written one.
    this.writing = (this.writing || Promise.resolve()).then(async () => {
      if (this.state.view !== view) return;
      const section = this.ctx.getSectionInfo ? this.ctx.getSectionInfo(this.containerEl) : null;
      if (!section) return;
      const body = String(this.source).replace(/\r?\n$/, '');
      if (await sdbWriteBlockView(this.plugin.app, this.ctx.sourcePath, section, body, view)) {
        this.source = sdbSetBlockView(body.split('\n'), view).join('\n');
      }
    });
    return this.writing;
  }
}
/* @src src/plugin.js */
// The plugin: wires the settings (and their tab), the database registry, the save pipeline, the sdb code block, the
// database tab, the commands and the ribbon button together, and applies settings as they change.

class SimpleDbPlugin extends Plugin {
  async onload() {
    this.settings = sdbLoadSettings(await this.loadData());
    this.applied = sdbCopySettings(this.settings);
    this.registry = new SdbRegistry(this.app, () => this.settings);
    // Indexed once the layout is ready, so the start-up flood of create events isn't taken for new files. Blocks
    // drawn before then wait for it.
    let ready;
    this.whenReady = new Promise((r) => {
      ready = r;
    });
    this.app.workspace.onLayoutReady(() => {
      this.registry.index();
      this.registry.listen(this);
      // After the registry's own handlers, so the index is already up to date.
      this.registerEvent(this.app.vault.on('rename', (f, oldPath) => {
        sdbDeletedFollow(this, oldPath, f.path);
        return this.followRename(f, oldPath);
      }));
      this.registerEvent(this.app.vault.on('delete', () => this.followDelete()));
      sdbFollowNotes(this);
      sdbSyncQuickEntry(this);
      this.register(this.registry.onChange(() => sdbSyncQuickEntry(this)));
      ready();
    });
    this.registerMarkdownCodeBlockProcessor('sdb', (source, el, ctx) => ctx.addChild(new SdbBlock(this, source, el, ctx)));
    this.registerView(SDB_DATABASE_VIEW, (leaf) => new SdbDatabaseView(leaf, this));
    this.registerExtensions(['sdb'], SDB_DATABASE_VIEW);
    sdbRegisterCommands(this);
    this.addRibbonIcon('database', 'Simple DB', () => (sdbAdvanced(this) ? sdbOpenDefault(this) : sdbOpenDatabaseList(this)));
    this.addSettingTab(new SdbSettingTab(this.app, this));
  }

  async saveSettings() {
    await this.updateSettings({});
  }

  /**
   * Change settings, save them, and apply what changed (compared with the settings last applied): a new folder
   * re-indexes and re-renders the databases that came or went; display settings and Show advanced features re-render every block and tab; the hidden
   * list re-registers Add row commands.
   */
  async updateSettings(patch) {
    Object.assign(this.settings, patch);
    await this.saveData(this.settings);
    const old = this.applied;
    const now = this.settings;
    this.applied = sdbCopySettings(now);
    if (sdbFolderOf(old) !== sdbFolderOf(now)) {
      const before = [...this.registry.names.keys()];
      for (const path of [...this.registry.cache.keys()]) this.registry.forget(path);
      this.registry.index();
      sdbSyncQuickEntry(this);
      for (const name of new Set(before.concat([...this.registry.names.keys()]))) this.registry.emit(name);
    } else if (['showAdvanced', 'rowsPerPage', 'dateFormat', 'cardFallbackColumns', 'blockWebImages'].some((k) => old[k] !== now[k])) {
      for (const name of this.registry.names.keys()) this.registry.emit(name);
    }
    if (JSON.stringify(old.hiddenQuickEntry) !== JSON.stringify(now.hiddenQuickEntry)) sdbSyncQuickEntry(this);
  }

  /** The default database and the hidden list follow a database file's rename; leaving the folder is a delete. */
  async followRename(file, oldPath) {
    if (!this.registry.isDatabasePath(oldPath)) return;
    if (!this.registry.isDatabasePath(file.path)) return this.followDelete();
    const from = sdbDatabaseName(oldPath);
    const to = sdbDatabaseName(file.path);
    if (from === to || this.registry.names.has(from)) return undefined;
    const patch = {};
    if (this.settings.defaultDatabase === from) patch.defaultDatabase = to;
    if (this.settings.hiddenQuickEntry.includes(from)) patch.hiddenQuickEntry = this.settings.hiddenQuickEntry.map((n) => (n === from ? to : n));
    if (Object.keys(patch).length) await this.updateSettings(patch);
    return undefined;
  }

  /** A default database whose file has gone falls back to none. */
  async followDelete() {
    const d = this.settings.defaultDatabase;
    if (d !== '' && !this.registry.names.has(d)) await this.updateSettings({ defaultDatabase: '' });
  }

  /** Open the row form: pk null for a new row. Returns the modal. */
  openRowForm(dbName, tableName, pk, options = {}) {
    const m = new SdbRowFormModal(this, dbName, tableName, pk, options);
    m.open();
    return m;
  }

  /** Delete a row at once, with Undo. Resolves to whether it was deleted. */
  deleteRow(dbName, tableName, pk) {
    return sdbDeleteRowWithUndo(this, dbName, tableName, pk);
  }

  /** Open the Validate panel for a database. Returns the modal. */
  openValidate(dbName) {
    const m = new SdbValidateModal(this, dbName);
    m.open();
    return m;
  }

  /** Open the schema editor for a database, on a table. Returns the modal. */
  openSchema(dbName, tableName) {
    const m = new SdbSchemaModal(this, dbName, tableName);
    m.open();
    return m;
  }

  /** The one entry point for changing a database: see sdbSave. */
  save(name, mutate, options) {
    return sdbSave(this.registry, this.settings, name, mutate, options);
  }
}
module.exports = SimpleDbPlugin;
