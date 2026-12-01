// Field controls (DESIGN §9.1, §8.4): one input per field type, shared by the row form and inline editing. Each
// gives back the value as typed (checking it is sdbCheckRowValues' job), and calls onChange, onSubmit (Enter) and
// onCancel (Escape). Tags, multichoice and ref controls register themselves in sdbControlFactories from their files.

/** type → function (wrap, field, value, ctx, api) that builds the control and sets api.getValue/setValue/focus. */
const sdbControlFactories = {};

/** Build the control for a field in parent. ctx: { db, app, settings, onNew? }. Returns a Control. */
function sdbCreateControl(parent, field, value, ctx) {
  const wrap = parent.createDiv({ cls: 'sdb-control' });
  const listeners = { change: [], submit: [], cancel: [] };
  const api = {
    el: wrap,
    getValue: () => value,
    setValue: () => {},
    focus: () => {},
    onChange: (cb) => listeners.change.push(cb),
    onSubmit: (cb) => listeners.submit.push(cb),
    onCancel: (cb) => listeners.cancel.push(cb),
    fire: (kind) => {
      for (const cb of listeners[kind]) cb();
    },
  };
  const factory = Object.prototype.hasOwnProperty.call(sdbControlFactories, field.type) ? sdbControlFactories[field.type] : sdbTextControl;
  factory(wrap, field, value, ctx, api);
  return api;
}

/** Wire an input to the control's callbacks: typing is a change, Enter submits, Escape cancels. */
function sdbWireInput(input, api, submitOnEnter = true) {
  input.addEventListener('input', () => api.fire('change'));
  input.addEventListener('change', () => api.fire('change'));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && submitOnEnter) {
      e.preventDefault();
      api.fire('submit');
    } else if (e.key === 'Escape') {
      e.preventDefault();
      api.fire('cancel');
    }
  });
}

function sdbAsText(v) {
  return v === null || v === undefined ? '' : String(v);
}

function sdbTextControl(wrap, field, value, ctx, api) {
  const input = wrap.createEl('input', { cls: 'sdb-input', attr: { type: 'text' } });
  const max = (field.options || {}).max_length;
  if (Number.isInteger(max)) input.setAttr('maxlength', max);
  input.value = sdbAsText(value);
  sdbWireInput(input, api);
  api.getValue = () => input.value;
  api.setValue = (v) => {
    input.value = sdbAsText(v);
  };
  api.focus = () => input.focus();
}

/**
 * A typed number: spaces dropped, one comma read as a decimal point; anything else kept as typed; blank is ''.
 * A comma before exactly three digits (1,000) could be a thousands separator, so it is kept as typed, not guessed.
 */
function sdbReadNumber(text) {
  const t = String(text).replace(/\s+/g, '');
  if (t === '') return '';
  if (/^[-+]?\d{1,3}(,\d{3})+$/.test(t)) return text;
  const n = /^[-+]?\d+,\d+$/.test(t) ? t.replace(',', '.') : t;
  return /^[-+]?(\d+(\.\d*)?|\.\d+)$/.test(n) ? Number(n) : text;
}

function sdbNumberControl(wrap, field, value, ctx, api) {
  const input = wrap.createEl('input', { cls: 'sdb-input', attr: { type: 'text', inputmode: 'decimal' } });
  input.value = sdbAsText(value);
  sdbWireInput(input, api);
  api.getValue = () => sdbReadNumber(input.value);
  api.setValue = (v) => {
    input.value = sdbAsText(v);
  };
  api.focus = () => input.focus();
}

function sdbBooleanControl(wrap, field, value, ctx, api) {
  const box = wrap.createEl('input', { cls: 'sdb-check', attr: { type: 'checkbox' } });
  box.checked = value === true;
  sdbWireInput(box, api);
  api.getValue = () => box.checked === true;
  api.setValue = (v) => {
    box.checked = v === true;
  };
  api.focus = () => box.focus();
}

function sdbChoiceControl(wrap, field, value, ctx, api) {
  const select = wrap.createEl('select', { cls: 'sdb-select dropdown' });
  select.createEl('option', { text: '', attr: { value: '' } });
  const options = (field.options || {}).options || [];
  for (const o of options) select.createEl('option', { text: o, attr: { value: o } });
  // A hand-entered value that isn't an option stays selectable, so the form never quietly changes it.
  if (typeof value === 'string' && value !== '' && !options.includes(value)) {
    select.createEl('option', { text: `${value} (not an option)`, attr: { value } });
  }
  select.value = sdbAsText(value);
  sdbWireInput(select, api);
  api.getValue = () => select.value;
  api.setValue = (v) => {
    select.value = sdbAsText(v);
  };
  api.focus = () => select.focus();
}

// A native picker beside a typed box, kept in step; the typed box is the value (DESIGN §12).
function sdbDateControl(wrap, field, value, ctx, api, withTime) {
  const toPicker = (s) => (withTime ? s.replace(' ', 'T') : s);
  const fromPicker = (s) => (withTime ? s.replace('T', ' ') : s);
  const valid = (s) => (withTime ? sdbIsDateTime(s) : sdbIsDate(s));
  wrap.addClass('sdb-control-date');
  const picker = wrap.createEl('input', { cls: 'sdb-picker', attr: { type: withTime ? 'datetime-local' : 'date', 'aria-label': 'Pick a date' } });
  const typed = wrap.createEl('input', {
    cls: 'sdb-typed sdb-input',
    attr: { type: 'text', placeholder: withTime ? 'YYYY-MM-DD HH:MM' : 'YYYY-MM-DD', title: 'Or type it here', 'aria-label': 'Type a date' },
  });
  const set = (v) => {
    typed.value = sdbAsText(v);
    picker.value = valid(typed.value) ? toPicker(typed.value) : '';
  };
  set(value);
  picker.addEventListener('change', () => {
    typed.value = fromPicker(picker.value);
    api.fire('change');
  });
  typed.addEventListener('input', () => {
    if (valid(typed.value)) picker.value = toPicker(typed.value);
  });
  sdbWireInput(typed, api);
  api.getValue = () => typed.value;
  api.setValue = set;
  api.focus = () => typed.focus();
}

function sdbReadOnlyControl(wrap, field, value, ctx, api) {
  wrap.createSpan({ cls: 'sdb-readonly', text: sdbAsText(value) });
  api.getValue = () => value;
}

Object.assign(sdbControlFactories, {
  text: sdbTextControl,
  link: sdbTextControl,
  image: sdbTextControl,
  number: sdbNumberControl,
  float: sdbNumberControl,
  boolean: sdbBooleanControl,
  choice: sdbChoiceControl,
  date: (w, f, v, c, a) => sdbDateControl(w, f, v, c, a, false),
  datetime: (w, f, v, c, a) => sdbDateControl(w, f, v, c, a, true),
  autoindex: sdbReadOnlyControl,
});
