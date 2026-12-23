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

  constructor(private readonly config: EmitterConfig) {
    super();
    for (let i = 0; i < config.count; i++) {
      const sprite = new Sprite(config.texture);
      sprite.anchor.set(0.5);
      sprite.blendMode = config.blend;
      sprite.tint = config.tints[i % config.tints.length] ?? 0xf0e4cc;
      this.addChild(sprite);
      const particle: Particle = { sprite, age: 0, life: 1, vx: 0, vy: 0, seed: Math.random() };
      config.spawn(particle);
      particle.age = Math.random() * particle.life;
      sprite.x += particle.vx * particle.age;
      sprite.y += particle.vy * particle.age;
      this.pool.push(particle);
    }
  }

  tick(dt: number): void {
    this.visible = this.strength > 0.01;
    if (!this.visible) return;
    for (const particle of this.pool) {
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
