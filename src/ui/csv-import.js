// Import CSV into table (SPEC §9, the M9 design): choose a .csv, a database and a table, then a preview showing the
// mapping, warnings, failing rows, renumbered ids and resolved refs. Import saves the valid rows in one save, which
// runs the import again on the latest data and refuses if the outcome differs; the preview then redraws.

const SDB_CSV_CHANGED = 'The database changed while the preview was open; check the preview again';
const SDB_CSV_MAX_BYTES = 5 * 1024 * 1024;

class SdbCsvImportModal extends Modal {
  /** opts: { file (TFile), dbName, tableName, rows (the parsed CSV, header first) }. */
  constructor(plugin, opts) {
    super(plugin.app);
    this.plugin = plugin;
    this.opts = opts;
    this.preview = null;
    this.label = opts.tableName; // the table's name on screen, once the database is read
    this.saving = Promise.resolve();
    this.ready = Promise.resolve();
  }

  onOpen() {
    this.modalEl.addClass('sdb-modal', 'sdb-csv');
    this.drawTitle();
    this.ready = this.draw().catch((e) => this.fail(`Simple DB couldn't preview this import: ${e && e.message ? e.message : e}`));
  }

  drawTitle() {
    this.titleEl.setText(`Import ${this.opts.file.name} into ${this.label}`);
  }

  onClose() {
    this.contentEl.empty();
  }

  fail(text) {
    const el = this.contentEl;
    el.empty();
    el.createDiv({ cls: 'sdb-form-error', attr: { role: 'alert' }, text });
    this.buttons(null);
  }

  // The preview against the database as it is now.
  async draw() {
    const { dbName, tableName, rows } = this.opts;
    const got = await this.plugin.registry.get(dbName);
    if (!got.ok) return this.fail(got.message);
    const t = got.db.tables.get(tableName);
    if (t) this.label = sdbTableLabel(t);
    this.drawTitle();
    const nameOf = (field) => sdbColumnLabel(t.fields.find((f) => f.name === field));
    this.now = new Date();
    const pv = sdbCsvPreview(got.db, tableName, rows, this.now);
    this.preview = pv;
    if (!pv.ok) return this.fail(pv.message);
    const el = this.contentEl;
    el.empty();
    const word = (n, one, many) => `${n} ${n === 1 ? one : many}`;
    el.createDiv({ cls: 'sdb-csv-summary', text: `${word(pv.valid, 'row', 'rows')} ready, ${pv.failed} ${pv.failed === 1 ? 'fails' : 'fail'}` });
    const map = el.createDiv({ cls: 'sdb-csv-mapping' });
    for (const m of pv.mapping) if (m.field) map.createDiv({ text: `${nameOf(m.field)} ← ${m.column}` });
    const ignored = pv.mapping.filter((m) => !m.field).map((m) => m.column || '(no name)');
    if (ignored.length) map.createDiv({ cls: 'sdb-muted', text: `Ignored: ${ignored.join(', ')}` });
    for (const w of pv.warnings) el.createDiv({ cls: 'sdb-csv-warning', text: w });
    if (pv.limit) el.createDiv({ cls: 'sdb-csv-limit', text: pv.limit });
    const section = (cls, heading, lines) => {
      if (!lines.length) return;
      el.createDiv({ cls: 'sdb-csv-heading', text: heading });
      const box = el.createDiv({ cls: cls });
      for (const line of lines) box.createDiv({ text: line });
    };
    const bad = pv.rows.filter((r) => !r.ok);
    const ok = pv.rows.filter((r) => r.ok);
    section('sdb-csv-failed', 'Rows that fail', bad.map((r) => `Row ${r.line}: ${r.errors.join('; ')}`));
    section('sdb-csv-notes', 'Renumbered', ok.filter((r) => r.note).map((r) => r.note));
    const keyName = t.primaryKey ? nameOf(t.primaryKey) : 'key';
    section('sdb-csv-ready', 'Rows to import', ok.map((r) => `Row ${r.line}, ${keyName} ${r.key}${r.resolved.length ? `: ${r.resolved.join('; ')}` : ''}`));
    this.buttons(pv);
    return undefined;
  }

