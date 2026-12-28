/** The 4-layer diorama: ground, world, atmosphere, grading. Reads the game, never rules it. */
import { Application, Container, Graphics, Sprite, Texture, TilingSprite } from 'pixi.js';
import { soundscape } from '../audio/soundscape';
import { assetManifest } from '../data';
import type { StructureType } from '../data/types';
import { covers, LOT, TILE_HEIGHT, toGrid, toWorld, typeOf } from '../engine/grid';
import type { GameStore } from '../engine/store';
import { conditionOf, skyOf } from '../engine/modifiers';
import { campaignOf, groundOf, paletteOf, seasonOf, stopOf, trophiesWon } from '../engine/tour';
import { trophyArt } from './trophyArt';
import type { GridPoint, Walker } from '../engine/types';
import type { SkeletalRig } from '../rigs/SkeletalRig';
import { loadImage, loadIndex, loadRig, type LoadedSprite } from './assetLoader';
import * as fallback from './fallbackArt';
import { RigInspector } from './RigInspector';
import { Parade } from './Parade';
import { TrainScene } from './TrainScene';
import { lightingAt, mixColor, withFire } from './lighting';
import { Emitter } from './particles';
import { Precipitation } from './precipitation';
import { perf, Quality } from './quality';
import { PALETTE, rgba } from './palette';
import { sway } from './sway';
import * as textures from './textures';

export interface SceneControls {
  /** 0 = day, 0.5 = dusk, 1 = night */
  time: number;
  grid: boolean;
  fire: boolean;
}

interface Building {
  type: string;
  holder: Container;
  sprite: Sprite;
  shadow: Sprite;
  glows: { sprite: Sprite; phase: number; size: number }[];
  /** World position of the footprint centre. */
  x: number;
  y: number;
  /** Drawn height in diorama units. */
  height: number;
}

interface Figure {
  node: Container;
  shadow: Sprite;
}

const costumeKey = (c: { hat: string; coat: string; mask: boolean }) => `${c.hat}:${c.coat}:${c.mask}`;

const HORIZON = textures.GROUND.y;
const GUEST_HEIGHT = 56;
/** Height of a crew member's 430px figure, in diorama units. */
const CREW_HEIGHT = 76;

export class DioramaScene {
  private readonly sky = new Container();
  private readonly ground = new Container();
  private readonly world = new Container();
  private readonly atmosphere = new Container();
  private readonly grading = new Container();
  private readonly groundCamera = new Container();
  private readonly worldCamera = new Container();
  private readonly airCamera = new Container();

  private readonly markers = new Graphics();
  private readonly shadows = new Container();
  private readonly actors = new Container();
  private readonly lights = new Container();
  private readonly isoGrid = new Graphics();
  private readonly skies: Sprite[];
  private readonly treeline = new Graphics();
  private readonly stars = new Graphics();
  private readonly beams: { sprite: Sprite; lean: number; phase: number; side: number }[] = [];
  private readonly fireGlow: Sprite;
  private readonly wash: Sprite;
  private readonly flatWash: Sprite;
  private readonly grain: TilingSprite;
  private readonly vignette: Sprite;
  private readonly motes: Emitter;
  private readonly smoke: Emitter;
  private readonly embers: Emitter;
  private readonly confetti: Emitter;
  private readonly searchlights: { sprite: Sprite; x: number; phase: number }[] = [];
  private paraded = 0;
  private star: (Figure & { id: string; rig: SkeletalRig }) | null = null;
  private starLoading = '';
  private readonly precipitation: Precipitation;
  private readonly quality = new Quality();
  private frame = 0;
  /** What lies under the lot, and which town it was chosen for. */
  private readonly soil = new Container();
  private soilKey = '';
  private hills = '';
  private readonly trophyRow = new Map<string, Container>();
  /** The costume the Ringmaster on the lot is wearing. */
  private wearing = '';

  private readonly amber = textures.glow(PALETTE.amber);
  private readonly shade = textures.glow(PALETTE.ink);
  private readonly art = new Map<string, LoadedSprite>();
  private readonly stand = new Map<string, fallback.FallbackArt>();
  private readonly buildings = new Map<number, Building>();
  private readonly guests = new Map<number, Figure>();
  private readonly crew = new Map<string, Figure & { rig: SkeletalRig }>();
  private readonly crowd = fallback.crowdArt();
  private readonly parade = new Parade(this.crowd);
  private readonly ghost = new Sprite();
  private readonly inspector = new RigInspector();
  private readonly train: TrainScene;
  /** Arrivals already unloaded, and when the latest began. */
  private unloaded = 0;
  private unloadStart = -100;
  private smokeSources: { x: number; y: number }[] = [];
  private fireAt = { x: 0, y: 100 };

  private ready = false;
  private seconds = 0;
  private shownTime: number;
  private fireLevel = 0;

