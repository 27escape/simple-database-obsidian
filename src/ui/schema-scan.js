// Notes whose sdb blocks will break after a schema change (SPEC §9: code blocks in notes are never rewritten, so the
// schema editor lists them). A block's inline SQL is bound against the schema as it is now, so only real uses of a
// table or field count.

/** [{ path, table, field? }] for blocks on dbName whose inline SQL uses one of names ([{ table, field? }]). */
async function sdbFindBlocksUsing(app, dbName, db, names) {
  const out = [];
  for (const f of app.vault.getMarkdownFiles()) {
    let text;
    try {
      text = await app.vault.cachedRead(f);
    } catch (e) {
      continue;
    }
    for (const m of text.matchAll(/^```sdb[^\n]*\r?\n([\s\S]*?)^```/gm)) {
      const parsed = sdbParseBlock(m[1]);
      if (!parsed.ok || parsed.block.db !== dbName || typeof parsed.block.sql !== 'string') continue;
      const refs = sdbQueryRefs(db, parsed.block.sql);
      if (!refs) continue;
      for (const n of names) {
        const used = refs.some((r) => r.table === n.table && (n.field ? r.kind === 'field' && r.field === n.field : r.kind === 'table'));
        if (used && !out.some((o) => o.path === f.path && o.table === n.table && o.field === n.field)) {
          out.push(n.field ? { path: f.path, table: n.table, field: n.field } : { path: f.path, table: n.table });
        }
      }
    }
  }
  return out;
}
