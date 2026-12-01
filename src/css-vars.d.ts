import 'react';

declare module 'react' {
  interface CSSProperties {
    /** Fraction of the scroll track a section owns (beat range width). */
    '--span'?: number;
  }
}
