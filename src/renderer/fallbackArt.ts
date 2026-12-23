/** Stand-in art, used ONLY until an uploaded image exists. */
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

/** A small peaked stall tent in two palette colours. */
export function stallArt(cloth: string, trim: string): FallbackArt {
  return art(220, 210, 190, 165, (ctx) => {
    const wall = new Path2D();
    wall.moveTo(-72, -78);
    wall.lineTo(72, -78);
    wall.lineTo(78, -6);
    wall.quadraticCurveTo(0, 14, -78, -6);
    wall.closePath();
    shape(ctx, wall, PALETTE.newsprint);
    hatch(ctx, wall, 0.6, 12, 0.3);
    for (let i = 0; i < 6; i++) {
      const a = -90 + i * 30;
      const gore = new Path2D();
      gore.moveTo(0, -160);
      gore.lineTo(a, -76);
      gore.quadraticCurveTo(a + 15, -60, a + 30, -76);
      gore.closePath();
      shape(ctx, gore, i % 2 ? PALETTE.cream : cloth);
      if (i > 3) hatch(ctx, gore, 0.7, 8, 0.55);
    }
    const door = new Path2D();
    door.moveTo(0, -60);
    door.lineTo(-26, 3);
    door.lineTo(26, 3);
    door.closePath();
    shape(ctx, door, PALETTE.prussian);
    line(ctx, [[0, -160], [0, -182]], PALETTE.walnut, 4);
    const flag = new Path2D();
    flag.moveTo(0, -182);
    flag.lineTo(34, -175);
    flag.lineTo(0, -166);
    flag.closePath();
    shape(ctx, flag, trim, 1.5);
  });
}

export function bannerArt(): FallbackArt {
  return art(150, 190, 180, 165, (ctx) => {
    for (const x of [-52, 52]) line(ctx, [[x, 4], [x, -168]], PALETTE.walnut, 6);
    const cloth = new Path2D();
    cloth.moveTo(-52, -160);
    cloth.quadraticCurveTo(0, -146, 52, -160);
    cloth.lineTo(48, -62);
    cloth.quadraticCurveTo(0, -46, -48, -62);
    cloth.closePath();
    shape(ctx, cloth, PALETTE.cream);
    hatch(ctx, cloth, 0.5, 11, 0.25);
    const star = new Path2D();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r = i % 2 ? 12 : 30;
      star.lineTo(Math.cos(a) * r, -105 + Math.sin(a) * r);
    }
    star.closePath();
    shape(ctx, star, PALETTE.vermilion);
  });
}

export function lampArt(): FallbackArt {
  return art(40, 90, 82, 76, (ctx) => {
    line(ctx, [[0, 0], [0, -54]], PALETTE.walnut, 5);
    const bowl = new Path2D('M-9 -52 H9 L6 -61 H-6 Z');
    shape(ctx, bowl, PALETTE.ink, 1.5);
    const flame = new Path2D();
    flame.ellipse(0, -68, 5, 8, 0, 0, Math.PI * 2);
    shape(ctx, flame, PALETTE.amber, 1.5);
  });
}

export function stageArt(): FallbackArt {
  return art(200, 170, 155, 140, (ctx) => {
    const boards = new Path2D('M-80 -36 H80 L84 0 Q0 18 -84 0 Z');
    shape(ctx, boards, PALETTE.walnut);
    hatch(ctx, boards, 0.5, 9, 0.6);
    for (const x of [-64, 64]) line(ctx, [[x, -36], [x, -124]], PALETTE.walnut, 6);
    const drape = new Path2D('M-72 -130 H72 V-108 Q36 -90 0 -108 Q-36 -90 -72 -108 Z');
    shape(ctx, drape, PALETTE.vermilion);
    const crate = new Path2D('M-20 -62 H20 V-36 H-20 Z');
    shape(ctx, crate, PALETTE.newsprint);
    for (const x of [-10, 4]) {
      const bottle = new Path2D(`M${x} -62 v-14 h2 v-6 h4 v6 h2 v14 Z`);
      shape(ctx, bottle, PALETTE.teal, 1.5);
    }
  });
}

/** Six ink-and-wash townsfolk, facing right. */
export function crowdArt(): FallbackArt[] {
  const looks = [
    [PALETTE.walnut, 'bowler'], [PALETTE.teal, 'bonnet'], [PALETTE.prussian, 'topper'],
    [PALETTE.vermilion, 'bonnet'], ['#8A6A45', 'bowler'], ['#6E5A7A', 'bonnet'],
  ] as const;
  return looks.map(([coat, hat]) =>
    art(60, 104, 100, 92, (ctx) => {
      const body = new Path2D(
        hat === 'bonnet'
          ? 'M-9 -62 Q0 -68 9 -62 L12 -42 Q24 -14 22 0 H-22 Q-20 -18 -10 -42 Z'
          : 'M-13 -60 Q0 -68 12 -60 L15 -28 L-15 -28 Z',
      );
      if (hat !== 'bonnet') {
        for (const x of [-10, 1]) shape(ctx, new Path2D(`M${x} -30 h9 v27 h5 v4 h-14 Z`), PALETTE.ink, 1.5);
      }
      shape(ctx, body, coat);
      hatch(ctx, body, 0.5, 6, 0.5);
      const face = new Path2D();
      face.ellipse(1, -73, 8, 10, 0, 0, Math.PI * 2);
      shape(ctx, face, PALETTE.newsprint, 1.8);
      if (hat === 'bowler') shape(ctx, new Path2D('M-14 -78 H16 Q10 -80 10 -82 Q9 -94 1 -94 Q-8 -94 -8 -82 Q-9 -79 -14 -78 Z'), PALETTE.ink, 1.5);
      else if (hat === 'topper') shape(ctx, new Path2D('M-13 -79 H15 L9 -81 V-98 H-7 V-81 Z'), PALETTE.ink, 1.5);
      else shape(ctx, new Path2D('M-10 -68 Q-18 -90 2 -88 Q16 -87 12 -76 Q2 -84 -4 -78 Q-6 -70 -10 -68 Z'), coat, 1.8);
    }),
  );
}
