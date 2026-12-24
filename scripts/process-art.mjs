// Turns uploads in public/assets/ into game-ready art in public/assets/generated/.
// It only ever READS your uploads; everything it writes goes into generated/.
//  - removes the #FF00FF magenta background and trims the empty space
//  - slices a 3x2 character sheet into six registered 512x512 layers
//  - draws a silhouette character for any role without art
import { copyFile, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = 'public/assets';
const OUT = path.join(ROOT, 'generated');
const EXTENSIONS = /\.(png|jpe?g|webp)$/i;
const manifest = JSON.parse(await readFile('src/data/assets.json', 'utf8'));

/** Finds "sprites/wagon" as wagon.png, wagon.JPEG, wagon.jpg and so on. */
async function find(base) {
  const folder = path.join(ROOT, path.dirname(base));
  const names = await readdir(folder).catch(() => []);
  const wanted = path.basename(base).toLowerCase();
  const matches = names.filter((n) => EXTENSIONS.test(n) && n.replace(EXTENSIONS, '').toLowerCase() === wanted);
  // A real PNG beats a JPEG of the same name.
  matches.sort((a, b) => Number(/\.png$/i.test(b)) - Number(/\.png$/i.test(a)));
  return matches[0] ? path.join(folder, matches[0]) : null;
}

/** Decodes to RGBA and, if the background is magenta, keys it out. */
async function keyed(file) {
  const { data, info } = await sharp(file).rotate().ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const spill = (i) => Math.min(data[i], data[i + 2]) - data[i + 1];
  const corners = [0, width - 1, (height - 1) * width, height * width - 1];
  if (corners.filter((p) => spill(p * 4) > 180).length < 2) return { data, width, height };

  for (let i = 0; i < data.length; i += 4) {
    const amount = spill(i);
    if (amount <= 24) continue;
    const alpha = Math.max(0, Math.min(1, (150 - amount) / 110));
    data[i + 3] = Math.round(data[i + 3] * alpha);
    // Despill: pull the pink fringe back toward neutral.
    data[i] -= amount;
    data[i + 2] -= amount;
  }
  return { data, width, height };
}

function bounds({ data, width }, area) {
  let [left, top, right, bottom] = [area.right, area.bottom, -1, -1];
  for (let y = area.top; y < area.bottom; y++) {
    for (let x = area.left; x < area.right; x++) {
      if (data[(y * width + x) * 4 + 3] < 96) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  return right < 0 ? null : { left, top, width: right - left + 1, height: bottom - top + 1 };
}

const raw = (image) => sharp(image.data, { raw: { width: image.width, height: image.height, channels: 4 } });

async function still(key, file, spec) {
  const out = path.join(OUT, `${key}.png`);
  const sidecar = file.replace(EXTENSIONS, '.json');
  const sheet = await readFile(sidecar, 'utf8').catch(() => null);
  if (sheet) {
    await copyFile(file, out);
    await writeFile(path.join(OUT, `${key}.json`), sheet);
    return { file: `${key}.png`, data: `${key}.json` };
  }
  const image = await keyed(file);
  const box = bounds(image, { left: 0, top: 0, right: image.width, bottom: image.height });
  if (!box) throw new Error(`${file}: nothing left after removing the background`);
  await raw(image)
    .extract(box)
    .resize(spec.max, spec.max, { fit: 'inside', withoutEnlargement: true })
    .png({ palette: true, quality: 92 })
    .toFile(out);
  return { file: `${key}.png` };
}

/** Square tile; "mirror" flips it into a 2x2 block so it repeats without seams. */
async function tile(key, file, spec) {
  const out = path.join(OUT, `${key}.png`);
  const one = await sharp(file).rotate().resize(spec.tile, spec.tile).removeAlpha().png().toBuffer();
  if (!spec.mirror) {
    await sharp(one).toFile(out);
  } else {
    const flipped = await sharp(one).flop().toBuffer();
    const under = await sharp(one).flip().toBuffer();
    const both = await sharp(one).flip().flop().toBuffer();
    await sharp({ create: { width: spec.tile * 2, height: spec.tile * 2, channels: 3, background: '#4A3222' } })
      .composite([
        { input: one, left: 0, top: 0 },
        { input: flipped, left: spec.tile, top: 0 },
        { input: under, left: 0, top: spec.tile },
        { input: both, left: spec.tile, top: spec.tile },
      ])
      .png({ palette: true })
      .toFile(out);
  }
  return { file: `${key}.png` };
}

// ---------- characters ----------
const CANVAS = 512;
const FEET = 480;
/**
 * Sheet order: top row left to right, then bottom row. The character faces right
 * in a 3/4 view, so the third cell (shoulder cut on its left) is the FAR arm and
 * the fourth is the NEAR arm. "back" and "front" name the draw layer.
 */
const CELLS = ['head', 'torso', 'arm_back', 'arm_front', 'leg_front', 'leg_back'];
/** Draw order, back to front. */
const ORDER = ['arm_back', 'leg_back', 'leg_front', 'torso', 'head', 'arm_front'];
/**
 * Torso fractions: hip = where the legs join, neck = where the head sits,
 * hem = below this line the torso (coat tails) hangs behind the legs.
 * Override any of them with "build" in a role's rig.json.
 */
const BUILD = { hip: 0.82, neck: 0.1, hem: 1 };

const solid = (image, x, y) => image.data[(y * image.width + x) * 4 + 3] >= 96;

/** Average point of the solid pixels inside a window given in box fractions. */
function centre(image, box, x0, x1, y0, y1) {
  let sumX = 0;
  let sumY = 0;
  let count = 0;
  for (let y = Math.round(box.top + box.height * y0); y < box.top + box.height * y1; y++) {
    for (let x = Math.round(box.left + box.width * x0); x < box.left + box.width * x1; x++) {
      if (!solid(image, x, y)) continue;
      sumX += x - box.left;
      sumY += y - box.top;
      count++;
    }
  }
  return count ? [sumX / count, sumY / count] : [(box.width * (x0 + x1)) / 2, (box.height * (y0 + y1)) / 2];
}

/**
 * The shoulder is at the top of the side where the arm was cut from the body.
 * Looking only at that side means a raised broom handle is not mistaken for it.
 */
function shoulderOf(image, box, side, depth) {
  const [x0, x1] = side === 'left' ? [0, 0.3] : [0.7, 1];
  let top = box.height;
  for (let y = box.top; y < box.top + box.height && top === box.height; y++) {
    for (let x = Math.round(box.left + box.width * x0); x < box.left + box.width * x1; x++) {
      if (solid(image, x, y)) {
        top = y - box.top;
        break;
      }
    }
  }
  const wide = side === 'left' ? [0, 0.45] : [0.55, 1];
  const [x] = centre(image, box, ...wide, top / box.height, Math.min(1, (top + depth) / box.height));
  return [x, top + depth * 0.6];
}

async function sliceSheet(file, folder, rig) {
  const image = await keyed(file);
  const cellWidth = Math.floor(image.width / 3);
  const cellHeight = Math.floor(image.height / 2);
  const boxes = {};
  CELLS.forEach((name, i) => {
    const left = (i % 3) * cellWidth;
    const top = Math.floor(i / 3) * cellHeight;
    boxes[name] = bounds(image, { left, top, right: left + cellWidth, bottom: top + cellHeight });
    if (!boxes[name]) throw new Error(`${file}: the ${name} cell is empty`);
  });
  const build = { ...BUILD, ...rig.build };

  // One scale for every part, so the whole figure stands about 430px tall.
  const legs = (boxes.leg_front.height + boxes.leg_back.height) / 2;
  const scale = 430 / (legs * 0.9 + boxes.torso.height * (build.hip - build.neck) + boxes.head.height * 0.92);
  const size = (name) => [boxes[name].width * scale, boxes[name].height * scale];

  const [torsoWidth, torsoHeight] = size('torso');
  const hipY = FEET - legs * scale * 0.9;
  const torsoTop = hipY - torsoHeight * build.hip;
  const hipCentre = centre(image, boxes.torso, 0, 1, build.hip - 0.12, build.hip)[0] * scale;
  const torsoLeft = CANVAS / 2 - hipCentre;
  const neckX = torsoLeft + centre(image, boxes.torso, 0, 1, 0, 0.08)[0] * scale;

  /** joint = point inside the part (scaled px); at = where it lands on the canvas. */
  const neck = centre(image, boxes.head, 0, 1, 0.9, 1)[0] * scale;
  const place = {
    head: { joint: [neck, size('head')[1] * 0.92], at: [neckX, torsoTop + torsoHeight * build.neck] },
    torso: { joint: [hipCentre, torsoHeight * build.hip], at: [CANVAS / 2, hipY] },
  };
  // Near arm sits in the armhole on the left, far arm behind the right shoulder.
  for (const [name, cut, across] of [['arm_front', 'right', 0.2], ['arm_back', 'left', 0.76]]) {
    const joint = shoulderOf(image, boxes[name], cut, (torsoHeight / scale) * 0.16).map((v) => v * scale);
    place[name] = { joint, at: [torsoLeft + torsoWidth * across, torsoTop + torsoHeight * 0.22] };
  }
  for (const [name, side] of [['leg_front', -1], ['leg_back', 1]]) {
    const joint = [centre(image, boxes[name], 0, 1, 0.02, 0.14)[0] * scale, size(name)[1] * 0.1];
    // Feet land exactly on the ground line.
    place[name] = { joint, at: [CANVAS / 2 + side * torsoWidth * 0.15, FEET - (size(name)[1] - joint[1])] };
  }

  const pivots = {};
  const blank = () => sharp({ create: { width: CANVAS, height: CANVAS, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } });
  for (const name of CELLS) {
    const [width, height] = size(name).map(Math.round);
    const { joint, at } = place[name];
    const left = Math.round(at[0] - joint[0]);
    const top = Math.round(at[1] - joint[1]);
    const part = await raw(image).extract(boxes[name]).resize(width, height, { fit: 'fill' }).png().toBuffer();
    await blank().composite([{ input: part, left, top }]).png().toFile(path.join(folder, `${name}.png`));
    pivots[name] = at.map(Math.round);
    if (name === 'torso' && build.hem < 1) {
      // The front of the coat, down to the hem, drawn again over the legs.
      const front = await sharp(part).extract({ left: 0, top: 0, width, height: Math.round(height * build.hem) }).png().toBuffer();
      await blank().composite([{ input: front, left, top }]).png().toFile(path.join(folder, 'coat_front.png'));
    }
  }

  const layers = ORDER.map((name) => ({ name, file: `${name}.png`, pivot: pivots[name] }));
  if (build.hem < 1) {
    // Tails go behind both legs; the coat front stays over them.
    const torso = layers.splice(layers.findIndex((p) => p.name === 'torso'), 1)[0];
    layers.splice(1, 0, torso);
    layers.splice(layers.findIndex((p) => p.name === 'head'), 0, { name: 'coat_front', file: 'coat_front.png', pivot: pivots.torso, follows: 'torso' });
  }
  return { ...rig, parts: layers };
}

const ACCENTS = { ringmaster: '#9E2B25', sweeper: '#4A3222', rigger: '#1F5C66', canvas_crew: '#D49A2A', bouncer: '#1B2838' };

/** A hatched ink silhouette, used until a role has art. */
async function silhouette(role, folder, rig) {
  const accent = ACCENTS[role] ?? '#4A3222';
  const shape = (d, fill) =>
    `<path d="${d}" fill="${fill}" stroke="#1E1A18" stroke-width="7" stroke-linejoin="round"/><path d="${d}" fill="url(#h)"/>`;
  const leg = (x, fill) => shape(`M${x - 24} 360 Q${x} 345 ${x + 22} 362 L${x + 12} 456 Q${x + 44} 462 ${x + 46} 480 L${x - 20} 480 Q${x - 14} 420 ${x - 24} 360Z`, fill);
  const arm = (x, fill) => shape(`M${x - 18} 240 Q${x} 218 ${x + 20} 242 Q${x + 34} 300 ${x + 24} 352 Q${x + 8} 372 ${x - 4} 350 Q${x} 300 ${x - 18} 240Z`, fill);
  const art = {
    arm_back: arm(282, '#4A3222'),
    leg_back: leg(280, '#1E1A18'),
    leg_front: leg(236, '#4A3222'),
    torso: shape('M208 236 Q256 204 306 236 Q318 290 300 340 L318 396 Q256 412 198 394 L214 338 Q196 286 208 236Z', accent),
    head:
      shape('M222 150 Q262 124 298 154 Q306 176 318 186 L300 196 Q298 226 264 232 Q222 226 222 150Z', '#E6D5B8') +
      shape('M204 150 Q220 148 226 136 Q232 82 262 82 Q296 82 296 138 Q306 148 320 150 Q262 172 204 150Z', '#1E1A18'),
    arm_front: arm(230, accent),
  };
  for (const [name, body] of Object.entries(art)) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><defs><pattern id="h" width="11" height="11" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><path d="M0 0V11" stroke="#1B2838" stroke-width="3" opacity="0.5"/></pattern></defs>${body}</svg>`;
    await sharp(Buffer.from(svg)).png().toFile(path.join(folder, `${name}.png`));
  }
  return rig;
}

async function character(role) {
  const source = path.join(ROOT, 'rigs', role);
  const folder = path.join(OUT, 'rigs', role);
  await mkdir(folder, { recursive: true });
  const rig = JSON.parse(await readFile(path.join(source, 'rig.json'), 'utf8'));
  const sheet = await find(`rigs/${role}/sheet`);
  const parts = await Promise.all(rig.parts.map((p) => find(`rigs/${role}/${p.name}`)));

  let result;
  let kind;
  if (sheet) {
    result = await sliceSheet(sheet, folder, rig);
    kind = 'sheet';
  } else if (parts.every(Boolean)) {
    await Promise.all(parts.map((file, i) => sharp(file).png().toFile(path.join(folder, rig.parts[i].file))));
    result = rig;
    kind = 'parts';
  } else {
    result = await silhouette(role, folder, rig);
    kind = 'silhouette';
  }
  await writeFile(path.join(folder, 'rig.json'), `${JSON.stringify(result, null, 2)}\n`);
  console.log(`Rig ${role}: ${kind}`);
  return kind;
}

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
const index = { images: {}, rigs: {} };
for (const [key, spec] of Object.entries(manifest.images)) {
  let file = null;
  for (const base of spec.sources) file ??= await find(base);
  if (!file) continue;
  try {
    index.images[key] = spec.tile ? await tile(key, file, spec) : await still(key, file, spec);
    console.log(`Image ${key}: ${file}`);
  } catch (error) {
    // One bad upload must not take the whole site down.
    console.warn(`Skipping ${key}: ${error.message}`);
  }
}
for (const role of manifest.rigs) {
  try {
    index.rigs[role] = await character(role);
  } catch (error) {
    console.warn(`Rig ${role} failed: ${error.message}`);
    const rig = JSON.parse(await readFile(path.join(ROOT, 'rigs', role, 'rig.json'), 'utf8'));
    await silhouette(role, path.join(OUT, 'rigs', role), rig);
    await writeFile(path.join(OUT, 'rigs', role, 'rig.json'), JSON.stringify(rig));
    index.rigs[role] = 'silhouette';
  }
}
await writeFile(path.join(OUT, 'index.json'), `${JSON.stringify(index, null, 2)}\n`);
