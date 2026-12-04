# M11 Mobile and Release Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Simple DB usable by keyboard, screen reader and touch, set the real minimum Obsidian version, write the
user README and the 0.1.0 release notes, and get everything ready for `tools/release.sh 0.1.0`. The release itself
waits for Kevin's manual pass on desktop, iOS and Android.

**Architecture:**
- One new helper file, `src/ui/a11y.js`: `sdbActivatable` (focusable, Enter and Space act like a click) and `sdbNextId`
  (unique element ids). Views, controls and the form call it; nothing else changes shape.
- The ref picker and link suggestions become listboxes driven from their text box (arrow keys, Enter picks the
  highlighted option, `aria-activedescendant`), so focus never leaves the box.
- Touch sizes and focus rings move into `src/styles-touch.css`, which also brings `styles.css` back under the 500-line cap.

**Tech Stack:** Plain JavaScript, the Obsidian API, `node --test` with the fake DOM in `test/dom.mjs`.

**Spec:** SPEC.md (§8 Views, §9 Editing) and DESIGN.md §12 (Mobile considerations), both changed in Task 1. The audit in
this plan's "Findings" section is the input.

## Findings (audit of 3 December 2026)

1. `fileManager.getAvailablePathForAttachment` (images download) is `@since 1.5.7`; the manifest says 1.5.0. Every
   other API used is 1.5.0 or older. `simple-db` / "Simple DB" are not taken in the community list (11,136 plugins).
2. No desktop-only code: no Node APIs, no `window`/`document` globals, no hover-only or right-click-only actions;
   Shift and Ctrl/Cmd+Enter in the database list already have phone buttons.
3. Keyboard: sortable headers, editable and open-row cells, list items, cards and ref links in cells are click-only.
   Tables and cards can still reach Edit row through the `⋯` button; lists and sorting can't at all.
4. Keyboard: the ref picker's options are plain divs and Enter in its search box submits the form, so a ref can't be
   chosen without a pointer. Link suggestions are the same.
5. Screen readers: form labels aren't tied to their inputs; field errors aren't tied to their fields; the form's
   error line isn't announced; the image placeholder (an icon with `aria-label`) has no role; the sorted column isn't
   marked.
6. Touch: `.sdb-edit-schema`, `.sdb-export`, the banner's Validate button, link suggestions, sortable headers and the
   buttons of the delete, conflict, validate, CSV and command modals have no 44 px minimum. No custom focus ring on
   the elements made focusable. No animations, so nothing to do for reduced motion.

## Global Constraints

