// The sdb code block (SPEC §7–§9, DESIGN §8.1): read the block, find the database, run the query and draw the view,
// with the bar (Add row, the view buttons and one menu), a banner over a read-only database, and the red error box for anything that stops it.
// Re-renders when its database or a template note changes, keeping its page, sort and view. Never throws.

/** A problem that stops the block; its message goes in the error box. */
class SdbBlockError extends Error {}

const SDB_SWITCHES = [['table', 'Table', 'table'], ['list', 'List', 'list'], ['cards', 'Cards', 'layout-grid'], ['template', 'Template', 'file-text']];
const SDB_TEMPLATE_HINT = 'Add template: to this block to use the template view';

class SdbBlock extends MarkdownRenderChild {
  constructor(plugin, source, el, ctx) {
    super(el);
    this.plugin = plugin;
    this.source = source;
    this.ctx = ctx;
    this.state = { page: 1 };
    this.dbName = null;
    this.templatePaths = new Set();
    this.hint = null;
    this.token = 0;
    this.rendering = Promise.resolve();
  }

  onload() {
    this.register(this.plugin.registry.onChange((name) => {
      if (this.dbName !== null && name === this.dbName) this.rerender();
    }));
    // A template note changed, renamed or deleted, or a missing one appeared (it may be the one the block names).
    const vault = this.plugin.app.vault;
    this.registerEvent(vault.on('modify', (f) => {
      if (f && this.templatePaths.has(f.path)) this.rerender();
    }));
    this.registerEvent(vault.on('rename', (f, oldPath) => {
      if (this.templatePaths.has(oldPath) || this.templateMissing) this.rerender();
    }));
    this.registerEvent(vault.on('delete', (f) => {
      if (f && this.templatePaths.has(f.path)) this.rerender();
    }));
    this.registerEvent(vault.on('create', () => {
      if (this.templateMissing) this.rerender();
    }));
    this.rerender();
  }

  // A render still running when the block unloads must not fill it afterwards.
  onunload() {
    this.token++;
    this.shown = null;
  }

  rerender() {
    this.rendering = this.render();
    return this.rendering;
  }

  // Builds into a fresh element and swaps it in, so an older render that finishes late never wins. Each render has
  // its own child component for what the Markdown renderer adds (embeds, other blocks), unloaded when replaced.
  async render() {
    const token = ++this.token;
    const out = this.containerEl.ownerDocument.createElement('div');
    out.addClass('sdb-block');
    const comp = this.addChild(new Component());
    try {
      await this.build(out, comp);
    } catch (e) {
      out.empty();
      const known = e instanceof SdbBlockError || e instanceof SdbTemplateError;
      out.createDiv({ cls: 'sdb-error', text: known ? e.message : `Simple DB couldn't show this block: ${e && e.message ? e.message : e}` });
    }
    if (token !== this.token) {
      this.removeChild(comp);
      return;
    }
    if (this.shown) this.removeChild(this.shown);
    this.shown = comp;
    const oldWrap = this.containerEl.querySelector('.sdb-table-wrap');
    const scroll = oldWrap ? oldWrap.scrollLeft : 0;
    const focusKey = sdbFocusKey(this.containerEl); // a keyboard user stays where they were
    this.containerEl.empty();
    this.containerEl.appendChild(out);
    sdbRestoreFocus(out, focusKey);
    const wrap = out.querySelector('.sdb-table-wrap');
    if (wrap) wrap.scrollLeft = scroll;
  }

