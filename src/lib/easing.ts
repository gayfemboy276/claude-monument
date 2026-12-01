export const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));
export const clamp01 = (x: number): number => clamp(x, 0, 1);

/** Expo out: fast start, long heavy settle. */
export const expoOut = (t: number): number => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));

/** Damped spring step, identical to spring() in shaders/structure.ts. Peaks ~1.17, settles at 1. */
export const spring = (a: number): number => 1 - Math.exp(-5 * a) * Math.cos(9 * a);

/**
 * Frame-rate independent lerp factor. `perFrame` is the fraction closed per
 * 60Hz frame; at 120Hz each frame closes less so the feel is identical.
 */
export const damp = (perFrame: number, dtSeconds: number): number =>
  1 - Math.pow(1 - perFrame, dtSeconds * 60);
