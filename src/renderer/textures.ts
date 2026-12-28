/** Procedural textures, painted once on a 2D canvas. Uploaded PNGs replace the ground and grain. */
import { Texture } from 'pixi.js';
import { PALETTE, rgba } from './palette';

/** Repeatable randomness so the lot looks the same on every visit. */
export function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function paint(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is not available');
  draw(ctx);
  return Texture.from(canvas, true);
}

export function verticalGradient(stops: [number, string][]): Texture {
  return paint(4, 256, (ctx) => {
    const gradient = ctx.createLinearGradient(0, 0, 0, 256);
    for (const [at, color] of stops) gradient.addColorStop(at, color);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 4, 256);
  });
}

export function glow(color: string): Texture {
  return paint(256, 256, (ctx) => {
    const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    gradient.addColorStop(0, rgba(color, 0.95));
    gradient.addColorStop(0.3, rgba(color, 0.45));
    gradient.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 256);
  });
}

/** Searchlight cone, apex at the top centre. */
export function beam(color: string): Texture {
  const width = 256;
  const height = 512;
  return paint(width, height, (ctx) => {
    const image = ctx.createImageData(width, height);
    const n = Number.parseInt(color.slice(1), 16);
    for (let y = 0; y < height; y++) {
      const half = 6 + (y / height) * (width / 2 - 8);
      for (let x = 0; x < width; x++) {
        const across = Math.abs(x - width / 2) / half;
        if (across >= 1) continue;
        const i = (y * width + x) * 4;
        image.data[i] = (n >> 16) & 255;
        image.data[i + 1] = (n >> 8) & 255;
        image.data[i + 2] = n & 255;
        image.data[i + 3] = 230 * (1 - across * across) * Math.pow(1 - y / height, 0.8);
      }
    }
    ctx.putImageData(image, 0, 0);
  });
}

export function grain(): Texture {
  const random = seeded(7);
  return paint(256, 256, (ctx) => {
    for (let y = 0; y < 256; y += 1) {
      for (let x = 0; x < 256; x += 1) {
        ctx.fillStyle = rgba(random() > 0.5 ? PALETTE.newsprint : PALETTE.ink, random());
        ctx.fillRect(x, y, 1, 1);
      }
    }
    ctx.lineWidth = 1;
    for (let i = 0; i < 220; i++) {
      const x = random() * 256;
      const y = random() * 256;
      ctx.strokeStyle = rgba(PALETTE.walnut, 0.8);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + random() * 9 - 4, y + random() * 4 - 2);
      ctx.stroke();
    }
  });
}

export function vignette(): Texture {
  return paint(512, 512, (ctx) => {
    const gradient = ctx.createRadialGradient(256, 256, 150, 256, 256, 362);
    gradient.addColorStop(0, rgba(PALETTE.ink, 0));
    gradient.addColorStop(1, rgba(PALETTE.ink, 0.72));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 512, 512);
  });
}

/** Where the ground texture sits, in diorama units. */
export const GROUND = { x: -1300, y: -110, width: 2600, height: 1300 };

