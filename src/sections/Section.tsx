import { useRef, type ReactNode } from 'react';
import type { Beat } from '../content';
import { usePanelReveal } from '../lib/usePanelReveal';
import { countWords, Words } from './Words';

interface Props {
  beat: Beat;
  heading: 'h1' | 'h2';
  children?: ReactNode;
}

export function Section({ beat, heading: Heading, children }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  usePanelReveal(panel, beat);

  const titleId = `${beat.id}-title`;
  const titleWords = countWords(beat.title);

  return (
    // tabIndex -1: anchor links move focus here after the smooth scroll lands.
    <section
      id={beat.id}
      className={`section section--${beat.id}`}
      style={{ '--span': beat.range[1] - beat.range[0] }}
      aria-labelledby={titleId}
      tabIndex={-1}
    >
      <div ref={panel} className="panel" style={{ '--n': titleWords + countWords(beat.body) }}>
        <p className="panel__label">{beat.label}</p>
        <Heading id={titleId} className="panel__title">
          <Words text={beat.title} />
        </Heading>
        <p className="panel__body">
          <Words text={beat.body} offset={titleWords} />
        </p>
        {children}
      </div>
    </section>
  );
}
