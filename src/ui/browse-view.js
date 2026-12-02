// Browse table (SPEC §10, DESIGN §11): a full tab showing every row of one table. It hosts an ordinary SdbBlock over
// SELECT * FROM <table>, so sorting, pages, editing and Add row all work as in a note. There is no note behind it,
// so the view switcher changes the view without writing anywhere.

const SDB_BROWSE_VIEW = 'sdb-browse';

/** A database name as YAML that reads back as that same text: bare when safe, quoted otherwise. */
function sdbYamlName(name) {
  const s = String(name);
  if (/^[A-Za-z0-9_][A-Za-z0-9_.-]*$/.test(s)) {
    try {
      if (YAML.parse(s) === s) return s;
    } catch (e) {
      // quoted below
    }
  }
  return JSON.stringify(s);
}

/** The block text Browse table shows. */
function sdbBrowseSource(dbName, tableName) {
  return `db: ${sdbYamlName(dbName)}\nsql: SELECT * FROM ${tableName}\n`;
}

class SdbBrowseView extends ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.db = null;
    this.table = null;
    this.block = null;
  }

  getViewType() {
    return SDB_BROWSE_VIEW;
  }

  getDisplayText() {
    return this.table ? `${this.table} (${this.db})` : 'Browse table';
  }

  getIcon() {
    return 'table';
  }

  async setState(state, result) {
    if (state && typeof state.db === 'string' && typeof state.table === 'string') {
      this.db = state.db;
      this.table = state.table;
      this.draw();
    }
    if (super.setState) await super.setState(state, result);
  }

  getState() {
    return { db: this.db, table: this.table };
  }

  draw() {
    if (this.block) this.removeChild(this.block);
    const content = this.containerEl.children[1];
    content.empty();
    content.addClass('sdb-browse');
    const el = content.createDiv();
    const ctx = { sourcePath: '', getSectionInfo: () => null };
    this.block = this.addChild(new SdbBlock(this.plugin, sdbBrowseSource(this.db, this.table), el, ctx));
  }
}
