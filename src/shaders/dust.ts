// AMBIENT DUST: a box of points around the tower drifting slowly upward and
// wrapping. Positions come from a per-point random in `position` (0..1 cubed)
// plus time, entirely in the vertex shader. Additive and very dim.
import { Color, Vector3 } from 'three';
import { palette } from '../lib/palette';

/**
 * - uTime       float seconds - drift clock.
 * - uCenter     vec3 world    - centre of the dust volume.
 * - uHalf       vec3 world    - half extents of the volume; y is the wrap height.
 * - uSize       float px      - point size at 20 units from the camera.
 * - uPixelRatio float 1..2    - renderer DPR, so points keep their size in CSS px.
 * - uColor      vec3          - dust colour (--bone).
 * - uOpacity    float 0..1    - overall alpha.
 */
export const createDustUniforms = () => ({
  uTime: { value: 0 },
  uCenter: { value: new Vector3(0, 14, 0) },
  uHalf: { value: new Vector3(45, 22, 45) },
  uSize: { value: 2.2 },
  uPixelRatio: { value: 1 },
  uColor: { value: new Color(palette.bone) },
  uOpacity: { value: 0.32 },
});
export type DustUniforms = ReturnType<typeof createDustUniforms>;

export const dustVertex = /* glsl */ `
attribute float aSeed;
uniform float uTime;
uniform vec3 uCenter;
uniform vec3 uHalf;
uniform float uSize;
uniform float uPixelRatio;
varying float vFade;

void main() {
  vec3 lo = uCenter - uHalf;
  vec3 p = lo + position * 2.0 * uHalf;
  // Upward drift at a per-point speed, wrapped into the volume's height.
  float h = 2.0 * uHalf.y;
  float rise = mod(p.y - lo.y + uTime * (0.08 + 0.12 * aSeed), h);
  p.y = lo.y + rise;
  p.x += sin(uTime * 0.21 + aSeed * 31.0) * 0.5;
  p.z += cos(uTime * 0.17 + aSeed * 17.0) * 0.5;
  // Fade out near the wrap seam so points never pop at the top/bottom.
  vFade = smoothstep(0.0, 3.0, rise) * smoothstep(0.0, 3.0, h - rise);

  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_PointSize = max(1.0, uSize * uPixelRatio * (20.0 / -mv.z));
  gl_Position = projectionMatrix * mv;
}
`;

export const dustFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
varying float vFade;

void main() {
  float r = length(gl_PointCoord - 0.5);
  if (r > 0.5) discard;
  float a = (1.0 - r * 2.0) * uOpacity * vFade;
  gl_FragColor = vec4(uColor, 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a); // premultiplied, additive
}
`;
