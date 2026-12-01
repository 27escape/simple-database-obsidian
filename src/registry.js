// The database registry (DESIGN §3, §6.4): the only thing that reads database files. It indexes database names to
// paths, refuses duplicate names (SPEC §3), loads each file on first use, caches it by path, and follows vault
// changes. Writing is the save pipeline's job.

class SdbRegistry {
  /** getSettings() returns the current settings, so a changed folder is used at the next index(). */
  constructor(app, getSettings) {
    this.app = app;
    this.getSettings = getSettings;
    this.names = new Map(); // name -> sorted paths
    this.cache = new Map(); // path -> { text, db }
    this.listeners = new Set();
    this.generation = new Map(); // path -> count of forgets, so a load that raced a change isn't cached
    this.ownWrites = new Map(); // path -> hashes of texts the save pipeline wrote, not yet seen as modify events
    this.saveQueue = new Map(); // path -> the last save's promise (save-pipeline.js)
  }

  /** Call cb(name) on every change to a database. Returns a function that stops it. */
  onChange(cb) {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  // A listener that throws is logged and skipped: it must never fail a save that is already written.
  emit(name) {
    for (const cb of [...this.listeners]) {
      try {
        cb(name);
      } catch (e) {
        console.error('Simple DB: a change listener failed', e);
      }
    }
  }

  /** The save pipeline calls this just before it writes the file, so the modify event that write causes is ignored. */
  noteOwnWrite(path, text) {
    const hashes = this.ownWrites.get(path) || [];
    hashes.push(sdbHash(text));
    this.ownWrites.set(path, hashes.slice(-8));
  }

  /** Follow vault changes to database files. plugin.registerEvent removes the handlers on unload. */
  listen(plugin) {
    const vault = this.app.vault;
    plugin.registerEvent(vault.on('create', (f) => this.onCreateOrDelete(f)));
    plugin.registerEvent(vault.on('delete', (f) => this.onCreateOrDelete(f)));
    plugin.registerEvent(vault.on('rename', (f, oldPath) => this.onRename(f, oldPath)));
    plugin.registerEvent(vault.on('modify', (f) => this.onModify(f)));
  }

  onCreateOrDelete(file) {
    if (!file || !this.isDatabasePath(file.path)) return;
    this.forget(file.path);
    this.index();
    this.emit(sdbDatabaseName(file.path));
  }

  // A rename counts when either path is a database path, so moving a file into or out of the folder is noticed.
  onRename(file, oldPath) {
    const paths = [oldPath, file && file.path].filter((p) => this.isDatabasePath(p));
    if (paths.length === 0) return;
    this.forget(oldPath);
    this.forget(file.path);
    this.index();
    for (const name of new Set(paths.map(sdbDatabaseName))) this.emit(name);
  }

  // The plugin's own writes are not changes. In real Obsidian the event, and this read, can finish after the next
  // queued save has stored newer text, so the text is matched against every write not yet seen, not just the cache.
  async onModify(file) {
    if (!file || !this.isDatabasePath(file.path)) return;
    if (this.cache.has(file.path)) {
      let hash = null;
      try {
        hash = sdbHash(await this.app.vault.read(file));
      } catch (e) {
        // Unreadable: treat it as a change, so the next get() reports the problem.
      }
      const own = this.ownWrites.get(file.path) || [];
      const i = own.indexOf(hash);
      if (i >= 0) {
        own.splice(i, 1);
        return;
      }
      const now = this.cache.get(file.path);
      if (now && hash === now.db.sourceHash) return;
    }
    this.forget(file.path);
    this.emit(sdbDatabaseName(file.path));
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

  /**
   * The database called name: { ok: true, db, path }, or { ok: false, reason, message } with reason 'unknown',
   * 'duplicate' or 'read'. Loads it on first use.
   */
  async get(name) {
    const paths = this.names.get(name);
    const unknown = { ok: false, reason: 'unknown', message: `No database named ${name}` };
    if (!paths) return unknown;
    if (paths.length > 1) {
      const all = `${paths.slice(0, -1).join(', ')} and ${paths[paths.length - 1]}`;
      return { ok: false, reason: 'duplicate', message: `Two files are named ${name}: ${all}. Rename one of them.` };
    }
    const path = paths[0];
    let entry = this.cache.get(path);
    if (!entry) {
      const file = this.app.vault.getAbstractFileByPath(path);
      if (!(file instanceof TFile)) return unknown;
      const gen = this.generation.get(path) || 0;
      let text;
      try {
        text = await this.app.vault.cachedRead(file);
      } catch (e) {
        return { ok: false, reason: 'read', message: `${file.name} couldn't be read: ${e && e.message ? e.message : e}` };
      }
      // Another load may have finished while this one waited; a change during the read means the text is old.
      entry = this.cache.get(path);
      if (!entry) {
        entry = { text, db: sdbLoadDatabase(text, name, path) };
        if ((this.generation.get(path) || 0) === gen) this.cache.set(path, entry);
      }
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
    this.generation.set(path, (this.generation.get(path) || 0) + 1);
  }
}

/** The database name of a path: the file name without its .yaml or .yml extension. */
function sdbDatabaseName(path) {
  return String(path).split('/').pop().replace(/\.ya?ml$/, '');
}
