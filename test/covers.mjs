// The library fixture with an image field, books.cover, for the image tests.
import fs from 'node:fs';

const golden = fs.readFileSync(new URL('./fixtures/library.golden.yaml', import.meta.url), 'utf8');

/** covers: { <book id>: <YAML value> }, such as { 1: '"[[covers/a b.png]]"', 2: 'https://e.com/b.png' }. */
export function libWithCovers(covers) {
  const i = golden.indexOf('    rows:', golden.indexOf('  books:'));
  let t = golden.slice(0, i) + '      cover:\n        type: image\n        label: Cover\n' + golden.slice(i);
  for (const [id, v] of Object.entries(covers)) t = t.replace(`{ id: ${id}, title:`, `{ id: ${id}, cover: ${v}, title:`);
  return t;
}
