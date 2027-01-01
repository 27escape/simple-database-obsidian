// Copies the docs listed under "vaultDocs" in tools/files.json (README.md, docs/advanced.md) into the sample vault's Guide
// folder as notes, for people who open the sample vault before the repository. Run by tools/build.mjs.
// The copies are made for Obsidian:
// - a note at the top says where the text comes from (edit the original, not the copy)
// - links to other repository files become links to the guide notes, or to the file on GitHub
// - links to a heading ("#some-heading") point at the heading by its text, as Obsidian expects
import fs from 'node:fs';
import path from 'node:path';

const GUIDE = 'sample vault/Guide';
const NOTES = JSON.parse(fs.readFileSync('tools/files.json', 'utf8')).vaultDocs || {};

/** The repository's GitHub address, from the manifest's author URL and the folder name. */
function githubBase() {
  const m = JSON.parse(fs.readFileSync('src/manifest.json', 'utf8'));
  return `${(m.authorUrl || 'https://github.com/27escape').replace(/\/$/, '')}/${process.cwd().split(/[\\/]/).pop()}/blob/main`;
}

/** "[text](#some-heading)" → "[text](#Some%20heading)", using the note's own headings. */
export function headingLinks(text) {
  const slug = (h) => h.toLowerCase().replace(/[^a-z0-9 -]/g, '').trim().replace(/ +/g, '-');
  const headings = [...text.matchAll(/^#{1,6} (.+)$/gm)].map((m) => m[1].trim());
  return text.replace(/\[([^\]]+)\]\(#([a-z0-9-]+)\)/g, (all, label, s) => {
    const h = headings.find((x) => slug(x) === s);
    return h ? `[${label}](#${encodeURI(h)})` : all;
  });
}

/** Links to repository files, written relative to dir: a guide note when there is one, otherwise the file on GitHub. */
export function repoLinks(text, base, dir = '.') {
  return text.replace(/\[([^\]]+)\]\((?!https?:|#|mailto:)([^)\s]+)\)/g, (all, label, link) => {
    const target = path.posix.join(dir, link);
    if (NOTES[target]) return label === link ? `[[${NOTES[target]}]]` : `[[${NOTES[target]}|${label}]]`;
    return `[${label}](${base}/${target})`;
  });
}

/** The guide notes as they should be: [{ path, text }]. */
export function vaultDocs() {
  const base = githubBase();
  return Object.entries(NOTES)
    .filter(([file]) => fs.existsSync(file))
    .map(([file, note]) => ({
      path: `${GUIDE}/${note}.md`,
      text:
        `> [!info] Copied from \`${file}\` in the plugin's repository when the plugin is built. Edit that file, not this note.\n\n` +
        repoLinks(headingLinks(fs.readFileSync(file, 'utf8')), base, path.posix.dirname(file)),
    }));
}

export function writeVaultDocs() {
  if (!fs.existsSync('sample vault')) return 0;
  fs.mkdirSync(GUIDE, { recursive: true });
  const docs = vaultDocs();
  for (const { path, text } of docs) if (!fs.existsSync(path) || fs.readFileSync(path, 'utf8') !== text) fs.writeFileSync(path, text);
  return docs.length;
}
