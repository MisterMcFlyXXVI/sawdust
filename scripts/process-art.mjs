// Turns uploads in public/assets/ into game-ready art in public/assets/generated/.
// It only ever READS your uploads; everything it writes goes into generated/.
//  - removes the #FF00FF magenta background and trims the empty space
//  - slices a 3x2 character sheet into six registered 512x512 layers
//  - draws a silhouette character for any role without art
import { copyFile, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { wardrobe } from './disguise.mjs';

const ROOT = 'public/assets';
const OUT = path.join(ROOT, 'generated');
const EXTENSIONS = /\.(png|jpe?g|webp)$/i;
const manifest = JSON.parse(await readFile('src/data/assets.json', 'utf8'));
/** Crew rigs, then the optional headline performers. */
const ROLES = [...manifest.rigs, ...JSON.parse(await readFile('src/data/performers.json', 'utf8')).map((p) => p.id)];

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
  defringe(data, width, height);
  return { data, width, height };
}

/** Removes the faint pink rim the background leaves just inside each edge. */
function defringe(data, width, height, reach = 4) {
  const clear = (x, y) => x >= 0 && y >= 0 && x < width && y < height && data[(y * width + x) * 4 + 3] < 40;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const amount = Math.min(data[i], data[i + 2]) - data[i + 1];
      if (amount <= 4 || data[i + 3] === 0) continue;
      let edge = false;
      for (let d = 1; d <= reach && !edge; d++) edge = clear(x - d, y) || clear(x + d, y) || clear(x, y - d) || clear(x, y + d);
      if (!edge) continue;
      data[i] -= amount;
      data[i + 2] -= amount;
    }
  }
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

const TRAIN = JSON.parse(await readFile('src/data/train.json', 'utf8'));

/**
 * A side-view train car: everything under the wheels (painted shadow or track) is
 * dropped, and the art is sized so every coupler sits at the same height.
 */
async function trainCar(key, image, spec, out) {
  const fit = image.height / spec.height;
  const rail = Math.min(image.height, Math.round(spec.rail * fit));
  for (let i = rail * image.width * 4 + 3; i < image.data.length; i += 4) image.data[i] = 0;
  const box = bounds(image, { left: 0, top: 0, right: image.width, bottom: rail });
  if (!box) throw new Error(`${key}: nothing left after removing the background`);
  const scale = TRAIN.couplerPx / (spec.coupler * fit);
  await raw(image)
    .extract(box)
    .resize({ width: Math.round(box.width * scale) })
    .png({ palette: true, quality: 92 })
    .toFile(out);
  return { file: `${key}.png` };
}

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
  if (spec.car) return trainCar(key, image, spec.car, out);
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
/** Joints, sizes and draw order per role. Explained in ART_BIBLE.md. */
const RIG_MANIFESTS = JSON.parse(await readFile('src/rigs/manifests.json', 'utf8'));
/** Canvas pixels from the ground to the neck at roleScale 1: the shared height. */
const SPAN = 292;

const solid = (image, x, y) => image.data[(y * image.width + x) * 4 + 3] >= 96;

/** Numbers every separate piece of art and notes its size and centre. */
function pieces(image) {
  const { width, height } = image;
  const ids = new Int32Array(width * height);
  const list = [];
  const stack = [];
  for (let start = 0; start < ids.length; start++) {
    if (ids[start] || image.data[start * 4 + 3] < 96) continue;
    const piece = { id: list.length + 1, count: 0, x: 0, y: 0, left: width, top: height, right: 0, bottom: 0 };
    ids[start] = piece.id;
    stack.push(start);
    while (stack.length) {
      const p = stack.pop();
      const x = p % width;
      const y = (p - x) / width;
      piece.count++;
      piece.x += x;
      piece.y += y;
      piece.left = Math.min(piece.left, x);
      piece.right = Math.max(piece.right, x + 1);
      piece.top = Math.min(piece.top, y);
      piece.bottom = Math.max(piece.bottom, y + 1);
      for (const q of [x > 0 ? p - 1 : -1, x < width - 1 ? p + 1 : -1, p - width, p + width]) {
        if (q >= 0 && q < ids.length && !ids[q] && image.data[q * 4 + 3] >= 96) {
          ids[q] = piece.id;
          stack.push(q);
        }
      }
    }
    piece.x /= piece.count;
    piece.y /= piece.count;
    list.push(piece);
  }
  return { ids, list };
}