- Top-level names start with `sdb`, `Sdb` or `SDB_` and appear in one file only (`check.mjs`).
- No HTML strings; ARIA through `setAttr` or `createEl(..., { attr })`.
- Keep settings keys, command ids and the file format unchanged.
- `minAppVersion` becomes `1.5.7`. First release version `0.1.0` (Threat Modelling's first was 0.1.0).
- Files: target under 400 lines, cap 500 (CSS too). `src/ui/a11y.js` goes in `tools/files.json` after
  `src/block-config.js`; `src/styles-touch.css` after `src/styles.css` in the `css` list.
- Each task ends green: `node tools/build.mjs && node --test test/*.test.mjs && node tools/check.mjs && node
  tools/map.mjs`; commit the rebuilt sample-vault plugin with it.
- British English. Commits: author Kevin Mulholland, no Claude attribution lines. Work on the current branch
  (`m6-schema-editor`). Never push, tag or release: Kevin does that after testing.

## Review Focus

1. **Keys typed inside an inline editor bubble up to its cell.** Enter in the cell's input must not reopen the editor:
   `sdbActivatable` acts only when `e.target === el` (Task 2 test).
2. **Enter in the ref search with nothing highlighted still submits the form**, as now; typing after highlighting
   clears the highlight, so Enter never picks a row that's no longer under the cursor (Task 3 test).
3. **Input methods:** arrow keys and Enter while composing (`sdbComposing`) are left alone in both lists (Task 3 test).
4. **Escape in a link box with suggestions open** closes the suggestions and keeps the form; a second Escape cancels
   (Task 3 test).
5. **Tick cells stay as they are:** the checkbox is the keyboard target, so a whole-cell tick `td` is not made
   activatable (no double toggle on Space) (Task 2 test).

---

### Task 1: Spec, design and the minimum version

**Files:**
- Modify: `SPEC.md` (§9, a new subsection "Keyboard and screen readers (Decided, 3 Dec 2026)" after the form text)
- Modify: `DESIGN.md` §12 (bullets for `sdbActivatable`, the listboxes, `styles-touch.css`), §15 nothing
- Modify: `src/manifest.json` (`minAppVersion: "1.5.7"`), `versions.json` (`"0.0.1": "1.5.7"`)
- Test: `test/build.test.mjs`

- [ ] **Step 1: SPEC text.** Everything a pointer can do in a block or form can be done from the keyboard: Tab reaches
  sort headers, editable cells, rows of lists and cards, and links in cells; Enter or Space acts as a tap. In a ref
  picker or link box, Up and Down move through the options, Enter picks the highlighted one (with none highlighted,
  Enter saves the form), Escape closes link suggestions first. Fields are labelled for screen readers, errors are read
  with their field, and the sorted column says its direction. Touch targets are at least 44 px on phones and tablets.
- [ ] **Step 2: Failing test** `minAppVersion covers the APIs used`: reads `src/manifest.json` and the built
  `dist/simple-db/main.js`; when `main.js` contains `getAvailablePathForAttachment`, asserts the version compares
  `>= 1.5.7` (numeric compare of the three parts).
- [ ] **Step 3: Run** `node --test test/build.test.mjs` → FAIL (1.5.0).
- [ ] **Step 4: Set the version**, rebuild, run → PASS. Commit "Spec: keyboard, screen readers and touch; minAppVersion 1.5.7".

### Task 2: Keyboard reach in the views

**Files:**
- Create: `src/ui/a11y.js`; Modify: `tools/files.json`
- Modify: `src/views/table.js`, `src/views/cards.js`, `src/views/list.js`, `src/images/resolve.js`
- Test: `test/a11y.test.mjs` (new)

**Interfaces:**
- Produces: `sdbActivatable(el: Element, fn: (e) => void, role?: string): Element` sets `tabindex="0"`, sets `role`
  when given, and on `keydown` with `e.key` `Enter` or `' '`, when `e.target === el` and not composing, calls
  `preventDefault()` then `fn(e)`. Returns `el`.
- Produces: `sdbNextId(prefix: string): string` → `${prefix}-${n}`, n counting up from 1 for the whole plugin.

- [ ] **Step 1: Failing tests** in `test/a11y.test.mjs`, rendering with the same setup as `test/views.test.mjs`:
  - `sortable headers take Enter and say their order`: every `th.sdb-sortable` has `tabindex` `0`; `dispatch(th,
    'keydown', { key: 'Enter' })` sorts as a click does; the sorted `th` has `aria-sort` `ascending`, then
    `descending`; unsorted headers have no `aria-sort`.
  - `editable cells, open-row cells, list rows and cards take Enter`: with an editor (`env.edit` as in
    `test/edit.test.mjs`), each `td.sdb-editable`, `td.sdb-open-row`, `li.sdb-open-row` and `div.sdb-card` has
    `tabindex` `0`; Enter on an editable cell opens its input; Space on a list row opens the form; `span.sdb-open-row`
    has `role` `button`.
  - `keys from inside a cell are ignored`: `dispatch(td, 'keydown', { key: 'Enter', target: someChild })` doesn't open
    the editor.
  - `tick cells are left to their checkbox`: `td.sdb-tick-cell` has no `tabindex`.
  - `the image placeholder is an image`: `.sdb-img-missing` has `role` `img`.
  - `sdbNextId` gives different ids on two calls.
- [ ] **Step 2: Run** `node --test test/a11y.test.mjs` → FAIL (`sdbActivatable` missing).
- [ ] **Step 3: Implement** `src/ui/a11y.js` and call it at each click site in table, cards, list (`role` only for the
  ref `span`; none on `th`, `td`, `li` or cards, which keep their table, list and group meaning). Set `aria-sort` in
  the header loop. `role="img"` on the placeholder.
- [ ] **Step 4: Run** all tests → PASS. Commit "Keyboard reach for headers, cells, rows and cards".

### Task 3: Choosing from the ref picker and link suggestions by keyboard

**Files:**
- Modify: `src/ui/controls/ref.js`, `src/ui/controls/basic.js` (`sdbWireInput`, `sdbLinkControl`), `src/ui/picker.js`
- Test: `test/controls.test.mjs`, `test/picker.test.mjs`

**Interfaces:**
- Consumes: `sdbNextId` (Task 2).
- Produces: `sdbWireInput(input, api, submitOnEnter = true, onKey = null)`: `onKey(e)` runs first on `keydown`; when it
  returns `true`, the Enter and Escape handling is skipped.

Both lists: the box gets `role="combobox"`, `aria-controls` (the list's id), `aria-autocomplete="list"`,
`aria-expanded` (`true` when the list has options); the list `role="listbox"` with an `aria-label` of the field's name;
each option `role="option"` and an id; the highlighted one class `is-active` and the box's `aria-activedescendant`;
the ref's chosen option `aria-selected="true"`. The highlight starts at none (−1) and resets to none on every `input`.

- [ ] **Step 1: Failing tests** in `test/controls.test.mjs`:
  - `ref picker: arrows and Enter choose a row`: ArrowDown twice then Enter → `getValue()` is the second option's key,
    no `submit` fired; the box's `aria-activedescendant` equals the active option's `id`.
  - `ref picker: Enter with nothing highlighted submits`: Enter at once fires `submit`.
  - `ref picker: typing clears the highlight`: ArrowDown, type, Enter → `submit` fires, value unchanged.
  - `ref picker: keys while composing are left alone`: ArrowDown with `isComposing: true` → no option `is-active`.
  - `ref picker: ArrowUp from none wraps to New…`: with `ctx.onNew`, ArrowUp highlights `.sdb-ref-new`; Enter calls
    `onNew`.
  - `link box: arrows and Enter pick a note, Escape closes the list first`: type `le`, ArrowDown, Enter → value
    `[[Le Guin]]`, list empty, no submit; type again, Escape → list empty, no `cancel`; Escape again → `cancel`.
  - In `test/picker.test.mjs`: `the list is a listbox`: list `role` `listbox`, rows `role` `option`, the selected row
    `aria-selected` `true` and moving with ArrowDown moves it.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** Ref: one `keydown` on the search box handling ArrowUp/ArrowDown (wrapping, over the shown
  options plus New…), Enter (pick active, else submit), Escape (cancel). Link: pass `onKey` to `sdbWireInput`. Picker:
  roles and `aria-selected` in `renderList`/`highlight`.
- [ ] **Step 4: Run** all tests → PASS. Commit "Ref picker and link suggestions work from the keyboard".

### Task 4: Labels and errors for screen readers

**Files:**
- Modify: `src/ui/row-form.js`, `src/ui/controls/lists.js` (multichoice group), and each creator of `.sdb-form-error`
  (`grep -rn "sdb-form-error" src`)
- Test: `test/form.test.mjs`

- [ ] **Step 1: Failing tests:**
  - `each field's label names its input`: in a new books form, for each `.sdb-field`, the `label`'s `for` equals the
    `id` of the first `input`, `select` or `textarea` in the field (fields with a single control); for `genre`
    (multichoice) the `.sdb-multi` has `role` `group` and `aria-labelledby` equal to the label's `id`.
  - `errors are tied to their field`: set year to `99`, check → the year input has `aria-invalid` `true` and
    `aria-describedby` equal to that field's `.sdb-field-error` `id`; set `1999` → no `aria-invalid`.
  - `the form's error line is announced`: every `.sdb-form-error` in the form, schema editor and CSV import has
    `role` `alert`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** in `build()` with `sdbNextId('sdb-field')`, and `aria-invalid` in the error loop of
  `check()`. Multichoice: the group attributes are set by the form (the control can't see the label), on
  `control.el.querySelector('.sdb-multi')`.
- [ ] **Step 4: Run** all tests → PASS. Commit "Form labels and errors for screen readers".

### Task 5: Touch targets and focus rings

**Files:**
- Create: `src/styles-touch.css`; Modify: `src/styles.css` (the moved rules removed), `tools/files.json`
- Test: `test/build.test.mjs`

- [ ] **Step 1: Failing test** `touch targets and focus rings`: the built `dist/simple-db/styles.css` has a rule with
  `min-height: 44px` whose selector list names `.is-mobile` with each of `.sdb-edit-schema`, `.sdb-export`,
  `.sdb-validate`, `.sdb-link-option`, `.sdb-modal button`, `.sdb-sortable`; it has a `:focus-visible` rule naming
  `.sdb-open-row`, `.sdb-editable` and `.sdb-sortable`; and `src/styles.css` and `src/styles-touch.css` are each
  under 500 lines.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** Move every `.is-mobile`/`.is-phone` 44 px rule out of `styles.css` into
  `styles-touch.css` and add the missing selectors (`min-width: 44px` for the icon-only ones: `.sdb-edit-schema`,
  `.sdb-export`). Focus ring: `outline: 2px solid var(--interactive-accent); outline-offset: -2px;` (theme variables
  only). Active option in the two listboxes styled like `:hover`.
- [ ] **Step 4: Run** all tests and `check.mjs` → PASS. Commit "Touch targets and focus rings".

### Task 6: README, release notes, checklist and release dry run

**Files:**
- Modify: `README.md` (users first: what it is, install (BRAT or manual until it's in the community list), a database
  file, an `sdb` block, views, forms, schema editor, commands, settings, CSV, images, known limits, privacy, then
  developers), `docs/manual-tests.md` (an "M11: keyboard, screen readers and phones" section), `docs/status.md`,
  `tools/release.sh` (its comments still say the sample vault copy is normally git-ignored; it's committed)
- Create: `docs/release-notes/0.1.0.md` (in Threat Modelling's form: title, one-line summary, sections, Requirements
  "Obsidian 1.5.7 or later. Works on desktop and mobile.", Privacy: no network use except images from the web, which
  can be blocked, and Download and store)

- [ ] **Step 1:** Write the README and release notes. Known limits from status.md: image renames don't update database
  links; only the row form downloads images; YAML comments aren't kept; 15 fields, 500 rows.
- [ ] **Step 2:** Manual checklist: keyboard-only pass (Tab through a block, sort, edit a cell, choose an author,
  pick a note link), VoiceOver (macOS and iOS) and TalkBack reading a form with an error, an iOS pass and an Android
  pass over the existing "On a phone" items, light and dark themes.
- [ ] **Step 3:** Build (the Guide note updates), run the tests and `check.mjs`. Commit "README, 0.1.0 release notes and the M11 checklist".
- [ ] **Step 4:** `git merge main` (main has only PR #1's merge commit, which this branch lacks; `release.sh` refuses
  otherwise), then `tools/release.sh 0.1.0 --dry-run` → ends with `Done: Simple DB 0.1.0`, nothing changed. Update
  `docs/status.md` (M11 code done, waiting for the manual pass, then `tools/release.sh 0.1.0`) and commit.
