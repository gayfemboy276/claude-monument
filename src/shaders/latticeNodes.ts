// LATTICE NODES: the third unit archetype, instanced. Small beveled cubes with
// a terracotta core that breathes and an ivory rim. Emissive is justified
// here: CORTEX is the "thinking" beat and the nodes are the thought.
import { Color } from 'three';
import { palette } from '../lib/palette';

/**
 * - uReveal  float 0..1    - lattice visibility; nodes pop in staggered by aSeed.
 * - uTime    float seconds - breathing pulse.
 * - uCore    vec3          - node glow colour (--terracotta).
 * - uRim     vec3          - fresnel rim (--paper).
 */
export const createLatticeNodeUniforms = () => ({
  uReveal: { value: 0 },
  uTime: { value: 0 },
  uCore: { value: new Color(palette.terracotta) },
  uRim: { value: new Color(palette.paper) },
});
export type LatticeNodeUniforms = ReturnType<typeof createLatticeNodeUniforms>;

export const latticeNodeVertex = /* glsl */ `
attribute float aSeed;
uniform float uReveal;
uniform float uTime;
varying vec3 vNormal;
varying vec3 vWorld;
varying float vSeed;

void main() {
  float g = clamp(uReveal * 1.5 - aSeed * 0.5, 0.0, 1.0);
  if (g <= 0.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  g = g * g * (3.0 - 2.0 * g);
  float pulse = 1.0 + 0.12 * sin(uTime * 2.0 + aSeed * 40.0);
  vec4 world = modelMatrix * instanceMatrix * vec4(position * g * pulse, 1.0);
  vWorld = world.xyz;
  vNormal = normalize(mat3(modelMatrix * instanceMatrix) * normal);
  vSeed = aSeed;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const latticeNodeFragment = /* glsl */ `
uniform float uTime;
uniform vec3 uCore;
uniform vec3 uRim;
varying vec3 vNormal;
varying vec3 vWorld;
varying float vSeed;

void main() {
  vec3 n = normalize(vNormal);
  vec3 v = normalize(cameraPosition - vWorld);
  float fresnel = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.5);
  float breathe = 0.55 + 0.45 * sin(uTime * 1.3 + vSeed * 30.0);
  vec3 col = uCore * (0.35 + 0.65 * breathe) + uRim * fresnel * 0.8;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;
