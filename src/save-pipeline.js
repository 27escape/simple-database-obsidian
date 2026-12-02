// The save pipeline (DESIGN §6.3, SPEC §9 "Safe saving"): the one way a database file is written. The change is made
// to a fresh copy, which is written out and loaded again to check it. Then the disk is checked for changes made
// elsewhere, the .bak is written, and the file is written in one call. Saves to one file run one after another.

/**
 * Apply mutate(copy) to the database called name and save it. Returns { ok: true, db } or
 * { ok: false, reason, message, problems? }. options.force skips the conflict check ("Overwrite").
 */
function sdbSave(registry, settings, name, mutate, options = {}) {
  const paths = registry.names.get(name);
  const key = paths && paths.length === 1 ? paths[0] : `name:${name}`;
  const queue = registry.saveQueue;
  const run = (queue.get(key) || Promise.resolve()).then(() => sdbSaveNow(registry, settings, name, mutate, options));
  // One failed save never stops the next one.
  const tail = run.catch(() => {});
  queue.set(key, tail);
  tail.then(() => {
    if (queue.get(key) === tail) queue.delete(key);
  });
  return run;
}

function sdbSaveFail(reason, message, problems) {
  return problems ? { ok: false, reason, message, problems } : { ok: false, reason, message };
}

async function sdbSaveNow(registry, settings, name, mutate, options) {
  const got = await registry.get(name);
  if (!got.ok) return sdbSaveFail(got.reason, got.message);
  const { path, db } = got;
  const file = path.split('/').pop();
  const firstError = (d) => d.problems.find((p) => p.severity === 'error');
  if (db.status === 'readonly') {
    return sdbSaveFail('readonly', `${file} can't be changed until its problems are fixed: ${sdbProblemText(firstError(db))}`);
  }
  const old = registry.entry(path);
  let text;
  let next;
  try {
    // The copy is the cached text loaded again: the same model, repairs included, and the cache is never touched.
    const copy = sdbLoadDatabase(old.text, name, path);
    await mutate(copy);
    text = sdbSerialize(copy);
    next = sdbLoadDatabase(text, name, path);
  } catch (e) {
    return sdbSaveFail('error', `The change wasn't saved: ${e && e.message ? e.message : e}`);
  }
  const errors = next.problems.filter((p) => p.severity === 'error');
  if (errors.length) return sdbSaveFail('invalid', `The change wasn't saved: ${sdbProblemText(errors[0])}`, errors);
  const over = sdbSaveOverLimit(db, next);
  if (over) return sdbSaveFail('limit', over);

  const tfile = registry.app.vault.getAbstractFileByPath(path);
  if (!(tfile instanceof TFile)) return sdbSaveFail('missing', `${file} no longer exists`);
  const vault = registry.app.vault;
  let disk;
  try {
    disk = await vault.read(tfile);
  } catch (e) {
    return sdbSaveFail('write', `${file} couldn't be saved: ${e && e.message ? e.message : e}`);
  }
  // Renamed or moved while it was read: the name may have changed too, so this save is refused, not made under the
  // old path (which would leave a stray .bak and a cache entry there).
  if (tfile.path !== path) return sdbSaveFail('moved', `${file} was renamed or moved while saving; try again`);
  // Never write over a file that can't be read now, whatever the caller asked (SPEC §9, R8).
  if (disk !== old.text) {
    const onDisk = sdbParse(disk, name, path).problems.find((p) => p.kind === 'parse');
    if (onDisk) return sdbSaveFail('unreadable', `${file} can't be read on disk, so it wasn't overwritten: ${sdbProblemText(onDisk)}`);
  }
  if (settings.warnOnConflict && !options.force && sdbHash(disk) !== db.sourceHash) {
    return sdbSaveFail('conflict', `${file} changed on disk since it was loaded`);
  }
  if (text === disk) {
    registry.store(path, text, next);
    return { ok: true, db: next };
  }
  try {
    if (settings.keepBackup) await vault.adapter.write(`${path}.bak`, disk);
    // Stored first, so the modify event this write causes matches the cache by hash and is ignored.
    registry.store(path, text, next);
    registry.noteOwnWrite(path, text);
    await vault.modify(tfile, text);
  } catch (e) {
    registry.store(path, old.text, old.db);
    return sdbSaveFail('write', `${file} couldn't be saved: ${e && e.message ? e.message : e}`);
  }
  registry.emit(name);
  return { ok: true, db: next };
}

// A table over a limit after the change, that grew: adding is refused, but a file already over a limit can still
// be edited (SPEC §2).
function sdbSaveOverLimit(before, after) {
  for (const t of after.tables.values()) {
    const was = before.tables.get(t.name);
    if (t.rows.length > SDB_MAX_ROWS && t.rows.length > (was ? was.rows.length : 0)) {
      return `${t.name} can't have more than ${SDB_MAX_ROWS} rows`;
    }
    if (t.fields.length > SDB_MAX_FIELDS && t.fields.length > (was ? was.fields.length : 0)) {
      return `${t.name} can't have more than ${SDB_MAX_FIELDS} fields`;
    }
  }
  return null;
}
