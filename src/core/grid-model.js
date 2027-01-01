// The grid's model (SPEC §14.3, DESIGN §8.6): which rows show and in what order, which cell is selected, and what has
// been typed but isn't in the file yet. Rows are sorted and filtered only when the sort or the search changes, so a row
// never jumps away while it is being edited. Pure.

/** The key of the empty last row, where a new row is typed. */
const SDB_DRAFT = Symbol('new row');

const SDB_NOT_SAVED = "That cell isn't saved yet.";

class SdbGridModel {
  /** options: { dateFormat }, for searching dates as they are shown. */
  constructor(tableName, options) {
    this.tableName = tableName;
    this.dateFormat = options.dateFormat;
    this.columns = [];
    this.rows = []; // keys in shown order
    this.cell = null; // { pk, field }
    this.sort = null; // { field, desc }
    this.search = '';
    this.full = false;
    this.canAdd = false;
    this.byKey = new Map(); // key → row
    this.renamed = new Map(); // new key → the key a row had, while a change to its key is being saved
    this.gone = new Map(); // key → where it was shown, for a row that comes back (Undo)
    this.typed = new Map(); // key → Map(field → { value } on its way to the file, or { raw, message } refused)
    this.draft = new Map(); // field → checked value
  }

  /** Take the database as it is now. Returns { lost }: the unsaved cells whose row or column has gone. */
  load(db) {
    const t = db.tables.get(this.tableName);
    const first = !this.db;
    const before = this.byKey;
    this.db = db;
    this.table = t;
    this.columns = t.fields.filter((f) => f.type !== 'autoindex');
    this.info = new Map(this.columns.map((f) => [f.name, {
      key: f.name, label: sdbColumnLabel(f), field: f, kind: sdbKindOf(f, db), refDisplay: sdbRefDisplay(db, f, this.dateFormat),
    }]));
    this.byKey = new Map();
    for (const row of sdbRowsByKey(db, { table: t, keyField: t.fields.find((f) => f.name === t.primaryKey) || null })) {
      // Only a read-only file can have rows with a missing or repeated key; each still gets a key of its own here.
      const pk = t.primaryKey ? row.values[t.primaryKey] : null;
      this.byKey.set(sdbIsEmpty(pk) || this.byKey.has(pk) ? Symbol('row') : pk, row);
    }
    this.full = t.rows.length >= SDB_MAX_ROWS;
    this.canAdd = db.status === 'ok' && !this.full && this.columns.length > 0;
    if (this.sort && !this.info.has(this.sort.field)) this.sort = null;
    if (first || db.status !== 'ok') this.arrange();
    else this.follow(before);
    const lost = this.dropLost();
    this.keepSelection();
    return { lost };
  }

  // Rows that have gone leave; new ones go at the end, and one that comes back goes where it was.
  follow(before) {
    for (const [to, from] of this.renamed) {
      if (!this.byKey.has(to) || this.byKey.has(from) || !before.has(from)) continue;
      this.rows = this.rows.map((pk) => (pk === from ? to : pk));
      if (this.typed.has(from)) this.typed.set(to, this.typed.get(from));
      this.typed.delete(from);
      if (this.cell && this.cell.pk === from) this.cell.pk = to;
      before.set(to, null);
      this.renamed.delete(to);
    }
    this.rows.forEach((pk, i) => {
      if (!this.byKey.has(pk)) this.gone.set(pk, i);
    });
    this.rows = this.rows.filter((pk) => this.byKey.has(pk));
    for (const pk of this.byKey.keys()) {
      if (before.has(pk)) continue;
      const i = this.gone.get(pk);
      if (i === undefined) this.rows.push(pk);
      else this.rows.splice(Math.min(i, this.rows.length), 0, pk);
      this.gone.delete(pk);
    }
  }

  // Sort and filter every row again.
  arrange() {
    const q = this.search;
    this.gone.clear();
    let rows = [...this.byKey.keys()];
    if (q !== '') rows = rows.filter((pk) => this.matches(this.byKey.get(pk), q));
    if (this.sort) {
      const { field, desc } = this.sort;
      const kind = this.info.get(field).kind;
      const value = (pk) => this.byKey.get(pk).values[field];
      rows.sort((a, b) => {
        const x = value(a);
        const y = value(b);
        const c = sdbSortCompare(kind, x, y);
        return desc && sdbSortGroup(kind, x) === 0 && sdbSortGroup(kind, y) === 0 ? -c : c;
      });
    }
    this.rows = rows;
  }

