import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Bloom, ChromaticAberration, EffectComposer, Noise, Vignette } from '@react-three/postprocessing';
import type { ChromaticAberrationEffect } from 'postprocessing';
import { Vector2 } from 'three';
import type { Tier } from '../lib/capabilities';
import { clamp01 } from '../lib/easing';
import { scrollState } from '../lib/useScrollProgress';
import { WarmCurveEffect } from '../shaders/warmCurve';

/** Peak CA offset in UV units at full scroll velocity; ~4px on a 1440p frame. */
const CA_MAX = 0.0028;

/**
 * Bloom -> chromatic aberration -> grain -> vignette -> warm curve.
 * The wrapper merges everything except the convolution effect (CA) into one
 * EffectPass, so this is two fullscreen passes plus bloom's mip chain.
 * Mobile drops grain and CA.
 */
export function PostFX({ tier }: { tier: Tier }) {
  const dpr = useThree((s) => s.viewport.dpr);
  const ca = useRef<ChromaticAberrationEffect>(null);
  const caOffset = useMemo(() => new Vector2(), []);
  const warm = useMemo(() => new WarmCurveEffect(), []);
  useEffect(() => () => warm.dispose(), [warm]);

  useFrame(() => {
    if (!ca.current) return;
    // Squared so slow scrolling stays clean; only a real flick fringes.
    const v = clamp01(Math.abs(scrollState.velocity));
    const o = CA_MAX * v * v;
    ca.current.offset = caOffset.set(o, o * 0.6);
  });

  const full = tier.kind === 'full';
  return (
    <EffectComposer
      // MSAA only where the pixel density does not already hide the stair-steps.
      multisampling={dpr >= 1.75 ? 0 : 4}
      // Above the scene's own useFrame callbacks (camera -2, void -1, uniforms 0).
      renderPriority={1}
    >
      <Bloom mipmapBlur luminanceThreshold={0.85} luminanceSmoothing={0.2} intensity={0.35} radius={0.85} resolutionScale={0.5} />
      {full && <ChromaticAberration ref={ca} offset={caOffset} radialModulation modulationOffset={0.2} />}
      {full && <Noise opacity={0.03} />}
      <Vignette offset={0.32} darkness={0.55} />
      <primitive object={warm} />
    </EffectComposer>
  );
}