  constructor(
    private readonly app: Application,
    private readonly game: GameStore,
    private controls: SceneControls,
  ) {
    this.shownTime = controls.time;

    // Layer 1: ground
    this.skies = [
      [[0, '#7FA6A4'], [1, PALETTE.cream]],
      [[0, PALETTE.prussian], [0.55, PALETTE.vermilion], [1, PALETTE.amber]],
      [[0, '#111C2C'], [1, '#2C4560']],
    ].map((stops) => new Sprite(textures.verticalGradient(stops as [number, string][])));
    this.sky.addChild(...this.skies);
    this.drawGrid();
    this.drawStars();
    this.groundCamera.addChild(this.stars, this.treeline, this.soil, this.isoGrid, this.markers);
    this.ground.addChild(this.sky, this.groundCamera);

    // Layer 2: world
    this.actors.sortableChildren = true;
    this.ghost.visible = false;
    this.worldCamera.addChild(this.shadows, this.actors, this.ghost, this.parade);
    this.world.addChild(this.worldCamera);

    // Layer 3: atmosphere
    const arc = textures.beam(PALETTE.arc);
    const dot = textures.glow(PALETTE.newsprint);
    for (const [i, side] of [-1, 1].entries()) {
      const sprite = new Sprite(arc);
      sprite.anchor.set(0.5, 0);
      sprite.scale.set(1.1, 1.3);
      sprite.blendMode = 'add';
      this.beams.push({ sprite, lean: -side * 0.3, phase: i * 2.4, side });
      this.airCamera.addChild(sprite);
    }
    // Grand outfits throw carbon-arc searchlights across the sky.
    for (const [i, x] of [-390, -150, 150, 390].entries()) {
      const sprite = new Sprite(arc);
      sprite.anchor.set(0.5, 0);
      sprite.scale.set(0.55, 1.6);
      sprite.blendMode = 'add';
      sprite.visible = false;
      sprite.position.set(x, 40);
      this.searchlights.push({ sprite, x, phase: i * 1.7 });
      this.airCamera.addChild(sprite);
    }
    this.fireGlow = this.glowSprite(textures.glow(PALETTE.vermilion), 720);
    this.airCamera.addChild(this.fireGlow, this.lights);
    this.motes = this.createMotes(dot);
    this.smoke = this.createSmoke(dot);
    this.embers = this.createEmbers(this.amber);
    this.precipitation = new Precipitation(dot);
    this.confetti = this.createConfetti(dot);
    this.airCamera.addChild(this.smoke, this.motes, this.embers, this.confetti, this.precipitation);
    this.atmosphere.addChild(this.airCamera);

    // Layer 4: grading
    this.wash = new Sprite(textures.verticalGradient([[0, rgba(PALETTE.cream, 1)], [0.6, rgba(PALETTE.cream, 0.25)], [1, rgba(PALETTE.cream, 0.8)]]));
    this.flatWash = new Sprite(textures.verticalGradient([[0, PALETTE.newsprint], [1, PALETTE.newsprint]]));
    this.flatWash.alpha = 0.04;
    this.grain = new TilingSprite({ texture: textures.grain(), width: 1, height: 1 });
    this.grain.alpha = 0.06;
    this.vignette = new Sprite(textures.vignette());
    this.grading.addChild(this.wash, this.flatWash, this.grain, this.vignette);

    app.stage.addChild(this.ground, this.world, this.atmosphere, this.grading);
    this.train = new TrainScene(this.art, this.amber, dot);
    app.stage.addChild(this.train);
    // Debug view, above the four diorama layers.
    app.stage.addChild(this.inspector);
    this.layout();
    app.renderer.on('resize', this.layout);
    app.ticker.add(this.tick);
    game.cellAt = this.cellAt;
  }

  setControls(controls: SceneControls): void {
    this.controls = controls;
  }

  destroy(): void {
    this.app.renderer.off('resize', this.layout);
    this.app.ticker.remove(this.tick);
    this.game.cellAt = () => null;
  }

  async loadAssets(): Promise<void> {
    const index = await loadIndex();
    await Promise.all(Object.keys(assetManifest.images).map(async (key) => {
      const loaded = await loadImage(index, key);
      if (loaded) this.art.set(key, loaded);
    }));

    // Ground tiles and their regional variants are whatever has been uploaded.
    await Promise.all(Object.keys(index.images).filter((key) => key.startsWith('ground_')).map(async (key) => {
      const loaded = await loadImage(index, key);
      if (loaded) this.art.set(key, loaded);
    }));

    const paper = this.art.get('paper_grain')?.frames[0];
    if (paper) {
      this.grain.texture = paper;
      this.grain.blendMode = 'multiply';
      this.grain.alpha = 0.08;
    }

    await Promise.all(assetManifest.rigs.map(async (role) => {
      const { identity } = this.game.state;
      if (role === 'ringmaster') this.wearing = costumeKey(identity);
      const rig = await loadRig(role, identity);
      if (!rig) return;
      rig.visible = false;
      this.actors.addChild(rig);
      this.crew.set(role, { node: rig, rig, shadow: this.shadow(28) });
    }));
    this.ready = true;
  }

