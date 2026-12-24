// Builds the Ringmaster's rebrand wardrobe from the sliced layers: re-dyed
// coats, borrowed hats and a domino mask. Settings: src/rigs/disguises.json.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const CANVAS = 512;
const WARDROBE = JSON.parse(await readFile('src/rigs/disguises.json', 'utf8'));
const COAT_PARTS = ['torso', 'arm_front', 'arm_back', 'leg_front', 'leg_back', 'coat_front'];

const svg = (body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${CANVAS}" height="${CANVAS}">${body}</svg>`);
const polygon = (points) => `<polygon points="${points.join(' ')}"/>`;
const keepOnly = (file, points) => sharp(file).composite([{ input: svg(polygon(points)), blend: 'dest-in' }]).png().toBuffer();

/** Swaps the coat's red for another dye, keeping the drawn shading. */
async function dye(file, colour, out) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const target = [1, 3, 5].map((i) => Number.parseInt(colour.slice(i, i + 2), 16));
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    // Coat red only: leather boots are browner (green well above blue).
    const spread = r - Math.min(g, b);
    if (r < 40 || r < g || r < b || spread < r * 0.45 || (g - b) / spread > 0.22) continue;
    for (let c = 0; c < 3; c++) data[i + c] = Math.min(255, Math.round((target[c] * r) / 158));
  }
  await sharp(data, { raw: info }).png().toFile(out);
}

/** Another character's hat, moved and sized to sit on this brow. */
async function hat(rigs, spec) {
  const cut = await keepOnly(path.join(rigs, spec.from, 'head.png'), spec.cut);
  const size = Math.round(CANVAS * spec.scale);
  const scaled = await sharp(cut).resize(size, size).png().toBuffer();
  const [left, top] = [0, 1].map((i) => Math.round(spec.to[i] - spec.origin[i] * spec.scale));
  return sharp({ create: { width: CANVAS * 3, height: CANVAS * 3, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: scaled, left: CANVAS + left, top: CANVAS + top }])
    .png()
    .toBuffer()
    .then((big) => sharp(big).extract({ left: CANVAS, top: CANVAS, width: CANVAS, height: CANVAS }).png().toBuffer());
}

export async function wardrobe(rigs) {
  const own = path.join(rigs, 'ringmaster');
  const head = path.join(own, 'head.png');
  for (const coat of WARDROBE.coats.slice(1)) {
    for (const part of COAT_PARTS) await dye(path.join(own, `${part}.png`), coat.colour, path.join(own, `${part}-${coat.id}.png`));
  }
  const mask = svg(`<path d="${WARDROBE.mask}" fill="#1B2838" fill-rule="evenodd" stroke="#1E1A18" stroke-width="1.4" stroke-linejoin="round"/><path d="${WARDROBE.ribbon}" fill="none" stroke="#1B2838" stroke-width="2" stroke-linecap="round"/>`);
  for (const style of WARDROBE.hats) {
    let base = head;
    if (style.from) {
      // Hair goes behind the face, to close the gap the top hat's brim leaves.
      const { points, colour } = WARDROBE.hair;
      base = await sharp(svg(`<polygon points="${points.join(' ')}" fill="${colour}"/>`))
        .composite([{ input: await keepOnly(head, WARDROBE.bareBrow) }, { input: await hat(rigs, style) }])
        .png()
        .toBuffer();
      await sharp(base).toFile(path.join(own, `head-${style.id}.png`));
    }
    await sharp(base).composite([{ input: mask }]).png().toFile(path.join(own, `head-${style.id}-mask.png`));
  }
}
