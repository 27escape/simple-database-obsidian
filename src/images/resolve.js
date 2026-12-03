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