/** A copy of one box holding only its own pieces and their soft edges. */
function lift(image, ids, own, box) {
  const data = Buffer.alloc(box.width * box.height * 4);
  const mine = (x, y) => x >= 0 && y >= 0 && x < image.width && y < image.height && own.has(ids[y * image.width + x]);
  for (let y = 0; y < box.height; y++) {
    for (let x = 0; x < box.width; x++) {
      const [sx, sy] = [box.left + x, box.top + y];
      let keep = mine(sx, sy);
      for (let dy = -2; dy <= 2 && !keep; dy++) {
        for (let dx = -2; dx <= 2 && !keep; dx++) keep = mine(sx + dx, sy + dy);
      }
      if (!keep) continue;
      const from = (sy * image.width + sx) * 4;
      image.data.copy(data, (y * box.width + x) * 4, from, from + 4);
    }
  }
  return { data, width: box.width, height: box.height };
}

/**
 * Splits the sheet into trimmed parts. A piece of art belongs to the cell that
 * holds its centre, so a drawing that strays over a grid line stays whole.
 * Problems are logged, never rejected.
 */
function cells(image, file) {
  const cellWidth = Math.floor(image.width / 3);
  const cellHeight = Math.floor(image.height / 2);
  if (Math.min(image.data[0], image.data[2]) - image.data[1] <= 180 && image.data[3] > 0) {
    console.warn(`  note: ${file} has no magenta or transparent corner; the background will show`);
  }
  const { ids, list } = pieces(image);
  const parts = {};
  CELLS.forEach((name, i) => {
    // Specks of a few pixels are compression noise, not art.
    const found = list.filter((p) => p.count > 40 && Math.min(2, Math.floor(p.x / cellWidth)) + 3 * Math.min(1, Math.floor(p.y / cellHeight)) === i);
    if (!found.length) {
      console.warn(`  note: the ${name} cell of ${file} is empty; that part is left out`);
      parts[name] = { data: Buffer.alloc(4), width: 1, height: 1 };
      return;
    }
    const left = Math.min(...found.map((p) => p.left));
    const top = Math.min(...found.map((p) => p.top));
    const box = { left, top, width: Math.max(...found.map((p) => p.right)) - left, height: Math.max(...found.map((p) => p.bottom)) - top };
    parts[name] = lift(image, ids, new Set(found.map((p) => p.id)), box);
    console.log(`  ${name}: ${box.width}x${box.height}`);
  });
  return parts;
}

/** Trims a part to a polygon given in 0..1 of its own box. */
function cut(part, keep, width, height) {
  const points = keep.map(([x, y]) => `${x * width},${y * height}`).join(' ');
  const mask = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><polygon points="${points}"/></svg>`;
  return sharp(part).composite([{ input: Buffer.from(mask), blend: 'dest-in' }]).png().toBuffer();
}

/** Paints over a drawn armhole, which would show as a hole when the arm swings. */
function patch(part, { cx, cy, rx, ry, colour }, width, height) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><ellipse cx="${cx * width}" cy="${cy * height}" rx="${rx * width}" ry="${ry * height}" fill="${colour}"/></svg>`;
  return sharp(part).composite([{ input: Buffer.from(svg), blend: 'atop' }]).png().toBuffer();
}

/**
 * Stops an arm's cut end poking up above the shoulder: whatever rises over the
 * torso's top outline is removed, leaving the torso's own ink line showing.
 */
