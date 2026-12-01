// FINALE SPIRAL: ~80k points whose entire trajectory is a function of their
// seed and one uniform. Each point starts somewhere in the tower's volume
// (where the structure is dissolving), spirals around the axis, and lands on a
// point inside the starburst found by rejection-sampling the SDF texture in
// the vertex shader. No CPU position updates, ever.
import { Color, Vector3, type Texture } from 'three';
import { palette } from '../lib/palette';
import { noiseGLSL } from './common/noise';
import { markDistanceGLSL } from './starburst';

/**
 * - uFinale       float 0..1  - morph progress; points launch staggered by seed.
 * - uFade         float 0..1  - fades the points once the solid mark takes over.
 * - uTime         float s     - shimmer.
 * - uSdf          sampler2D   - mark SDF (shared with the starburst).
 * - uRange        float       - SDF range, viewBox units.
 * - uMarkCenter   vec3 world  - centre of the mark quad.
 * - uMarkSize     float world - edge length of the mark quad (texture span).
 * - uTowerTop     float world - top of the start volume.
 * - uTowerRadius  float world - radius of the start volume.
 * - uSize         float px    - point size at 20 units.
 * - uPixelRatio   float 1..2  - renderer DPR.
 * - uCool / uHot  vec3        - colour in flight (--clay) and on arrival (--paper).
 */
export const createFinaleUniforms = (texture: Texture, range: number) => ({
  uFinale: { value: 0 },
  uFade: { value: 0 },
  uTime: { value: 0 },
  uSdf: { value: texture },
  uRange: { value: range },
  uMarkCenter: { value: new Vector3() },
  uMarkSize: { value: 10 },
  uTowerTop: { value: 22 },
  uTowerRadius: { value: 5.5 },
  uSize: { value: 2.4 },
  uPixelRatio: { value: 1 },
  uCool: { value: new Color(palette.clay) },
  uHot: { value: new Color(palette.paper) },
});
export type FinaleUniforms = ReturnType<typeof createFinaleUniforms>;

// `position` carries three independent randoms (0..1), aSeed a fourth.
export const finaleVertex = /* glsl */ `
attribute float aSeed;
uniform float uFinale;
uniform float uFade;
uniform float uTime;
uniform sampler2D uSdf;
uniform float uRange;
uniform vec3 uMarkCenter;
uniform float uMarkSize;
uniform float uTowerTop;
uniform float uTowerRadius;
uniform float uSize;
uniform float uPixelRatio;
varying float vAlpha;
varying float vHeat;
${noiseGLSL}
${markDistanceGLSL}

// Rejection sampling: walk a deterministic sequence of candidate uvs derived
// from the seed and keep the first that lands inside the mark. The spokes
// cover roughly a quarter of the square, so 12 tries succeed ~97% of the time;
// a miss falls back to the solid centre.
vec2 sampleMark(vec3 s) {
  for (int i = 0; i < 12; i++) {
    float fi = float(i);
    vec2 uv = vec2(hash12(s.xy * 91.7 + fi * 13.1), hash12(s.yz * 57.3 + fi * 7.7));
    uv = 0.06 + uv * 0.88; // skip the empty padding
    if (markDistance(uSdf, uv, uRange) > 0.4) return uv;
  }
  return vec2(0.5);
}

void main() {
  vec3 s = position;

  // Each point launches at its own moment: t_i = uFinale * 1.5 - seed * 0.5.
  float t = clamp(uFinale * 1.5 - aSeed * 0.5, 0.0, 1.0);
  if (t <= 0.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  float e = t * t * (3.0 - 2.0 * t);

  // Start: uniform over the tower's cylinder (sqrt makes area density even).
  float theta = s.x * 6.28318;
  float r = sqrt(s.y) * uTowerRadius;
  vec3 start = vec3(cos(theta) * r, s.z * uTowerTop, sin(theta) * r);

  // Target: a point inside the mark, on its camera-facing plane.
  vec2 uv = sampleMark(s);
  vec3 target = uMarkCenter + vec3((uv.x - 0.5) * uMarkSize, (uv.y - 0.5) * uMarkSize, 0.0);

  // Spiral: interpolate, then swing around the vertical axis by an angle that
  // is zero at both ends (e * (1 - e)), so launch and landing are exact.
  vec3 p = mix(start, target, e);
  float swirl = e * (1.0 - e) * 12.566 * (0.6 + s.x);
  float c = cos(swirl);
  float sn = sin(swirl);
  p.xz = mat2(c, -sn, sn, c) * p.xz;
  p.y += sin(e * 3.14159) * (1.5 + 2.0 * aSeed); // lift through the middle of the flight
  // Shimmer: a tiny per-point orbit that keeps the landed mark alive.
  vec3 jitter = vec3(hash13(s), hash13(s.zxy), hash13(s.yzx)) - 0.5;
  p += jitter * sin(uTime * 1.7 + aSeed * 50.0) * 0.06 * e;

  vHeat = smoothstep(0.6, 1.0, e);
  vAlpha = smoothstep(0.0, 0.08, t) * (1.0 - 0.75 * uFade);

  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_PointSize = max(1.0, uSize * uPixelRatio * (20.0 / -mv.z));
  gl_Position = projectionMatrix * mv;
}
`;

export const finaleFragment = /* glsl */ `
uniform vec3 uCool;
uniform vec3 uHot;
varying float vAlpha;
varying float vHeat;

void main() {
  float r = length(gl_PointCoord - 0.5);
  if (r > 0.5) discard;
  float a = (1.0 - r * 2.0) * vAlpha * 0.6;
  gl_FragColor = vec4(mix(uCool, uHot, vHeat), 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a); // premultiplied, additive
}
`;