  async build(out, comp) {
    const fail = (message) => {
      throw new SdbBlockError(message);
    };
    this.exportData = null;
    const parsed = sdbParseBlock(this.source);
    if (!parsed.ok) fail(parsed.message);
    const block = parsed.block;
    this.dbName = block.db;
    if (this.plugin.whenReady) await this.plugin.whenReady;
    const got = await this.plugin.registry.get(block.db);
    if (!got.ok) fail(got.message);
    const db = got.db;
    const file = got.path.split('/').pop();
    const parseProblem = db.problems.find((p) => p.kind === 'parse');
    if (parseProblem) fail(`${file} can't be read: ${sdbProblemText(parseProblem)}`);
    const resolved = sdbResolveBlock(block, db);
    if (!resolved.ok) fail(resolved.message);
    const settings = resolved.settings;
    this.hasTemplate = typeof settings.template === 'string' || typeof settings.template_file === 'string';
    this.writable = settings.editable !== false && db.status === 'ok';
    const texts = await this.readTemplates(settings, fail);
    const run = sdbRunQuery(db, resolved.sql, resolved.params);
    if (!run.ok) fail(run.message);
    const rs = run.result;
    const info = sdbColumnInfo(db, rs, this.plugin.settings.dateFormat);
    const plugin = this.plugin.settings;
    // A header sort on a column the query no longer gives (say, after a rename) is dropped, not an error.
    if (this.state.sort && !rs.columns.some((c) => c.key === this.state.sort.key)) this.state.sort = undefined;
    const shaped = sdbShapeView(rs, info, settings, this.state, {
      rowsPerPage: plugin.rowsPerPage, cardFallbackColumns: plugin.cardFallbackColumns, isPhone: !!Platform.isPhone,
    });
    // Export CSV writes every row the block shows, in its order: the same shaping on one page (the row guard caps
    // results at 10,000).
    const whole = sdbShapeView(rs, info, settings, { ...this.state, page: 1 }, { rowsPerPage: SDB_MAX_ROWS * 20, cardFallbackColumns: 0, isPhone: false });
    this.exportData = { rs, info, shaped: whole, dbName: block.db, mainTable: rs.mainTable };
    if (db.status === 'readonly') sdbReadOnlyBanner(out, this.plugin, block.db, file, db);
    const edit = sdbEditContext(this.plugin, block.db, db, rs.mainTable, settings);
    this.renderBar(out, shaped, edit, settings, db, rs);
    const env = {
      app: this.plugin.app, sourcePath: this.ctx.sourcePath, settings: plugin, edit, imageSize: shaped.imageSize,
      onPage: (p) => {
        this.state.page = p;
        this.rerender();
      },
    };
    if (shaped.view === 'list') sdbRenderList(out, rs, info, shaped, env);
    else if (shaped.view === 'cards') sdbRenderCards(out, rs, info, shaped, env);
    else if (shaped.view === 'template') await sdbRenderTemplateView(out, rs, info, shaped, env, texts, comp);
    else sdbRenderTable(out, rs, info, shaped, env, (key) => this.sortBy(key));
  }

  // Inline text wins over a template note; a note is found like a link (a #heading or |alias is ignored) and
  // followed for changes.
  async readTemplates(settings, fail) {
    this.templatePaths = new Set();
    this.templateMissing = false;
    const texts = {};
    for (const part of SDB_TEMPLATE_PARTS) {
      if (typeof settings[part] === 'string') {
        texts[part] = settings[part];
        continue;
      }
      const ref = settings[`${part}_file`];
      if (typeof ref !== 'string') continue;
      const name = ref.replace(/^\[\[/, '').replace(/\]\]$/, '').split('|')[0].split('#')[0].trim();
      const f = this.plugin.app.metadataCache.getFirstLinkpathDest(name, this.ctx.sourcePath);
      if (!f) {
        this.templateMissing = true;
        fail(`Template note '${name}' not found`);
      }
      if (f.extension !== 'md') fail(`Template note '${name}' isn't a Markdown note`);
      this.templatePaths.add(f.path);
      texts[part] = await this.plugin.app.vault.cachedRead(f);
    }
    return texts;
  }

