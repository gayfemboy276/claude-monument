export interface Tier {
  kind: 'full' | 'mobile';
  /** Device-pixel-ratio clamp handed to the canvas. */
  dpr: [min: number, max: number];
}

/**
 * Real capability check, run once just before the scene mounts. index.html
 * already ruled out reduced motion and browsers without WebGL2 at all; this
 * catches WebGL2 that exists but won't create a context (blocklisted GPU,
 * disabled hardware acceleration). Returns null to keep the poster.
 */
export function detectTier(): Tier | null {
  if (!document.documentElement.classList.contains('scene')) return null;

  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return null;
  gl.getExtension('WEBGL_lose_context')?.loseContext(); // free the probe context now

  const mobile = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 768;
  return mobile ? { kind: 'mobile', dpr: [1, 1.5] } : { kind: 'full', dpr: [1, 2] };
}
