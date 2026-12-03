// "Validate database" (SPEC §9): every problem in the file with its line, errors first, in a modal (a side panel in
// DESIGN §4; a modal works the same on phones). Recheck loads the file again.

class SdbValidateModal extends Modal {
  constructor(plugin, dbName) {
    super(plugin.app);
    this.plugin = plugin;
    this.dbName = dbName;
    this.ready = Promise.resolve();
  }

  onOpen() {
    this.modalEl.addClass('sdb-modal');
    this.ready = this.show();
  }

  async show() {
    const el = this.contentEl;
    el.empty();
    const got = await this.plugin.registry.get(this.dbName);
    if (!got.ok) {
      this.titleEl.setText('Validate database');
      el.createEl('p', { cls: 'sdb-form-error', attr: { role: 'alert' }, text: got.message });
      return;
    }
    const file = got.path.split('/').pop();
    this.titleEl.setText(`Problems in ${file}`);
    const problems = got.db.problems.filter((p) => p.severity === 'error').concat(got.db.problems.filter((p) => p.severity !== 'error'));
    if (problems.length === 0) el.createEl('p', { cls: 'sdb-no-problems', text: 'No problems found' });
    const list = el.createDiv({ cls: 'sdb-problems' });
    for (const p of problems) {
      list.createDiv({ cls: `sdb-problem sdb-problem-${p.severity === 'error' ? 'error' : 'warning'}`, text: sdbProblemText(p) });
    }
    const buttons = el.createDiv({ cls: 'modal-button-container' });
    buttons.createEl('button', { text: 'Recheck' }).addEventListener('click', () => {
      this.plugin.registry.forget(got.path);
      this.plugin.registry.emit(this.dbName);
      this.ready = this.show();
    });
    buttons.createEl('button', { text: 'Close' }).addEventListener('click', () => this.close());
  }
}
