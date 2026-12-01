import { lazy, Suspense, useEffect, useState } from 'react';
import { detectTier, type Tier } from '../lib/capabilities';

// three + R3F live in this lazy chunk, so the first paint ships none of it.
const Stage = lazy(() => import('./Stage').then((m) => ({ default: m.Stage })));

/**
 * Mounts the canvas only after window load plus one frame, so the hero has
 * painted and input handlers are live before any WebGL work starts.
 */
export function SceneGate() {
  const [tier, setTier] = useState<Tier | null>(null);

  useEffect(() => {
    const html = document.documentElement;
    if (!html.classList.contains('scene')) return;
    let raf = 0;
    const mount = () => {
      raf = requestAnimationFrame(() => {
        const detected = detectTier();
        if (detected) setTier(detected);
        else html.classList.add('scene-off');
      });
    };
    if (document.readyState === 'complete') mount();
    else window.addEventListener('load', mount, { once: true });
    return () => {
      window.removeEventListener('load', mount);
      cancelAnimationFrame(raf);
    };
  }, []);

  if (!tier) return null;
  return (
    <Suspense fallback={null}>
      <Stage tier={tier} />
    </Suspense>
  );
}
