# M8 Images: design

Date: 2 December 2026. Milestone M8 of DESIGN.md §15. The behaviour is already decided in SPEC §4 (Images) and
DESIGN §10; this note settles what they leave open and how it is built.

## Intent

Image fields should look like images. Today an `image` value (a vault link, a vault path, or an https URL) shows as its
stored text everywhere. M8 shows the picture in every view, keeps the vault private by default where the web is
concerned, and lets people turn web images into vault files so they work offline and on phones.

## Goals

- Table, list, cards and template views show image fields as images, lazily loaded, at a size set per block.
- A missing file, a failed URL, a blocked URL or a file type that isn't allowed shows a placeholder with the reason
  (as a tooltip in views, as text in the entry form).
- "Block images from the web" stops every URL fetch; blocks show the placeholder instead.
- "Download and store images from URLs": after a row with an https image is saved, the image is downloaded into the
  attachments folder and the field rewritten to a vault link.
- "Download web images" does the same for every URL image in a database, in one save.
- The entry form gets a preview and a "Choose…" button listing the vault's image files.
- The three image settings appear in the settings tab.
- The sample library gets a `cover` field with small images kept in the vault.

## Non-goals

- Changing, resizing or converting image files. The original is never changed (SPEC §4).
- More than one image per field, `http://` or `data:` URLs (already refused by the field type), camera capture, and
  pasting or dragging images into the form.
- Downloading during typing or on display: downloads happen only after a save or from the command.

## Anti-goals

- Any part of a URL reaching a file name or path. Names come only from local data (SPEC §4, DESIGN §10).
- A fetch while "Block images from the web" is on, from any view, template, form preview or command. (The command is
  an explicit request to download, so it still runs, and says so in its confirmation.)
- A non-image response written to the vault: the type is checked from the leading bytes, not the content-type
  header.
- Network use outside `src/images/download.js` (`check.mjs` already enforces this).

## Approaches

The how is largely fixed by DESIGN §10; the open choice was the size setting syntax.

- **A, chosen (Kevin, 2 December 2026): one key, `image_size`**, allowed in blocks and saved views. Values `small`,
  `medium`, `large`, or a whole number of pixels (the image height). Unset, each view uses its own default.
- B, not chosen: one key per view (`table_image_size`, `cards_image_size`, …). It keeps a size per view when
  switching, but adds five permanent keys for little gain.

## Design

### Size

- `image_size` joins `SDB_VIEW_SHARED_KEYS` (blocks and saved views). Checked like the other keys: `small`, `medium`,
  `large`, or a whole number from 16 to 1000; anything else is the block error
  `image_size must be small, medium, large or a height in pixels from 16 to 1000`.
- Defaults when unset: table `small`, list `small`, cards `large`, template `medium`.
- Classes `sdb-img-small` (height 40px), `sdb-img-medium` (120px), `sdb-img-large` (240px), with `max-width: 100%`
  and `object-fit: contain`. A number sets an inline `height` instead. Width follows the image's own shape.
- SPEC §7/§8 gets the key in its block-key table; DESIGN §10 the classes and defaults.

### Showing an image (`src/images/resolve.js`, pure apart from the app calls it is given)

`sdbResolveImage(app, value, sourcePath, settings) -> { src } | { problem }`:

1. A vault link (`[[x.png]]`) or path: `metadataCache.getFirstLinkpathDest(target, sourcePath)`, then
   `vault.getResourcePath(file)`. Not found: `{ problem: 'File not found: x.png' }`. A found file whose extension
   isn't allowed: `{ problem: 'File type not allowed' }`.
2. An https URL: `{ src: url }`, unless `blockWebImages` is on: `{ problem: 'Web images are blocked in settings' }`.
3. Anything else (a bad value): the cell shows the bad value as today, not an image.

`sdbRenderImage(parent, value, size, env)` makes `<img class="sdb-img sdb-img-<size>" loading="lazy"
decoding="async" alt="<field label>">`, or the placeholder. On `error` the img is swapped for the
placeholder with `Couldn't load the image`. The placeholder is a `span.sdb-img-missing` with an icon
(`image-off`) and the reason as `title` and `aria-label`, sized like the image would be.

Views: `sdbRenderCell` sends image fields to `sdbRenderImage` with the shaped view's size. Templates: an image value
in `{{field}}` becomes a marker (like links today) that the post-pass replaces with `sdbRenderImage`; `{{field.text}}`
stays the stored text. Image cells are not edited inline: tapping one opens the row form, where the Choose… button and preview are.

### Entry form

