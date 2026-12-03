// The field editor in the schema editor: name, type, label, required, unique, default, and the options of the type
// (SPEC §4). It works out the staged changes: a new field, or for an existing one a rename, a type change and the
// other settings. Text patterns are shown, and kept, but edited in the YAML for v1.

const SDB_EDITABLE_TYPES = ['text', 'number', 'float', 'boolean', 'choice', 'tags', 'multichoice', 'date', 'datetime', 'ref', 'link', 'image'];

/** Draw the editor for field (null: a new field) of table. onStage(ops) stages the changes; onCancel closes it. */
function sdbRenderFieldEditor(parent, field, db, table, onStage, onCancel) {
  const box = parent.createDiv({ cls: 'sdb-field-editor' });
  box.createEl('h4', { text: field ? `Change ${table.name}.${field.name}` : `New field in ${table.name}` });
  const isKey = !!field && field.name === table.primaryKey;
  const old = field || { name: '', type: 'text', label: undefined, required: false, unique: false, default: undefined, options: {} };
  const inputs = {};
  const row = (label, el) => {
    const r = box.createDiv({ cls: 'sdb-field' });
    r.createEl('label', { text: label });
    r.appendChild(el);
    return r;
  };
  const text = (key, value, label) => {
    const i = box.ownerDocument.createElement('input');
    i.addClass('sdb-input');
    i.setAttr('type', 'text');
    i.setAttr('data-key', key);
    i.value = value === undefined || value === null ? '' : String(value);
    inputs[key] = i;
    return row(label, i);
  };
  const check = (key, value, label) => {
    const r = box.createDiv({ cls: 'sdb-field sdb-field-inline' });
    const l = r.createEl('label');
    const i = l.createEl('input', { attr: { type: 'checkbox', 'data-key': key } });
    i.checked = value === true;
    l.createSpan({ text: label });
    inputs[key] = i;
  };
  const select = (key, values, value, label) => {
    const s = box.ownerDocument.createElement('select');
    s.addClass('dropdown');
    s.setAttr('data-key', key);
    for (const v of values) s.createEl('option', { text: v === '' ? '(none)' : v, attr: { value: v } });
    s.value = value === undefined || value === null ? '' : value;
    inputs[key] = s;
    return row(label, s);
  };
  text('name', old.name, 'Name');
  const types = isKey ? [old.type] : SDB_EDITABLE_TYPES;
  select('type', types, old.type, 'Type');
  if (isKey) inputs.type.disabled = true;
  text('label', old.label, 'Label (optional)');
  check('required', old.required, 'Required');
  check('unique', old.unique, 'Unique');
  text('default', Array.isArray(old.default) ? old.default.join(', ') : old.default, 'Default (optional)');
  const optionsBox = box.createDiv({ cls: 'sdb-type-options' });
  const drawOptions = () => {
    optionsBox.empty();
    for (const k of ['options', 'max_length', 'min', 'max', 'decimals', 'table', 'display']) delete inputs[k];
    const type = inputs.type.value;
    const o = type === old.type ? old.options || {} : {};
    const optText = (key, value, label) => {
      const r = optionsBox.createDiv({ cls: 'sdb-field' });
      r.createEl('label', { text: label });
      const i = r.createEl('input', { cls: 'sdb-input', attr: { type: 'text', 'data-key': key } });
      i.value = value === undefined || value === null ? '' : String(value);
      inputs[key] = i;
    };
    if (['choice', 'tags', 'multichoice'].includes(type)) optText('options', (o.options || []).join(', '), 'Options, separated by commas');
    if (type === 'text') optText('max_length', o.max_length, 'Maximum length (optional)');
    if (['number', 'float', 'date'].includes(type)) {
      optText('min', o.min, 'Minimum (optional)');
      optText('max', o.max, 'Maximum (optional)');
    }
    if (type === 'float') optText('decimals', o.decimals, 'Decimal places (optional)');
    if (type === 'text' && Array.isArray(o.patterns)) {
      optionsBox.createDiv({ cls: 'sdb-field-note', text: `Patterns: ${o.patterns.map((p) => (typeof p === 'string' ? p : p.pattern || '?')).join(', ')} (edit them in the file)` });
    }
    if (type === 'ref') {
      const r = optionsBox.createDiv({ cls: 'sdb-field' });
      r.createEl('label', { text: 'Refers to table' });
      const t = r.createEl('select', { cls: 'dropdown', attr: { 'data-key': 'table' } });
      for (const name of db.tables.keys()) t.createEl('option', { text: name, attr: { value: name } });
      t.value = o.table || [...db.tables.keys()][0] || '';
      inputs.table = t;
      const d = optionsBox.createDiv({ cls: 'sdb-field' });
      d.createEl('label', { text: 'Show this field instead of the key (optional)' });
      const sel = d.createEl('select', { cls: 'dropdown', attr: { 'data-key': 'display' } });
      const fillDisplay = () => {
        sel.empty();
        sel.createEl('option', { text: '(none)', attr: { value: '' } });
        const target = db.tables.get(t.value);
        for (const f of target ? target.fields : []) sel.createEl('option', { text: f.name, attr: { value: f.name } });
      };
      fillDisplay();
      sel.value = o.display || '';
      inputs.display = sel;
      t.addEventListener('change', fillDisplay);
    }
  };
  drawOptions();
  inputs.type.addEventListener('change', drawOptions);
  const errorEl = box.createDiv({ cls: 'sdb-form-error', attr: { role: 'alert' } });
  const bar = box.createDiv({ cls: 'modal-button-container' });
  bar.createEl('button', { text: 'Cancel' }).addEventListener('click', onCancel);
  bar.createEl('button', { cls: 'mod-cta', text: 'Stage change' }).addEventListener('click', () => {
    const name = inputs.name.value.trim();
    if (!SDB_NAME_RE.test(name)) return errorEl.setText(sdbSchemaBadName(name));
    const read = sdbReadFieldEditor(inputs, old);
    const ops = sdbFieldEditorOps(table.name, field, name, read);
    if (ops.length === 0) return onCancel();
    return onStage(ops);
  });
}