async function tuck(arm, torso, pivotX) {
  const [a, t] = await Promise.all([arm, torso].map((input) => sharp(input).ensureAlpha().raw().toBuffer()));
  const at = (x, y) => (y * CANVAS + x) * 4;
  const top = Array.from({ length: CANVAS }, (_, x) => {
    for (let y = 0; y < CANVAS; y++) if (t[at(x, y) + 3] >= 96) return y;
    return null;
  });
  // The outline is near vertical at the torso's side, so measure from just inside it.
  const first = top.findIndex((y) => y !== null) + 9;
  const last = CANVAS - 10 - [...top].reverse().findIndex((y) => y !== null);
  const cutAway = new Uint8Array(CANVAS * CANVAS);
  const outside = [];
  for (let x = 0; x < CANVAS; x++) {
    // Only the shoulder side of the figure; a raised tool elsewhere is left alone.
    if (Math.abs(x - pivotX) > 60) continue;
    const edge = x < first ? first : x > last ? last : x;
    // Past the torso's side the line curves down, like a shoulder. Over the
    // torso the arm fades in lower down, so its drawn cut end disappears.
    const past = Math.abs(x - edge);
    const inward = x < CANVAS / 2 ? x - edge : edge - x;
    const limit = top[edge] + 3 + (past ? past * 0.5 + past * past * 0.03 : Math.min(11, Math.max(0, inward)));
    const soft = past ? 1 : 1 + Math.min(7, Math.max(0, inward));
    if (past) outside.push(x);
    for (let y = 0; y < CANVAS && y < limit + soft; y++) {
      const i = at(x, y);
      const keep = Math.min(1, Math.max(0, (y - limit) / soft));
      if (past && keep < 0.5 && a[i + 3] >= 96) cutAway[y * CANVAS + x] = 1;
      a[i + 3] = Math.round(a[i + 3] * keep);
    }
  }
  // Ink the new edge only where the arm stands clear of the torso.
  for (const x of outside) {
    for (let y = 2; y < CANVAS - 2; y++) {
      if (a[at(x, y) + 3] < 96 || t[at(x, y) + 3] >= 96) continue;
      let near = false;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) near ||= dx * dx + dy * dy <= 5 && cutAway[(y + dy) * CANVAS + x + dx] === 1;
      }
      if (near) a.set([30, 26, 24], at(x, y));
    }
  }
  return sharp(a, { raw: { width: CANVAS, height: CANVAS, channels: 4 } }).png().toBuffer();
}

async function sliceSheet(file, folder, role, rig) {
  const image = await keyed(file);
  const boxes = cells(image, file);
  const { roleScale, parts } = RIG_MANIFESTS[role];
  const { torso } = parts;
  const { joints } = torso;

  // Every role gets the same neck-to-ground height, whatever its sheet's size.
  const legDrop = boxes.leg_front.height * parts.leg_front.partScale * (1 - parts.leg_front.anchorY);
  const trunk = boxes.torso.height * torso.partScale * (joints.hipNear[1] - joints.neck[1]);
  const scale = (SPAN * roleScale) / (legDrop + trunk);
  const size = (name) => [
    Math.max(1, boxes[name].width * scale * parts[name].partScale),
    Math.max(1, boxes[name].height * scale * parts[name].partScale),
  ];

  const [torsoWidth, torsoHeight] = size('torso');
  const hipY = FEET - legDrop * scale;
  const torsoLeft = CANVAS / 2 - torso.anchorX * torsoWidth + torso.offsetX * torsoWidth;
  const torsoTop = hipY - joints.hipNear[1] * torsoHeight + torso.offsetY * torsoHeight;
  const joint = (name) => [torsoLeft + joints[name][0] * torsoWidth, torsoTop + joints[name][1] * torsoHeight];
  const parent = { head: 'neck', arm_front: 'shoulderNear', arm_back: 'shoulderFar', leg_front: 'hipNear', leg_back: 'hipFar' };

  const pivots = {};
  const blank = () => sharp({ create: { width: CANVAS, height: CANVAS, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } });
  for (const name of CELLS) {
    const spec = parts[name];
    const [width, height] = size(name).map((v) => Math.max(1, Math.round(v)));
    let at;
    if (name === 'torso') {
      at = [torsoLeft + spec.anchorX * torsoWidth, torsoTop + spec.anchorY * torsoHeight];
    } else {
      const [x, y] = joint(parent[name]);
      // Feet stay on the ground line; a leg's offsetY lifts or lowers its foot.
      const grounded = name.startsWith('leg') ? FEET - height * (1 - spec.anchorY) : y;
      at = [x + spec.offsetX * torsoWidth, grounded + spec.offsetY * torsoHeight];
    }
    const left = Math.round(at[0] - spec.anchorX * width);
    const top = Math.round(at[1] - spec.anchorY * height);
    let part = await raw(boxes[name]).resize(width, height, { fit: 'fill' }).png().toBuffer();
    if (spec.flip) part = await sharp(part).flop().png().toBuffer();
    if (spec.patch) part = await patch(part, spec.patch, width, height);
    if (spec.keep) part = await cut(part, spec.keep, width, height);
    let layer = await blank().composite([{ input: part, left, top }]).png().toBuffer();
    if (spec.tuck) layer = await tuck(layer, path.join(folder, 'torso.png'), at[0]);
    await writeFile(path.join(folder, `${name}.png`), layer);
    pivots[name] = at.map(Math.round);
    if (name === 'torso' && spec.front) {
      // The front of the coat, without its tails, drawn again over the legs.
      const front = await cut(part, spec.front, width, height);
      await blank().composite([{ input: front, left, top }]).png().toFile(path.join(folder, 'coat_front.png'));
    }
  }

  const layers = CELLS.map((name) => ({ name, file: `${name}.png`, pivot: pivots[name], z: parts[name].zIndex }));
  if (torso.front) layers.push({ name: 'coat_front', file: 'coat_front.png', pivot: pivots.torso, follows: 'torso', z: torso.coatZIndex });
  layers.sort((a, b) => a.z - b.z);
  return { ...rig, parts: layers.map(({ z, ...layer }) => layer) };
}

