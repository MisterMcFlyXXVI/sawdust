/** The show between towns: sky, hills, line and atmosphere, in parallax. Reads the journey only. */
import { Container, Graphics, Sprite, type Texture } from 'pixi.js';
import { consist, type Car } from '../engine/consist';
import { trainData } from '../data';
import type { GameState } from '../engine/types';
import type { Journey } from '../engine/transit';
import type { LoadedSprite } from './assetLoader';
import { PALETTE } from './palette';
import { Emitter } from './particles';
import type { Quality } from './quality';
import * as textures from './textures';

/** Units: y = 0 is the railhead, the engine's nose is at x = 0 and cars trail to the left. */
/** Where wheels meet the drawn rail. */
const RAIL = 3;
const UNIT = trainData.couplerUnits;
const ART_SCALE = UNIT / trainData.couplerPx;
/** Coupler faces bite slightly so no seam shows; drawn stand-ins keep a gap. */
const BITE = 1.5;
const GAP = 14;
const LENGTH: Record<Car['kind'], number> = { loco: 190, tender: 92, flat: 150, coach: 180, box: 172 };
const DECK = -30;
/** How far the scenery repeats. */
const PERIOD = 900;
const TIE = 34;

export class TrainScene extends Container {
  private readonly dusk: Sprite;
  private readonly night: Sprite;
  private readonly stars = new Graphics();
  private readonly land = new Container();
  private readonly hills: { node: Container; speed: number }[] = [];
  private readonly poles = new Container();
  private readonly ties = new Graphics();
  /** Brush and stones beside the line, nearest and so fastest. */
  private readonly scrub = new Graphics();
  private readonly train = new Container();
  private readonly smoke: Emitter;
  private readonly wheels: Graphics[] = [];
  private readonly glows: { sprite: Sprite; seed: number }[] = [];
  private readonly windows: Graphics[] = [];
  private readonly cars: { node: Container; bob: number; x: number }[] = [];
  /** Hook for animals and clowns: any car art supplied as a sheet plays its frames. */
  private readonly framed: { sprite: Sprite; frames: Texture[] }[] = [];
  private readonly shade: Sprite;
  private key = '';
  private length = 0;
  private stack = { x: -40, y: -150 };
  private rolled = 0;
  private seconds = 0;
  private journey: Journey | null = null;
  private view = { width: 1, height: 1 };

  constructor(
    private readonly art: Map<string, LoadedSprite>,
    private readonly amber: Texture,
    dot: Texture,
  ) {
    super();
    this.dusk = new Sprite(textures.verticalGradient([[0, PALETTE.prussian], [0.6, PALETTE.vermilion], [1, PALETTE.amber]]));
    this.night = new Sprite(textures.verticalGradient([[0, '#111C2C'], [1, '#2C4560']]));
    const random = textures.seeded(1888);
    for (let i = 0; i < 90; i++) this.stars.circle(random() * 1400 - 700, -random() * 560 - 160, 0.7 + random()).fill(PALETTE.arc);

    for (const [height, colour, speed] of [[120, PALETTE.prussian, 8], [70, PALETTE.teal, 22]] as const) {
      const node = new Container();
      for (let copy = -3; copy <= 2; copy++) {
        const ridge = new Graphics().moveTo(0, 0).lineTo(0, -height * 0.5);
        for (let x = 0; x < PERIOD; x += 150) ridge.quadraticCurveTo(x + 75, -height * (0.6 + ((x / 150) % 3) * 0.3), x + 150, -height * 0.5);
        ridge.lineTo(PERIOD, 0).closePath().fill(colour);
        ridge.x = copy * PERIOD;
        node.addChild(ridge);
      }
      node.y = -40;
      this.hills.push({ node, speed });
    }
    for (let i = -8; i <= 6; i++) {
      const pole = new Graphics().rect(-3, -190, 6, 190).rect(-20, -178, 40, 5).fill(PALETTE.ink);
      pole.moveTo(-18, -176).quadraticCurveTo(110, -150, 222, -176).stroke({ width: 1.5, color: PALETTE.ink });
      pole.x = i * 240;
      this.poles.addChild(pole);
    }

    const bed = new Graphics().rect(-2400, -40, 4200, 40).fill(PALETTE.walnut).rect(-2400, 0, 4200, 600).fill('#2E241C');
    bed.rect(-2400, 8, 4200, 16).fill(PALETTE.walnut);
    for (let x = -2400; x < 1800; x += TIE) this.ties.rect(x, 6, 12, 22).fill(PALETTE.ink);
    const rail = new Graphics().rect(-2400, 2, 4200, 5).fill('#8D8274');

    // Laid out twice over one period, so it can wrap without a seam.
    const tufts = Array.from({ length: 34 }, () => [random() * PERIOD, 50 + random() * 300, 3 + random() * 9] as const);
    for (let copy = -3; copy <= 1; copy++) {
      for (const [x, y, r] of tufts) this.scrub.ellipse(copy * PERIOD + x, y, r * 2, r * 0.7).fill(r > 8 ? PALETTE.teal : PALETTE.walnut);
    }
    this.land.addChild(...this.hills.map((h) => h.node), bed, this.scrub, this.ties, this.poles, rail);
    this.smoke = new Emitter({
      texture: dot,
      count: 46,
      blend: 'normal',
      tints: [0x8d8274, 0x6f675e, 0xa89c89],
      spawn: (p) => {
        p.life = 1.8 + Math.random() * 1.6;
        p.sprite.position.set(this.stack.x, this.stack.y);
        p.vx = -90 - Math.random() * 70;
        p.vy = -24 - Math.random() * 22;
      },
      update: (p, t) => {
        p.sprite.scale.set(0.1 + t * 0.55);
        p.sprite.alpha = Math.sin(Math.min(1, t * 1.4) * Math.PI * 0.75) * 0.5;
      },
    });
    this.shade = new Sprite(textures.vignette());
    this.addChild(this.dusk, this.night, this.stars, this.land, this.train, this.smoke, this.shade);
    this.visible = false;
  }

