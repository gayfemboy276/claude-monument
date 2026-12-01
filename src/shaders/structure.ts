// STRUCTURE MATERIAL: matte, chalky, archival. Light comes from shading and a
// thin warm rim; emissive lives only in the seams, the arrival flash and the
// dissolve edge. Animation is entirely in the vertex shader: each instance
// derives its own arrival from one uniform, so the CPU never touches an
// instance after layout.
import { Color, ShaderMaterial, Vector3 } from 'three';
import { palette } from '../lib/palette';
import { noiseGLSL } from './common/noise';

/**
 * Shared by every structure material (one object, referenced by all, set once
 * per frame).
 * - uAssembly  float 0..1  - build progress. Instance i arrives over
 *                            [aOrder, aOrder + uWindow]. Driven by
 *                            FOUNDATION (0..0.2) then ASCENT (0.2..1).
 * - uWindow    float ~0.08 - how much of uAssembly one arrival spans.
 * - uDissolve  float 0..1  - noise threshold; fragments below it are cut,
 *                            with a hot band ~0.03 wide at the cut. FINALE.
 * - uSeamBase  float ~0.12 - resting seam glow once a piece has landed.
 * - uLightDir  vec3        - key light direction (world, towards the light).
 * - uKey/uSky/uGround vec3 - key colour and hemisphere ambient pair.
 * - uConcrete/uConcreteShade vec3 - albedo range for the mottling.
 * - uRim       vec3        - fresnel rim colour (terracotta).
 * - uSeam      vec3        - seam / flash / dissolve-edge colour.
 */
export const createStructureShared = () => {
  const bone = new Color(palette.bone);
  return {
    uAssembly: { value: 0 },
    uWindow: { value: 0.08 },
    uDissolve: { value: 0 },
    uSeamBase: { value: 0.12 },
    uLightDir: { value: new Vector3(0.55, 0.8, 0.35).normalize() },
    uKey: { value: bone.clone().multiplyScalar(0.95) },
    uSky: { value: new Color(palette.stone).multiplyScalar(0.55) },
    uGround: { value: new Color(palette.ink2) },
    uConcrete: { value: bone.clone().multiplyScalar(0.9) },
    uConcreteShade: { value: new Color().lerpColors(bone, new Color(palette.stone), 0.5) },
    uRim: { value: new Color(palette.terracotta) },
    uSeam: { value: new Color(palette.terracotta) },
  };
};
export type StructureShared = ReturnType<typeof createStructureShared>;

/**
 * Per material.
 * - uHalf    vec3      - half extents of the unit geometry (local units); edges
 *                         are found from it. Huge = no seams (faceted heroes).
 * - uDrop    float     - world units a lifting piece falls from.
 * - uArrive  float 0..1 - HERO only: arrival, set from JS (no instance attributes).
 */
export const createStructureUniforms = (shared: StructureShared, half: Vector3) => ({
  ...shared,
  uHalf: { value: half },
  uDrop: { value: 3.2 },
  uArrive: { value: 1 },
});
export type StructureUniforms = ReturnType<typeof createStructureUniforms>;

export const structureVertex = /* glsl */ `
uniform float uAssembly;
uniform float uWindow;
uniform float uDrop;
uniform float uArrive;
uniform vec3 uHalf;
#ifndef HERO
attribute float aOrder; // 0..1, when this instance starts arriving
attribute float aSeed;  // 0..1, stable per-instance random
attribute float aLift;  // 0 = extrudes from its base, 1 = drops in from above
#endif
varying vec3 vLocal;
varying vec3 vLocalNormal;
varying vec3 vWorld;
varying vec3 vNormal;
varying float vArrive;
varying float vSeed;

// Damped spring step: s(0) = 0, peaks ~1.17 near a = 0.35, settles to ~1.006
// at a = 1. Driven by scroll, so it plays backwards just as well.
float spring(float a) {
  return 1.0 - exp(-5.0 * a) * cos(9.0 * a);
}

void main() {
#ifdef HERO
  float a = uArrive;
  float seed = 0.5;
  float lift = 0.0;
#else
  float a = clamp((uAssembly - aOrder) / uWindow, 0.0, 1.0);
  float seed = aSeed;
  float lift = aLift;
#endif
  vArrive = a;
  vSeed = seed;

  // Not built yet: emit a vertex outside the clip volume so nothing rasterises.
  if (a <= 0.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }

  float s = spring(a);
  vec3 p = position;
  // Extruders grow upward from their own base face; droppers keep full height.
  float grow = mix(s, 1.0, lift);
  p.y = -uHalf.y + (p.y + uHalf.y) * grow;

  mat4 m = modelMatrix;
#ifdef USE_INSTANCING
  m = m * instanceMatrix;
#endif
  vec4 world = m * vec4(p, 1.0);
  world.y += (1.0 - s) * uDrop * lift;

  vLocal = position;
  vLocalNormal = normal;
  vWorld = world.xyz;
  vNormal = normalize(mat3(m) * normal);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const structureFragment = /* glsl */ `