  /** Swaps the Ringmaster's clothes after a rebrand. */
  private changeClothes(): void {
    const { identity } = this.game.state;
    const key = costumeKey(identity);
    if (key === this.wearing) return;
    this.wearing = key;
    void loadRig('ringmaster', identity).then((rig) => {
      const old = this.crew.get('ringmaster');
      // Gone, or changed again while loading.
      if (!rig || !old || this.wearing !== key || this.actors.destroyed) return;
      rig.visible = false;
      this.actors.addChild(rig);
      old.rig.destroy({ children: true });
      this.crew.set('ringmaster', { node: rig, rig, shadow: old.shadow });
    });
  }

  // ---------- input ----------
  private readonly cellAt = (clientX: number, clientY: number): GridPoint | null => {
    const bounds = this.app.canvas.getBoundingClientRect();
    const scale = this.worldCamera.scale.x;
    const { col, row } = toGrid(
      (clientX - bounds.left - this.worldCamera.x) / scale,
      (clientY - bounds.top - this.worldCamera.y) / scale,
    );
    const cell = { col: Math.floor(col), row: Math.floor(row) };
    return cell.col >= 0 && cell.row >= 0 && cell.col < LOT && cell.row < LOT ? cell : null;
  };

  // ---------- buildings ----------
  private standIn(type: StructureType): fallback.FallbackArt {
    let art = this.stand.get(type.id);
    if (!art) {
      const makers: Record<string, () => fallback.FallbackArt> = {
        tent: fallback.tentArt,
        wagon: fallback.wagonArt,
        booth: () => fallback.stallArt(PALETTE.gold, PALETTE.vermilion),
        sideshow: () => fallback.stallArt(PALETTE.teal, PALETTE.gold),
        concert: () => fallback.stallArt(PALETTE.prussian, PALETTE.gold),
        menagerie: () => fallback.stallArt(PALETTE.walnut, PALETTE.teal),
        banner: fallback.bannerArt,
        lamp: fallback.lampArt,
        stage: fallback.stageArt,
      };
      art = (makers[type.fallback] ?? fallback.bannerArt)();
      this.stand.set(type.id, art);
    }
    return art;
  }

  /** Points a sprite at a type's art; returns its drawn height. */
  private dress(sprite: Sprite, type: StructureType): number {
    const loaded = this.art.get(type.id);
    const stand = loaded ? null : this.standIn(type);
    const texture = loaded?.frames[0] ?? stand!.texture;
    sprite.texture = texture;
    if (stand) sprite.anchor.set(stand.anchorX, stand.anchorY);
    else sprite.anchor.set(loaded?.anchor?.[0] ?? 0.5, loaded?.anchor?.[1] ?? 1);
    // Stand-ins carry some padding, so they are drawn a little wider.
    sprite.scale.set((stand ? type.width * 1.08 : type.width) / texture.width);
    return texture.height * sprite.scale.y;
  }

  private place(col: number, row: number, size: number): { x: number; y: number; foot: number } {
    const { x, y } = toWorld(col + size / 2, row + size / 2);
    // Art rests near the front corner of its footprint.
    return { x, y, foot: (size * TILE_HEIGHT) / 2 * 0.8 };
  }

  private syncBuildings(): void {
    const seen = new Set<number>();
    let moved = false;
    for (const placed of this.game.state.structures) {
      seen.add(placed.id);
      const type = typeOf(placed.type);
      const { x, y, foot } = this.place(placed.col, placed.row, type.size);
      let building = this.buildings.get(placed.id);
      if (building && building.type === type.id && building.x === x && building.y === y) continue;
      if (building) this.removeBuilding(placed.id, building);
      moved = true;

      const holder = new Container();
      holder.position.set(x, y + foot);
      holder.zIndex = y;
      const sprite = new Sprite();
      const height = this.dress(sprite, type);
      holder.addChild(sprite);
      this.actors.addChild(holder);
      const shadow = this.shadow(type.width * 0.95);
      shadow.position.set(x, y + foot * 0.5);
      building = { type: type.id, holder, sprite, shadow, glows: [], x, y, height };

      const lamps: [number, number, number][] =
        type.kind === 'light' ? [[0, -height * 0.9, 190]]
        : type.kind === 'show' ? [[-type.width * 0.22, -height * 0.12, 170], [type.width * 0.22, -height * 0.12, 170]]
        : type.kind === 'ticket' || type.kind === 'concession' ? [[type.width * 0.12, -height * 0.45, 100]]
        : [];
      for (const [dx, dy, size] of lamps) {
        const glow = this.glowSprite(this.amber, size);
        glow.position.set(x + dx, y + foot + dy);
        this.lights.addChild(glow);
        building.glows.push({ sprite: glow, phase: dx * 0.07 + placed.id, size });
      }
      this.buildings.set(placed.id, building);
    }
    for (const [id, building] of this.buildings) {
      if (seen.has(id)) continue;
      this.removeBuilding(id, building);
      moved = true;
    }
    if (!moved) return;

    const all = [...this.buildings.values()];
    this.smokeSources = all.filter((b) => b.type === 'wagon' || b.type === 'rail_car').map((b) => ({ x: b.x, y: b.holder.y - b.height * 0.85 }));
    const tent = all.find((b) => b.type === 'big_top');
    this.fireAt = tent ? { x: tent.x, y: tent.holder.y - tent.height * 0.5 } : { x: 0, y: 100 };
    this.fireGlow.position.set(this.fireAt.x, this.fireAt.y);
    for (const beam of this.beams) beam.sprite.position.set(this.fireAt.x + beam.side * 270, this.fireAt.y + 40);
  }