const ACCENTS = { ringmaster: '#9E2B25', sweeper: '#4A3222', rigger: '#1F5C66', canvas_crew: '#D49A2A', bouncer: '#1B2838', clown: '#D49A2A', strongman: '#9E2B25', fire_juggler: '#7A2E1D', animal_trainer: '#4A3222', acrobat: '#1F5C66' };

/** What sets each headline performer's stand-in apart from a roustabout's. */
function costumes(shape, accent) {
  const skin = '#E6D5B8';
  const face = shape('M222 150 Q262 124 298 154 Q306 176 318 186 L300 196 Q298 226 264 232 Q222 226 222 150Z', skin);
  const ball = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="#1E1A18" stroke-width="6"/>`;
  const stripes = (d, fill) => [0, 1, 2].map((i) => `<path d="M${d[0]} ${d[1] + i * 34} h${d[2]}" stroke="${fill}" stroke-width="13"/>`).join('');
  return {
    clown: {
      head: face + shape('M214 148 L262 46 L306 146 Q262 128 214 148Z', '#9E2B25') + ball(262, 46, 15, skin) + ball(316, 184, 13, '#9E2B25'),
      torso: shape('M196 236 Q256 208 318 236 Q340 300 316 360 L322 398 Q256 420 192 398 L202 356 Q176 296 196 236Z', accent) +
        shape('M204 236 L226 258 L246 236 L266 260 L286 236 L308 256 L318 232 Q256 206 200 232Z', skin) + ball(262, 290, 11, '#1F5C66') + ball(262, 330, 11, '#1F5C66'),
    },
    strongman: {
      head: face + shape('M224 148 Q232 118 270 122 Q296 128 298 154 Q260 134 224 148Z', '#4A3222') + shape('M268 204 Q290 190 300 202 Q316 188 326 204 Q308 220 298 210 Q284 224 268 204Z', '#1E1A18'),
      torso: shape('M180 232 Q256 196 336 232 Q340 292 306 338 L314 396 Q256 412 200 394 L206 338 Q172 290 180 232Z', skin) +
        shape('M214 262 Q256 290 298 262 L314 396 Q256 412 200 394Z', accent) + stripes([214, 296, 86], skin),
      arm_front: shape('M208 244 Q232 214 258 244 Q280 292 250 318 Q262 346 244 362 Q222 370 222 340 Q196 290 208 244Z', skin),
    },
    fire_juggler: {
      head: face + shape('M220 156 Q216 108 262 112 Q306 114 300 156 Q262 134 220 156Z', '#9E2B25') + shape('M222 140 Q200 160 204 196 L232 160Z', '#9E2B25'),
      arm_front: shape('M212 242 Q230 218 250 242 Q286 270 322 262 L328 292 Q270 312 236 284 Q214 268 212 242Z', accent) +
        shape('M316 282 L334 196 L348 200 L332 286Z', '#4A3222') + shape('M340 202 Q310 176 336 148 Q336 168 348 164 Q340 130 366 112 Q362 142 380 156 Q392 190 340 202Z', '#D49A2A'),
    },
    animal_trainer: {
      head: face + shape('M206 150 Q212 92 262 90 Q312 94 312 144 L330 156 Q262 140 194 158Z', skin) + shape('M214 132 Q262 120 308 132 L310 146 Q262 134 212 146Z', '#4A3222'),
      torso: shape('M208 236 Q256 204 306 236 Q318 290 300 340 L330 420 Q300 410 282 396 Q256 408 230 396 L190 422 L214 338 Q196 286 208 236Z', accent) +
        shape('M242 222 L262 276 L282 222Z', skin) + shape('M206 330 h104 v18 h-104Z', '#D49A2A'),
    },
    acrobat: {
      head: face + shape('M222 156 Q214 112 262 114 Q304 116 298 152 Q262 130 222 156Z', '#4A3222') + ball(226, 118, 24, '#4A3222'),
      torso: shape('M218 236 Q256 214 298 236 Q300 290 288 336 L300 384 Q256 396 212 382 L224 336 Q210 290 218 236Z', accent) +
        shape('M216 366 Q256 380 298 368 L304 390 Q256 406 208 388Z', '#D49A2A') + `<path d="M224 240 Q262 282 294 240" fill="none" stroke="#D49A2A" stroke-width="11"/>`,
    },
  };
}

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
  Object.assign(art, costumes(shape, accent)[role] ?? {});
  const size = RIG_MANIFESTS[role]?.roleScale ?? 1;
  for (const [name, body] of Object.entries(art)) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><defs><pattern id="h" width="11" height="11" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><path d="M0 0V11" stroke="#1B2838" stroke-width="3" opacity="0.5"/></pattern></defs><g transform="translate(256 ${FEET}) scale(${size}) translate(-256 ${-FEET})">${body}</g></svg>`;
    await sharp(Buffer.from(svg)).png().toFile(path.join(folder, `${name}.png`));
  }
  const scaled = ([x, y]) => [Math.round(256 + (x - 256) * size), Math.round(FEET + (y - FEET) * size)];
  return { ...rig, parts: rig.parts.map((p) => ({ ...p, pivot: scaled(p.pivot) })) };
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
    result = await sliceSheet(sheet, folder, role, rig);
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
/** Ground tiles (with regional variants) and rail maps need no entry in the manifest. */
async function extras() {
  const found = {};
  for (const name of await readdir(path.join(ROOT, 'textures')).catch(() => [])) {
    const match = EXTENSIONS.test(name) && /^ground_(dirt|mud|snow|cobble)(?:_tile)?(_[a-z0-9_]+)?$/i.exec(name.replace(EXTENSIONS, ''));
    if (!match) continue;
    const base = `textures/${name.replace(EXTENSIONS, '')}`;
    found[`ground_${match[1]}_tile${match[2] ?? ''}`.toLowerCase()] = { sources: [base], tile: 512, mirror: true };
  }
  for (const name of await readdir(path.join(ROOT, 'banners')).catch(() => [])) {
    const base = name.replace(EXTENSIONS, '');
    if (EXTENSIONS.test(name) && /^map_rail_[a-z_]+$/i.test(base)) found[base.toLowerCase()] = { sources: [`banners/${base}`], max: 1024 };
  }
  return found;
}

for (const [key, spec] of Object.entries({ ...manifest.images, ...(await extras()) })) {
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
for (const role of ROLES) {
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
// The wardrobe needs drawn art for the Ringmaster and the two hat donors.
if (['ringmaster', 'sweeper', 'bouncer'].every((role) => index.rigs[role] === 'sheet')) {
  try {
    await wardrobe(path.join(OUT, 'rigs'));
    index.wardrobe = true;
  } catch (error) {
    console.warn(`Wardrobe skipped: ${error.message}`);
  }
}
await writeFile(path.join(OUT, 'index.json'), `${JSON.stringify(index, null, 2)}\n`);
