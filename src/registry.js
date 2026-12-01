// The database registry (DESIGN §3, §6.4): the only thing that reads database files. It indexes database names to
// paths, refuses duplicate names (SPEC §3), loads each file on first use and caches it by path. Writing is the save
// pipeline's job.

class SdbRegistry {
  /** getSettings() returns the current settings, so a changed folder is used at the next index(). */
  constructor(app, getSettings) {
    this.app = app;
    this.getSettings = getSettings;
    this.names = new Map(); // name -> sorted paths
    this.cache = new Map(); // path -> { text, db }
  }

  /** True for a .yaml or .yml file in the database folder or below it. */
  isDatabasePath(path) {
    const folder = sdbFolderOf(this.getSettings());
    return typeof path === 'string' && path.startsWith(folder + '/') && /\.ya?ml$/.test(path);
  }

  /** Rebuild the name index from the vault's files. */
  index() {
    const names = new Map();
    for (const f of this.app.vault.getFiles()) {
      if (!(f instanceof TFile) || !this.isDatabasePath(f.path)) continue;
      if (!names.has(f.basename)) names.set(f.basename, []);
      names.get(f.basename).push(f.path);
    }
    for (const paths of names.values()) paths.sort(sdbCompareCodePoints);
    this.names = names;
  }

  /** Every database name with its paths, sorted by name. duplicate: more than one file has the name. */
  list() {
    return [...this.names.keys()].sort(sdbCompareCodePoints)
      .map((name) => ({ name, paths: this.names.get(name).slice(), duplicate: this.names.get(name).length > 1 }));
  }

  /** The database called name: { ok: true, db, path }, or { ok: false, message }. Loads it on first use. */
  async get(name) {
    const paths = this.names.get(name);
    if (!paths) return { ok: false, message: `No database named ${name}` };
    if (paths.length > 1) {
      const all = `${paths.slice(0, -1).join(', ')} and ${paths[paths.length - 1]}`;
      return { ok: false, message: `Two files are named ${name}: ${all}. Rename one of them.` };
    }
    const path = paths[0];
    let entry = this.cache.get(path);
    if (!entry) {
      const file = this.app.vault.getAbstractFileByPath(path);
      if (!(file instanceof TFile)) return { ok: false, message: `No database named ${name}` };
      const text = await this.app.vault.cachedRead(file);
      // Another load may have finished while this one waited.
      entry = this.cache.get(path) || { text, db: sdbLoadDatabase(text, name, path) };
      this.cache.set(path, entry);
    }
    return { ok: true, db: entry.db, path };
  }

  /** The cached { text, db } for a path, if loaded. */
  entry(path) {
    return this.cache.get(path);
  }

  store(path, text, db) {
    this.cache.set(path, { text, db });
  }

  forget(path) {
    this.cache.delete(path);
  }
}