  private removeBuilding(id: number, building: Building): void {
    building.holder.destroy({ children: true });
    building.shadow.destroy();
    for (const glow of building.glows) glow.sprite.destroy();
    this.buildings.delete(id);
  }

  /** Fresh off the train, the lot goes up piece by piece. */
  private unload(t: number): void {
    if (this.game.unloads !== this.unloaded) {
      this.unloaded = this.game.unloads;
      this.unloadStart = t;
    }
    let order = 0;
    for (const placed of this.game.state.structures) {
      const building = this.buildings.get(placed.id);
      if (!building) continue;
      const done = Math.min(1, Math.max(0, (t - this.unloadStart - order++ * 0.22) / 0.7));
      const rest = building.y + (typeOf(placed.type).size * TILE_HEIGHT) / 2 * 0.8;
      building.holder.y = rest - (1 - done) * (1 - done) * 70;
      building.holder.visible = done > 0;
      building.shadow.alpha = 0.55 * done;
      for (const glow of building.glows) glow.sprite.visible = done === 1;
    }
  }

  // ---------- people ----------
  private shadow(width: number): Sprite {
    const sprite = new Sprite(this.shade);
    sprite.anchor.set(0.5);
    sprite.width = width * 1.25;
    sprite.height = width * 0.36;
    sprite.alpha = 0.55;
    this.shadows.addChild(sprite);
    return sprite;
  }

  private stride(figure: Figure, walker: Walker): { x: number; y: number } {
    const { x, y } = toWorld(walker.x, walker.y);
    figure.node.position.set(x, y);
    figure.node.zIndex = y;
    figure.shadow.position.set(x, y);
    return { x, y };
  }

  private syncPeople(t: number): void {
    const state = this.game.state;
    const seen = new Set<number>();
    for (const guest of state.guests) {
      seen.add(guest.id);
      let figure = this.guests.get(guest.id);
      if (!figure) {
        const look = this.crowd[guest.look % this.crowd.length]!;
        const sprite = new Sprite(look.texture);
        sprite.anchor.set(look.anchorX, look.anchorY);
        this.actors.addChild(sprite);
        figure = { node: sprite, shadow: this.shadow(20) };
        this.guests.set(guest.id, figure);
      }
      const { y } = this.stride(figure, guest);
      const scale = GUEST_HEIGHT / (this.crowd[0]!.height);
      figure.node.scale.set(guest.facingLeft ? -scale : scale, scale);
      if (guest.path.length && state.speed) figure.node.y = y - Math.abs(Math.sin(t * 8 * state.speed + guest.id)) * 3;
    }
    for (const [id, figure] of this.guests) {
      if (seen.has(id)) continue;
      figure.node.destroy();
      figure.shadow.destroy();
      this.guests.delete(id);
    }

    for (const [role, figure] of this.crew) {
      const hired = state.crew.some((c) => c.role === role);
      figure.rig.visible = hired;
      figure.shadow.visible = hired;
    }
    for (const member of state.crew) {
      const figure = this.crew.get(member.role);
      if (!figure) continue;
      this.stride(figure, member);
      const scale = CREW_HEIGHT / (figure.rig.canvasSize * (430 / 512));
      figure.rig.face(member.facingLeft ? -1 : 1, scale);
      figure.rig.animation = member.anim;
      figure.rig.tick(state.elapsed);
    }
  }

  // ---------- ground markers ----------
  private diamond(col: number, row: number, size: number): number[] {
    return [[col, row], [col + size, row], [col + size, row + size], [col, row + size]]
      .flatMap(([c, r]) => { const p = toWorld(c!, r!); return [p.x, p.y]; });
  }

