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
