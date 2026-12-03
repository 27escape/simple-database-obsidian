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
