// The image control (SPEC §4 Images): the text box for a vault link, path or https URL, a Choose… button listing the
// vault's image files, and a preview that says what is wrong when the image can't show (missing file, blocked web
// images). A value the field type refuses shows no preview: the form's own check message covers it.

/** The vault's image files, newest first: pick-list items whose value is the path. */
function sdbVaultImageItems(app) {
  return app.vault.getFiles()
    .filter((f) => SDB_IMAGE_EXT.test(f.path))
    .sort((a, b) => ((b.stat && b.stat.mtime) || 0) - ((a.stat && a.stat.mtime) || 0) || sdbCompareCodePoints(a.path, b.path))
    .map((f) => {
      const i = f.path.lastIndexOf('/');
      return { label: f.name, detail: i < 0 ? '' : f.path.slice(0, i), value: f.path };
    });
}

function sdbImageControl(wrap, field, value, ctx, api) {
  sdbTextControl(wrap, field, value, ctx, api);
  const choose = wrap.createEl('button', { cls: 'sdb-image-choose', text: 'Choose…', attr: { type: 'button' } });
  const preview = wrap.createDiv({ cls: 'sdb-image-preview' });
  const env = { app: ctx.app, sourcePath: (ctx.db && ctx.db.path) || '', settings: ctx.settings || {} };
  const draw = () => {
    preview.empty();
    const v = api.getValue();
    const r = sdbResolveImage(ctx.app, v, env.sourcePath, env.settings);
    if (!r) return;
    if (r.problem) preview.createDiv({ cls: 'sdb-image-problem', text: r.problem });
    else sdbRenderImage(preview, v, 'medium', env, field.label || field.name);
  };
  choose.addEventListener('click', () => {
    new SdbPickModal(ctx.app, {
      title: 'Choose an image',
      placeholder: 'Image file name',
      items: sdbVaultImageItems(ctx.app),
      actions: {
        primary: (path) => {
          api.setValue(`[[${path}]]`);
          api.fire('change');
        },
      },
      empty: 'No png, jpg, gif, webp or svg files in the vault',
    }).open();
  });
  api.onChange(draw);
  draw();
}
