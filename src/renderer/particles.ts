import { Container, Sprite, type Texture } from 'pixi.js';

export interface Particle {
  sprite: Sprite;
  age: number;
  life: number;
  vx: number;
  vy: number;
  seed: number;
}

export interface EmitterConfig {
  texture: Texture;
  count: number;
  blend: 'normal' | 'add';
  tints: number[];
  /** Called each time a particle is (re)born. */
  spawn: (particle: Particle) => void;
  /** Called every frame; `t` is the particle's age from 0 to 1. */
  update: (particle: Particle, t: number, strength: number) => void;
}

/** Fixed-size pool: nothing is allocated while the game runs. */
export class Emitter extends Container {
  private readonly pool: Particle[] = [];
  strength = 1;
  /** Share of the pool in use; the rest rests, so slow phones draw less. */
  density = 1;

  constructor(private readonly config: EmitterConfig) {
    super();
    for (let i = 0; i < config.count; i++) {
      const sprite = new Sprite(config.texture);
      sprite.anchor.set(0.5);
      sprite.blendMode = config.blend;
      sprite.tint = config.tints[i % config.tints.length] ?? 0xf0e4cc;
      this.addChild(sprite);
      const particle: Particle = { sprite, age: 0, life: 1, vx: 0, vy: 0, seed: Math.random() };
      this.pool.push(particle);
    }
    // Subclasses finish setting up first; they call scatter() when they need it.
    if (new.target === Emitter) this.scatter();
  }

  /** Re-seeds every particle part-way through its life, so none arrive in a clump. */
  scatter(): void {
    for (const particle of this.pool) {
      this.config.spawn(particle);
      particle.age = Math.random() * particle.life;
      particle.sprite.x += particle.vx * particle.age;
      particle.sprite.y += particle.vy * particle.age;
    }
  }

  tick(dt: number): void {
    this.visible = this.strength > 0.01;
    if (!this.visible) return;
    const live = Math.ceil(this.pool.length * this.density);
    for (const [i, particle] of this.pool.entries()) {
      particle.sprite.visible = i < live;
      if (i >= live) continue;
      particle.age += dt;
      if (particle.age >= particle.life) {
        particle.age = 0;
        this.config.spawn(particle);
      }
      particle.sprite.x += particle.vx * dt;
      particle.sprite.y += particle.vy * dt;
      this.config.update(particle, particle.age / particle.life, this.strength);
    }
  }
}
