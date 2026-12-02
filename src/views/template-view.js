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
