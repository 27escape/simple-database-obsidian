// Keyboard and screen-reader helpers (SPEC §9 "Keyboard, screen readers and touch", DESIGN §12).

let sdbIdCount = 0;

/** A new element id, unique in the whole plugin: `${prefix}-${n}`. */
function sdbNextId(prefix) {
  sdbIdCount += 1;
  return `${prefix}-${sdbIdCount}`;
}

/**
 * Make el reachable with Tab and let Enter or Space act as a tap. Only keys aimed at el itself count, so keys typed
 * in an input inside it (an inline editor) don't act again. role is set only when given: a cell, header, list item
 * or card keeps its own meaning.
 */
function sdbActivatable(el, fn, role) {
  el.setAttr('tabindex', '0');
  if (role) el.setAttr('role', role);
  el.addEventListener('keydown', (e) => {
    if (e.target !== el || sdbComposing(e)) return;
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    fn(e);
  });
  return el;
}
