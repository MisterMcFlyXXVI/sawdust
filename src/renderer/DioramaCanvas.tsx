import { Application } from 'pixi.js';
import { useEffect, useRef, useState } from 'react';
import { DioramaScene, type SceneControls } from './DioramaScene';

export function DioramaCanvas({ time, grid, fire }: SceneControls) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<DioramaScene | null>(null);
  const controls = useRef<SceneControls>({ time, grid, fire });
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let cancelled = false;
    const app = new Application();
    const ready = app
      .init({
        resizeTo: element,
        background: '#1B2838',
        antialias: true,
        autoDensity: true,
        resolution: Math.min(window.devicePixelRatio || 1, 2),
      })
      .then(async () => {
        if (cancelled) return;
        element.appendChild(app.canvas);
        scene.current = new DioramaScene(app, controls.current);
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

  return (
    <div ref={host} className="diorama" role="img" aria-label="A circus lot with a big top and a show wagon">
      {failed && <p className="notice">The lanterns would not light on this device.</p>}
    </div>
  );
}
