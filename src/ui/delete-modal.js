// Deleting a row (SPEC §14.7, DESIGN §9.2): at once, in one save, with a notice offering Undo for a few seconds. It is
// refused while other rows refer to the row (on_delete: restrict, the only rule in v1), with those rows listed.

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
  const notice = new Notice(`Deleted ${title}`, SDB_UNDO_MS);
  const undo = notice.noticeEl.createEl('button', { cls: 'sdb-undo', text: 'Undo' });
  undo.addEventListener('click', async () => {
    if (undo.disabled) return;
    undo.disabled = true;
    notice.hide();
    const back = await sdbSaveOrAsk(plugin, dbName, (d) => sdbRestoreRow(d, tableName, removed));
    if (!back.ok) new Notice(`Couldn't undo: ${back.message.replace(/^The change wasn't saved: /, '')}`);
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