uniform float uDissolve;
uniform float uSeamBase;
uniform vec3 uHalf;
uniform vec3 uLightDir;
uniform vec3 uKey;
uniform vec3 uSky;
uniform vec3 uGround;
uniform vec3 uConcrete;
uniform vec3 uConcreteShade;
uniform vec3 uRim;
uniform vec3 uSeam;
varying vec3 vLocal;
varying vec3 vLocalNormal;
varying vec3 vWorld;
varying vec3 vNormal;
varying float vArrive;
varying float vSeed;
${noiseGLSL}

// Triplanar: project the local position onto the three axis planes and blend
// the 2D lookups by how squarely the surface faces each axis. Local space, so
// the grain is printed onto each piece and travels with it.
float triplanar(vec3 p, vec3 n) {
  vec3 w = pow(abs(n), vec3(4.0));
  w /= dot(w, vec3(1.0));
  return vnoise2(p.yz) * w.x + vnoise2(p.zx) * w.y + vnoise2(p.xy) * w.z;
}

void main() {
  // Edges are where two faces meet: of the three distances to the faces, the
  // middle one is the distance to the nearest edge (sum - min - max).
  vec3 d = uHalf - abs(vLocal);
  float edgeDist = d.x + d.y + d.z - min(d.x, min(d.y, d.z)) - max(d.x, max(d.y, d.z));

  // Wireframe -> solid: while arriving, keep only a band along the edges and
  // widen it until it covers the faces.
  float solid = smoothstep(0.35, 0.9, vArrive);
  if (solid < 1.0 && edgeDist > mix(0.025, 1.5, solid)) discard;

  // Dissolve: two octaves of world-space noise against the threshold.
  float dn = vnoise(vWorld * 0.55 + 3.1) * 0.7 + vnoise(vWorld * 2.3) * 0.3;
  if (dn < uDissolve) discard;
  float burn = (1.0 - smoothstep(0.0, 0.03, dn - uDissolve)) * step(0.001, uDissolve);

  vec3 n = normalize(vNormal);
  vec3 v = normalize(cameraPosition - vWorld);

  float chalk = triplanar(vLocal * 14.0, vLocalNormal);
  float mottle = triplanar(vLocal * 1.7 + vSeed * 13.0, vLocalNormal);
  vec3 albedo = mix(uConcreteShade, uConcrete, mottle) * (0.93 + 0.14 * vSeed) * (0.9 + 0.2 * chalk);

  // Wrapped Lambert keeps the shadow side soft like paper; low, broad
  // specular reads as chalk rather than plastic.
  float wrap = clamp((dot(n, uLightDir) + 0.25) / 1.25, 0.0, 1.0);
  vec3 hemi = mix(uGround, uSky, n.y * 0.5 + 0.5);
  float spec = pow(max(dot(n, normalize(uLightDir + v)), 0.0), 20.0) * 0.05;

  // Cheap occlusion in place of shadow maps: darker near the ground and
  // inside the hollow core.
  float ao = mix(0.5, 1.0, smoothstep(0.0, 3.0, vWorld.y))
           * mix(0.55, 1.0, smoothstep(1.2, 3.2, length(vWorld.xz)));

  vec3 col = (albedo * (uKey * wrap + hemi) + spec) * ao;

  float fresnel = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 5.0);
  col += uRim * fresnel * 0.4;

  float seam = 1.0 - smoothstep(0.0, 0.035, edgeDist);
  float flash = exp(-pow((vArrive - 0.75) / 0.14, 2.0)); // brief, as the piece lands
  float wire = 1.0 - solid;
  col += uSeam * seam * (uSeamBase + flash * 1.6 + wire * 0.9);
  col += uSeam * burn * 2.0;

  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

export function createStructureMaterial(
  shared: StructureShared,
  half: Vector3,
  hero = false,
): ShaderMaterial & { uniforms: StructureUniforms } {
  const material = new ShaderMaterial({
    vertexShader: structureVertex,
    fragmentShader: structureFragment,
    uniforms: createStructureUniforms(shared, half),
    defines: hero ? { HERO: '' } : {},
  });
  return material as ShaderMaterial & { uniforms: StructureUniforms };
}