  layout(width: number, height: number): void {
    this.view = { width, height };
    const portrait = height > width;
    const scale = portrait ? width / 500 : Math.min(width / 900, height / 420);
    // The line sits clear of the cards along the bottom.
    const rail = height * (portrait ? 0.56 : 0.46);
    for (const node of [this.stars, this.land, this.train, this.smoke]) {
      node.scale.set(scale);
      node.position.set(width / 2, rail);
    }
    for (const sky of [this.dusk, this.night]) {
      sky.width = width;
      sky.height = rail;
    }
    this.shade.width = width;
    this.shade.height = height;
  }

  /** Rebuilds the cars if the outfit has changed since the last journey. */
  private couple(state: GameState): void {
    const cars = consist(state);
    const key = cars.map((c) => `${c.kind}:${c.asset}`).join() + [...this.art.keys()].join();
    if (key === this.key) return;
    this.key = key;
    for (const child of this.train.removeChildren()) child.destroy({ children: true });
    this.wheels.length = this.glows.length = this.windows.length = this.cars.length = this.framed.length = 0;
    let x = 0;
    let coupled = false;
    cars.forEach((car, i) => {
      const art = this.art.has(car.kind === 'flat' ? 'flatcar' : car.asset!);
      const { node, length } = this.build(car);
      if (i) x += coupled && art ? BITE : -GAP;
      node.x = x - length;
      this.train.addChild(node);
      this.cars.push({ node, bob: trainData.bob[car.asset ?? ''] ?? trainData.bob.default ?? 0, x: node.x });
      x = node.x;
      coupled = art;
    });
    this.length = -x;
  }

  /** Car art arrives already sized to a common coupler height; stand it on the rail. */
  private carArt(key: string): { sprite: Sprite; length: number } | null {
    const art = this.art.get(key);
    const texture = art?.frames[0];
    if (!art || !texture) return null;
    const sprite = new Sprite(texture);
    sprite.anchor.set(0, 1);
    sprite.scale.set(ART_SCALE);
    sprite.position.set(0, RAIL);
    if (art.frames.length > 1) this.framed.push({ sprite, frames: art.frames });
    return { sprite, length: texture.width * ART_SCALE };
  }

  private sprite(key: string, width: number, height: number, x: number, y: number): Sprite | null {
    const texture = this.art.get(key)?.frames[0];
    if (!texture) return null;
    const sprite = new Sprite(texture);
    sprite.anchor.set(0.5, 1);
    sprite.scale.set(Math.min(width / texture.width, height / texture.height));
    sprite.position.set(x, y);
    return sprite;
  }

