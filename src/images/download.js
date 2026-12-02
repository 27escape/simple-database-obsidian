// Download and store (SPEC §4 Images, DESIGN §10): the only file that uses the network. A web image is fetched with
// requestUrl, its type is read from its leading bytes (never the content-type header), and it is written into the
// attachments folder under a name built only from local data: <db>-<table>-<pk>-<field>.<ext>. No part of the URL
// reaches the file name or path.

const SDB_IMAGE_MAX_BYTES = 10 * 1024 * 1024;

/** The image type of a file from its leading bytes: png, jpg, gif, webp, svg, or null for anything else. */
function sdbImageKind(bytes) {
  const b = bytes || new Uint8Array(0);
  const at = (i, ...xs) => xs.every((x, j) => b[i + j] === x);
  const ascii = (i, s) => at(i, ...[...s].map((c) => c.charCodeAt(0)));
  if (at(0, 0x89, 0x50, 0x4e, 0x47)) return 'png';
  if (at(0, 0xff, 0xd8, 0xff)) return 'jpg';
  if (ascii(0, 'GIF8')) return 'gif';
  if (ascii(0, 'RIFF') && ascii(8, 'WEBP')) return 'webp';
  // SVG: text that, after a BOM, whitespace, an XML declaration, comments and a doctype, starts with <svg.
  let t = String.fromCharCode(...b.subarray(0, 1024));
  if (t.startsWith('\xEF\xBB\xBF')) t = t.slice(3);
  const after = (text, end) => {
    const i = text.indexOf(end);
    return i < 0 ? '' : text.slice(i + end.length);
  };
  for (;;) {
    const before = t;
    t = t.replace(/^\s+/, '');
    if (t.startsWith('<?xml')) t = after(t, '?>');
    else if (t.startsWith('<!--')) t = after(t, '-->');
    else if (/^<!DOCTYPE/i.test(t)) t = after(t, '>');
    if (t === before) break;
  }
  return /^<svg[\s/>]/.test(t) ? 'svg' : null;
}

/** The file name, without extension, for a stored image: each part made safe, joined with '-'. */
function sdbImageFileBase(db, table, pk, field) {
  return [db, table, pk, field].map((x) => String(x).replace(/[^A-Za-z0-9_-]/g, '_')).join('-');
}

/** The folder stored images go in: the setting, or the folder Obsidian would use for an attachment of the database. */
async function sdbAttachmentFolder(plugin, dbPath, fileName) {
  const set = plugin.settings.attachmentFolder;
  if (typeof set === 'string' && set !== '') return set;
  const path = await plugin.app.fileManager.getAvailablePathForAttachment(fileName, dbPath);
  const i = String(path).lastIndexOf('/');
  return i < 0 ? '' : path.slice(0, i);
}

/** Fetch one web image and store it in the vault: { ok: true, path } or { ok: false, message }. */
async function sdbDownloadImage(plugin, url, base, dbPath) {
  let res;
  try {
    // Taken here rather than in imports.js, so network use stays in this one file (check.mjs).
    res = await require('obsidian').requestUrl({ url, throw: false });
  } catch (e) {
    return { ok: false, message: `Download failed: ${e && e.message ? e.message : e}` };
  }
  if (res.status !== 200) return { ok: false, message: `Download failed (status ${res.status})` };
  const buf = res.arrayBuffer;
  if (buf.byteLength > SDB_IMAGE_MAX_BYTES) return { ok: false, message: 'The image is over 10 MB' };
  const kind = sdbImageKind(new Uint8Array(buf));
  if (!kind) return { ok: false, message: 'Not a png, jpg, gif, webp or svg image' };
  const vault = plugin.app.vault;
  const folder = await sdbAttachmentFolder(plugin, dbPath, `${base}.${kind}`);
  if (folder !== '' && !vault.getAbstractFileByPath(folder)) {
    try {
      await vault.createFolder(folder);
    } catch (e) {
      // It may exist already; the write below says if it can't be used.
    }
  }
  const prefix = folder === '' ? '' : `${folder}/`;
  let path = `${prefix}${base}.${kind}`;
  for (let n = 2; vault.getAbstractFileByPath(path); n++) path = `${prefix}${base}-${n}.${kind}`;
  try {
    await vault.createBinary(path, buf);
  } catch (e) {
    return { ok: false, message: `${path} couldn't be written: ${e && e.message ? e.message : e}` };
  }
  return { ok: true, path };
}

/** Every https image value to store: [{ table, pk, field, url }], in one table (or all when null), some rows. */
function sdbWebImageJobs(db, tableName, pks) {
  const jobs = [];
  for (const t of db.tables.values()) {
    if (tableName !== null && tableName !== undefined && t.name !== tableName) continue;
    const fields = t.fields.filter((f) => f.type === 'image');
    if (!fields.length || !t.primaryKey) continue;
    for (const row of t.rows) {
      const pk = row.values[t.primaryKey];
      if (pks && !pks.includes(pk)) continue;
      for (const f of fields) {
        const v = row.values[f.name];
        if (typeof v === 'string' && /^https:\/\//i.test(v)) jobs.push({ table: t.name, pk, field: f.name, url: v });
      }
    }
  }
  return jobs;
}

/**
 * Store the web images of some rows (pks null: all rows; tableName null: every table), one download at a time, then
 * rewrite the fields in one save. A field that no longer holds the URL it had is left alone (its file is kept).
 * Returns { done, failed: [{ table, pk, message }] }.
 */
async function sdbDownloadRowImages(plugin, dbName, tableName, pks) {
  const got = await plugin.registry.get(dbName);
  if (!got.ok) return { done: 0, failed: [{ table: tableName, pk: null, message: got.message }] };
  const failed = [];
  const stored = [];
  for (const job of sdbWebImageJobs(got.db, tableName, pks)) {
    const r = await sdbDownloadImage(plugin, job.url, sdbImageFileBase(dbName, job.table, job.pk, job.field), got.path);
    if (r.ok) stored.push(Object.assign({ path: r.path }, job));
    else failed.push({ table: job.table, pk: job.pk, message: r.message });
  }
  if (!stored.length) return { done: 0, failed };
  let done = 0;
  const res = await plugin.save(dbName, (d) => {
    done = 0;
    for (const s of stored) {
      const row = sdbFindRow(d.tables.get(s.table), s.pk);
      if (!row || row.values[s.field] !== s.url) continue;
      sdbUpdateRow(d, s.table, s.pk, { [s.field]: `[[${s.path}]]` });
      done++;
    }
  });
  if (!res.ok) {
    for (const s of stored) failed.push({ table: s.table, pk: s.pk, message: res.message });
    return { done: 0, failed };
  }
  return { done, failed };
}

/** After a row is saved: with "download and store" on, store its web images; a failure keeps the URL and says why. */
function sdbStoreAfterSave(plugin, dbName, tableName, pk) {
  if (!plugin.settings.downloadImages) return Promise.resolve(null);
  return sdbDownloadRowImages(plugin, dbName, tableName, [pk]).then((r) => {
    for (const f of r.failed) new Notice(`Couldn't store the image for ${f.table} ${f.pk}: ${f.message}`);
    return r;
  });
}
