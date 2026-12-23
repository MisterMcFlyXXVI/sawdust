/** Loader for the sheets written by scripts/bake-sprites.mjs. */

export interface Animation {
  row: number;
  frames: number;
  fps: number;
}

export interface SpriteSheet {
  image: HTMLImageElement;
  frameSize: number;
  animations: Record<string, Animation>;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Could not load ${url}`));
    image.src = url;
  });
}

export async function loadSpriteSheet(name: string): Promise<SpriteSheet> {
  const base = `${import.meta.env.BASE_URL}assets/sprites/${name}`;
  const response = await fetch(`${base}.json`);
  if (!response.ok) throw new Error(`Missing sprite data: ${base}.json`);
  const data = (await response.json()) as Omit<SpriteSheet, 'image'>;
  return { ...data, image: await loadImage(`${base}.png`) };
}

export function drawFrame(
  ctx: CanvasRenderingContext2D,
  sheet: SpriteSheet,
  animationName: string,
  seconds: number,
  x: number,
  y: number,
  size: number,
  flip = false,
): void {
  const animation = sheet.animations[animationName];
  if (!animation) return;
  const frame = Math.floor(seconds * animation.fps) % animation.frames;
  const s = sheet.frameSize;

  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(sheet.image, frame * s, animation.row * s, s, s, -size / 2, -size / 2, size, size);
  ctx.restore();
}