  buttons(pv) {
    const bar = this.contentEl.createDiv({ cls: 'modal-button-container' });
    bar.createEl('button', { text: 'Cancel' }).addEventListener('click', () => this.close());
    if (!pv) return;
    const go = bar.createEl('button', { cls: 'mod-cta', text: `Import ${sdbCountWord(pv.valid, 'row')}` });
    go.disabled = pv.valid === 0 || !!pv.limit;
    go.addEventListener('click', () => {
      if (go.disabled) return;
      go.disabled = true;
      this.saving = this.save(go);
    });
  }

  async save(go) {
    const { dbName, tableName, rows } = this.opts;
    const preview = this.preview;
    const now = this.now;
    const res = await sdbSaveOrAsk(this.plugin, dbName, (d) => {
      const r = sdbCsvImportInto(d, tableName, rows, now);
      if (!sdbCsvSameOutcome(r, preview)) throw new Error(SDB_CSV_CHANGED);
    });
    if (res.ok) {
      new Notice(`Imported ${sdbCountWord(preview.valid, 'row')} into ${this.label}`);
      this.close();
      return;
    }
    if (String(res.message).includes(SDB_CSV_CHANGED)) {
      await this.draw();
      const el = this.contentEl;
      el.insertBefore(el.createDiv({ cls: 'sdb-form-error', attr: { role: 'alert' }, text: SDB_CSV_CHANGED }), el.childNodes[0]);
      return;
    }
    go.disabled = false;
    this.contentEl.createDiv({ cls: 'sdb-form-error', attr: { role: 'alert' }, text: res.message });
  }
}

/** The vault's .csv files, newest first: their paths. */
function sdbCsvFiles(plugin) {
  const mtime = (f) => (f.stat && f.stat.mtime) || 0;
  return plugin.app.vault.getFiles().filter((f) => f.extension.toLowerCase() === 'csv')
    .sort((a, b) => mtime(b) - mtime(a) || sdbCompareCodePoints(a.path, b.path)).map((f) => f.path);
}

/** A CSV file's rows, its headings first: { ok, file, rows } or { ok: false, message }. */
async function sdbReadCsvFile(plugin, path) {
  const fail = (message) => ({ ok: false, message });
  const file = plugin.app.vault.getAbstractFileByPath(path);
  if (!file) return fail(`${path} no longer exists`);
  if (file.stat && file.stat.size > SDB_CSV_MAX_BYTES) return fail(`${file.name} is over 5 MB`);
  let text;
  try {
    text = await plugin.app.vault.read(file);
  } catch (e) {
    return fail(`${file.name} couldn't be read: ${e && e.message ? e.message : e}`);
  }
  if (text.length > SDB_CSV_MAX_BYTES) return fail(`${file.name} is over 5 MB`);
  const parsed = sdbParseCsv(text);
  return parsed.ok ? { ok: true, file, rows: parsed.rows } : fail(parsed.message);
}

/** Import CSV into table: a .csv (newest first), then a database and a table unless into names them, then the preview. */
function sdbImportCsvCommand(plugin, into) {
  new SdbPickModal(plugin.app, {
    title: into ? 'Import a CSV file' : 'Import CSV into table',
    placeholder: 'CSV file',
    items: sdbCsvFiles(plugin).map((path) => ({ label: path, value: path })),
    actions: { primary: (path) => sdbImportCsvFrom(plugin, path, into) },
    primaryHint: 'choose',
    empty: 'No CSV files in the vault',
  }).open();
}

async function sdbImportCsvFrom(plugin, path, into) {
  const read = await sdbReadCsvFile(plugin, path);
  if (!read.ok) {
    new Notice(read.message);
    return;
  }
  const { file, rows } = read;
  if (into) {
    new SdbCsvImportModal(plugin, { file, ...into, rows }).open();
    return;
  }
  sdbChooseDatabase(plugin, {
    title: `Import ${file.name} into`,
    primaryHint: 'choose',
    primary: async (dbName) => {
      const db = await sdbGetOrNotice(plugin, dbName, { readable: true });
      if (!db) return;
      if (db.status !== 'ok') {
        const got = await plugin.registry.get(dbName);
        new Notice(`${got.path.split('/').pop()} has problems, so it can't be changed; see Validate database`);
        return;
      }
      sdbWithTable(plugin, dbName, { preferDefault: false }, (tableName) => {
        new SdbCsvImportModal(plugin, { file, dbName, tableName, rows }).open();
      });
    },
  });
}
