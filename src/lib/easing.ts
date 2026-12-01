export const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));
export const clamp01 = (x: number): number => clamp(x, 0, 1);

/** Expo out: fast start, long heavy settle. */
export const expoOut = (t: number): number => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));

/** Hermite smoothstep, same as GLSL's. Kept here so the main chunk never imports three. */
export const smoothstep = (edge0: number, edge1: number, x: number): number => {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};

export const quartInOut = (t: number): number => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2);

/**
 * Back out: overshoots past 1 and settles. s = 2.2 peaks at ~1.15 (t ~0.54),
 * a heavy body arriving with momentum.
 */
export const backOut = (t: number, s = 2.2): number => 1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2;

/** Damped spring step, identical to spring() in shaders/structure.ts. Peaks ~1.17, settles at 1. */
export const spring = (a: number): number => 1 - Math.exp(-5 * a) * Math.cos(9 * a);

/**
 * Frame-rate independent lerp factor. `perFrame` is the fraction closed per
 * 60Hz frame; at 120Hz each frame closes less so the feel is identical.
 */
export const damp = (perFrame: number, dtSeconds: number): number =>
  1 - Math.pow(1 - perFrame, dtSeconds * 60);