  matches(row, q) {
    return this.columns.some((f) => {
      const info = this.info.get(f.name);
      return info.kind !== 'bool' && sdbCellText(info, row.values[f.name], this.dateFormat).text.toLowerCase().includes(q);
    });
  }

  dropLost() {
    const lost = [];
    for (const [pk, cells] of this.typed) {
      for (const [field, e] of cells) {
        if (!e.done && (pk === SDB_DRAFT || this.byKey.has(pk)) && this.info.has(field)) continue;
        cells.delete(field);
        if (e.message) lost.push({ pk, field });
      }
      if (cells.size === 0) this.typed.delete(pk);
    }
    for (const field of [...this.draft.keys()]) {
      if (this.info.has(field)) continue;
      this.draft.delete(field);
      lost.push({ pk: SDB_DRAFT, field });
    }
    return lost;
  }

  // The selected cell, or the nearest one still there: the row now in its place, and the first column.
  keepSelection() {
    const all = this.allRows();
    if (all.length === 0 || this.columns.length === 0) {
      this.cell = null;
      return;
    }
    const old = this.cell;
    let pk = all[0];
    if (old && all.includes(old.pk)) pk = old.pk;
    else if (old) pk = all[Math.min(Math.max(this.at || 0, 0), all.length - 1)];
    this.select(pk, old && this.info.has(old.field) ? old.field : this.columns[0].name);
  }

  /** The keys of every row shown, with the empty last row when there is one. */
  allRows() {
    return this.canAdd ? this.rows.concat([SDB_DRAFT]) : this.rows;
  }

  setSort(field, desc) {
    this.sort = { field, desc: !!desc };
    this.arrange();
    this.keepSelection();
  }

  clearSort() {
    this.sort = null;
    this.arrange();
    this.keepSelection();
  }

  setSearch(text) {
    this.search = String(text).trim().toLowerCase();
    this.arrange();
    this.keepSelection();
  }

  select(pk, field) {
    this.cell = { pk, field };
    this.at = this.allRows().indexOf(pk);
  }

  /** Move the selection: left, right, up, down, next or previous. Returns the cell, or null when that leaves the grid. */
  move(key) {
    if (!this.cell) return null;
    const all = this.allRows();
    const last = this.columns.length - 1;
    let r = all.indexOf(this.cell.pk);
    let c = this.columns.findIndex((f) => f.name === this.cell.field);
    if (key === 'left') c = Math.max(0, c - 1);
    else if (key === 'right') c = Math.min(last, c + 1);
    else if (key === 'up') r = Math.max(0, r - 1);
    else if (key === 'down') r = Math.min(all.length - 1, r + 1);
    else if (key === 'next') {
      if (c < last) c++;
      else if (r < all.length - 1 || all[r] === SDB_DRAFT) {
        c = 0;
        r = Math.min(all.length - 1, r + 1);
      } else return null;
    } else if (key === 'previous') {
      if (c > 0) c--;
      else if (r > 0) {
        c = last;
        r--;
      } else return null;
    }
    this.select(all[r], this.columns[c].name);
    return this.cell;
  }

  entry(pk, field) {
    const cells = this.typed.get(pk);
    return (cells && cells.get(field)) || null;
  }

  put(pk, field, e) {
    if (!this.typed.has(pk)) this.typed.set(pk, new Map());
    this.typed.get(pk).set(field, e);
  }

  /** What a cell holds: the last value accepted for it, whether or not it has reached the file. */
  valueAt(pk, field) {
    if (pk === SDB_DRAFT) return this.draft.has(field) ? this.draft.get(field) : null;
    const e = this.entry(pk, field);
    if (e && !e.message) return e.value;
    return this.storedAt(pk, field);
  }

  /** What the file holds for a cell, as last loaded. */
  storedAt(pk, field) {
    const row = this.byKey.get(pk);
    return row && row.values[field] !== undefined ? row.values[field] : null;
  }

  /** What was typed in a cell and refused, with the reason; null when nothing was. */
  pendingAt(pk, field) {
    const e = this.entry(pk, field);
    return e && e.message ? e : null;
  }

