/** The 4-layer Golden Diorama: ground, world, atmosphere, grading. */
import { Application, Container, Graphics, Sprite, Texture, TilingSprite } from 'pixi.js';
import { assetManifest } from '../data';
import type { SpriteSlot } from '../data/types';
import type { SkeletalRig } from '../rigs/SkeletalRig';
import { loadIndex, loadRig, loadSprite, type LoadedSprite } from './assetLoader';
import { eaveY, tentArt, wagonArt, TENT_HALF, TENT_PEAK_Y } from './fallbackArt';
import { lightingAt, withFire } from './lighting';
import { Emitter } from './particles';
import { PALETTE, rgba } from './palette';
import { sway } from './sway';
import * as textures from './textures';

export interface SceneControls {
  /** 0 = day, 0.5 = dusk, 1 = night */
  time: number;
  grid: boolean;
  fire: boolean;
}

type Animator = (seconds: number) => void;

/** Horizon line, in diorama units. */
const HORIZON = textures.GROUND.y;

export class DioramaScene {
  private readonly sky = new Container();
  private readonly ground = new Container();
  private readonly world = new Container();
  private readonly atmosphere = new Container();
  private readonly grading = new Container();

  // Containers that share the camera transform.
  private readonly groundCamera = new Container();
  private readonly worldCamera = new Container();
  private readonly airCamera = new Container();

  private readonly shadows = new Container();
  private readonly actors = new Container();
  private readonly isoGrid = new Graphics();
  private readonly skies: Sprite[];
  private readonly treeline = new Graphics();
  private readonly stars = new Graphics();
  private readonly lampGlows: { sprite: Sprite; phase: number; size: number }[] = [];
  private readonly beams: { sprite: Sprite; lean: number; phase: number }[] = [];
  private readonly fireGlow: Sprite;
  private readonly wash: Sprite;
  private readonly flatWash: Sprite;
  private readonly grain: TilingSprite;
  private readonly vignette: Sprite;
  private readonly motes: Emitter;
  private readonly smoke: Emitter;
  private readonly embers: Emitter;
  private readonly animators: Animator[] = [];

  private seconds = 0;
  private shownTime: number;
  private fireLevel = 0;

  constructor(
    private readonly app: Application,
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
    const dirt = new Sprite(textures.dirtGround());
    dirt.position.set(textures.GROUND.x, textures.GROUND.y);
    this.drawGrid();
    this.drawBackdrop();
    this.groundCamera.addChild(this.stars, this.treeline, dirt, this.isoGrid);
    this.ground.addChild(this.sky, this.groundCamera);

    // Layer 2: world
    this.actors.sortableChildren = true;
    this.worldCamera.addChild(this.shadows, this.actors);
    this.world.addChild(this.worldCamera);

    // Layer 3: atmosphere
    const amber = textures.glow(PALETTE.amber);
    const arc = textures.beam(PALETTE.arc);
    const dot = textures.glow(PALETTE.newsprint);
    for (const [i, x] of [-330, 330].entries()) {
      const sprite = new Sprite(arc);
      sprite.anchor.set(0.5, 0);
      sprite.position.set(x, -40);
      sprite.scale.set(1.1, 1.3);
      sprite.blendMode = 'add';
      this.beams.push({ sprite, lean: x < 0 ? 0.3 : -0.3, phase: i * 2.4 });
      this.airCamera.addChild(sprite);
    }
    this.fireGlow = this.addGlow(textures.glow(PALETTE.vermilion), 0, -170, 720);
    for (const [x, y, size] of [[-118, 0, 190], [118, 6, 190], [318, 52, 120], [-235, 105, 230]] as const) {
      this.lampGlows.push({ sprite: this.addGlow(amber, x, y, size), phase: x * 0.07, size });
    }
    this.motes = this.createMotes(dot);
    this.smoke = this.createSmoke(dot);
    this.embers = this.createEmbers(amber);
    this.airCamera.addChild(this.smoke, this.motes, this.embers);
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
    this.layout();
    app.renderer.on('resize', this.layout);
    app.ticker.add(this.tick);
  }

