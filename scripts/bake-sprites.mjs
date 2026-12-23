// Turns each folder in public/assets/rigs/ into a sprite sheet in public/assets/sprites/.
// A rig is a set of same-size transparent PNG layers plus a rig.json that says how they move.
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const RIGS = 'public/assets/rigs';
const OUT = 'public/assets/sprites';

async function loadPart(dir, part, canvas) {
  const file = path.join(dir, part.file);
  let meta;
  try {
    meta = await sharp(file).metadata();
  } catch (error) {
    throw new Error(`${file}: cannot read this image (${error.message})`);
  }
  if (meta.format !== 'png') throw new Error(`${file}: must be a real PNG, got ${meta.format}`);
  if (meta.width !== canvas || meta.height !== canvas) {
    throw new Error(`${file}: must be ${canvas}x${canvas}, got ${meta.width}x${meta.height}`);
  }
  if (!meta.hasAlpha) throw new Error(`${file}: needs a transparent background`);
  const data = (await readFile(file)).toString('base64');
  return { ...part, href: `data:image/png;base64,${data}` };
}

function pose(part, animation, t) {
  const move = animation.parts[part.name] ?? {};
  const wave = Math.sin(2 * Math.PI * (t + (move.phase ?? 0)));
  return { angle: (move.rotate ?? 0) * wave, dy: (move.bob ?? 0) * wave };
}

async function renderFrame(rig, parts, animation, t) {
  const layers = parts.map((part) => {
    const { angle, dy } = pose(part, animation, t);
    const [px, py] = part.pivot;
    return `<image href="${part.href}" width="${rig.canvas}" height="${rig.canvas}" transform="translate(0 ${dy.toFixed(2)}) rotate(${angle.toFixed(2)} ${px} ${py})"/>`;
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${rig.canvas}" height="${rig.canvas}">${layers.join('')}</svg>`;
  return sharp(Buffer.from(svg)).resize(rig.frameSize, rig.frameSize).png().toBuffer();
}

async function bake(name) {
  const dir = path.join(RIGS, name);
  const rig = JSON.parse(await readFile(path.join(dir, 'rig.json'), 'utf8'));
  // A rig folder with no art (or only some of it) is waiting for uploads, not broken.
  const files = new Set(await readdir(dir));
  const missing = rig.parts.map((part) => part.file).filter((file) => !files.has(file));
  if (missing.length > 0) {
    console.log(`Skipping ${name}: waiting for ${missing.join(', ')}`);
    return;
  }
  const parts = [];
  for (const part of rig.parts) parts.push(await loadPart(dir, part, rig.canvas));

  const entries = Object.entries(rig.animations);
  const columns = Math.max(...entries.map(([, a]) => a.frames));
  const tiles = [];
  const animations = {};

  for (const [row, [animationName, animation]] of entries.entries()) {
    animations[animationName] = { row, frames: animation.frames, fps: animation.fps };
    for (let i = 0; i < animation.frames; i++) {
      tiles.push({
        input: await renderFrame(rig, parts, animation, i / animation.frames),
        left: i * rig.frameSize,
        top: row * rig.frameSize,
      });
    }
  }

  await sharp({
    create: {
      width: columns * rig.frameSize,
      height: entries.length * rig.frameSize,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite(tiles)
    .png()
    .toFile(path.join(OUT, `${name}.png`));

  await writeFile(
    path.join(OUT, `${name}.json`),
    `${JSON.stringify({ frameSize: rig.frameSize, animations }, null, 2)}\n`,
  );
  console.log(`Baked ${name}: ${tiles.length} frames`);
}

await mkdir(OUT, { recursive: true });
const folders = (await readdir(RIGS, { withFileTypes: true })).filter((entry) => entry.isDirectory());
if (folders.length === 0) console.log('No rigs to bake.');
for (const folder of folders) await bake(folder.name);