// The settings as typed: { type, label, required, unique, default, options }.
function sdbReadFieldEditor(inputs, old) {
  const type = inputs.type.value;
  const num = (s) => (s.trim() === '' ? undefined : /^[-+]?(\d+(\.\d*)?|\.\d+)$/.test(s.trim()) ? Number(s.trim()) : s.trim());
  const list = (s) => s.split(',').map((x) => x.trim()).filter((x) => x !== '');
  const options = type === old.type ? Object.assign({}, old.options || {}) : {};
  for (const k of ['options', 'max_length', 'min', 'max', 'decimals', 'table', 'display']) if (k in inputs) delete options[k];
  if (inputs.options) {
    const l = list(inputs.options.value);
    if (l.length) options.options = l;
  }
  for (const k of ['max_length', 'decimals']) if (inputs[k] && num(inputs[k].value) !== undefined) options[k] = num(inputs[k].value);
  for (const k of ['min', 'max']) {
    if (!inputs[k] || inputs[k].value.trim() === '') continue;
    options[k] = type === 'date' ? inputs[k].value.trim() : num(inputs[k].value);
  }
  if (inputs.table) options.table = inputs.table.value;
  if (inputs.display && inputs.display.value !== '') options.display = inputs.display.value;
  if (type === 'ref' && old.type === 'ref' && old.options && old.options.on_delete) options.on_delete = old.options.on_delete;
  const d = inputs.default.value.trim();
  let def;
  if (d !== '') {
    if (type === 'number' || type === 'float') def = num(d);
    else if (type === 'boolean') def = d.toLowerCase() === 'true' ? true : d.toLowerCase() === 'false' ? false : d;
    else if (type === 'tags' || type === 'multichoice') def = list(d);
    else def = d;
  }
  return { type, label: inputs.label.value.trim() || undefined, required: inputs.required.checked === true, unique: inputs.unique.checked === true, default: def, options };
}

// The ops for the editor's result: addField, or renameField / changeType / changeField for an existing field.
function sdbFieldEditorOps(tableName, field, name, read) {
  if (!field) return [{ op: 'addField', table: tableName, field: Object.assign({ name }, read) }];
  const ops = [];
  if (name !== field.name) ops.push({ op: 'renameField', table: tableName, field: field.name, to: name });
  const same = (a, b) => JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b);
  if (read.type !== field.type) ops.push({ op: 'changeType', table: tableName, field: name, type: read.type, options: read.options });
  const set = {};
  for (const k of ['label', 'required', 'unique', 'default']) if (!same(read[k], field[k])) set[k] = read[k];
  if (read.type === field.type && !same(read.options, field.options)) set.options = read.options;
  if (Object.keys(set).length) ops.push({ op: 'changeField', table: tableName, field: name, set });
  return ops;
}

/** The new-table editor: a name and the key (an id autoindex, or a text or number key field). */
function sdbRenderTableEditor(parent, db, onStage, onCancel) {
  const box = parent.createDiv({ cls: 'sdb-table-editor' });
  box.createEl('h4', { text: 'New table' });
  const field = (label) => {
    const r = box.createDiv({ cls: 'sdb-field' });
    r.createEl('label', { text: label });
    return r;
  };
  const name = field('Name').createEl('input', { cls: 'sdb-input', attr: { type: 'text', 'data-key': 'name' } });
  const keyType = field('Key').createEl('select', { cls: 'dropdown', attr: { 'data-key': 'key_type' } });
  for (const [value, text] of [['autoindex', 'A number given to each row (autoindex)'], ['text', 'A text key you type'], ['number', 'A number key you type']]) {
    keyType.createEl('option', { text, attr: { value } });
  }
  keyType.value = 'autoindex';
  const keyName = field('Key field name').createEl('input', { cls: 'sdb-input', attr: { type: 'text', 'data-key': 'key_name' } });
  keyName.value = 'id';
  const errorEl = box.createDiv({ cls: 'sdb-form-error', attr: { role: 'alert' } });
  const bar = box.createDiv({ cls: 'modal-button-container' });
  bar.createEl('button', { text: 'Cancel' }).addEventListener('click', onCancel);
  bar.createEl('button', { cls: 'mod-cta', text: 'Stage change' }).addEventListener('click', () => {
    const table = name.value.trim();
    const key = keyName.value.trim();
    for (const n of [table, key]) if (!SDB_NAME_RE.test(n)) return errorEl.setText(sdbSchemaBadName(n));
    if (db.tables.has(table)) return errorEl.setText(`There is already a table called ${table}`);
    return onStage([{ op: 'addTable', table, key: { name: key, type: keyType.value } }]);
  });
}
