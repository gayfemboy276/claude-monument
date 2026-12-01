import { useCallback, useEffect, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { createRenderGate } from '../lib/renderGate';
import { trackPointer } from '../lib/pointer';
import { useScrollProgress } from '../lib/useScrollProgress';
import { setLoadProgress } from '../sections/Loader';

/**
 * The canvas runs with frameloop="never": this component advances it from
 * the scroll engine's tick, right after damping, so every frame renders the
 * freshly damped progress and there is exactly one rAF loop on the page.
 *
 * Before the first frame it awaits compileAsync (KHR_parallel_shader_compile
 * where the driver has it) so shader compiles don't land as one long task.
 */
export function FrameDriver() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const advance = useThree((s) => s.advance);
  const ready = useRef(false);
  const gate = useRef<ReturnType<typeof createRenderGate> | null>(null);

  useEffect(() => {
    const html = document.documentElement;
    const renderGate = createRenderGate(gl.domElement);
    gate.current = renderGate;
    const stopPointer = trackPointer();
    let cancelled = false;

    setLoadProgress(0.35);
    gl.compileAsync(scene, camera)
      .then(() => {
        if (cancelled) return;
        setLoadProgress(0.8);
        advance(performance.now() / 1000); // first frame uploads buffers and targets
        ready.current = true;
        setLoadProgress(1);
        html.classList.add('scene-ready');
      })
      .catch((err: unknown) => {
        console.error('Scene failed to compile, keeping the poster.', err);
        html.classList.add('scene-off');
      });

    return () => {
      cancelled = true;
      ready.current = false;
      renderGate.dispose();
      stopPointer();
      html.classList.remove('scene-ready');
    };
  }, [gl, scene, camera, advance]);

  const onFrame = useCallback(() => {
    if (ready.current && gate.current?.active()) advance(performance.now() / 1000);
  }, [advance]);
  useScrollProgress(onFrame);

  return null;
}