  setControls(controls: SceneControls): void {
    this.controls = controls;
  }

  destroy(): void {
    this.app.renderer.off('resize', this.layout);
    this.app.ticker.remove(this.tick);
  }

  /** Fills each slot with uploaded art, or fallback art where the manifest allows it. */
  async loadAssets(): Promise<void> {
    const index = await loadIndex();
    const { textures: paths, slots, rigs } = assetManifest;

    const [dirt, paper] = await Promise.all([loadSprite(index, paths.ground), loadSprite(index, paths.paperGrain)]);
    if (dirt?.frames[0]) {
      const tiled = new TilingSprite({ texture: dirt.frames[0], width: textures.GROUND.width, height: textures.GROUND.height });
      tiled.position.set(textures.GROUND.x, textures.GROUND.y);
      this.groundCamera.addChildAt(tiled, this.groundCamera.getChildIndex(this.isoGrid));
    }
    if (paper?.frames[0]) this.grain.texture = paper.frames[0];

    await Promise.all([
      ...slots.map((slot) => this.fillSlot(index, slot)),
      ...rigs.map(async (slot) => {
        const rig = await loadRig(index, slot.id);
        if (rig) this.placeRig(rig, slot.x, slot.y, slot.height, slot.animation);
      }),
    ]);
    this.addLampPosts(await loadSprite(index, 'sprites/lamp_post.png'));
  }

  private placeRig(rig: SkeletalRig, x: number, y: number, height: number, animation: string): void {
    rig.animation = animation;
    rig.position.set(x, y);
    rig.scale.set(height / rig.canvasSize);
    rig.zIndex = y;
    this.addShadow(x, y, height * 0.45);
    this.actors.addChild(rig);
    this.animators.push((seconds) => rig.tick(seconds));
  }

  private async fillSlot(index: Set<string>, slot: SpriteSlot): Promise<void> {
    const loaded = await loadSprite(index, slot.path);
    const fallback = loaded ? null : slot.fallback === 'tent' ? tentArt() : slot.fallback === 'wagon' ? wagonArt() : null;
    const first = loaded?.frames[0] ?? fallback?.texture;
    if (!first) return;

    const holder = new Container();
    holder.position.set(slot.x, slot.y);
    holder.zIndex = slot.y;
    const sprite = new Sprite(first);
    if (fallback) {
      sprite.anchor.set(fallback.anchorX, fallback.anchorY);
      sprite.scale.set(slot.height / fallback.height);
    } else {
      const anchor = loaded?.anchor ?? slot.anchor;
      sprite.anchor.set(anchor[0] ?? 0.5, anchor[1] ?? 1);
      sprite.scale.set(slot.height / first.height);
    }
    holder.addChild(sprite);
    this.addShadow(slot.x, slot.y, slot.shadow);
    this.actors.addChild(holder);

    this.animators.push((seconds) => {
      if (slot.sway) holder.skew.x = sway(seconds, slot.sway, slot.x);
      if (loaded && loaded.frames.length > 1) {
        const frame = loaded.frames[Math.floor(seconds * loaded.fps) % loaded.frames.length];
        if (frame) sprite.texture = frame;
      }
    });
    if (fallback && slot.fallback === 'tent') this.addTentRigging(holder, slot.height / 330);
  }

