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
