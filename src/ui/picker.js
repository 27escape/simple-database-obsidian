// The pick list (DESIGN §11): one modal for choosing a database, a table or a saved query. Typing filters; Enter runs
// the main action on the highlighted row, Shift+Enter browses and Mod+Enter edits the schema, when those are given.
// Rows also carry small Browse and Edit schema buttons, for phones, which have no Shift key. A plain Modal, not
// SuggestModal, because the extra keys need the highlighted item, which SuggestModal doesn't expose.

class SdbPickModal extends Modal {
  /**
   * opts: { title, placeholder, items: [{ label, detail?, warning?, value }],
   *         actions: { primary, browse?, schema? }, empty, primaryHint? }
   */
  constructor(app, opts) {
    super(app);
    this.opts = opts;
    this.actions = opts.actions || {};
    this.shown = opts.items.slice();
    this.selected = 0;
  }

  onOpen() {
    this.modalEl.addClass('sdb-modal', 'sdb-pick');
    if (this.opts.title) this.titleEl.setText(this.opts.title);
    const el = this.contentEl;
    el.empty();
    this.input = el.createEl('input', { cls: 'sdb-pick-input', type: 'text', attr: { placeholder: this.opts.placeholder || '' } });
    this.listEl = el.createDiv({ cls: 'sdb-pick-list', attr: { id: sdbNextId('sdb-pick-list'), role: 'listbox', 'aria-label': this.opts.title || this.opts.placeholder || 'Choices' } });
    this.input.setAttr('role', 'combobox');
    this.input.setAttr('aria-controls', this.listEl.getAttr('id'));
    this.input.setAttr('aria-autocomplete', 'list');
    el.createDiv({ cls: 'sdb-pick-help', text: this.helpText() });
    this.input.addEventListener('input', () => this.filter());
    this.input.addEventListener('keydown', (e) => this.onKey(e));
    this.filter();
    this.input.focus();
  }

  helpText() {
    const parts = [`↵ ${this.opts.primaryHint || 'choose'}`];
    if (this.actions.browse) parts.push('shift ↵ browse');
    if (this.actions.schema) parts.push('ctrl/cmd ↵ edit schema');
    return parts.join(' · ');
  }

  filter() {
    const q = String(this.input.value || '').toLowerCase();
    const hit = (s) => typeof s === 'string' && s.toLowerCase().includes(q);
    this.shown = this.opts.items.filter((it) => q === '' || hit(it.label) || hit(it.detail));
    this.selected = 0;
    this.renderList();
  }

  renderList() {
    const list = this.listEl;
    list.empty();
    this.rows = [];
    if (this.opts.items.length === 0) {
      list.createDiv({ cls: 'sdb-pick-empty', text: this.opts.empty || 'Nothing to choose' });
      return;
    }
    this.shown.forEach((it, i) => {
      const row = list.createDiv({ cls: 'sdb-pick-row', attr: { id: sdbNextId('sdb-pick-row'), role: 'option', 'aria-selected': 'false' } });
      const text = row.createDiv({ cls: 'sdb-pick-text' });
      text.createDiv({ cls: 'sdb-pick-label', text: it.label });
      if (it.detail) text.createDiv({ cls: 'sdb-pick-detail', text: it.detail });
      if (it.warning) text.createDiv({ cls: 'sdb-pick-warning', text: it.warning });
      row.addEventListener('click', () => this.run('primary', it));
      for (const [name, label] of [['browse', 'Browse table'], ['schema', 'Edit schema']]) {
        if (!this.actions[name]) continue;
        const b = row.createEl('button', { cls: `sdb-pick-${name}`, text: name === 'browse' ? 'Browse' : 'Schema', attr: { 'aria-label': label } });
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          this.run(name, it);
        });
      }
      this.rows.push(row);
    });
    this.markSelected();
  }

  // The highlighted row, for sight (is-selected) and for screen readers (aria-selected, aria-activedescendant).
  markSelected() {
    this.rows.forEach((r, j) => {
      r.toggleClass('is-selected', j === this.selected);
      r.setAttr('aria-selected', j === this.selected ? 'true' : 'false');
    });
    const row = this.rows[this.selected];
    this.input.setAttr('aria-activedescendant', row ? row.getAttr('id') : null);
  }

  highlight(i) {
    if (this.shown.length === 0) return;
    this.selected = (i + this.shown.length) % this.shown.length;
    this.markSelected();
    const row = this.rows[this.selected];
    if (row && row.scrollIntoView) row.scrollIntoView({ block: 'nearest' });
  }

  onKey(e) {
    if (sdbComposing(e)) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      this.highlight(this.selected + (e.key === 'ArrowDown' ? 1 : -1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const it = this.shown[this.selected];
      if (!it) return;
      const name = e.shiftKey ? 'browse' : e.ctrlKey || e.metaKey ? 'schema' : 'primary';
      this.run(name, it);
    }
  }

  run(name, it) {
    const fn = this.actions[name];
    if (!fn) return;
    this.close();
    fn(it.value);
  }
}
