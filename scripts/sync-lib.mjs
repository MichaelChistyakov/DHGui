/**
 * Copy the library source (src/lib/DHGui.js) into public/assets/DHGui.js
 * so the built site ships and serves the current source for download.
 *
 * Runs automatically before `npm run build` (see package.json "build" script).
 * Standalone: `npm run sync:lib`.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const source = resolve(root, 'src/lib/DHGui.js');
const target = resolve(root, 'public/assets/DHGui.js');

if (!existsSync(source)) {
  console.error(`[sync:lib] source not found: ${source}`);
  process.exit(1);
}

const identical =
  existsSync(target) &&
  statSync(source).size === statSync(target).size &&
  readFileSync(source).equals(readFileSync(target));

if (!identical) {
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(source, target);
}

const bytes = statSync(target).size;
console.log(`[sync:lib] ${identical ? 'up to date' : 'copied'} в†’ public/assets/DHGui.js (${bytes} bytes)`);