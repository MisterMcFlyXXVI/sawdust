/** Small drawn monuments for Winter Quarters. */
import { Container, Graphics } from 'pixi.js';
import { toWorld } from '../engine/grid';
import { PALETTE } from './palette';

/** Just off the two front edges, where no tent can hide them; three to a side. */
const PLACES: Record<string, [number, number]> = {
  ribbon_board: [5.2, 13],
  rigging_loft: [7.6, 13],
  paste_shed: [10, 13],
  gilded_wagon: [13, 5.2],
  elephant_gate: [13, 7.6],
  golden_spike: [13, 10],
};

export function trophyArt(id: string): Container {
  const g = new Graphics();
  const ink = { width: 2, color: PALETTE.ink };
  const post = (x: number, h: number) => g.rect(x - 3, -h, 6, h).fill(PALETTE.walnut).stroke(ink);
  if (id === 'ribbon_board') {
    post(-22, 40);
    post(22, 40);
    g.rect(-30, -66, 60, 34).fill(PALETTE.cream).stroke(ink);
    for (const x of [-18, 0, 18]) g.circle(x, -54, 6).fill(PALETTE.prussian).poly([x - 5, -52, x - 6, -38, x, -44, x + 6, -38, x + 5, -52]).fill(PALETTE.teal);
  } else if (id === 'rigging_loft') {
    g.poly([-24, 0, 0, -70, 24, 0]).stroke({ width: 5, color: PALETTE.walnut });
    g.moveTo(0, -70).lineTo(0, -30).stroke(ink).circle(0, -26, 6).fill(PALETTE.gold).stroke(ink);
    g.ellipse(14, -6, 11, 6).stroke({ width: 3, color: PALETTE.newsprint });
  } else if (id === 'paste_shed') {
    g.rect(-24, -36, 48, 36).fill(PALETTE.teal).stroke(ink).poly([-30, -36, 0, -58, 30, -36]).fill(PALETTE.vermilion).stroke(ink);
    g.rect(-16, -28, 14, 18).fill(PALETTE.cream).rect(4, -30, 13, 20).fill(PALETTE.gold);
  } else if (id === 'gilded_wagon') {
    g.roundRect(-32, -46, 64, 30, 8).fill(PALETTE.gold).stroke(ink).rect(-22, -40, 44, 18).fill(PALETTE.vermilion).stroke(ink);
    for (const x of [-20, 20]) g.circle(x, -10, 11).fill(PALETTE.walnut).stroke({ width: 3, color: PALETTE.gold }).circle(x, -10, 2).fill(PALETTE.cream);
  } else if (id === 'elephant_gate') {
    post(-26, 56);
    post(26, 56);
    g.moveTo(-28, -56).quadraticCurveTo(0, -92, 28, -56).stroke({ width: 8, color: PALETTE.vermilion });
    g.ellipse(0, -76, 11, 9).fill('#8D8274').stroke(ink).moveTo(-4, -70).quadraticCurveTo(-6, -58, 3, -58).stroke({ width: 4, color: '#8D8274' });
  } else {
    g.rect(-20, -16, 40, 16).fill(PALETTE.walnut).stroke(ink).rect(-12, -26, 24, 10).fill(PALETTE.newsprint).stroke(ink);
    g.poly([-5, -62, 5, -62, 5, -58, 2, -56, 0, -26, -2, -56, -5, -58]).fill(PALETTE.gold).stroke(ink);
  }
  const node = new Container();
  node.addChild(g);
  const [col, row] = PLACES[id] ?? [-1, -1];
  const at = toWorld(col, row);
  node.position.set(at.x, at.y);
  node.zIndex = at.y;
  return node;
}
