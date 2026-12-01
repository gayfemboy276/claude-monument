import 'react';

declare module 'react' {
  interface CSSProperties {
    /** Fraction of the scroll track a section owns (beat range width). */
    '--span'?: number;
    /** Word index within its panel, for the staggered reveal. */
    '--i'?: number;
    /** Total words in a panel. */
    '--n'?: number;
  }
}