The image control is the text box, plus:

- a **Choose…** button opening the pick list (`SdbPickModal`) of the vault's png, jpg, gif, webp and svg files,
  newest first, with the folder as detail; choosing one writes `[[<path>]]`;
- a preview under it, updated as the value changes, using `sdbResolveImage`; a problem shows as text
  (`File not found: …`, `Web images are blocked in settings`, `Couldn't load the image`).

### Download and store (`src/images/download.js`, the only file with network access)

`sdbDownloadImage(app, url, nameBase, folder) -> { ok, path } | { ok: false, message }`:

1. `requestUrl({ url, throw: false })`. Status other than 200: `Download failed (status N)`. Errors: `Download
   failed: <message>`.
2. Refuse over 10 MB: `The image is over 10 MB`.
3. Type from the leading bytes: png (`89 50 4E 47`), jpg (`FF D8 FF`), gif (`GIF8`), webp (`RIFF....WEBP`), svg
   (text, after an optional BOM, whitespace, `<?xml …?>`, comments and a doctype, starting `<svg`). Anything else:
   `Not a png, jpg, gif, webp or svg image`.
4. Name: `<nameBase>.<ext>`, where `nameBase` is `<db>-<table>-<pk>-<field>` with every character outside letters,
   digits, `-` and `_` replaced by `_` (each part). If taken: `-2`, `-3`, … .
5. Folder: the `attachmentFolder` setting (normalised like the database folder; created if missing) or, when `''`,
   the folder Obsidian would use for an attachment of the database file
   (`fileManager.getAvailablePathForAttachment(name, dbPath)`, taking only its folder).
6. `vault.createBinary(path, bytes)`. Returns the path; the field becomes `[[<path>]]`.

`sdbDownloadRowImages(plugin, dbName, tableName, pks?)` downloads every https image value in those rows (all rows
when `pks` is absent), sequentially, then makes **one** `plugin.save` that rewrites only the fields whose value is
still the URL it downloaded (a field changed meanwhile is left alone, and its file is kept). Returns
`{ done, failed: [{ where, message }] }`.

- After a form or inline save, when `downloadImages` is on and a saved image value is an https URL, the plugin runs
  it for that row. A failure keeps the URL and shows a notice: `Couldn't store the image for books 3: <message>`.
- **Download web images** command: choose a database; a read-only database gives the usual read-only message; with no
  URL images, `No web images in <db>`; otherwise a confirmation (`Download N web images from <db> into <folder>?`)
  and a notice at the end: `Stored N images` plus `; M failed` and the first reason. It runs even with
  `blockWebImages` on, because it is an explicit request.

### Settings tab

After Date display format: **Download and store images from URLs** (toggle), **Attachments folder for stored
images** (text, empty means Obsidian's attachment folder; checked like the database folder; saved on change),
**Block images from the web** (toggle, with the privacy sentence: `Each web image tells its website when the note is
opened.`). Changing `blockWebImages` re-renders every block.

### Files

- New: `src/images/resolve.js` (resolve, render, placeholder), `src/images/download.js` (fetch, sniff, name, write,
  row downloads), and the image control's extras in `src/ui/controls/image.js`.
- Changed: `block-config.js` (key), `views/shape.js` (size), `views/cells.js`, `views/template-view.js`,
  `ui/controls/basic.js`, `settings.js`, `settings-tab.js`, `commands.js`, `plugin.js` (after-save hook),
  `styles.css`, `test/load.mjs` (`requestUrl`, `getResourcePath`, `createBinary`, `fileManager`).
- `tools/check.mjs` already lists `src/images/download.js` for writes and network.

### Sample vault

`library.yaml` gains `books.cover` (image). Covers are small SVG files drawn for the sample (no licence question),
in `Attachments/covers/`, linked from most books; one book has a cover that doesn't exist, to show the placeholder.
No URL images in the sample: a sample vault shouldn't fetch from the web when opened. `Examples/Images.md` shows the
sizes, a template with `{{cover}}`, and how to try a URL and Download web images by hand.

## Calls left to the builder (marked as mine)

- Pixel heights for small, medium and large (40, 120, 240) and the per-view defaults.
- Download timing (after the save, then a second save) and keeping the URL on failure.
- The 10 MB cap, sequential downloads, and the confirmation before Download web images.
- The image list in Choose… sorted newest first.
- Self-drawn SVG covers for the sample.
- Test stand-ins: `requestUrl` answers from a table of URL → `{ status, arrayBuffer }`; `vault.createBinary` and
  `getResourcePath` record calls.
