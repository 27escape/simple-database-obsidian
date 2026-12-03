// Delete (SPEC §5 "Delete behaviour", DESIGN §9.2): refused while other rows refer to the row (on_delete: restrict,
// the only rule in v1), with those rows listed; otherwise confirmed, then deleted in one save. Deletes are permanent.

class SdbDeleteModal extends Modal {
  constructor(plugin, dbName, tableName, pk) {
    super(plugin.app);
    this.plugin = plugin;
    this.dbName = dbName;
    this.tableName = tableName;
    this.pk = pk;
    this.saving = Promise.resolve();
    this.ready = new Promise((r) => {
      this.markReady = r;
    });
  }

  onOpen() {
    this.modalEl.addClass('sdb-modal');
    this.titleEl.setText('Delete row');
    this.load().catch((e) => this.message(`Simple DB couldn't plan this delete: ${e && e.message ? e.message : e}`)).finally(() => this.markReady());
  }

  message(text) {
    this.contentEl.empty();
    this.contentEl.createEl('p', { text });
    this.buttons(false);
  }

  buttons(withDelete) {
    const bar = this.contentEl.createDiv({ cls: 'modal-button-container' });
    bar.createEl('button', { text: withDelete ? 'Cancel' : 'Close' }).addEventListener('click', () => this.close());
    if (!withDelete) return;
    const del = bar.createEl('button', { cls: 'mod-warning', text: 'Delete' });
    let error = null;
    del.addEventListener('click', () => {
      if (del.disabled) return;
      del.disabled = true;
      this.saving = sdbSaveOrAsk(this.plugin, this.dbName, (d) => sdbDeleteRow(d, this.tableName, this.pk)).then((res) => {
        if (res.ok) this.close();
        else {
          del.disabled = false;
          if (!error) error = this.contentEl.createEl('p', { cls: 'sdb-form-error', attr: { role: 'alert' } });
          error.setText(res.message);
        }
      });
    });
  }

  async load() {
    const got = await this.plugin.registry.get(this.dbName);
    if (!got.ok) return this.message(got.message);
    const db = got.db;
    if (db.status === 'readonly') return this.message(`${got.path.split('/').pop()} has problems, so it can't be changed`);
    const plan = sdbPlanDelete(db, this.tableName, this.pk);
    if (!plan.row) return this.message('That row no longer exists');
    this.contentEl.empty();
    if (plan.message) {
      this.contentEl.createEl('p', { text: plan.message });
      const ul = this.contentEl.createEl('ul', { cls: 'sdb-blockers' });
      for (const b of plan.blockers) {
        const t = db.tables.get(b.table);
        for (const key of b.keys) ul.createEl('li', { text: `${b.table}: ${sdbRowName(t, sdbFindRow(t, key))}` });
      }
      this.buttons(false);
      return undefined;
    }
    this.contentEl.createEl('p', { text: `Delete row ${this.pk} from ${this.tableName}? This can't be undone.` });
    this.buttons(true);
    return undefined;
  }
}

/** A row's name for lists: its first text field with a value, else its key. */
function sdbRowName(table, row) {
  if (!row) return '';
  const f = table.fields.find((x) => x.type === 'text' && typeof row.values[x.name] === 'string' && row.values[x.name] !== '');
  return f ? row.values[f.name] : String(table.primaryKey ? row.values[table.primaryKey] : '');
}
