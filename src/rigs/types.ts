export interface RigPart {
  name: string;
  file: string;
  /** Joint the part rotates around, in canvas pixels. */
  pivot: number[];
  /** Move together with another part (the coat front follows the torso). */
  follows?: string;
}

export interface PartMotion {
  /** Fixed lean in degrees, for poses such as a raised arm. */
  angle?: number;
  /** Swing amplitude in degrees. */
  rotate?: number;
  bob?: number;
  phase?: number;
}

export interface RigAnimation {
  frames: number;
  fps: number;
  parts: Record<string, PartMotion | undefined>;
}

/** Shape of public/assets/rigs/<name>/rig.json. */
export interface RigDefinition {
  /** Sheet-slicing offsets; see scripts/process-art.mjs. */
  build?: { hip?: number; neck?: number; hem?: number };
  canvas: number;
  frameSize: number;
  parts: RigPart[];
  animations: Record<string, RigAnimation | undefined>;
}
