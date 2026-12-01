// Splits text into per-word spans at render time, so the prerendered HTML
// already contains them and the reveal needs no DOM surgery after load.
// Each span carries its panel-wide index as --i; CSS turns one --reveal
// value per panel into a staggered per-word ramp (see sections.css).

import { Fragment } from 'react';

export const countWords = (text: string): number => text.trim().split(/\s+/).length;

interface Props {
  text: string;
  /** Index of this run's first word within the panel. */
  offset?: number;
}

export function Words({ text, offset = 0 }: Props) {
  const words = text.trim().split(/\s+/);
  return (
    <>
      {words.map((word, i) => (
        // The space sits outside the span: inside an inline-block it would collapse.
        <Fragment key={i}>
          <span className="word" style={{ '--i': offset + i }}>
            {word}
          </span>
          {i < words.length - 1 ? ' ' : null}
        </Fragment>
      ))}
    </>
  );
}
