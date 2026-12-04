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
 * Write view: into the block whose opening fence is at section.lineStart in the note at sourcePath, if its lines
 * still hold source. The closing fence is found again in the text, since section can be stale after an earlier
 * write added a line. Returns whether it wrote; never throws.
 */
async function sdbWriteBlockView(app, sourcePath, section, source, view) {
  try {
    const file = app.vault.getAbstractFileByPath(sourcePath);
    if (!file || !(file instanceof TFile)) return false;
    let wrote = false;
    await app.vault.process(file, (data) => {
      const lines = data.split('\n');
      const end = sdbClosingFence(lines, section.lineStart);
      if (end < 0) return data;
      const body = lines.slice(section.lineStart + 1, end);
      const crlf = body.length > 0 && body[0].endsWith('\r');
      const plainBody = body.map((l) => l.replace(/\r$/, ''));
      if (plainBody.join('\n') !== String(source).replace(/\r?\n$/, '')) return data;
      const lines2 = sdbSetBlockView(plainBody, view);
      if (!sdbSameBlockButView(plainBody.join('\n'), lines2.join('\n'), view)) return data;
      const next = lines2.map((l) => (crlf ? `${l}\r` : l));
      wrote = true;
      return lines.slice(0, section.lineStart + 1).concat(next, lines.slice(end)).join('\n');
    });
    return wrote;
  } catch (e) {
    return false;
  }
}

/** The line of the fence closing the code block that opens at line start, or -1. */
function sdbClosingFence(lines, start) {
  const open = /^\s*(`{3,}|~{3,})/.exec(lines[start] || '');
  if (!open) return -1;
  const fence = open[1];
  for (let i = start + 1; i < lines.length; i++) {
    const m = /^\s*(`{3,}|~{3,})\s*$/.exec(lines[i].replace(/\r$/, ''));
    if (m && m[1][0] === fence[0] && m[1].length >= fence.length) return i;
  }
  return -1;
}
