import { Assets, Container, Sprite, type Texture } from 'pixi.js';
import { poseAt, strideDrop } from './pose';
import type { RigDefinition, RigPart } from './types';

/** Feet sit 480/512 of the way down the art canvas (see ART_BIBLE.md). */
const FEET = 480 / 512;

/** Live cut-out rig. The container's origin is the character's feet. */
export class SkeletalRig extends Container {
  private readonly pieces: { part: RigPart; sprite: Sprite }[] = [];
  animation = 'idle';

  private constructor(private readonly rig: RigDefinition) {
    super();
  }

  /** @param dress swaps a layer's file, for costumes. */
  static async load(baseUrl: string, dress: (name: string, file: string) => string = (_, file) => file): Promise<SkeletalRig> {
    const response = await fetch(`${baseUrl}/rig.json`);
    if (!response.ok) throw new Error(`Missing ${baseUrl}/rig.json`);
    const definition = (await response.json()) as RigDefinition;
    const rig = new SkeletalRig(definition);
    for (const part of definition.parts) {
      const sprite = new Sprite(await Assets.load<Texture>(`${baseUrl}/${dress(part.name, part.file)}`));
      const [px = 0, py = 0] = part.pivot;
      sprite.pivot.set(px, py);
      sprite.position.set(px - definition.canvas / 2, py - definition.canvas * FEET);
      rig.addChild(sprite);
      rig.pieces.push({ part, sprite });
    }
    return rig;
  }

  get canvasSize(): number {
    return this.rig.canvas;
  }

  /**
   * Mirrors the whole rig about its feet. Draw order and attachment offsets
   * mirror with it, so the near arm stays the near arm in both directions.
   */
  face(facing: 1 | -1, scale: number): void {
    this.scale.set(facing * scale, scale);
  }

  /** Current rotation points, relative to the feet, for the calibration view. */
  joints(): { name: string; x: number; y: number }[] {
    return this.pieces.filter(({ part }) => !part.follows).map(({ part, sprite }) => ({ name: part.name, x: sprite.x, y: sprite.y }));
  }

  tick(seconds: number): void {
    const animation = this.rig.animations[this.animation];
    if (!animation) return;
    const cycle = (seconds * animation.fps) / animation.frames;
    const leg = this.pieces.find(({ part }) => part.name === 'leg_front')?.part;
    const drop = leg ? strideDrop(this.rig.canvas * FEET - (leg.pivot[1] ?? 0), poseAt(animation.parts.leg_front, cycle).degrees) : 0;
    for (const { part, sprite } of this.pieces) {
      const { degrees, bob } = poseAt(animation.parts[part.follows ?? part.name], cycle);
      sprite.angle = degrees;
      sprite.y = (part.pivot[1] ?? 0) - this.rig.canvas * FEET + bob + drop;
    }
  }
}
