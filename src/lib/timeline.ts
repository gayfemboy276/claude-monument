import { beats, type Beat } from '../content';
import { backOut, clamp01, quartInOut, smoothstep } from './easing';

// Self-check in dev: beat ranges must tile 0..1 with no gaps or overlaps,
// or panels, rail and (later) the camera spline disagree about where beats are.
if (import.meta.env.DEV) {
  beats.forEach((b, i) => {
    const expectedStart = i === 0 ? 0 : beats[i - 1]?.range[1];
    console.assert(b.range[0] === expectedStart && b.range[1] > b.range[0], `timeline: bad range on "${b.id}"`);
  });
  console.assert(beats[beats.length - 1]?.range[1] === 1, 'timeline: last beat must end at 1');
}

/** Beat-local progress: 0 at the beat's start, 1 at its end, unclamped. */
export const beatLocal = (progress: number, beat: Beat): number =>
  (progress - beat.range[0]) / (beat.range[1] - beat.range[0]);

/** Index of the beat that owns this progress value. */
export const beatIndexAt = (progress: number): number => {
  const i = beats.findIndex((b) => progress < b.range[1]);
  return i === -1 ? beats.length - 1 : i;
};

/**
 * Global progress -> the structure's uAssembly (0..1). The plinth builds over
 * FOUNDATION once the grid has started drawing (0..0.2), the storeys over
 * ASCENT (0.2..1).
 */
export function assemblyAt(progress: number): number {
  const f = clamp01((beatLocal(progress, beats[1]) - 0.15) / 0.85);
  const a = clamp01(beatLocal(progress, beats[2]));
  return f * 0.2 + a * 0.8;
}

/**
 * Global progress -> uExplode. CORTEX blows the shell out on a quart ease;
 * REASSEMBLY brings it back on a back-out ease, so it overshoots below zero
 * (pieces slam slightly inward: the one intentional impact beat) and settles.
 */
export function explodeAt(progress: number): number {
  const tC = beatLocal(progress, beats[3]);
  if (tC < 1) return quartInOut(clamp01((tC - 0.05) / 0.55));
  return 1 - backOut(clamp01(beatLocal(progress, beats[4]) / 0.7));
}

/** Interior lattice visibility: grows in once the shell has opened, retracts as it closes. */
export const latticeAt = (progress: number): number =>
  smoothstep(0.15, 0.55, beatLocal(progress, beats[3])) * (1 - smoothstep(0.05, 0.5, beatLocal(progress, beats[4])));

/** Material shift through REASSEMBLY: concrete warms, seams cool. Holds through the finale. */
export const warmthAt = (progress: number): number => smoothstep(0.2, 0.9, beatLocal(progress, beats[4]));

// FINALE, in beat-local time: the structure dissolves (0..0.5), the particles
// spiral from it onto the mark (0.05..0.75), then the solid mark sweeps in
// over them (0.55..0.85).
export const dissolveAt = (progress: number): number => smoothstep(0.0, 0.5, beatLocal(progress, beats[5]));
export const finaleAt = (progress: number): number => smoothstep(0.05, 0.75, beatLocal(progress, beats[5]));
export const markAt = (progress: number): number => smoothstep(0.55, 0.85, beatLocal(progress, beats[5]));

/** Where an anchor link lands inside a beat: just past its text reveal. */
export const ANCHOR_SETTLE = 0.35;

/** The finale anchor lands on the finished mark, not mid-flight. */
export const anchorProgress = (beat: Beat): number =>
  beat.id === 'hero' ? 0 : beat.id === 'finale' ? 1 : beat.range[0] + (beat.range[1] - beat.range[0]) * ANCHOR_SETTLE;
