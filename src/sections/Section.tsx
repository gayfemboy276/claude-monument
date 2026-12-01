import type { ReactNode } from 'react';
import type { Beat } from '../content';

interface Props {
  beat: Beat;
  heading: 'h1' | 'h2';
  children?: ReactNode;
}

export function Section({ beat, heading: Heading, children }: Props) {
  const titleId = `${beat.id}-title`;
  return (
    <section
      id={beat.id}
      className={`section section--${beat.id}`}
      style={{ '--span': beat.range[1] - beat.range[0] }}
      aria-labelledby={titleId}
    >
      <div className="panel">
        <p className="panel__label">{beat.label}</p>
        <Heading id={titleId} className="panel__title">
          {beat.title}
        </Heading>
        <p className="panel__body">{beat.body}</p>
        {children}
      </div>
    </section>
  );
}