/** @param painted false = ruts only, to lay over an uploaded dirt tile. */
export function dirtGround(painted = true): Texture {
  const random = seeded(1871);
  return paint(GROUND.width, GROUND.height, (ctx) => {
    ctx.translate(-GROUND.x, -GROUND.y);
    const base = ctx.createLinearGradient(0, GROUND.y, 0, 500);
    base.addColorStop(0, '#8A6A45');
    base.addColorStop(1, '#A98558');
    ctx.fillStyle = base;
    if (painted) ctx.fillRect(GROUND.x, GROUND.y, GROUND.width, GROUND.height);

    // Trampled mottling, then sawdust flecks.
    for (let i = 0; i < (painted ? 1400 : 0); i++) {
      ctx.fillStyle = rgba(random() > 0.5 ? PALETTE.walnut : PALETTE.newsprint, 0.04 + random() * 0.08);
      ctx.beginPath();
      ctx.ellipse(
        GROUND.x + random() * GROUND.width,
        GROUND.y + random() * GROUND.height,
        8 + random() * 44,
        4 + random() * 16,
        random() * 0.6 - 0.3,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.lineWidth = 1.4;
    for (let i = 0; i < (painted ? 6000 : 0); i++) {
      const x = GROUND.x + random() * GROUND.width;
      const y = GROUND.y + random() * GROUND.height;
      ctx.strokeStyle = rgba(random() > 0.35 ? PALETTE.gold : PALETTE.ink, 0.35);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + random() * 6 - 3, y + random() * 3 - 1.5);
      ctx.stroke();
    }

    // Wagon wheel ruts: pairs of faint parallel tracks.
    ctx.lineCap = 'round';
    for (const [startY, bend] of [[260, -90], [120, 210]] as const) {
      for (const offset of [0, 34]) {
        for (const [color, width, lift] of [[PALETTE.walnut, 9, 0], [PALETTE.newsprint, 3, 6]] as const) {
          ctx.strokeStyle = rgba(color, 0.28);
          ctx.lineWidth = width;
          ctx.beginPath();
          ctx.moveTo(-900, startY + offset + lift);
          ctx.bezierCurveTo(-300, startY + bend + offset + lift, 250, startY + 70 + offset + lift, 900, startY + bend / 2 + offset + lift);
          ctx.stroke();
        }
      }
    }
  });
}

function onGround(draw: (ctx: CanvasRenderingContext2D, random: () => number, spot: () => [number, number]) => void, seed: number): Texture {
  const random = seeded(seed);
  return paint(GROUND.width, GROUND.height, (ctx) => {
    ctx.translate(-GROUND.x, -GROUND.y);
    draw(ctx, random, () => [GROUND.x + random() * GROUND.width, GROUND.y + random() * GROUND.height]);
  });
}

const blot = (ctx: CanvasRenderingContext2D, [x, y]: [number, number], rx: number, ry: number, colour: string) => {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
};

/** Standing water over churned earth. */
export const puddles = () =>
  onGround((ctx, random, spot) => {
    for (let i = 0; i < 260; i++) {
      const at = spot();
      const r = 14 + random() * 46;
      blot(ctx, at, r, r * 0.34, rgba(PALETTE.ink, 0.28));
      blot(ctx, [at[0] - r * 0.15, at[1] - r * 0.04], r * 0.55, r * 0.14, rgba('#7FA6A4', 0.4));
    }
  }, 1883);

/**
 * Trodden snow: a cold blue-white, so it still reads as snow under the warm dusk
 * light, and a shade under paper white so lamps, people and flakes show on it.
 */
export const snowGround = () =>
  onGround((ctx, random, spot) => {
    ctx.fillStyle = '#AFC9DE';
    ctx.fillRect(GROUND.x, GROUND.y, GROUND.width, GROUND.height);
    for (let i = 0; i < 1500; i++) blot(ctx, spot(), 8 + random() * 40, 3 + random() * 13, random() > 0.5 ? rgba('#DCEBF2', 0.5) : rgba('#2C4560', 0.14));
    for (let i = 0; i < 2600; i++) blot(ctx, spot(), 2 + random() * 3, 1 + random() * 1.5, rgba(PALETTE.walnut, 0.32));
  }, 1888);

/** Rounded setts in offset courses, mortar between. */
export const cobbleGround = () =>
  onGround((ctx, random) => {
    ctx.fillStyle = '#4E4337';
    ctx.fillRect(GROUND.x, GROUND.y, GROUND.width, GROUND.height);
    for (let row = 0, y = GROUND.y; y < GROUND.y + GROUND.height; row++, y += 17) {
      for (let x = GROUND.x + (row % 2) * 15; x < GROUND.x + GROUND.width; x += 30) {
        const tone = ['#8D8274', '#7F7466', '#968A78', '#85745F'][Math.floor(random() * 4)]!;
        blot(ctx, [x + random() * 3, y + random() * 2], 13 + random() * 2, 7, tone);
        blot(ctx, [x - 3, y - 2], 6, 2, rgba(PALETTE.newsprint, 0.2));
      }
    }
  }, 1878);
