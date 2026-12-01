// Vendors the "yaml" library (https://eemeli.org/yaml/, ISC licence) as one file, src/vendor/yaml.js, that defines a
// global YAML. Run once, and again only to update the library: node tools/vendor-yaml.mjs [VERSION]
// It installs yaml and esbuild with "npm install --no-save" (node_modules/ is git-ignored), bundles yaml into one
// script, puts the version and licence at the top, and lists the file first in tools/files.json. The normal build
// then needs no npm at all. Commit src/vendor/yaml.js and tools/files.json afterwards.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process'; // build tool only, never in the plugin

const VERSION = process.argv[2] || '2.9.1'; // the version the plugin is tested with
const ESBUILD = '0.28.2';
const OUT = 'src/vendor/yaml.js';
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';

execFileSync(npm, ['install', '--no-save', '--no-audit', '--no-fund', `yaml@${VERSION}`, `esbuild@${ESBUILD}`], { stdio: 'inherit' });
const installed = JSON.parse(fs.readFileSync('node_modules/yaml/package.json', 'utf8')).version;
if (installed !== VERSION) throw new Error(`asked for yaml ${VERSION}, npm installed ${installed}`);

fs.mkdirSync('src/vendor', { recursive: true });
const entry = 'node_modules/.sdb-yaml-entry.mjs';
fs.writeFileSync(entry, "export * from 'yaml';\n");
const bundled = execFileSync(npx, ['--no-install', 'esbuild', entry, '--bundle', '--format=iife', '--global-name=YAML', '--platform=browser', '--target=es2020', '--legal-comments=none', '--log-level=warning'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
fs.rmSync(entry);

const licence = fs.readFileSync('node_modules/yaml/LICENSE', 'utf8').trim().split('\n').map((l) => ` * ${l}`.trimEnd()).join('\n');
const header = `/*\n * yaml ${VERSION} (https://eemeli.org/yaml/), vendored by tools/vendor-yaml.mjs. Do not edit: run the tool again.\n *\n${licence}\n */\n`;
fs.writeFileSync(OUT, header + bundled);

const files = JSON.parse(fs.readFileSync('tools/files.json', 'utf8'));
if (files.js[0] !== OUT) {
  files.js = [OUT, ...files.js.filter((f) => f !== OUT)];
  fs.writeFileSync('tools/files.json', JSON.stringify(files, null, 2) + '\n');
}
console.log(`${OUT}: yaml ${VERSION}, ${bundled.split('\n').length} lines`);