  private wheel(node: Container, x: number, radius: number): void {
    const wheel = new Graphics().circle(0, 0, radius).fill(PALETTE.ink).circle(0, 0, radius - 3).fill(PALETTE.walnut);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 4;
      wheel.moveTo(-Math.cos(a) * radius, -Math.sin(a) * radius).lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
    }
    wheel.stroke({ width: 2, color: PALETTE.gold, alpha: 0.7 }).circle(0, 0, 3).fill(PALETTE.gold);
    wheel.position.set(x, 2 - radius);
    node.addChild(wheel);
    this.wheels.push(wheel);
  }

  private lamp(node: Container, x: number, y: number, size: number): void {
    const sprite = new Sprite(this.amber);
    sprite.anchor.set(0.5);
    sprite.width = sprite.height = size;
    sprite.blendMode = 'add';
    sprite.position.set(x, y);
    node.addChild(sprite);
    this.glows.push({ sprite, seed: this.glows.length * 1.7 });
  }

  /** A spot given in coupler heights: along from the car's left end, up from the rail. */
  private spot([along, up]: number[]): { x: number; y: number } {
    return { x: along! * UNIT, y: RAIL - up! * UNIT };
  }

  /** Uses uploaded art where there is some, and a drawn silhouette where not. */
  private build(car: Car): { node: Container; length: number } {
    const node = new Container();
    const own = this.carArt(car.kind === 'flat' ? 'flatcar' : car.asset!);
    const length = own?.length ?? LENGTH[car.kind];
    const g = new Graphics();
    node.addChild(g);
    if (own) node.addChild(own.sprite);

    if (car.kind === 'loco') {
      if (own) {
        const { stack, headlamp, cab } = trainData.loco;
        const top = this.spot(stack);
        this.stack = { x: top.x - length, y: top.y };
        const front = this.spot(headlamp);
        const inside = this.spot(cab);
        this.lamp(node, front.x, front.y, 80);
        this.lamp(node, inside.x, inside.y, 44);
      } else {
        g.roundRect(48, -92, 112, 56, 24).fill(PALETTE.walnut).stroke({ width: 3, color: PALETTE.cream });
        for (const x of [70, 110, 146]) g.rect(x, -92, 6, 56).fill(PALETTE.gold);
        g.rect(0, -112, 56, 78).fill(PALETTE.vermilion).stroke({ width: 3, color: PALETTE.ink });
        g.rect(-4, -120, 66, 10).fill(PALETTE.ink).rect(10, -100, 32, 26).fill(PALETTE.gold);
        g.poly([124, -92, 118, -140, 150, -140, 144, -92]).fill(PALETTE.ink).stroke({ width: 2, color: PALETTE.cream });
        g.ellipse(92, -92, 15, 13).fill(PALETTE.gold).rect(0, -38, length - 24, 10).fill(PALETTE.ink);
        g.poly([length - 34, -38, length, 0, length - 34, 0]).fill(PALETTE.walnut).stroke({ width: 3, color: PALETTE.ink });
        g.circle(164, -66, 11).fill(PALETTE.cream).stroke({ width: 3, color: PALETTE.gold });
        this.wheel(node, 34, 24);
        this.wheel(node, 88, 24);
        this.wheel(node, 140, 15);
        this.stack = { x: -length + 134, y: -140 };
        this.lamp(node, 168, -66, 90);
      }
    } else if (car.kind === 'tender') {
      if (!own) {
        g.poly([2, -34, 6, -88, length - 2, -88, length - 2, -34]).fill(PALETTE.prussian).stroke({ width: 3, color: PALETTE.ink });
        g.poly([10, -88, 30, -104, 52, -96, 74, -106, 88, -88]).fill(PALETTE.ink).rect(10, -70, length - 20, 5).fill(PALETTE.gold);
        this.wheel(node, 24, 15);
        this.wheel(node, length - 24, 15);
      }
    } else if (car.kind === 'coach') {
      const lit = new Graphics();
      if (own) {
        const w = trainData.coachWindows;
        for (let i = 0; i < w.count; i++) {
          const at = this.spot([w.first + i * w.pitch, w.y]);
          lit.rect(at.x - (w.width * UNIT) / 2, at.y - (w.height * UNIT) / 2, w.width * UNIT, w.height * UNIT);
        }
      } else {
        g.roundRect(2, -114, length - 4, 80, 8).fill(PALETTE.vermilion).stroke({ width: 3, color: PALETTE.ink });
        g.roundRect(12, -126, length - 24, 14, 6).fill(PALETTE.walnut);
        for (let x = 18; x < length - 30; x += 30) {
          g.rect(x, -98, 18, 30).fill(PALETTE.gold).stroke({ width: 2, color: PALETTE.ink });
          lit.rect(x, -98, 18, 30);
        }
        for (const x of [24, 50, length - 50, length - 24]) this.wheel(node, x, 13);
      }
      lit.fill(PALETTE.amber);
      lit.blendMode = 'add';
      node.addChild(lit);
      this.windows.push(lit);
    } else if (car.kind === 'box') {
      if (!own) {
        g.rect(2, -110, length - 4, 80).fill(PALETTE.walnut).stroke({ width: 3, color: PALETTE.ink });
        g.moveTo(52, -110).lineTo(52, -30).moveTo(88, -110).lineTo(88, -30).moveTo(52, -110).lineTo(88, -30).stroke({ width: 3, color: PALETTE.ink });
        for (const x of [24, length - 24]) this.wheel(node, x, 15);
      }
    } else {
      const deck = own ? RAIL - trainData.flatDeck * UNIT : DECK - 8;
      if (!own) {
        g.rect(0, DECK - 8, length, 14).fill(PALETTE.walnut).stroke({ width: 3, color: PALETTE.ink });
        for (const x of [24, 52, length - 52, length - 24]) this.wheel(node, x, 13);
      }
      // Ground-standing art has a soft base, so it settles a few units into the deck.
      const load = car.asset ? this.sprite(car.asset, length - 40, car.asset === 'lamp_post' ? 92 : 118, length / 2, deck + 5) : null;
      if (load) node.addChild(load);
      else {
        // No art for this load: a roped and sheeted shape stands in.
        const mid = length / 2;
        const sheet = new Graphics();
        sheet.poly([mid - 60, deck, mid - 46, deck - 54, mid, deck - 74, mid + 46, deck - 54, mid + 60, deck]).fill(PALETTE.cream).stroke({ width: 3, color: PALETTE.ink });
        sheet.moveTo(mid - 42, deck).lineTo(mid, deck - 74).lineTo(mid + 42, deck).stroke({ width: 2, color: PALETTE.walnut });
        node.addChild(sheet);
      }
    }
    return { node, length };
  }

  /** @param rolling false while the train stands for a stopover or a pause. */
  tick(dt: number, journey: Journey, state: GameState, rolling: boolean, quality: Quality): void {
    this.couple(state);
    // Every trip starts on the engine.
    if (journey !== this.journey) {
      this.journey = journey;
      this.seconds = this.rolled = 0;
    }
    const pace = rolling ? state.speed : 0;
    this.seconds += dt;
    this.rolled += dt * pace;
    const t = this.seconds;

    for (const { node, speed } of this.hills) node.x = (this.rolled * speed) % PERIOD;
    this.poles.x = (this.rolled * 190) % 240;
    this.ties.x = (this.rolled * 300) % TIE;
    this.scrub.x = (this.rolled * 340) % PERIOD;
    for (const wheel of this.wheels) wheel.rotation = this.rolled * 9;

    // A long train is shown a stretch at a time, panning from engine to tail and back.
    const window = this.view.width / this.train.scale.x - 40;
    const spare = this.length - window;
    const pan = spare > 0 ? spare * (0.5 - 0.5 * Math.cos(Math.max(0, t - 4) * Math.min(0.5, 360 / spare))) : 0;
    const nose = spare > 0 ? window / 2 + pan : this.length / 2;
    this.train.pivot.set(-nose, 0);
    this.smoke.pivot.set(-nose, 0);

    // Each car dips as it crosses a rail joint. Downward only, so no wheel floats,
    // and tied to distance rolled, so it stops on Pause and quickens at 2x.
    for (const car of this.cars) {
      const joint = Math.max(0, Math.sin(this.rolled * 11 + car.x * 0.021));
      car.node.y = quality.level > 0 ? car.bob * joint * joint : 0;
    }
    for (const { sprite, frames } of this.framed) sprite.texture = frames[Math.floor(this.rolled * 6) % frames.length]!;

    // Dusk deepens into night along the line.
    this.night.alpha = Math.min(1, journey.progress * 1.25);
    this.stars.alpha = this.night.alpha;
    const late = this.night.alpha;
    const tint = (from: number, to: number) => Math.round(from + (to - from) * late);
    const light = (tint(0xfb, 0x8f) << 16) | (tint(0xf1, 0xa0) << 8) | tint(0xdc, 0xc0);
    this.land.tint = light;
    this.train.tint = light;

    const lively = quality.level > 0;
    this.stars.visible = lively;
    this.scrub.visible = lively;
    for (const glow of this.glows) {
      const flame = lively ? 0.08 * Math.sin(t * 9 + glow.seed) : 0;
      glow.sprite.alpha = 0.3 + 0.5 * late + flame;
    }
    for (const lit of this.windows) lit.alpha = 0.08 + 0.3 * late;
    this.smoke.density = quality.density * (pace ? 1 : 0.35);
    this.smoke.tick(dt * Math.max(pace, state.speed ? 0.4 : 0));
  }
}
