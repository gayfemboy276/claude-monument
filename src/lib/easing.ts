export const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));
export const clamp01 = (x: number): number => clamp(x, 0, 1);

/** Expo out: fast start, long heavy settle. */
export const expoOut = (t: number): number => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));

/**
 * Frame-rate independent lerp factor. `perFrame` is the fraction closed per
 * 60Hz frame; at 120Hz each frame closes less so the feel is identical.
 */
export const damp = (perFrame: number, dtSeconds: number): number =>
  1 - Math.pow(1 - perFrame, dtSeconds * 60);