  renderBar(out, shaped, edit, settings, db, rs) {
    const bar = out.createDiv({ cls: 'sdb-bar' });
    // Add row: only when editable, not turned off, and the result has rows to add to (not COUNT(*)).
    const counting = rs.columns.length === 1 && rs.columns[0].source === null;
    if (edit.canEdit && settings.add_button !== false && !counting) {
      const t = db.tables.get(rs.mainTable);
      const add = bar.createEl('button', { cls: 'sdb-add', text: 'Add row', attr: { 'aria-label': `Add a row to ${rs.mainTable}` } });
      if (t && t.rows.length >= SDB_MAX_ROWS) {
        add.disabled = true;
        // Said in the bar, not only in a tooltip, which phones never show.
        bar.createSpan({ cls: 'sdb-add-limit sdb-muted', text: `${t.name} has ${SDB_MAX_ROWS} rows, the limit` });
      } else {
        add.addEventListener('click', () => edit.addRow());
      }
    }
    for (const [view, label, icon] of SDB_SWITCHES) {
      if (view === 'template' && !this.hasTemplate && !sdbAdvanced(this.plugin)) continue;
      const b = bar.createEl('button', { cls: 'sdb-switch', attr: { 'aria-label': label, title: label } });
      setIcon(b, icon);
      if (view === shaped.view) b.addClass('is-active');
      b.addEventListener('click', () => this.switchTo(view));
    }
    const more = bar.createEl('button', { cls: 'sdb-more', text: '⋯', attr: { 'aria-label': 'More', title: 'More' } });
    more.addEventListener('click', (e) => this.openMenu(e, db, rs.mainTable));
    if (shaped.fellBack) bar.createDiv({ cls: 'sdb-note', text: 'Shown as cards on a phone' });
    if (this.hint) out.createDiv({ cls: 'sdb-hint', text: this.hint });
  }

  // Open database, Export CSV, Undo delete when there is one, and Edit schema with advanced features on, unless the database is read-only (its
  // problems are fixed in the file). A block drawn in the database's own tab has no need of Open database.
  openMenu(e, db, table) {
    const menu = new Menu();
    const add = (title, icon, run) => menu.addItem((i) => i.setTitle(title).setIcon(icon).onClick(run));
    if (this.ctx.sourcePath) add('Open database', 'database', () => sdbOpenDatabase(this.plugin, this.dbName));
    add('Export CSV', 'download', () => sdbExportBlock(this.plugin, this));
    if (db.status === 'ok') sdbAddUndoItem(menu, this.plugin, this.dbName);
    if (sdbAdvanced(this.plugin) && db.status === 'ok') add('Edit schema', 'table-properties', () => this.plugin.openSchema(this.dbName, table));
    menu.showAtMouseEvent(e);
  }

  // Ascending, then descending, then off.
  sortBy(key) {
    const s = this.state.sort;
    if (!s || s.key !== key) this.state.sort = { key, desc: false };
    else if (!s.desc) this.state.sort = { key, desc: true };
    else this.state.sort = undefined;
    this.rerender();
  }

  // Shows the view now; writes view: into the block only when allowed and the block is unchanged (DESIGN §8.3).
  async switchTo(view) {
    if (view === 'template' && !this.hasTemplate) {
      this.hint = SDB_TEMPLATE_HINT;
      return this.rerender();
    }
    this.hint = null;
    this.state.view = view;
    await this.rerender();
    if (!this.writable) return undefined;
    // Writes go one at a time, and only the latest switch is written, so quick switches can't leave the note on an
    // older view than the screen. After a write the block's own text is the written one.
    this.writing = (this.writing || Promise.resolve()).then(async () => {
      if (this.state.view !== view) return;
      const section = this.ctx.getSectionInfo ? this.ctx.getSectionInfo(this.containerEl) : null;
      if (!section) return;
      const body = String(this.source).replace(/\r?\n$/, '');
      if (await sdbWriteBlockView(this.plugin.app, this.ctx.sourcePath, section, body, view)) {
        this.source = sdbSetBlockView(body.split('\n'), view).join('\n');
      }
    });
    return this.writing;
  }
}
