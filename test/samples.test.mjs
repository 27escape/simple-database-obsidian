// Every database in the sample vault loads with no problems, and saving it changes nothing (DESIGN §13).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, plain } from './load.mjs';

const { sdbLoadDatabase, sdbSerialize, sdbCheckQuery } = load(['sdbLoadDatabase', 'sdbSerialize', 'sdbCheckQuery']);
const dir = 'sample vault/Databases';
const files = fs.readdirSync(dir).filter((f) => /\.ya?ml$/.test(f) && f !== 'broken.yaml');
test('the sample vault has databases', () => assert.ok(files.length > 0));
for (const f of files) test(`sample ${f} loads clean and is already in written form`, () => {
  const text = fs.readFileSync(`${dir}/${f}`, 'utf8');
  const db = sdbLoadDatabase(text, f.replace(/\.ya?ml$/, ''), `Databases/${f}`);
  assert.deepEqual(plain(db.problems), []);
  assert.equal(sdbSerialize(db), text);
  for (const [name, q] of db.queries) assert.equal(sdbCheckQuery(db, q.sql), null, `${f}: ${name}`);
});
