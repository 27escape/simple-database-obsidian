# Chinook conversion

Builds the large sample databases `sample vault/Databases/store.yaml` and `music.yaml`, and
`LICENSE-chinook.md` beside them, from the Chinook sample database (MIT licence).

```sh
node tools/chinook/convert.mjs
```

- **Source:** release `v1.4.5` of [lerocha/chinook-database](https://github.com/lerocha/chinook-database), asset
  `ChinookData.json` (every table as JSON). It is downloaded into `tools/chinook/source/` (git-ignored) the first
  time, and checked by SHA-256. Nothing is installed: the script reads the JSON and writes YAML with the plugin's
  own serializer, so the output is in Simple DB's written form.
- **Trimming:** artists in id order, skipping artists with no tracks; an artist is kept while the running track count
  stays under 500, up to 25 artists. Their albums and tracks follow. All genres, employees, customers and invoices
  are kept. Invoice lines and the playlist tables are left out; a track's playlists become its `playlists` tags.
- **Mapping:** `mapping.mjs`, one entry per output field. The script fails if any value fails its field, or if the
  row counts differ from SPEC §12 (`CHINOOK_COUNTS`).
- **Tests:** `test/chinook.test.mjs` converts a small extract (`test/fixtures/chinook-mini.json`).
