import './style.css';
import { drawFrame, loadSpriteSheet, type SpriteSheet } from './sprites';

const canvas = document.querySelector<HTMLCanvasElement>('#game');
const context = canvas?.getContext('2d');
if (!canvas || !context) throw new Error('Canvas is not available');

const SPEED = 220; // CSS pixels per second

let x = window.innerWidth / 2;
let targetX = x;
let facingLeft = false;
let last = performance.now();

function resize(el: HTMLCanvasElement, ctx: CanvasRenderingContext2D): void {
  const ratio = window.devicePixelRatio || 1;
  el.width = Math.round(el.clientWidth * ratio);
  el.height = Math.round(el.clientHeight * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function frame(
  el: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  sheet: SpriteSheet,
  now: number,
): void {
  const delta = Math.min((now - last) / 1000, 0.05);
  last = now;

  const distance = targetX - x;
  const walking = Math.abs(distance) > 2;
  if (walking) {
    x += Math.sign(distance) * Math.min(Math.abs(distance), SPEED * delta);
    facingLeft = distance < 0;
  }

  const width = el.clientWidth;
  const height = el.clientHeight;
  const size = Math.min(width, height) * 0.6;
  const floor = height * 0.75;

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#c9a06a';
  ctx.fillRect(0, floor, width, height - floor);

  // Feet sit 480/512 of the way down the art canvas (see ART_BIBLE.md).
  const centerY = floor - size * (480 / 512 - 0.5);
  drawFrame(ctx, sheet, walking ? 'walk' : 'idle', now / 1000, x, centerY, size, facingLeft);

  ctx.fillStyle = '#f3e6d0';
  ctx.font = '16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SAWDUST: tap to walk', width / 2, height * 0.12);

  requestAnimationFrame((next) => frame(el, ctx, sheet, next));
}

async function start(el: HTMLCanvasElement, ctx: CanvasRenderingContext2D): Promise<void> {
  resize(el, ctx);
  window.addEventListener('resize', () => resize(el, ctx));
  el.addEventListener('pointerdown', (event) => {
    targetX = event.clientX;
  });

  const sheet = await loadSpriteSheet('hero');
  requestAnimationFrame((now) => frame(el, ctx, sheet, now));
}

start(canvas, context).catch((error: unknown) => {
  console.error(error);
  document.body.textContent = 'Sawdust could not load its sprites.';
  document.body.style.color = '#f3e6d0';
});
