// Builds the Unmasked Shield browser extension:
//   node scripts/build-shield.mjs
// Output: dist/shield-chrome/ and dist/shield-firefox/ (load these folders in your browser),
// plus dist/unmasked-shield-chrome-<version>.zip and dist/unmasked-shield-firefox-<version>.zip for the stores.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zipDirectory } from './zip.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'shield');
const dist = join(root, 'dist');
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const base = { ...JSON.parse(readFileSync(join(src, 'manifest.base.json'), 'utf8')), version };

/** inject.js with the helpers from lib.js inside it, because page scripts cannot import modules. */
export function pageScript(options = { utc: false }) {
  const lib = readFileSync(join(src, 'lib.js'), 'utf8').replace(/^export /gm, '');
  const page = readFileSync(join(src, 'inject.js'), 'utf8');
  const out = page
    .replace('/* @LIB */', () => lib.trim())
    .replace(/\/\* @OPTIONS \*\/.*?\/\* @END \*\//, () => JSON.stringify({ utc: false, version, home: 'claniel.github.io/Unmasked/', ...options }));
  if (out.includes('@LIB') || out.includes('@OPTIONS')) throw new Error('inject.js placeholders not found');
  return out;
}

const targets = {
  chrome: { ...base, minimum_chrome_version: '120', background: { service_worker: 'background.js', type: 'module' } },
  firefox: {
    ...base,
    background: { scripts: ['background.js'], type: 'module' },
    browser_specific_settings: {
      gecko: {
        id: 'unmasked-shield@claniel.github.io',
        strict_min_version: '128.0',
        data_collection_permissions: { required: ['none'] },
      },
    },
  },
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  rmSync(dist, { recursive: true, force: true });
  for (const [name, manifest] of Object.entries(targets)) {
    const out = join(dist, `shield-${name}`);
    mkdirSync(out, { recursive: true });
    for (const file of ['background.js', 'lib.js', 'relay.js', 'popup.html', 'popup.css', 'popup.js']) {
      cpSync(join(src, file), join(out, file));
    }
    cpSync(join(src, 'icons'), join(out, 'icons'), { recursive: true });
    cpSync(join(root, 'LICENSE'), join(out, 'LICENSE.txt'));
    writeFileSync(join(out, 'inject.js'), pageScript({ utc: false }));
    writeFileSync(join(out, 'inject-utc.js'), pageScript({ utc: true }));
    writeFileSync(join(out, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
    const zip = join(dist, `unmasked-shield-${name}-${version}.zip`);
    zipDirectory(out, zip);
    console.log(`built dist/shield-${name}/ and ${zip.replace(`${root}/`, '')}`);
  }
}
