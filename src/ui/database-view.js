// Opening a database (SPEC §10): what its tab shows. The default query, else the first saved query that needs no
// parameters, else default_table, else the first table, each in an ordinary sdb block.

/** { query: name } | { table: name } | { empty: true } for a loaded database. */
function sdbOpeningChoice(db) {
  const usable = (q) => q && typeof q.sql === 'string' && q.sql.trim() !== '' && sdbQueryParams(q.sql).length === 0;
  if (typeof db.defaultQuery === 'string' && usable(db.queries.get(db.defaultQuery))) return { query: db.defaultQuery };
  for (const q of db.queries.values()) if (usable(q)) return { query: q.name };
  if (typeof db.defaultTable === 'string' && db.tables.has(db.defaultTable)) return { table: db.defaultTable };
  const first = db.tables.keys().next();
  return first.done ? { empty: true } : { table: first.value };
}

/** The block text for a choice: the saved query by name, or every row of the table, as Browse table shows it. */
function sdbOpeningSource(dbName, choice) {
  if (choice.query) return `db: ${sdbYamlName(dbName)}\nquery: ${sdbYamlName(choice.query)}\n`;
  return sdbBrowseSource(dbName, choice.table);
}

const SDB_DATABASE_VIEW = 'sdb-database';

/**
 * The tab a .sdb file opens in (clicked in the file explorer, a link, the sidebar button). It hosts an ordinary
 * SdbBlock, as Browse table does; the view switcher changes the view without writing anywhere.
 */
class SdbDatabaseView extends FileView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.block = null;
    this.title = null;
    this.drawing = 0;
  }

  getViewType() {
    return SDB_DATABASE_VIEW;
  }

  getIcon() {
    return 'database';
  }

  getDisplayText() {
    if (this.title) return this.title;
    return this.file ? this.file.basename : 'Database';
  }

  canAcceptExtension(extension) {
    return extension === 'sdb';
  }

  async onLoadFile() {
    await this.draw();
  }

  async onUnloadFile() {
    this.clear();
  }

  async onRename() {
    await this.draw();
  }

  clear() {
    if (this.block) this.removeChild(this.block);
    this.block = null;
    this.title = null;
    this.contentEl.empty();
  }

  message(text) {
    return this.contentEl.createDiv({ cls: 'sdb-database-message', text });
  }

  /** Choose what to show for the current file and show it. A newer draw wins over one still waiting. */
  async draw() {
    const run = ++this.drawing;
    await this.plugin.whenReady;
    if (run !== this.drawing) return;
    this.clear();
    this.contentEl.addClass('sdb-database');
    const file = this.file;
    if (!file) return;
    const registry = this.plugin.registry;
    if (!registry.isDatabasePath(file.path)) {
      this.message(`${file.name} is outside the database folder (${sdbFolderOf(this.plugin.settings)}/), so Simple DB doesn't read it`);
      this.updateHeader();
      return;
    }
    const name = sdbDatabaseName(file.path);
    const got = await registry.get(name);
    if (run !== this.drawing) return;
    let choice = null;
    if (got.ok && !got.db.problems.some((p) => p.kind === 'parse')) {
      choice = sdbOpeningChoice(got.db);
      if (choice.empty) {
        this.message(`${name} has no tables yet`);
        const b = this.contentEl.createEl('button', { cls: 'sdb-database-schema', text: 'Edit schema' });
        b.addEventListener('click', () => this.plugin.openSchema(name, undefined));
        this.updateHeader();
        return;
      }
      this.title = `${choice.query || choice.table} (${name})`;
    }
    // A file that can't be read, or a duplicate name: the block shows its usual error box.
    const source = choice ? sdbOpeningSource(name, choice) : `db: ${sdbYamlName(name)}\nsql: SELECT * FROM t\n`;
    const el = this.contentEl.createDiv();
    const ctx = { sourcePath: '', getSectionInfo: () => null };
    this.block = this.addChild(new SdbBlock(this.plugin, source, el, ctx));
    this.updateHeader();
  }

  updateHeader() {
    if (this.leaf && typeof this.leaf.updateHeader === 'function') this.leaf.updateHeader();
  }
}

/** Open a database in its tab, or bring forward the tab already showing it. null (after a notice) if it can't. */
async function sdbOpenDatabase(plugin, name) {
  const paths = plugin.registry.names.get(name);
  if (!paths || paths.length !== 1) {
    const got = await plugin.registry.get(name);
    new Notice(got.ok ? `No database named ${name}` : got.message);
    return null;
  }
  const path = paths[0];
  const ws = plugin.app.workspace;
  const open = ws.getLeavesOfType(SDB_DATABASE_VIEW).find((l) => l.view && l.view.file && l.view.file.path === path);
  if (open) {
    ws.revealLeaf(open);
    return open.view;
  }
  const file = plugin.app.vault.getAbstractFileByPath(path);
  if (!(file instanceof TFile)) {
    new Notice(`No database named ${name}`);
    return null;
  }
  const leaf = ws.getLeaf('tab');
  await leaf.openFile(file);
  return leaf.view;
}