  private drawMarkers(t: number): void {
    const { game } = this;
    const state = game.state;
    const g = this.markers.clear();

    for (const scrap of state.litter) {
      const { x, y } = toWorld(scrap.col + 0.5, scrap.row + 0.5);
      g.poly([x - 6, y, x - 1, y - 4, x + 5, y - 1, x + 1, y + 3]).fill(PALETTE.cream).stroke({ width: 1, color: PALETTE.ink });
    }

    const selected = state.structures.find((s) => s.id === game.selectedId);
    if (selected) g.poly(this.diamond(selected.col, selected.row, typeOf(selected.type).size)).stroke({ width: 3, color: PALETTE.gold });

    const boss = state.crew.find((c) => c.role === game.selectedRole);
    if (boss) {
      const { col, row, radius } = boss.zone;
      g.poly(this.diamond(col - radius, row - radius, radius * 2 + 1)).fill({ color: PALETTE.gold, alpha: 0.14 }).stroke({ width: 2, color: PALETTE.gold });
      const at = toWorld(boss.x, boss.y);
      g.ellipse(at.x, at.y, 20, 8).stroke({ width: 3, color: PALETTE.cream });
    }

    if (state.ruckus) {
      const { x, y } = toWorld(state.ruckus.col + 0.5, state.ruckus.row + 0.5);
      const pulse = 1 + 0.2 * Math.sin(t * 9);
      g.ellipse(x, y, 34 * pulse, 16 * pulse).fill({ color: PALETTE.vermilion, alpha: 0.35 }).stroke({ width: 3, color: PALETTE.vermilion });
      const burst: number[] = [];
      for (let i = 0; i < 14; i++) {
        const r = (i % 2 ? 8 : 18) * pulse;
        burst.push(x + Math.cos((i / 14) * Math.PI * 2) * r, y - 70 + Math.sin((i / 14) * Math.PI * 2) * r);
      }
      g.poly(burst).fill(PALETTE.gold).stroke({ width: 2, color: PALETTE.ink });
    }

    // Placement preview: teal where it fits, vermilion where it does not.
    const origin = game.placementOrigin();
    this.ghost.visible = false;
    if (game.placement && origin) {
      const type = typeOf(game.placement.type);
      const valid = game.placementValid();
      for (let c = origin.col; c < origin.col + type.size; c++) {
        for (let r = origin.row; r < origin.row + type.size; r++) {
          const blocked = state.structures.some((s) => s.id !== game.placement?.movingId && covers(s, c, r));
          g.poly(this.diamond(c, r, 1)).fill({ color: valid && !blocked ? PALETTE.teal : PALETTE.vermilion, alpha: 0.6 }).stroke({ width: 1, color: PALETTE.cream });
        }
      }
      const { x, y, foot } = this.place(origin.col, origin.row, type.size);
      this.dress(this.ghost, type);
      this.ghost.position.set(x, y + foot);
      this.ghost.alpha = valid ? 0.75 : 0.4;
      this.ghost.visible = true;
    }
  }

  private glowSprite(texture: Texture, size: number): Sprite {
    const sprite = new Sprite(texture);
    sprite.anchor.set(0.5);
    sprite.width = sprite.height = size;
    sprite.blendMode = 'add';
    return sprite;
  }

  private createMotes(texture: Texture): Emitter {
    return new Emitter({
      texture,
      count: 90,
      blend: 'normal',
      tints: [0xd49a2a, 0xe6d5b8, 0xffb347],
      spawn: (p) => {
        p.life = 5 + Math.random() * 6;
        p.sprite.position.set(Math.random() * 900 - 450, Math.random() * 480 - 40);
        p.sprite.scale.set(0.008 + Math.random() * 0.014);
        p.vx = 6 + Math.random() * 12;
        p.vy = -3 + Math.random() * 6;
      },
      update: (p, t) => {
        p.sprite.y += Math.sin(p.age * 2 + p.seed * 9) * 0.12;
        p.sprite.alpha = Math.sin(t * Math.PI) * 0.8;
      },
    });
  }

  private createSmoke(texture: Texture): Emitter {
    return new Emitter({
      texture,
      count: 40,
      blend: 'normal',
      tints: [0x8d8274, 0x6f675e, 0xa89c89],
      spawn: (p) => {
        const source = this.smokeSources[Math.floor(p.seed * this.smokeSources.length)];
        p.life = 3 + Math.random() * 2.5;
        // Parked far off screen when nothing is smoking.
        p.sprite.position.set(source?.x ?? -9000, source?.y ?? -9000);
        p.vx = 6 + Math.random() * 12;
        p.vy = -22 - Math.random() * 16;
      },
      update: (p, t) => {
        p.sprite.scale.set(0.05 + t * 0.22);
        p.sprite.alpha = Math.sin(t * Math.PI) * 0.26;
      },
    });
  }

