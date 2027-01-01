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
    // A problem the value can't show, such as a half-typed date; null when there is none.
    problem: () => null,
    setValue: () => {},
    // Start again with text, as typing on a selected grid cell does; null for a control with nothing to type in.
    typeOver: null,
    // Take in what is typed but not entered yet, such as a tag without its Enter, before the value is read.
    finish: () => {},
    focus: () => {},
    // Called when the control goes away (its form closes, its inline editor ends): lets go of anything it holds.
    dispose: () => {},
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

/** True while an input method (Japanese, Chinese, a phone keyboard's suggestions) is composing: keys are its own. */
function sdbComposing(e) {
  return e.isComposing === true || e.keyCode === 229;
}

/**
 * Wire an input to the control's callbacks: typing is a change, Enter submits, Escape cancels. onKey(e), when given,
 * sees each key first; returning true means it handled the key.
 */
function sdbWireInput(input, api, submitOnEnter = true, onKey = null) {
  input.addEventListener('input', () => api.fire('change'));
  input.addEventListener('change', () => api.fire('change'));
  input.addEventListener('keydown', (e) => {
    if (sdbComposing(e)) return;
    if (onKey && onKey(e)) return;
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
  // Several lines (SPEC §14.6): Enter is a new line and Mod+Enter submits; in a cell, Shift+Enter is the new line.
  const multi = (field.options || {}).multiline === true;
  const input = multi
    ? wrap.createEl('textarea', { cls: 'sdb-input sdb-multiline', attr: { rows: ctx.inline ? 2 : 3 } })
    : wrap.createEl('input', { cls: 'sdb-input', attr: { type: 'text' } });
  const max = (field.options || {}).max_length;
  if (Number.isInteger(max)) input.setAttr('maxlength', max);
  input.value = sdbAsText(value);
  const grow = () => {
    if (!multi) return;
    input.style.height = 'auto';
    if (input.scrollHeight) input.style.height = `${input.scrollHeight + 2}px`;
  };
  const submits = (e) => (ctx.inline ? !e.shiftKey : e.ctrlKey || e.metaKey);
  sdbWireInput(input, api, true, (e) => multi && e.key === 'Enter' && !submits(e));
  input.addEventListener('input', grow);
  input.addEventListener('focus', grow);
  api.getValue = () => input.value;
  api.setValue = (v) => {
    input.value = sdbAsText(v);
    grow();
  };
  api.typeOver = api.setValue;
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
  api.typeOver = api.setValue;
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

// One native date (or date and time) input: it opens a calendar and takes typing in the device's format (SPEC §4).
// Its value is YYYY-MM-DD, or with T and the time, stored with the T as a space. A half-typed entry (16/mm/yyyy, or a
// date without its time) reads as '' from the input, so the control reports it as a problem: a date is whole or
// empty, even when the field isn't required.
function sdbDateControl(wrap, field, value, ctx, api, withTime) {
  const valid = (s) => (withTime ? sdbIsDateTime(s) : sdbIsDate(s));
  const input = wrap.createEl('input', { cls: 'sdb-input sdb-date', attr: { type: withTime ? 'datetime-local' : 'date' } });
  const set = (v) => {
    input.value = typeof v === 'string' && valid(v) ? (withTime ? v.replace(' ', 'T') : v) : '';
  };
  set(value);
  sdbWireInput(input, api);
  // Typing part of a date may not change the value, so check again as keys go up and when leaving the box.
  input.addEventListener('keyup', () => api.fire('change'));
  input.addEventListener('blur', () => api.fire('change'));
  api.problem = () => (input.validity && input.validity.badInput
    ? (withTime ? 'Finish the date and time, or clear them' : 'Finish the date, or clear it')
    : null);
  api.getValue = () => (withTime ? input.value.replace('T', ' ') : input.value);
  api.setValue = set;
  api.focus = () => input.focus();
}

// A link field (SPEC §4 "Link fields"): a box that suggests vault notes as you type. The value is [[Note]]: text
// typed without brackets becomes a link to a note of that name, which may not exist yet.
function sdbLinkControl(wrap, field, value, ctx, api) {
  const input = wrap.createEl('input', { cls: 'sdb-input sdb-link-input', attr: { type: 'text', placeholder: 'A note, such as Le Guin' } });
  const list = wrap.createDiv({ cls: 'sdb-link-list', attr: { id: sdbNextId('sdb-link-list'), role: 'listbox', 'aria-label': `${field.name}: notes` } });
  input.setAttr('role', 'combobox');
  input.setAttr('aria-controls', list.getAttr('id'));
  input.setAttr('aria-autocomplete', 'list');
  input.setAttr('aria-expanded', 'false');
  // The highlighted suggestion, moved with Up and Down; -1 is none.
  let active = -1;
  let items = [];
  // While suggestions show, a keymap scope takes Escape, so Obsidian's modal Escape closes the list, not the form.
  // The same key then reaching the box (marked sdbHandled) is left alone.
  const keymap = ctx.app && ctx.app.keymap && typeof ctx.app.keymap.pushScope === 'function' ? ctx.app.keymap : null;
  let scope = null;
  const shown = (v) => {
    const link = sdbParseLink(v);
    return link && link.alias === null ? link.target : sdbAsText(v);
  };
  input.value = shown(value);
  const notes = () => {
    const files = ctx.app && ctx.app.vault && ctx.app.vault.getMarkdownFiles ? ctx.app.vault.getMarkdownFiles() : [];
    return files.map((f) => f.basename).filter((n, i, all) => all.indexOf(n) === i).sort(sdbCompareText);
  };
  const mark = () => {
    items.forEach((it, i) => it.el.toggleClass('is-active', i === active));
    input.setAttr('aria-activedescendant', active >= 0 ? items[active].el.getAttr('id') : null);
  };
  const close = () => {
    if (scope) keymap.popScope(scope);
    scope = null;
    list.empty();
    items = [];
    active = -1;
    input.setAttr('aria-expanded', 'false');
    mark();
  };
  const pick = (name) => {
    input.value = name;
    close();
    api.fire('change');
  };
  const draw = () => {
    close();
    const q = input.value.trim().toLowerCase();
    if (q === '' || q.startsWith('[[')) return;
    for (const name of notes().filter((n) => n.toLowerCase().includes(q)).slice(0, 8)) {
      const el = list.createDiv({ cls: 'sdb-link-option', text: name, attr: { id: sdbNextId('sdb-link-option'), role: 'option' } });
      el.addEventListener('click', () => pick(name));
      items.push({ el, name });
    }
    input.setAttr('aria-expanded', items.length > 0 ? 'true' : 'false');
    if (items.length > 0 && keymap) {
      scope = new Scope();
      scope.register([], 'Escape', (evt) => {
        evt.sdbHandled = true;
        close();
        return false;
      });
      keymap.pushScope(scope);
    }
  };
  input.addEventListener('input', draw);
  sdbWireInput(input, api, true, (e) => {
    if (e.sdbHandled) return true;
    if (items.length === 0) return false;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      active = active < 0 ? (step > 0 ? 0 : items.length - 1) : (active + step + items.length) % items.length;
      mark();
      return true;
    }
    if (e.key === 'Enter' && active >= 0) {
      e.preventDefault();
      pick(items[active].name);
      return true;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation(); // not on to Obsidian's modal Escape, which would close the form
      close();
      return true;
    }
    return false;
  });
  api.dispose = close;
  api.getValue = () => {
    const t = input.value.trim();
    if (t === '') return '';
    return t.startsWith('[[') ? t : `[[${t}]]`;
  };
  api.setValue = (v) => {
    input.value = shown(v);
    close();
  };
  api.typeOver = (text) => {
    input.value = text;
    draw();
  };
  api.focus = () => input.focus();
}

function sdbReadOnlyControl(wrap, field, value, ctx, api) {
  wrap.createSpan({ cls: 'sdb-readonly', text: sdbAsText(value) });
  api.getValue = () => value;
}

Object.assign(sdbControlFactories, {
  text: sdbTextControl,
  link: sdbLinkControl,
  image: sdbImageControl,
  number: sdbNumberControl,
  float: sdbNumberControl,
  boolean: sdbBooleanControl,
  choice: sdbChoiceControl,
  date: (w, f, v, c, a) => sdbDateControl(w, f, v, c, a, false),
  datetime: (w, f, v, c, a) => sdbDateControl(w, f, v, c, a, true),
  autoindex: sdbReadOnlyControl,
});
