// Lists what is in public/assets/ so the game only requests files that exist.
import { readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = 'public/assets';
const entries = await readdir(ROOT, { recursive: true, withFileTypes: true });
const files = entries
  .filter((entry) => entry.isFile() && !entry.name.startsWith('.') && entry.name !== 'asset-index.json')
  .map((entry) => path.relative(ROOT, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'))
  .sort();

await writeFile(path.join(ROOT, 'asset-index.json'), `${JSON.stringify({ files }, null, 2)}\n`);
console.log(`Indexed ${files.length} asset files`);