  /** Pennants and bunting that ride the fallback tent. */
  private addTentRigging(holder: Container, scale: number): void {
    const cloth = new Graphics();
    cloth.scale.set(scale);
    holder.addChild(cloth);
    const colors = [PALETTE.vermilion, PALETTE.gold, PALETTE.teal, PALETTE.cream];
    this.animators.push((seconds) => {
      cloth.clear();
      // Peak pennant, drawn as a rippling strip.
      const top: number[] = [];
      const bottom: number[] = [];
      for (let i = 0; i <= 8; i++) {
        const x = i * 9;
        const wave = sway(seconds * 3, i * 0.9, -i * 0.7);
        top.push(x, TENT_PEAK_Y - 34 + wave);
        bottom.unshift(x, TENT_PEAK_Y - 12 - i * 2 + wave);
      }
      cloth.poly([...top, ...bottom]).fill(PALETTE.gold).stroke({ width: 2, color: PALETTE.ink });
      // Bunting strung from the peak to each eave.
      for (const side of [-1, 1]) {
        const point = (t: number): [number, number] => [
          side * t * (TENT_HALF + 40),
          TENT_PEAK_Y - 30 + t * (eaveY(TENT_HALF) - TENT_PEAK_Y + 30) + Math.sin(t * Math.PI) * -16 + sway(seconds, 3, t * 5) * Math.sin(t * Math.PI),
        ];
        cloth.moveTo(...point(0));
        for (let i = 1; i <= 12; i++) cloth.lineTo(...point(i / 12));
        cloth.stroke({ width: 1.2, color: PALETTE.ink });
        for (let i = 1; i < 11; i++) {
          const [x, y] = point(i / 11);
          const flutter = sway(seconds * 2.2, 4, i * side);
          cloth.poly([x - 6, y, x + 6, y, x + flutter, y + 15]).fill(colors[i % colors.length] ?? PALETTE.cream).stroke({ width: 1, color: PALETTE.ink });
        }
      }
    });
  }

  private addLampPosts(art: LoadedSprite | null): void {
    for (const [x, y] of [[-118, 52], [118, 58], [-235, 165]] as const) {
      const texture = art?.frames[0];
      const post = texture ? new Sprite(texture) : new Graphics()
        .moveTo(0, 0).lineTo(0, -52).stroke({ width: 5, color: PALETTE.walnut })
        .poly([-9, -52, 9, -52, 6, -61, -6, -61]).fill(PALETTE.ink)
        .ellipse(0, -68, 5, 8).fill(PALETTE.amber).stroke({ width: 1.5, color: PALETTE.ink });
      if (texture && post instanceof Sprite) {
        post.anchor.set(0.5, 1);
        post.scale.set(76 / texture.height);
      }
      post.position.set(x, y);
      post.zIndex = y;
      this.addShadow(x, y, 24);
      this.actors.addChild(post);
    }
  }

  private addShadow(x: number, y: number, width: number): void {
    const shadow = new Graphics();
    for (const [scale, alpha] of [[1.15, 0.12], [0.95, 0.16], [0.75, 0.2]] as const) {
      shadow.ellipse(0, 0, width * scale, width * scale * 0.16).fill({ color: PALETTE.ink, alpha });
    }
    shadow.position.set(x, y);
    this.shadows.addChild(shadow);
  }

