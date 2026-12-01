import { beats, type Beat } from '../content';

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

/** Where an anchor link lands inside a beat: just past its text reveal. */
export const ANCHOR_SETTLE = 0.35;

export const anchorProgress = (beat: Beat): number =>
  beat.id === 'hero' ? 0 : beat.range[0] + (beat.range[1] - beat.range[0]) * ANCHOR_SETTLE;