  /** Check a value typed in a cell. Accepted, it shows at once; refused, it waits in the cell with the reason. */
  edit(pk, field, raw) {
    const values = {};
    for (const f of this.table.fields) {
      if (f.type !== 'autoindex') values[f.name] = this.valueAt(pk, f.name);
    }
    values[field] = raw;
    const isDraft = pk === SDB_DRAFT;
    const r = sdbCheckRowValues(this.db, this.tableName, values, isDraft ? null : pk);
    // An empty required cell in the new row is said when the row is left, not when the cell is.
    const empty = sdbIsEmpty(r.values[field]);
    if (r.errors[field] && !(isDraft && empty)) {
      const message = `${this.say(field, r.errors[field], empty)}. ${SDB_NOT_SAVED}`;
      this.put(pk, field, { raw, message });
      return { ok: false, message };
    }
    const value = r.values[field];
    this.discard(pk, field);
    if (!isDraft) this.put(pk, field, { value });
    else if (empty || (value === false && this.info.get(field).field.default !== true)) this.draft.delete(field);
    else this.draft.set(field, value);
    return { ok: true, value };
  }

  /** Keep something typed that can't even be read, such as half a date, as refused. */
  refuse(pk, field, raw, message) {
    this.put(pk, field, { raw, message: `${this.say(field, message, false)}. ${SDB_NOT_SAVED}` });
  }

  say(field, message, empty) {
    const label = this.info.get(field).label;
    return empty ? `${label} must be filled in` : `${label}: ${message}`;
  }

  /** Forget what was typed in a cell. */
  discard(pk, field) {
    const cells = this.typed.get(pk);
    if (!cells) return;
    cells.delete(field);
    if (cells.size === 0) this.typed.delete(pk);
  }

  /** value has reached the file: the cell reads from there again, unless something newer was typed. */
  saved(pk, field, value) {
    const e = this.entry(pk, field);
    if (!e || e.message || e.value !== value) return;
    // Until the file as it is now has been loaded here, the cell keeps showing the value.
    if (JSON.stringify(sdbNullish(this.storedAt(pk, field))) === JSON.stringify(sdbNullish(value))) this.discard(pk, field);
    else e.done = true;
  }

  /** value won't be saved: the cell shows the file again, unless something newer was typed. */
  discardValue(pk, field, value) {
    const e = this.entry(pk, field);
    if (e && !e.message && e.value === value) this.discard(pk, field);
  }

  /** Why a cell of a row isn't saved yet, for the first such cell; null when there is none. */
  unsaved() {
    for (const cells of this.typed.values()) for (const e of cells.values()) if (e.message) return e.message;
    return null;
  }

  /** value couldn't be saved: it stays in the cell, marked, unless something newer was typed. */
  failed(pk, field, value, message) {
    const e = this.entry(pk, field);
    if (e && !e.message && e.value === value && this.byKey.has(pk)) this.put(pk, field, { raw: value, message });
  }

  /** Everything typed in the empty last row, refused values included. */
  draftTyped() {
    const refused = [...(this.typed.get(SDB_DRAFT) || [])].filter(([, e]) => e.message).map(([field, e]) => [field, e.raw]);
    return { ...this.draftValues(), ...Object.fromEntries(refused) };
  }

  /** The values accepted in the empty last row so far. */
  draftValues() {
    return Object.fromEntries(this.draft);
  }

  /** Whether the new row can be saved: empty, ready (with its values, defaults filled in), or blocked (by a field, and why). */
  draftReady(now = new Date()) {
    const refused = this.typed.get(SDB_DRAFT);
    if (this.draft.size === 0 && !refused) return { state: 'empty' };
    for (const f of this.columns) {
      const e = this.pendingAt(SDB_DRAFT, f.name);
      if (e) return { state: 'blocked', field: f.name, message: e.message };
    }
    const r = sdbCheckRowValues(this.db, this.tableName, { ...sdbDefaultValues(this.db, this.tableName, now), ...this.draftValues() }, null);
    const values = {};
    for (const f of this.columns) {
      const empty = sdbIsEmpty(r.values[f.name]);
      if (r.errors[f.name]) return { state: 'blocked', field: f.name, message: this.say(f.name, r.errors[f.name], empty) };
      if (!empty) values[f.name] = r.values[f.name];
    }
    return { state: 'ready', values };
  }

  clearDraft() {
    this.draft.clear();
    this.typed.delete(SDB_DRAFT);
  }
}
