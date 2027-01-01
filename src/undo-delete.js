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
