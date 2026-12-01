import { useCallback, useEffect, useRef } from 'react';
import { useThree, type RootState } from '@react-three/fiber';
import { WebGLRenderTarget } from 'three';
import { createRenderGate } from '../lib/renderGate';
import { trackPointer } from '../lib/pointer';
import { useScrollProgress } from '../lib/useScrollProgress';
import { setLoadProgress } from '../sections/Loader';

/**
 * compileAsync with a render target bound. three keys programs on the output
 * colour space, which comes from the bound target at compile time: everything
 * here renders into the composer's (or the void's) linear buffers, never
 * straight to the sRGB canvas. Compiling against the canvas built the wrong
 * variants and every material recompiled synchronously on its first frame.
 * three compiles inside the call and only the readiness wait is async, so the
 * target can be swapped back immediately.
 */
function compileOffscreen({ gl, scene, camera }: Pick<RootState, 'gl' | 'scene' | 'camera'>) {
  const target = new WebGLRenderTarget(1, 1);
  const previous = gl.getRenderTarget();
  gl.setRenderTarget(target);
  try {
    return gl.compileAsync(scene, camera);
  } finally {
    gl.setRenderTarget(previous);
    target.dispose();
  }
}

interface Props {
  /** True once the structure has been mounted into the scene (phase 2). */
  structure: boolean;
  /** Called after phase 1 has compiled and rendered its first frame. */
  onFirstFrame: () => void;
}

/**
 * The canvas runs with frameloop="never": this component advances it from
 * the scroll engine's tick, right after damping, so every frame renders the
 * freshly damped progress and there is exactly one rAF loop on the page.
 *
 * Warmup is chunked so no single compile becomes one long main-thread task:
 *   phase 1: compileAsync(void + ground), render one frame, hand back;
 *   phase 2: the structure mounts, compileAsync again (three only compiles
 *            materials it has not seen), then the loop starts.
 * compileAsync uses KHR_parallel_shader_compile where the driver has it.
 */
export function FrameDriver({ structure, onFirstFrame }: Props) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const advance = useThree((s) => s.advance);
  const ready = useRef(false);
  const gate = useRef<ReturnType<typeof createRenderGate> | null>(null);

  const fail = useCallback((err: unknown) => {
    console.error('Scene failed to compile, keeping the poster.', err);
    document.documentElement.classList.add('scene-off');
  }, []);

  // Phase 1 + lifetime resources.
  useEffect(() => {
    const renderGate = createRenderGate(gl.domElement);
    gate.current = renderGate;
    const stopPointer = trackPointer();
    let cancelled = false;

    setLoadProgress(0.25);
    compileOffscreen({ gl, scene, camera })
      .then(() => {
        if (cancelled) return;
        advance(performance.now() / 1000);
        setLoadProgress(0.55);
        onFirstFrame();
      })
      .catch(fail);

    return () => {
      cancelled = true;
      ready.current = false;
      renderGate.dispose();
      stopPointer();
      document.documentElement.classList.remove('scene-ready');
    };
  }, [gl, scene, camera, advance, onFirstFrame, fail]);

  // Phase 2.
  useEffect(() => {
    if (!structure) return;
    let cancelled = false;
    compileOffscreen({ gl, scene, camera })
      .then(() => {
        if (cancelled) return;
        advance(performance.now() / 1000);
        ready.current = true;
        setLoadProgress(1);
        document.documentElement.classList.add('scene-ready');
      })
      .catch(fail);
    return () => {
      cancelled = true;
    };
  }, [structure, gl, scene, camera, advance, fail]);

  const onFrame = useCallback(() => {
    if (ready.current && gate.current?.active()) advance(performance.now() / 1000);
  }, [advance]);
  useScrollProgress(onFrame);

  return null;
}
