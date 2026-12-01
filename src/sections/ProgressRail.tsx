import { useCallback, useRef } from 'react';
import { beats } from '../content';
import { beatIndexAt } from '../lib/timeline';
import { useScrollProgress, type ScrollState } from '../lib/useScrollProgress';

// Decorative: the nav carries the same destinations for assistive tech.
export function ProgressRail() {
  const rail = useRef<HTMLDivElement>(null);
  const last = useRef({ p: -1, beat: -1 });

  const onFrame = useCallback((s: Readonly<ScrollState>) => {
    const el = rail.current;
    if (!el) return;
    if (Math.abs(s.progress - last.current.p) > 0.0005) {
      el.style.setProperty('--p', s.progress.toFixed(4));
      last.current.p = s.progress;
    }
    const beat = beatIndexAt(s.progress);
    if (beat !== last.current.beat) {
      el.querySelectorAll('.rail__label').forEach((label, i) => label.toggleAttribute('data-active', i === beat));
      last.current.beat = beat;
    }
  }, []);

  useScrollProgress(onFrame);

  return (
    <div ref={rail} className="rail" aria-hidden="true">
      <div className="rail__track">
        <div className="rail__fill" />
      </div>
      <ol className="rail__labels">
        {beats.map((beat) => (
          <li key={beat.id} className="rail__label" style={{ top: `${beat.range[0] * 100}%` }}>
            {beat.label.split(' — ')[1]}
          </li>
        ))}
      </ol>
    </div>
  );
}
