import { Application } from 'pixi.js';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { game } from '../engine/store';
import { DioramaScene, type SceneControls } from './DioramaScene';

export function DioramaCanvas({ time, grid, fire }: SceneControls) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<DioramaScene | null>(null);
  const controls = useRef<SceneControls>({ time, grid, fire });
  const press = useRef<{ x: number; y: number; id: number | null; dragging: boolean } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let cancelled = false;
    const app = new Application();
    // Sharp on a phone, without drawing millions of spare pixels on a large screen.
    const resolution = Math.max(1, Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2_400_000 / (window.innerWidth * window.innerHeight))));
    const ready = app
      .init({
        resizeTo: element,
        background: '#1B2838',
        // Dense screens hide jagged edges without the cost of smoothing.
        antialias: resolution < 2,
        autoDensity: true,
        resolution,
      })
      .then(async () => {
        if (cancelled) return;
        element.appendChild(app.canvas);
        // 120Hz screens would otherwise draw twice as often as the art moves.
        // Pixi rounds the elapsed time down to whole milliseconds, so a limit of
        // exactly 60 would drop 16.7ms frames on a 60Hz phone. 63 keeps them.
        app.ticker.maxFPS = 63;
        scene.current = new DioramaScene(app, game, controls.current);
        await scene.current.loadAssets();
      })
      .catch((error: unknown) => {
        console.error(error);
        setFailed(true);
      });

    return () => {
      cancelled = true;
      void ready.then(() => {
        scene.current?.destroy();
        scene.current = null;
        app.destroy(true, { children: true });
      });
    };
  }, []);

  useEffect(() => {
    controls.current = { time, grid, fire };
    scene.current?.setControls(controls.current);
  }, [time, grid, fire]);

  // Tap to place or select; drag a building to move it.
  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary || game.inspect || game.story || game.transit) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const cell = game.cellAt(event.clientX, event.clientY);
    const hit = cell && !game.placement && !game.settingPatrol ? game.structureAt(cell) : undefined;
    press.current = { x: event.clientX, y: event.clientY, id: hit?.id ?? null, dragging: false };
    game.hover(event.clientX, event.clientY);
  };

  const move = (event: PointerEvent<HTMLDivElement>) => {
    const start = press.current;
    if (!event.isPrimary) return;
    if (start?.id != null && !start.dragging && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 12) {
      const found = game.state.structures.find((s) => s.id === start.id);
      if (found) {
        start.dragging = true;
        game.placement = { type: found.type, movingId: found.id, cell: null };
        game.emit();
      }
    }
    if (start) game.hover(event.clientX, event.clientY);
  };

  const up = (event: PointerEvent<HTMLDivElement>) => {
    const start = press.current;
    press.current = null;
    if (!start || !event.isPrimary) return;
    const cell = game.cellAt(event.clientX, event.clientY);
    if (game.placement) {
      game.hover(event.clientX, event.clientY);
      game.drop();
    } else if (game.settingPatrol) {
      if (cell) game.setPatrol(cell);
    } else {
      game.select(cell ? (game.structureAt(cell)?.id ?? null) : null);
    }
  };

  const cancel = () => {
    press.current = null;
    if (game.placement?.movingId !== undefined) game.startPlacing(null);
  };

  return (
    <div
      ref={host}
      className="diorama"
      role="application"
      aria-label="The circus lot. Tap to select or place; drag buildings to move them."
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={cancel}
    >
      {failed && <p className="notice">The lanterns would not light on this device.</p>}
    </div>
  );
}
