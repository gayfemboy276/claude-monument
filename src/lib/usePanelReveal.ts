import { useCallback, useRef, type RefObject } from 'react';
import type { Beat } from '../content';
import { clamp01 } from './easing';
import { beatLocal } from './timeline';
import { useScrollProgress, type ScrollState } from './useScrollProgress';

// Beat-local envelope. Words reveal over the first 30% of a beat and the panel
// fades over the last 18%, so neighbouring panels never overlap on screen.
const REVEAL_END = 0.3;
const FADE_START = 0.82;
const EPSILON = 0.001; // skip style writes for changes nobody can see

/** True when a value moved enough to be worth a style write (endpoints always land exactly). */
const changed = (next: number, prev: number): boolean =>
  next !== prev && (Math.abs(next - prev) > EPSILON || next === 0 || next === 1);

/**
 * Drives one panel from damped scroll progress by writing two custom
 * properties (--reveal, --out) and a data-active flag. The hero is revealed
 * by a CSS intro on load and the finale never fades out.
 */
export function usePanelReveal(ref: RefObject<HTMLElement | null>, beat: Beat): void {
  const last = useRef({ reveal: -1, out: -1, active: false });

  const onFrame = useCallback(
    (s: Readonly<ScrollState>) => {
      const el = ref.current;
      if (!el) return;
      const isHero = beat.id === 'hero';
      const isFinale = beat.id === 'finale';
      const t = beatLocal(s.progress, beat);
      const reveal = isHero ? 1 : clamp01(t / REVEAL_END);
      const out = isFinale ? 0 : clamp01((t - FADE_START) / (1 - FADE_START));
      const active = (isHero || t > 0) && (isFinale || t < 1);

      const prev = last.current;
      if (changed(reveal, prev.reveal)) {
        el.style.setProperty('--reveal', reveal.toFixed(4));
        prev.reveal = reveal;
      }
      if (changed(out, prev.out)) {
        el.style.setProperty('--out', out.toFixed(4));
        prev.out = out;
      }
      if (active !== prev.active) {
        el.toggleAttribute('data-active', active);
        prev.active = active;
      }
    },
    [ref, beat],
  );

  useScrollProgress(onFrame);
}
