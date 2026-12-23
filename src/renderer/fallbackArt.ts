/** Stand-in tent and wagon, used ONLY until a PNG exists for the slot. */
import type { Texture } from 'pixi.js';
import { PALETTE, rgba } from './palette';
import { paint } from './textures';

export interface FallbackArt {
  texture: Texture;
  /** Anchor point = the middle of the base. */
  anchorX: number;
  anchorY: number;
  /** Native height, so the manifest height can scale it. */
  height: number;
}

type Ctx = CanvasRenderingContext2D;
const SCALE = 2;

function art(width: number, height: number, baseY: number, nominal: number, draw: (ctx: Ctx) => void): FallbackArt {
  const texture = paint(width * SCALE, height * SCALE, (ctx) => {
    ctx.scale(SCALE, SCALE);
    ctx.translate(width / 2, baseY);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    draw(ctx);
  });
  return { texture, anchorX: 0.5, anchorY: baseY / height, height: nominal * SCALE };
}

function shape(ctx: Ctx, path: Path2D, fill: string, lineWidth = 2.5): void {
  ctx.fillStyle = fill;
  ctx.fill(path);
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = lineWidth;
  ctx.stroke(path);
}

/** Engraver's cross-hatching in Prussian blue, clipped to a shape. */
function hatch(ctx: Ctx, path: Path2D, slope: number, gap: number, alpha: number): void {
  ctx.save();
  ctx.clip(path);
  ctx.strokeStyle = rgba(PALETTE.prussian, alpha);
  ctx.lineWidth = 1.1;
  for (let x = -520; x < 520; x += gap) {
    ctx.beginPath();
    ctx.moveTo(x, -360);
    ctx.lineTo(x + slope * 400, 40);
    ctx.stroke();
  }
  ctx.restore();
}

function line(ctx: Ctx, points: [number, number][], color: string, width: number): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
}

export const TENT_PEAK_Y = -300;
export const TENT_EAVE_Y = -135;
export const TENT_HALF = 220;

/** Height of the eave at horizontal position x (the canvas sags toward the front). */
export function eaveY(x: number): number {
  return TENT_EAVE_Y + 16 * (1 - (x / TENT_HALF) ** 2);
}

export function tentArt(): FallbackArt {
  return art(560, 380, 350, 330, (ctx) => {
    const rope = rgba(PALETTE.ink, 0.75);
    for (const side of [-1, 1]) {
      for (const [from, to] of [[TENT_HALF, 270], [150, 245]] as const) {
        line(ctx, [[side * from, eaveY(from)], [side * to, 4]], rope, 1.4);
        line(ctx, [[side * to, -8], [side * (to + 4), 8]], PALETTE.walnut, 4);
      }
    }

    const wall = new Path2D();
    wall.moveTo(-200, eaveY(-200));
    wall.quadraticCurveTo(0, TENT_EAVE_Y + 34, 200, eaveY(200));
    wall.lineTo(206, -6);
    wall.quadraticCurveTo(0, 30, -206, -6);
    wall.closePath();
    shape(ctx, wall, PALETTE.newsprint);
    for (let x = -176; x <= 176; x += 32) line(ctx, [[x * 0.98, eaveY(x)], [x * 1.02, 8]], rgba(PALETTE.walnut, 0.45), 1.4);
    ctx.save();
    ctx.clip(wall);
    ctx.fillStyle = rgba(PALETTE.prussian, 0.22);
    ctx.fillRect(95, -200, 130, 240);
    ctx.restore();
    const wallShade = new Path2D();
    wallShade.rect(95, -200, 130, 240);
    ctx.save();
    ctx.clip(wall);
    hatch(ctx, wallShade, 0.55, 7, 0.6);
    ctx.restore();

    const gores = 12;
    for (let i = 0; i < gores; i++) {
      const a = -TENT_HALF + (i * TENT_HALF * 2) / gores;
      const b = a + (TENT_HALF * 2) / gores;
      const gore = new Path2D();
      gore.moveTo(0, TENT_PEAK_Y);
      gore.quadraticCurveTo(a * 0.3, TENT_EAVE_Y - 50, a, eaveY(a));
      gore.quadraticCurveTo((a + b) / 2, eaveY((a + b) / 2) + 9, b, eaveY(b));
      gore.quadraticCurveTo(b * 0.3, TENT_EAVE_Y - 50, 0, TENT_PEAK_Y);
      shape(ctx, gore, i % 2 ? PALETTE.cream : PALETTE.vermilion);
      if (i >= 7) hatch(ctx, gore, 0.7, i >= 9 ? 6 : 10, 0.6);
      if (i >= 10) hatch(ctx, gore, -0.7, 8, 0.45);
    }

    // Scalloped valance with gold studs.
    for (let i = 0; i < 16; i++) {
      const a = -TENT_HALF + (i * TENT_HALF * 2) / 16;
      const b = a + (TENT_HALF * 2) / 16;
      const flap = new Path2D();
      flap.moveTo(a, eaveY(a));
      flap.lineTo(b, eaveY(b));
      flap.quadraticCurveTo((a + b) / 2, eaveY((a + b) / 2) + 38, a, eaveY(a));
      shape(ctx, flap, i % 2 ? PALETTE.teal : PALETTE.prussian, 2);
      const dot = new Path2D();
      dot.arc((a + b) / 2, eaveY((a + b) / 2) + 9, 3, 0, Math.PI * 2);
      shape(ctx, dot, PALETTE.gold, 1);
    }

    const door = new Path2D();
    door.moveTo(0, -108);
    door.quadraticCurveTo(-20, -50, -58, 11);
    door.quadraticCurveTo(0, 18, 58, 11);
    door.quadraticCurveTo(20, -50, 0, -108);
    shape(ctx, door, PALETTE.prussian);
    for (const side of [-1, 1]) {
      const drape = new Path2D();
      drape.moveTo(0, -108);
      drape.quadraticCurveTo(side * 26, -70, side * 74, -52);
      drape.quadraticCurveTo(side * 44, -28, side * 58, 11);
      drape.quadraticCurveTo(side * 30, -55, 0, -108);
      shape(ctx, drape, PALETTE.cream);
      hatch(ctx, drape, side * 0.4, 6, 0.4);
      line(ctx, [[side * 68, -54], [side * 56, -42]], PALETTE.gold, 4);
    }

    line(ctx, [[0, TENT_PEAK_Y], [0, TENT_PEAK_Y - 34]], PALETTE.walnut, 5);
    const finial = new Path2D();
    finial.arc(0, TENT_PEAK_Y - 36, 5, 0, Math.PI * 2);
    shape(ctx, finial, PALETTE.gold, 1.5);
  });
}