  private createEmbers(texture: Texture): Emitter {
    return new Emitter({
      texture,
      count: 150,
      blend: 'add',
      tints: [0xffb347, 0xd49a2a, 0xd8572f],
      spawn: (p) => {
        p.life = 1.2 + Math.random() * 2.2;
        p.sprite.position.set(this.fireAt.x + (Math.random() - 0.5) * 340, this.fireAt.y + 40 - Math.random() * 140);
        p.sprite.scale.set(0.02 + Math.random() * 0.045);
        p.vx = (Math.random() - 0.35) * 46;
        p.vy = -55 - Math.random() * 110;
      },
      update: (p, t, strength) => {
        p.sprite.x += Math.sin(p.age * 5 + p.seed * 20) * 0.6;
        p.sprite.alpha = (1 - t) * strength;
      },
    });
  }

  private createConfetti(texture: Texture): Emitter {
    return new Emitter({
      texture,
      count: 80,
      blend: 'normal',
      tints: [0xd49a2a, 0x9e2b25, 0x1f5c66, 0xe6d5b8],
      spawn: (p) => {
        p.life = 2 + Math.random() * 2;
        p.sprite.position.set(this.fireAt.x + (Math.random() - 0.5) * 420, this.fireAt.y - 140 - Math.random() * 80);
        p.sprite.scale.set(0.02 + Math.random() * 0.02);
        p.vx = -20 + Math.random() * 40;
        p.vy = 30 + Math.random() * 45;
      },
      update: (p, t, strength) => {
        p.sprite.x += Math.sin(p.age * 4 + p.seed * 12) * 0.8;
        p.sprite.alpha = (1 - t) * strength;
      },
    });
  }

  /** The booked headliner's rig is only loaded once someone is booked. */
  private syncStar(): void {
    const state = this.game.state;
    const member = state.star;
    const id = member?.role ?? '';
    if (this.star && this.star.id !== id) {
      this.star.rig.destroy({ children: true });
      this.star.shadow.destroy();
      this.star = null;
    }
    if (!member) {
      this.starLoading = '';
      return;
    }
    if (!this.star) {
      if (this.starLoading === id) return;
      this.starLoading = id;
      void loadRig(id).then((rig) => {
        if (!rig || this.star || this.actors.destroyed || this.game.state.headliner !== id) return;
        this.actors.addChild(rig);
        this.star = { id, node: rig, rig, shadow: this.shadow(28) };
        this.starLoading = '';
      });
      return;
    }
    this.stride(this.star, member);
    const scale = CREW_HEIGHT / (this.star.rig.canvasSize * (430 / 512));
    this.star.rig.face(member.facingLeft ? -1 : 1, scale);
    this.star.rig.animation = member.anim;
    this.star.rig.tick(state.elapsed);
  }

  private drawGrid(): void {
    for (let i = 0; i <= LOT; i++) {
      for (const [a, b] of [[toWorld(i, 0), toWorld(i, LOT)], [toWorld(0, i), toWorld(LOT, i)]] as const) {
        this.isoGrid.moveTo(a.x, a.y).lineTo(b.x, b.y);
      }
    }
    this.isoGrid.stroke({ width: 1.5, color: PALETTE.cream, alpha: 0.5 });
  }

  private drawStars(): void {
    const random = textures.seeded(1919);
    for (let i = 0; i < 160; i++) {
      this.stars.circle(random() * 1600 - 800, HORIZON - 60 - random() * 620, 0.7 + random() * 1.1).fill(PALETTE.arc);
    }
  }

  private drawHills(colour: string): void {
    if (colour === this.hills) return;
    this.hills = colour;
    const random = textures.seeded(1919);
    this.treeline.clear().moveTo(textures.GROUND.x, HORIZON + 2).lineTo(textures.GROUND.x, HORIZON - 20);
    for (let x = textures.GROUND.x; x < -textures.GROUND.x; x += 36) {
      this.treeline.quadraticCurveTo(x + 18, HORIZON - 30 - random() * 42, x + 36, HORIZON - 14 - random() * 18);
    }
    this.treeline.lineTo(-textures.GROUND.x, HORIZON + 2).closePath().fill(colour).stroke({ width: 2, color: PALETTE.prussian });
  }

