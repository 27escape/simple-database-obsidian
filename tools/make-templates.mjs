// Writes src/core/templates-data.js, the ten starter databases New database offers, from templates/*.sdb and
// templates/index.json: node tools/make-templates.mjs   (run after changing a template; a test checks it was)
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

export const OUT = 'src/core/templates-data.js';

/** The generated file's text. */
export function templatesSource() {
  const line = ({ file, title, description }) => `  ${JSON.stringify({
    id: file.replace(/\.sdb$/, ''), title, description, text: fs.readFileSync(`templates/${file}`, 'utf8'),
  })},`;
  return `// Generated from templates/ by node tools/make-templates.mjs; never edit it here.
// The starter databases New database offers (SPEC §14.2): { id, title, description, text }.

const SDB_TEMPLATES = [
${JSON.parse(fs.readFileSync('templates/index.json', 'utf8')).map(line).join('\n')}
];
`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  fs.writeFileSync(OUT, templatesSource());
  console.log(`wrote ${OUT}`);
}
