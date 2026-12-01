// The view switcher's write-back (SPEC §8, DESIGN §8.3): put `view: <type>` into the sdb code block in the note.
// It writes only when the block's lines still hold the text that was rendered, so an edit made meanwhile is never
// overwritten. One of the few files allowed to write to the vault.

/** The block's body lines with view set: replace a top-level view: line, else add one after db:, else at the top. */
function sdbSetBlockView(bodyLines, view) {
  const lines = bodyLines.slice();
  const line = `view: ${view}`;
  const at = lines.findIndex((l) => /^view\s*:/.test(l));
  if (at >= 0) {
    lines[at] = line;
    return lines;
  }
  const db = lines.findIndex((l) => /^db\s*:/.test(l));
  lines.splice(db >= 0 ? db + 1 : 0, 0, line);
  return lines;
}

// The line edit is only kept when the new body reads as the same block with the new view: flow-style blocks,
// folded values and quoted keys can't be edited line by line, so those switch for the session only.
function sdbSameBlockButView(oldBody, newBody, view) {
  const before = sdbParseBlock(oldBody);
  const after = sdbParseBlock(newBody);
  if (!before.ok || !after.ok || after.block.view !== view) return false;
  const rest = (b) => JSON.stringify(Object.keys(b).filter((k) => k !== 'view').sort().map((k) => [k, b[k]]));
  return rest(before.block) === rest(after.block);
}

/**
 * Write view: into the block between section.lineStart and section.lineEnd (its fences) of the note at sourcePath,
 * if those lines still hold source. Returns whether it wrote; never throws.
 */
async function sdbWriteBlockView(app, sourcePath, section, source, view) {
  try {
    const file = app.vault.getAbstractFileByPath(sourcePath);
    if (!file || !(file instanceof TFile)) return false;
    let wrote = false;
    await app.vault.process(file, (data) => {
      const lines = data.split('\n');
      if (section.lineEnd >= lines.length) return data;
      const body = lines.slice(section.lineStart + 1, section.lineEnd);
      const crlf = body.length > 0 && body[0].endsWith('\r');
      const plainBody = body.map((l) => l.replace(/\r$/, ''));
      if (plainBody.join('\n') !== String(source).replace(/\r?\n$/, '')) return data;
      const lines2 = sdbSetBlockView(plainBody, view);
      if (!sdbSameBlockButView(plainBody.join('\n'), lines2.join('\n'), view)) return data;
      const next = lines2.map((l) => (crlf ? `${l}\r` : l));
      wrote = true;
      return lines.slice(0, section.lineStart + 1).concat(next, lines.slice(section.lineEnd)).join('\n');
    });
    return wrote;
  } catch (e) {
    return false;
  }
}
