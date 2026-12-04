// The conflict prompt (SPEC §9 "Safe saving", DESIGN §6.3): when the file changed on disk since it was loaded, ask
// Reload or Overwrite. sdbSaveOrAsk wraps every save from the UI with it.

class SdbConflictModal extends Modal {
  constructor(app, message, resolve) {
    super(app);
    this.message = message;
    this.resolve = resolve;
    this.choice = null;
  }

  onOpen() {
    this.modalEl.addClass('sdb-modal');
    this.titleEl.setText('The file changed');
    this.contentEl.createEl('p', { text: this.message });
    this.contentEl.createEl('p', { cls: 'sdb-muted', text: 'Reload shows what is in the file now; Overwrite saves your change over it.' });
    const buttons = this.contentEl.createDiv({ cls: 'modal-button-container' });
    const reload = buttons.createEl('button', { text: 'Reload' });
    const overwrite = buttons.createEl('button', { cls: 'mod-warning', text: 'Overwrite' });
    reload.addEventListener('click', () => this.pick('reload'));
    overwrite.addEventListener('click', () => this.pick('overwrite'));
  }

  pick(choice) {
    this.choice = choice;
    this.close();
  }

  onClose() {
    this.contentEl.empty();
    this.resolve(this.choice);
  }
}

/** plugin.save, asking Reload or Overwrite on a conflict. Reload drops the cached copy and re-renders its blocks. */
async function sdbSaveOrAsk(plugin, name, mutate) {
  const r = await plugin.save(name, mutate);
  if (r.ok || r.reason !== 'conflict') return r;
  const choice = await new Promise((resolve) => new SdbConflictModal(plugin.app, r.message, resolve).open());
  if (choice === 'overwrite') return plugin.save(name, mutate, { force: true });
  if (choice === 'reload') {
    const paths = plugin.registry.names.get(name);
    if (paths && paths.length === 1) plugin.registry.forget(paths[0]);
    plugin.registry.emit(name);
    return { ok: false, reason: 'reloaded', message: "Reloaded from the file; your change wasn't saved" };
  }
  return r;
}
