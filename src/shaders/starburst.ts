// STARBURST MARK: a quad that samples the build-time signed-distance texture
// (scripts/build-sdf.mjs). The SDF stores exact distance to the official
// outline, so a one-texel-wide smoothstep scaled by fwidth gives a crisp,
// correctly anti-aliased edge at any zoom: the mark is never approximated.
import { Color, type Texture } from 'three';
import { palette } from '../lib/palette';
import sdf from './markSdf.json';

/** Texture span in mark units: the viewBox (100) plus padding on both sides. */
export const MARK_SPAN = 100 + 2 * sdf.pad;

/**
 * - uSdf     sampler2D     - the SDF texture (linear, no mipmaps, no colour space).
 * - uRange   float         - SDF encoding range in viewBox units (markSdf.json).
 * - uReveal  float 0..1    - grows the mark out from its centre. FINALE.
 * - uColor   vec3          - fill (--terracotta).
 * - uHalo    vec3          - faint outer glow (--clay).
 */
export const createStarburstUniforms = (texture: Texture) => ({
  uSdf: { value: texture },
  uRange: { value: sdf.range },
  uReveal: { value: 0 },
  uColor: { value: new Color(palette.terracotta) },
  uHalo: { value: new Color(palette.clay) },
});
export type StarburstUniforms = ReturnType<typeof createStarburstUniforms>;

/** GLSL: signed distance in viewBox units at uv, positive inside. Shared with the finale particles. */
export const markDistanceGLSL = /* glsl */ `
float markDistance(sampler2D sdfTex, vec2 uv, float range) {
  return (texture2D(sdfTex, uv).r - 0.5) * 2.0 * range;
}
`;

export const starburstVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const starburstFragment = /* glsl */ `
uniform sampler2D uSdf;
uniform float uRange;
uniform float uReveal;
uniform vec3 uColor;
uniform vec3 uHalo;
varying vec2 vUv;
${markDistanceGLSL}

void main() {
  float d = markDistance(uSdf, vUv, uRange);
  // fwidth(d) is how much d changes across one screen pixel, so this ramp is
  // always ~1px wide regardless of how large the mark is on screen.
  float w = max(fwidth(d), 1e-4);
  float fill = smoothstep(-w, w, d);

  // Reveal sweeps outward from the centre with a soft front.
  float r = length(vUv - 0.5) * 2.0;
  float front = smoothstep(r, r + 0.12, uReveal * 1.15);

  // A faint halo just outside the outline; bloom picks it up later.
  float halo = exp(-max(-d, 0.0) * 0.6) * (1.0 - fill) * 0.18;

  float alpha = (fill + halo) * front;
  if (alpha < 0.002) discard;
  gl_FragColor = vec4(mix(uHalo, uColor, fill), alpha);
  #include <colorspace_fragment>
}
`;
