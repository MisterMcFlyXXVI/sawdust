/** The Grand Street Parade: a procession along the two front edges of the lot. */
import { Container, Graphics, Sprite } from 'pixi.js';
import { LOT, toWorld } from '../engine/grid';
import type { FallbackArt } from './fallbackArt';
import { PALETTE } from './palette';

const SECONDS = 16;
const ink = { width: 2.5, color: PALETTE.ink };

function wheels(g: Graphics, ...at: number[]): Graphics {
  for (const x of at) {
    g.circle(x, -9, 9).fill(PALETTE.gold).stroke(ink);
    g.moveTo(x - 9, -9).lineTo(x + 9, -9).moveTo(x, -18).lineTo(x, 0).stroke({ width: 1.5, color: PALETTE.ink });
  }
  return g;
}

/** A player with a hat, seen from the side. */
function player(g: Graphics, x: number, y: number, coat: string): void {
  g.poly([x - 7, y, x + 7, y, x + 5, y - 20, x - 5, y - 20]).fill(coat).stroke(ink);
  g.circle(x, y - 26, 6).fill(PALETTE.cream).stroke(ink);
  g.rect(x - 6, y - 39, 12, 8).fill(PALETTE.ink);
}

function bandWagon(): Graphics {
  const g = new Graphics();
  for (const x of [-22, 2, 24]) player(g, x, -40, x === 2 ? PALETTE.teal : PALETTE.vermilion);
  g.ellipse(14, -52, 9, 9).fill(PALETTE.gold).stroke(ink);
  g.roundRect(-42, -42, 84, 28, 6).fill(PALETTE.vermilion).stroke(ink);
  g.roundRect(-34, -37, 68, 17, 8).stroke({ width: 2, color: PALETTE.gold });
  return wheels(g, -26, 26);
}

function cageWagon(): Graphics {
  const g = new Graphics();
  g.rect(-36, -48, 72, 34).fill(PALETTE.walnut).stroke(ink);
  g.ellipse(2, -28, 17, 11).fill(PALETTE.gold).stroke(ink);
  g.circle(18, -34, 9).fill('#8A6A45').stroke(ink);
  for (let x = -28; x <= 28; x += 9) g.moveTo(x, -48).lineTo(x, -14);
  g.stroke({ width: 2, color: PALETTE.cream });
  g.rect(-40, -56, 80, 9).fill(PALETTE.prussian).stroke(ink);
  return wheels(g, -24, 24);
}

function elephant(): Graphics {
  const g = new Graphics();
  for (const x of [-26, -10, 10, 24]) g.roundRect(x - 6, -24, 12, 24, 4).fill('#6F675E').stroke(ink);
  g.ellipse(0, -38, 36, 22).fill('#8D8274').stroke(ink);
  g.circle(32, -48, 15).fill('#8D8274').stroke(ink);
  g.moveTo(42, -46).quadraticCurveTo(58, -30, 50, -10).stroke({ width: 8, color: '#8D8274' });
  g.ellipse(25, -46, 8, 13).fill('#6F675E').stroke(ink);
  g.poly([-20, -58, 14, -58, 18, -30, -24, -30]).fill(PALETTE.vermilion).stroke(ink);
  player(g, -2, -58, PALETTE.gold);
  return g;
}

function standard(): Graphics {
  const g = new Graphics();
  player(g, -18, 0, PALETTE.prussian);
  player(g, 18, 0, PALETTE.prussian);
  g.moveTo(-18, -20).lineTo(-18, -66).moveTo(18, -20).lineTo(18, -66).stroke({ width: 3, color: PALETTE.walnut });
  g.rect(-18, -66, 36, 20).fill(PALETTE.cream).stroke(ink);
  g.star(0, -56, 5, 8).fill(PALETTE.vermilion);
  return g;
}

export class Parade extends Container {
  private floats: Container[] = [];
  private elapsed = SECONDS;

  constructor(private readonly crowd: FallbackArt[]) {
    super();
    this.visible = false;
  }

  get marching(): boolean {
    return this.elapsed < SECONDS;
  }

  start(tier: number): void {
    for (const float of this.floats) float.destroy({ children: true });
    const walkers = () => {
      const group = new Container();
      for (const [i, x] of [-20, 0, 20].entries()) {
        const look = this.crowd[(i * 2 + 1) % this.crowd.length]!;
        const sprite = new Sprite(look.texture);
        sprite.anchor.set(look.anchorX, look.anchorY);
        sprite.scale.set(52 / look.height);
        sprite.x = x;
        group.addChild(sprite);
      }
      return group;
    };
    this.floats = [standard(), bandWagon(), walkers()];
    if (tier >= 5) this.floats.push(cageWagon());
    if (tier >= 7) this.floats.push(elephant(), bandWagon(), walkers(), elephant());
    this.addChild(...this.floats);
    this.elapsed = 0;
    this.visible = true;
  }

  tick(dt: number): void {
    if (!this.marching) return;
    this.elapsed += dt;
    this.visible = this.marching;
    // In from the right corner, down to the front gate, and away to the left.
    const edge = LOT + 0.2;
    const length = edge * 2 + this.floats.length * 2.4;
    const head = (this.elapsed / SECONDS) * length;
    this.floats.forEach((float, i) => {
      const along = head - i * 2.4;
      float.visible = along > 0 && along < edge * 2;
      const down = along < edge;
      const { x, y } = down ? toWorld(edge, along) : toWorld(edge * 2 - along, edge);
      float.position.set(x, y - Math.abs(Math.sin(this.elapsed * 7 + i)) * 3);
      // Art faces right; the whole procession heads left.
      float.scale.x = -1;
    });
    // Later floats are further back on the way down the right edge.
    this.sortableChildren = true;
    for (const float of this.floats) float.zIndex = float.y;
  }
}