  /**
   * Lays the ground for this town and sky: a tile for the stop, then the country,
   * then the general one, and a painted stand-in where none is uploaded.
   */
  private laySoil(): void {
    const state = this.game.state;
    const kind = groundOf(state, skyOf(state));
    const autumn = state.mode === 'winter_quarters' && seasonOf(state) === 'Autumn';
    const accent = Number.parseInt(paletteOf(state).accent.slice(1), 16);
    this.drawHills(paletteOf(state).secondary);
    const find = (of: string) => [`ground_${of}_tile_${stopOf(state).id}`, `ground_${of}_tile_${campaignOf(state).id}`, `ground_${of}_tile`].find((k) => this.art.has(k));
    // Mud can borrow the dirt tile, darkened and puddled.
    const own = find(kind);
    const borrowed = !own && kind === 'mud' ? find('dirt') : undefined;
    const tileKey = own ?? borrowed;
    const key = `${kind}:${tileKey}:${accent}:${autumn}`;
    if (key === this.soilKey) return;
    this.soilKey = key;
    for (const child of this.soil.removeChildren()) child.destroy({ texture: child.label === 'painted', textureSource: child.label === 'painted' });

    const lay = (texture: Texture, painted = true) => {
      const sprite = new Sprite(texture);
      sprite.position.set(textures.GROUND.x, textures.GROUND.y);
      if (painted) sprite.label = 'painted';
      this.soil.addChild(sprite);
    };
    const tile = tileKey ? this.art.get(tileKey)?.frames[0] : undefined;
    if (tile) {
      const spread = new TilingSprite({ texture: tile, width: textures.GROUND.width, height: textures.GROUND.height });
      spread.position.set(textures.GROUND.x, textures.GROUND.y);
      spread.tileScale.set(0.7);
      if (borrowed) spread.tint = 0xa88a6c;
      this.soil.addChild(spread);
      if (kind === 'dirt' || kind === 'mud') lay(textures.dirtGround(false));
    } else if (kind === 'snow') lay(textures.snowGround());
    else if (kind === 'cobble') lay(textures.cobbleGround());
    else {
      lay(textures.dirtGround());
      if (kind === 'mud') (this.soil.children[0] as Sprite).tint = 0xa88a6c;
    }
    if (kind === 'mud') lay(textures.puddles());
    // A breath of the country's colour, light enough to keep people readable.
    this.soil.tint = mixColor(0xffffff, autumn ? 0xd8893a : accent, autumn ? 0.3 : kind === 'snow' ? 0 : 0.1);
  }

  /** Trophies stand along the back of the lot, only at Winter Quarters. */
  private syncTrophies(): void {
    const state = this.game.state;
    const won = state.mode === 'winter_quarters' ? trophiesWon(state).map((t) => t.id) : [];
    for (const [id, node] of this.trophyRow) node.visible = won.includes(id);
    for (const id of won) {
      if (this.trophyRow.has(id)) continue;
      const node = trophyArt(id);
      this.trophyRow.set(id, node);
      this.actors.addChild(node);
    }
  }

  private readonly layout = (): void => {
    const { width, height } = this.app.screen;
    const portrait = height > width;
    // Keep the whole lot between the title and the bottom bar.
    const top = portrait ? 90 : 6;
    const room = height - top - 62;
    // Portrait trims the empty side corners of the diamond to draw everything larger.
    const scale = Math.min(width / (portrait ? 690 : 900), room / 540);
    const originY = top + (room - 540 * scale) / 2 + 100 * scale;
    for (const camera of [this.groundCamera, this.worldCamera, this.airCamera]) {
      camera.scale.set(scale);
      camera.position.set(width / 2, originY);
    }
    for (const sky of this.skies) {
      sky.width = width;
      sky.height = Math.max(originY + HORIZON * scale + 2, 1);
    }
    for (const sprite of [this.wash, this.flatWash, this.vignette]) {
      sprite.width = width;
      sprite.height = height;
    }
    this.grain.width = width;
    this.grain.height = height;
    this.train.layout(width, height);
  };