function wheel(ctx: Ctx, x: number, radius: number): void {
  const y = -radius;
  const ring = (r: number, color: string, width: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
  };
  ring(radius - 3, PALETTE.ink, 8);
  ring(radius - 4, PALETTE.walnut, 4);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const tip: [number, number] = [x + Math.cos(a) * (radius - 5), y + Math.sin(a) * (radius - 5)];
    line(ctx, [[x, y], tip], PALETTE.ink, 4.5);
    line(ctx, [[x, y], tip], PALETTE.gold, 2);
  }
  const hub = new Path2D();
  hub.arc(x, y, radius * 0.2, 0, Math.PI * 2);
  shape(ctx, hub, PALETTE.vermilion);
}

export function wagonArt(): FallbackArt {
  return art(260, 210, 195, 165, (ctx) => {
    const pipe = new Path2D();
    pipe.rect(52, -176, 13, 46);
    shape(ctx, pipe, PALETTE.ink);
    line(ctx, [[46, -176], [71, -176]], PALETTE.ink, 6);

    const roof = new Path2D();
    roof.moveTo(-108, -126);
    roof.quadraticCurveTo(-96, -158, -62, -158);
    roof.lineTo(62, -158);
    roof.quadraticCurveTo(96, -158, 108, -126);
    roof.closePath();
    shape(ctx, roof, PALETTE.teal);
    hatch(ctx, roof, 0.7, 9, 0.5);

    const body = new Path2D();
    body.rect(-100, -126, 200, 82);
    shape(ctx, body, PALETTE.walnut);
    for (let y = -114; y < -46; y += 12) line(ctx, [[-98, y], [98, y]], rgba(PALETTE.ink, 0.6), 1.2);
    const shade = new Path2D();
    shade.rect(46, -126, 54, 82);
    hatch(ctx, shade, 0.6, 6, 0.75);

    const panel = new Path2D();
    panel.rect(-82, -112, 110, 52);
    shape(ctx, panel, PALETTE.vermilion);
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 3;
    ctx.strokeRect(-76, -106, 98, 40);
    const sunburst = new Path2D();
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const r = i % 2 ? 7 : 17;
      sunburst.lineTo(-27 + Math.cos(a) * r, -86 + Math.sin(a) * r);
    }
    sunburst.closePath();
    shape(ctx, sunburst, PALETTE.gold, 1.5);

    const window_ = new Path2D();
    window_.moveTo(46, -62);
    window_.lineTo(46, -96);
    window_.quadraticCurveTo(64, -116, 82, -96);
    window_.lineTo(82, -62);
    window_.closePath();
    shape(ctx, window_, PALETTE.amber);
    line(ctx, [[64, -106], [64, -62]], PALETTE.ink, 2.5);
    line(ctx, [[46, -82], [82, -82]], PALETTE.ink, 2.5);
    line(ctx, [[-108, -126], [108, -126]], PALETTE.gold, 4);
    line(ctx, [[-104, -44], [104, -44]], PALETTE.ink, 7);
    line(ctx, [[100, -40], [126, -18]], PALETTE.walnut, 6);

    wheel(ctx, -62, 36);
    wheel(ctx, 66, 29);
  });
}
