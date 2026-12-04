# M10 Sample content: design

Date: 2 December 2026. Milestone M10 of DESIGN.md §15. The content is decided in SPEC §12 and DESIGN §14.1–14.2;
this note settles what they leave open and how it is built. Approved by Kevin on 2 December 2026.

## Intent

Someone who opens `sample vault/` in Obsidian can try every feature with no setup: every field type, every view,
joins, parameters, saved queries and layouts, editing, schema changes, CSV, images, problems reporting, and a
database large enough to feel real (Chinook). `Welcome.md` tells them where to start.

## Goals

- The hand-made databases of SPEC §12 next to the existing `library.yaml`: `contacts.yaml`, `projects.yaml`,
  `recipes.yaml`, and the deliberately broken files.
- Chinook as `store.yaml` and `music.yaml`, built by a script in `tools/chinook/`, with `LICENSE-chinook.md`.
- One example note per new database, plus a joins note and a problems note; `Welcome.md` rewritten.
- Sample tests that keep all of it working.

## Non-goals

- New plugin features. If a sample exposes a bug, it is fixed with a test as usual, but M10 adds no behaviour.
- Mobile and accessibility passes, README and release notes (M11).

## Anti-goals

- A sample that loads with problems (other than the broken ones on purpose), or a sample block that errors.
- Content that can't be rebuilt: Chinook output that no longer matches its script.
- Images or data without a clear free licence.

## Approaches

- **Chinook reader, chosen (my call, 2 December 2026): the release's `ChinookData.json`.** Release v1.4.5 of
  `lerocha/chinook-database` ships every table as JSON (`ChinookData.json`, 1.9 MB, SHA-256
  `2998161de437518e3447e779c7ce7418f081895e388081bff315f3c258752d8c`). The script reads it with `JSON.parse`: no
  `sql.js`, no `npm install`, nothing to build. DESIGN §14.2 changes from sql.js to this.
- Not chosen: `sql.js` over `Chinook_Sqlite.sqlite` (DESIGN §14.2 as written). It works but installs a WebAssembly
  package each run, for the same data.

## Decisions (mine unless marked)

- **Approved by Kevin:** the five parts proposed in chat (hand-made databases, example notes, Chinook script,
  `Welcome.md`, sample tests) and running the Chinook download on this machine.
- **Trimming rule made exact:** artists by id, skipping artists with no tracks; keep an artist when the running track
  count stays under 500; stop at 25 artists. This gives 25 artists, 40 albums, 498 tracks (SPEC said 495, an
  estimate); SPEC §12 is corrected to 498. Genres 25, employees 8, customers 59, invoices 412 as in SPEC.
- **Source handling:** the script downloads the pinned JSON into `tools/chinook/source/` (git-ignored) if missing,
  checks the SHA-256, converts, and writes `sample vault/Databases/{store,music}.yaml` through the plugin's own
  `sdbSerialize` after `sdbLoadDatabase` reports no problems (loaded with `tools/` helpers the same way tests load
  `src/`). The licence is fetched from the same tag's `LICENSE.md` and written as `LICENSE-chinook.md`. The script
  prints the counts and fails if any differ from SPEC §12, or if any value fails its field.
- **Mapping:** as DESIGN §14.2. Dates trimmed to `YYYY-MM-DD`. Employee `title` is a `choice` of the 5 distinct
  titles. Customer `country` is `tags` with the 24 countries as options; `phone` a permissive custom pattern
  (`+`, digits, spaces, brackets, dots, hyphens); `postal_code` a permissive custom pattern; `email` the `email`
  preset. Track `playlists` are the distinct playlist names a track is on (Chinook repeats some names; names are
  deduplicated). Refs: `reports_to` (self), `support_rep_id`, `customer_id`, `album_id`, `artist_id`, `genre_id`.
  Display fields: names and titles; employees show `last_name`.
- **projects.yaml has four tables, not three:** a many-to-many join needs both ends, so `projects`, `tasks`, `tags`
  and `task_tags` (task ↔ tag). The self-referencing `parent_id` is on `tasks` (subtasks). SPEC §12 is updated.
  `projects.started` is a `datetime` with `default: now`; `projects.areas` is `multichoice`.
- **Two broken files, not one:** a YAML syntax error stops reading, so it can't also show dangling references.
  `broken.yaml` has a syntax error (reported with its line); `problems.yaml` is valid YAML with a schema error that
  makes it read-only, a dangling reference and bad values (warnings). SPEC §12 is updated.
- **contacts.yaml:** `people` with name, email (`email`), phone (`uk_phone` or `phone_international`), postcode
  (`uk_postcode` or `us_zip`), birthday (`date`), `added` (`date`, `default: today`), `favourite` (`boolean`).
- **recipes.yaml:** `recipes` with a text primary key `slug`, `serves` (`number`, min 1, max 12), `minutes`,
  `course` (`choice`), `vegetarian` (`boolean`), `picture` (`image`). Pictures are hand-drawn SVGs in
  `Attachments/recipes/` (ours, so free to use), and one row uses a Wikimedia Commons https URL with a free licence,
  checked to load when the sample is made and credited in the Recipes note.
- **Example notes (new):** `Contacts.md`, `Projects.md` (the many-to-many join, a LEFT JOIN for projects with no
  tasks, subtasks via the self-reference), `Recipes.md` (cards with images, text keys), `Problems.md` (both broken
  files, and how to read the Validate panel), `Store.md` (Chinook: invoice → customer → employee, parameters, the
  pager on 498 tracks). Existing notes stay and get links where useful.
- **Welcome.md:** what each database and note shows, the commands worth a hotkey (Open database list, Add row to …,
  Browse table), and where the Guide is. Replaces the out-of-date line about later commands.
- **Sample tests:** the existing "loads clean and is in written form" test skips both broken files; new tests check
  that `broken.yaml` reports a parse error with a line, `problems.yaml` is read-only with the expected warning kinds,
  every field type appears in some sample, every database in `Databases/` is linked from `Welcome.md`, and the
  Chinook counts match SPEC §12.
- **SPEC §12 fix:** the line saying built plugin files are not committed is corrected (they are, since 1 December).

## Left to the builder

- The rows of the hand-made databases (real-looking, made up, British English), the SVG drawings, the exact Wikimedia
  image, and the prose of the notes.
