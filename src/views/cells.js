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