  private readonly tick = (): void => {
    const dt = Math.min(this.app.ticker.deltaMS / 1000, 0.05);
    this.seconds += dt;
    const t = this.seconds;
    if (!this.ready) return;

    this.quality.sample(this.app.ticker.deltaMS);
    const frameMs = this.app.ticker.elapsedMS;
    perf.frames += 1;
    perf.total += frameMs;
    perf.worst = Math.max(perf.worst, frameMs);
    perf.level = this.quality.level;
    perf.resolution = this.app.renderer.resolution;
    this.frame++;
    this.game.advance(dt);

    const journey = this.game.transit;
    const onTheLine = journey?.phase === 'rolling';
    for (const layer of [this.ground, this.world, this.atmosphere, this.grading]) layer.visible = !onTheLine;
    this.train.visible = onTheLine;
    if (journey && onTheLine) {
      this.train.tick(dt, journey, this.game.state, !journey.halted, this.quality);
      soundscape(this.game, t, false, false);
      return;
    }
    this.inspector.update(this.game.inspect, dt, this.app.screen.width, this.app.screen.height, this.game.state.identity);
    this.changeClothes();
    this.syncBuildings();
    this.syncPeople(t);
    this.syncStar();
    if (this.game.parades !== this.paraded) {
      this.paraded = this.game.parades;
      this.parade.start(this.game.state.tier);
    }
    this.parade.tick(dt * this.game.state.speed);
    this.drawMarkers(t);
    this.laySoil();
    this.syncTrophies();
    this.unload(t);

    const state = this.game.state;
    const burning = this.controls.fire || this.game.story === 'fire';
    this.shownTime += (this.controls.time - this.shownTime) * Math.min(1, dt * 6);
    this.fireLevel = Math.min(1, Math.max(0, this.fireLevel + (burning ? dt / 0.9 : -dt / 1.6)));
    const fire = this.fireLevel;
    const flicker = 0.5 + 0.3 * Math.sin(t * 13) + 0.2 * Math.sin(t * 29 + 2);
    const light = withFire(lightingAt(this.shownTime), fire, flicker);

    // Snow throws back a colder light than earth, at any hour.
    this.groundCamera.tint = this.soilKey.startsWith('snow') ? mixColor(light.tint, 0xc8d8f0, 0.6) : light.tint;
    this.worldCamera.tint = light.tint;
    this.sky.tint = fire > 0 ? light.tint : 0xfbf1dc;
    const [day, dusk, night] = light.sky;
    const [daySky, duskSky, nightSky] = this.skies;
    daySky!.alpha = 1;
    duskSky!.alpha = dusk + night;
    nightSky!.alpha = night / Math.max(day + dusk + night, 0.001);
    this.stars.alpha = night * (1 - fire);
    this.isoGrid.visible = this.controls.grid || this.game.placement !== null || this.game.settingPatrol;

    // On a struggling phone the lamps flicker every other or every third frame.
    const flickerNow = this.frame % (3 - this.quality.level) === 0;
    for (const building of this.buildings.values()) {
      // Tier 1-4 flames flicker; carbon-arc tiers burn steady.
      const jitter = state.tier < 5 ? 1 : 0.25;
      for (const glow of flickerNow ? building.glows : []) {
        const flame = 0.86 + jitter * (0.09 * Math.sin(t * 11 + glow.phase) + 0.05 * Math.sin(t * 27 + glow.phase * 2));
        glow.sprite.alpha = light.lamps * flame * 0.75;
        glow.sprite.width = glow.sprite.height = glow.size * (0.94 + flame * 0.08);
      }
      const loaded = this.art.get(building.type);
      if (loaded && loaded.frames.length > 1) {
        building.sprite.texture = loaded.frames[Math.floor(t * loaded.fps) % loaded.frames.length]!;
      }
      if (building.type === 'big_top') building.holder.skew.x = sway(t, 0.004);
      else if (building.type === 'midway_banner') building.holder.skew.x = sway(t, 0.03, building.x);
      building.holder.alpha = this.buildings.get(this.game.placement?.movingId ?? -1) === building ? 0.35 : 1;
    }
    for (const beam of this.beams) {
      beam.sprite.rotation = Math.PI + beam.lean + sway(t * 0.3, 0.45, beam.phase);
      // Carbon-arc beams are full strength from Tier 5.
      beam.sprite.alpha = light.beams * (state.tier >= 5 ? 0.65 : 0.3);
    }
    this.fireGlow.alpha = fire * (0.45 + 0.3 * flicker);
    this.wash.tint = light.wash;
    this.wash.alpha = light.washAlpha;

    this.embers.strength = fire;
    // Tier 7 and 8: sweeping beams, and paper bits over a thunderous house.
    const grand = state.tier >= 7 && this.quality.level > 0;
    const lively = this.parade.marching || state.show.phase === 'performing';
    for (const light_ of this.searchlights) {
      light_.sprite.visible = grand;
      light_.sprite.rotation = Math.PI + sway(t * (lively ? 0.75 : 0.4), 1.3, light_.phase);
      light_.sprite.alpha = (0.12 + light.beams * 0.45) * (lively ? 1 : 0.65) * (1 - fire);
    }
    this.confetti.strength = state.tier >= 7 && state.show.phase === 'doors' && state.show.timer > 26 && state.show.lastApplause === 'thunderous' ? 1 : 0;
    this.confetti.density = this.quality.density;
    this.confetti.tick(dt);
    soundscape(this.game, t, this.parade.marching, ['rain', 'snow', 'sand', 'mud'].includes(skyOf(state)));
    this.precipitation.set(fire > 0.05 ? null : conditionOf(state).sky);
    for (const emitter of [this.motes, this.smoke, this.embers, this.precipitation]) emitter.density = this.quality.density;
    this.grain.visible = this.quality.level > 0;
    for (const beam of this.beams) beam.sprite.visible = this.quality.level > 0;
    this.precipitation.tick(dt);
    this.motes.tick(dt);
    this.smoke.tick(dt);
    this.embers.tick(dt);
  };
}
