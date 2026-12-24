/** Rain, snow or blown sand over the lot. One pool serves all three. */
import type { Texture } from 'pixi.js';
import { Emitter } from './particles';

interface Kind {
  tint: number;
  alpha: number;
  width: number;
  height: number;
  vx: number;
  vy: number;
}

const KINDS: Record<string, Kind> = {
  rain: { tint: 0xb9d0d6, alpha: 0.85, width: 0.022, height: 0.14, vx: -40, vy: 620 },
  snow: { tint: 0xf0e4cc, alpha: 0.9, width: 0.032, height: 0.032, vx: -14, vy: 70 },
  sand: { tint: 0xd49a2a, alpha: 0.55, width: 0.13, height: 0.014, vx: 480, vy: 30 },
};

export class Precipitation extends Emitter {
  private kind: string | null = null;

  constructor(texture: Texture) {
    super({
      texture,
      count: 170,
      blend: 'normal',
      tints: [0xf0e4cc],
      spawn: (p) => {
        const kind = KINDS[this.kind ?? 'snow']!;
        p.vx = kind.vx * (0.7 + Math.random() * 0.6);
        p.vy = kind.vy * (0.7 + Math.random() * 0.6);
        p.life = this.kind === 'sand' ? 1.2 + Math.random() : 560 / p.vy;
        p.sprite.position.set(Math.random() * 1100 - (this.kind === 'sand' ? 800 : 500), this.kind === 'sand' ? Math.random() * 480 - 80 : -140);
        p.sprite.scale.set(kind.width, kind.height);
        p.sprite.tint = kind.tint;
      },
      update: (p) => {
        if (this.kind === 'snow') p.sprite.x += Math.sin(p.age * 2 + p.seed * 12) * 0.35;
        p.sprite.alpha = KINDS[this.kind ?? 'snow']!.alpha;
      },
    });
    this.visible = false;
    this.strength = 0;
  }

  set(kind: string | null): void {
    if (kind === this.kind) return;
    this.kind = kind;
    this.strength = kind ? 1 : 0;
    this.visible = kind !== null;
    if (kind) this.scatter();
  }
}
