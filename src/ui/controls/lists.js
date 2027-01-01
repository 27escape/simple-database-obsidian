// List controls: tags (chips plus a box to add more, new values allowed) and multichoice (a checkbox per option).

let sdbTagListCount = 0;

// Tags: Enter or a comma adds the trimmed text; an option typed in another case becomes that option; duplicates and
// empty text are ignored. Enter on an empty box submits. A comma is also caught as typed text, because Android
// keyboards often send keydown without the key; keys while an input method is composing are left to it.
sdbControlFactories.tags = (wrap, field, value, ctx, api) => {
  let list = Array.isArray(value) ? value.slice() : [];
  const options = () => (field.options || {}).options || [];
  const chips = wrap.createDiv({ cls: 'sdb-chips' });
  const listId = `sdb-tags-${++sdbTagListCount}`;
  const input = wrap.createEl('input', { cls: 'sdb-tag-input sdb-input', attr: { type: 'text', placeholder: 'Add a tag', list: listId } });
  const datalist = wrap.createEl('datalist', { attr: { id: listId } });
  for (const o of options()) datalist.createEl('option', { attr: { value: o } });
  const draw = () => {
    chips.empty();
    for (const v of list) {
      const chip = chips.createSpan({ cls: 'sdb-chip', text: v });
      const remove = chip.createEl('button', { cls: 'sdb-chip-remove', text: '×', attr: { 'aria-label': `Remove ${v}` } });
      remove.addEventListener('click', (e) => {
        e.preventDefault();
        list = list.filter((x) => x !== v);
        draw();
        api.fire('change');
      });
    }
  };
  const add = (text) => {
    const t = String(text).trim();
    if (t === '') return;
    const same = (x) => x.toLowerCase() === t.toLowerCase();
    const v = options().find(same) || list.find(same) || t;
    if (!list.includes(v)) list.push(v);
    draw();
    api.fire('change');
  };
  input.addEventListener('keydown', (e) => {
    if (sdbComposing(e)) return undefined;
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      if (e.key === 'Enter' && input.value.trim() === '') return api.fire('submit');
      add(input.value);
      input.value = '';
    } else if (e.key === 'Escape') {
      e.preventDefault();
      api.fire('cancel');
    }
    return undefined;
  });
  input.addEventListener('input', () => {
    if (!input.value.includes(',')) return;
    const parts = input.value.split(',');
    const rest = parts.pop();
    for (const p of parts) add(p);
    input.value = rest.trimStart();
  });
  input.addEventListener('change', () => {
    if (input.value.trim() !== '') {
      add(input.value);
      input.value = '';
    }
  });
  draw();
  api.getValue = () => list.slice();
  api.finish = () => {
    add(input.value);
    input.value = '';
  };
  api.typeOver = (text) => {
    input.value = text;
  };
  api.setValue = (v) => {
    list = Array.isArray(v) ? v.slice() : [];
    draw();
  };
  api.focus = () => input.focus();
};

// Multichoice: one checkbox per option; the value is the ticked options in options order.
sdbControlFactories.multichoice = (wrap, field, value, ctx, api) => {
  const options = (field.options || {}).options || [];
  const box = wrap.createDiv({ cls: 'sdb-multi' });
  const inputs = options.map((o) => {
    const label = box.createEl('label', { cls: 'sdb-multi-option' });
    const input = label.createEl('input', { attr: { type: 'checkbox' } });
    input.checked = Array.isArray(value) && value.includes(o);
    label.createSpan({ text: o });
    sdbWireInput(input, api, false);
    return input;
  });
  api.getValue = () => options.filter((o, i) => inputs[i].checked);
  api.setValue = (v) => inputs.forEach((input, i) => {
    input.checked = Array.isArray(v) && v.includes(options[i]);
  });
  api.focus = () => inputs[0] && inputs[0].focus();
};