  private addGlow(texture: Texture, x: number, y: number, size: number): Sprite {
    const sprite = new Sprite(texture);
    sprite.anchor.set(0.5);
    sprite.position.set(x, y);
    sprite.width = size;
    sprite.height = size;
    sprite.blendMode = 'add';
    this.airCamera.addChild(sprite);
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
        p.sprite.position.set(Math.random() * 900 - 450, Math.random() * 380 - 140);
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
    // Wagon stovepipe and the two entrance torches.
    const sources = [[314, -30], [314, -30], [-118, -18], [118, -12]] as const;
    return new Emitter({
      texture,
      count: 56,
      blend: 'normal',
      tints: [0x8d8274, 0x6f675e, 0xa89c89],
      spawn: (p) => {
        const [x, y] = sources[Math.floor(p.seed * sources.length)] ?? sources[0];
        p.life = 3 + Math.random() * 2.5;
        p.sprite.position.set(x, y);
        p.vx = 6 + Math.random() * 12;
        p.vy = -22 - Math.random() * 16;
      },
      update: (p, t) => {
        p.sprite.scale.set(0.05 + t * 0.26);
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
        p.sprite.position.set((Math.random() - 0.5) * 360, -90 - Math.random() * 150);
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

  private drawGrid(): void {
    // 2:1 isometric lines.
    const { x, width, height } = textures.GROUND;
    for (let offset = -height; offset < width / 2 + height; offset += 60) {
      for (const direction of [1, -1]) {
        const startX = direction === 1 ? x + offset * 2 : x + width - offset * 2;
        const x0 = Math.min(Math.max(startX, x), x + width);
        const y0 = HORIZON + Math.abs(x0 - startX) / 2;
        const x1 = Math.min(Math.max(startX + direction * height * 2, x), x + width);
        const y1 = HORIZON + Math.abs(x1 - startX) / 2;
        if (y1 > y0) this.isoGrid.moveTo(x0, y0).lineTo(x1, y1);
      }
    }
    this.isoGrid.stroke({ width: 1.2, color: PALETTE.cream, alpha: 0.45 });
  }

  private drawBackdrop(): void {
    const random = textures.seeded(1919);
    this.treeline.moveTo(textures.GROUND.x, HORIZON + 2).lineTo(textures.GROUND.x, HORIZON - 20);
    for (let x = textures.GROUND.x; x < -textures.GROUND.x; x += 36) {
      this.treeline.quadraticCurveTo(x + 18, HORIZON - 30 - random() * 42, x + 36, HORIZON - 14 - random() * 18);
    }
    this.treeline.lineTo(-textures.GROUND.x, HORIZON + 2).closePath().fill(PALETTE.teal).stroke({ width: 2, color: PALETTE.prussian });
    for (let i = 0; i < 160; i++) {
      this.stars.circle(random() * 1600 - 800, HORIZON - 60 - random() * 620, 0.7 + random() * 1.1).fill(PALETTE.arc);
    }
  }

  private readonly layout = (): void => {
    const { width, height } = this.app.screen;
    const scale = Math.min(width / 770, height / 540);
    // Sideways phones: nudge the lot left so the corner controls do not cover the wagon.
    const originX = width / 2 - (width > height && height < 500 ? 55 : 0);
    const originY = height * 0.5 + 75 * scale;
    for (const camera of [this.groundCamera, this.worldCamera, this.airCamera]) {
      camera.scale.set(scale);
      camera.position.set(originX, originY);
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
  };

  private readonly tick = (): void => {
    const dt = Math.min(this.app.ticker.deltaMS / 1000, 0.05);
    this.seconds += dt;
    const t = this.seconds;

    this.shownTime += (this.controls.time - this.shownTime) * Math.min(1, dt * 6);
    const step = dt / (this.controls.fire ? 0.9 : 1.6);
    this.fireLevel = Math.min(1, Math.max(0, this.fireLevel + (this.controls.fire ? step : -step)));
    const fire = this.fireLevel;
    const flicker = 0.5 + 0.3 * Math.sin(t * 13) + 0.2 * Math.sin(t * 29 + 2);
    const light = withFire(lightingAt(this.shownTime), fire, flicker);

    this.groundCamera.tint = light.tint;
    this.worldCamera.tint = light.tint;
    this.sky.tint = fire > 0 ? light.tint : 0xfbf1dc;
    const [day, dusk, night] = light.sky;
    const [daySky, duskSky, nightSky] = this.skies;
    if (daySky && duskSky && nightSky) {
      daySky.alpha = 1;
      duskSky.alpha = dusk + night;
      nightSky.alpha = night / Math.max(day + dusk + night, 0.001);
    }
    this.stars.alpha = night * (1 - fire);
    this.isoGrid.visible = this.controls.grid;

    for (const lamp of this.lampGlows) {
      const flame = 0.86 + 0.09 * Math.sin(t * 11 + lamp.phase) + 0.05 * Math.sin(t * 27 + lamp.phase * 2);
      lamp.sprite.alpha = light.lamps * flame * 0.75;
      lamp.sprite.width = lamp.sprite.height = lamp.size * (0.94 + flame * 0.08);
    }
    for (const beam of this.beams) {
      beam.sprite.rotation = Math.PI + beam.lean + sway(t * 0.3, 0.45, beam.phase);
      beam.sprite.alpha = light.beams * 0.6;
    }
    this.fireGlow.alpha = fire * (0.45 + 0.3 * flicker);

    this.wash.alpha = light.washAlpha;
    this.wash.tint = light.wash;

    this.embers.strength = fire;
    this.motes.tick(dt);
    this.smoke.tick(dt);
    this.embers.tick(dt);
    for (const animate of this.animators) animate(t);
  };
}
