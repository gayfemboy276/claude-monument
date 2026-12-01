// GROUND: one large plane, everything drawn in the fragment shader.
// Anti-aliased grid via fwidth, distance fade so the grid never moires at
// grazing angles, a reveal front that draws the grid outward from the origin,
// and a one-shot scan ring for the FOUNDATION beat.
import { Color } from 'three';
import { palette } from '../lib/palette';

/**
 * - uReveal  float  0..1  - grid draw-out front, 0 = nothing, 1 = full radius.
 *                           Driven by FOUNDATION local progress (expo out).
 * - uPulse   float  0..1  - scan ring position; 0 or 1 = no ring.
 *                           Driven by the first half of FOUNDATION.
 * - uRadius  float  world units - radius the reveal grows to.
 * - uBase    vec3   floor colour (--ink-2)
 * - uLine    vec3   grid line colour (--bone)
 * - uAccent  vec3   reveal edge + scan ring (--terracotta)
 */
export const createGroundUniforms = () => ({
  uReveal: { value: 0 },
  uPulse: { value: 0 },
  uRadius: { value: 70 },
  uBase: { value: new Color(palette.ink2) },
  uLine: { value: new Color(palette.bone) },
  uAccent: { value: new Color(palette.terracotta) },
});
export type GroundUniforms = ReturnType<typeof createGroundUniforms>;

export const groundVertex = /* glsl */ `
varying vec3 vWorld;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const groundFragment = /* glsl */ `
uniform float uReveal;
uniform float uPulse;
uniform float uRadius;
uniform vec3 uBase;
uniform vec3 uLine;
uniform vec3 uAccent;
varying vec3 vWorld;

// Distance to the nearest grid line in screen pixels (via fwidth), turned into
// 1px anti-aliased coverage. Works at any zoom without a texture.
float grid(vec2 p, float cell) {
  vec2 g = p / cell;
  vec2 px = abs(fract(g - 0.5) - 0.5) / fwidth(g);
  return 1.0 - min(min(px.x, px.y), 1.0);
}

// Gaussian bump centred on radius c, width w.
float ring(float r, float c, float w) {
  float x = (r - c) / w;
  return exp(-x * x);
}

void main() {
  vec2 p = vWorld.xz;
  float r = length(p);

  float lines = max(grid(p, 1.0) * 0.4, grid(p, 5.0));
  float camDist = length(vWorld - cameraPosition);
  lines *= 1.0 - smoothstep(20.0, 95.0, camDist);

  float front = uReveal * uRadius;
  float revealed = 1.0 - smoothstep(front - 4.0, front, r);
  // A thin bright line rides the front while it is moving, then goes away.
  float moving = uReveal * (1.0 - uReveal) * 4.0;
  float edge = ring(r, front, 0.9) * moving;

  float pulsing = step(0.001, uPulse) * step(uPulse, 0.999);
  float scan = ring(r, uPulse * uRadius * 1.25, 1.1) * (1.0 - uPulse) * pulsing;

  float vignette = 1.0 - smoothstep(8.0, uRadius, r);

  vec3 col = uBase + uLine * lines * 0.2 * revealed;
  col += uAccent * (edge * (0.35 + lines) * 0.5 + scan * (0.2 + lines) * 0.6);

  float alpha = clamp(revealed * vignette * 0.9 + edge * 0.5 + scan * 0.4, 0.0, 1.0);
  gl_FragColor = vec4(col, alpha);
  #include <colorspace_fragment>
}
`;
