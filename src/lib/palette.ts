// Mirror of the custom properties in styles/tokens.css, for shaders.
// Keep the two in sync by hand: seven values, not worth a codegen step.
export const palette = {
  paper: '#F0EEE6',
  ink: '#141413',
  ink2: '#1F1E1C',
  terracotta: '#D97757',
  clay: '#CC785C',
  stone: '#6B6A63',
  bone: '#E8E4D9',
} as const;

export type PaletteKey = keyof typeof palette;
