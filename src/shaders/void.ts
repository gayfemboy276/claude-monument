// VOID BACKGROUND, two passes:
//   1. clouds: fbm-warped noise sampled on view rays, rendered into a
//      quarter-resolution half-float target. The clouds are low-frequency, so
//      shading 1/16th of the pixels is invisible and saves ~94% of the cost.
//   2. composite: full resolution; upsamples the clouds, adds a hash starfield
//      that stays crisp, mouse parallax and dithering against 8-bit banding.
// Both read the camera's own matrices, so the void rotates with the camera
// orbit and reads as one space rather than a flat backdrop.
import { Color, Matrix4, Vector2, type Texture } from 'three';
import { palette } from '../lib/palette';
import { noiseGLSL } from './common/noise';

/**
 * Cloud pass uniforms.
 * - uTime      float  seconds, unbounded  - clock; drift is ~0.012 units/s
 * - uVelocity  float  0..1                - |scroll velocity|, lifts brightness
 * - uProjInv   mat4   camera.projectionMatrixInverse (shared reference)
 * - uCamWorld  mat4   camera.matrixWorld (shared reference)
 * - uInk       vec3   base void colour (--ink)
 * - uWarm      vec3   cloud tint (--clay)
 */
export const createVoidCloudUniforms = (camProjInv: Matrix4, camWorld: Matrix4) => ({
  uTime: { value: 0 },
  uVelocity: { value: 0 },
  uProjInv: { value: camProjInv },
  uCamWorld: { value: camWorld },
  uInk: { value: new Color(palette.ink) },
  uWarm: { value: new Color(palette.clay) },
});
export type VoidCloudUniforms = ReturnType<typeof createVoidCloudUniforms>;

/**
 * Composite pass uniforms.
 * - uClouds     sampler2D  the cloud target's texture
 * - uTime       float      seconds - star twinkle
 * - uMouse      vec2       -1..1, damped pointer - parallax of a few px
 * - uResolution vec2       drawing-buffer pixels
 * - uProjInv / uCamWorld   as above
 */
export const createVoidCompositeUniforms = (clouds: Texture, camProjInv: Matrix4, camWorld: Matrix4) => ({
  uClouds: { value: clouds },
  uTime: { value: 0 },
  uMouse: { value: new Vector2() },
  uResolution: { value: new Vector2(1, 1) },
  uProjInv: { value: camProjInv },
  uCamWorld: { value: camWorld },
});
export type VoidCompositeUniforms = ReturnType<typeof createVoidCompositeUniforms>;

// Fullscreen triangle at the far plane. Unprojecting the clip-space corner
// through the inverse projection gives a view-space ray (this also honours
// filmOffset and aspect); rotating by the camera's world matrix makes it a
// world-space direction.
export const voidVertex = /* glsl */ `
uniform mat4 uProjInv;
uniform mat4 uCamWorld;
varying vec3 vDir;
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  vec4 view = uProjInv * vec4(position.xy, 1.0, 1.0);
  vDir = mat3(uCamWorld) * (view.xyz / view.w);
  gl_Position = vec4(position.xy, 1.0, 1.0);
}
`;

export const voidCloudFragment = /* glsl */ `
uniform float uTime;
uniform float uVelocity;
uniform vec3 uInk;
uniform vec3 uWarm;
varying vec3 vDir;
${noiseGLSL}

void main() {
  vec3 d = normalize(vDir);
  float t = uTime * 0.012;

  // Domain warp: offset the lookup by another fbm field. This is what turns
  // blobby noise into stretched, folded, smoke-like structure.
  vec3 p = d * 2.4;
  vec3 warp = vec3(
    fbm(p + vec3(0.0, t, 0.0), 3),
    fbm(p + vec3(5.2, 1.3 - t, 2.8), 3),
    fbm(p + vec3(1.7, 9.2, t * 0.7), 3)
  );

  // Two shells along the ray at different scales: the parallax between them
  // reads as depth, a cheap stand-in for marching a real volume.
  float nearShell = fbm(p * vec3(1.0, 2.8, 1.0) + warp * 1.9, 4);
  float farShell = fbm(p * vec3(0.6, 1.9, 0.6) + warp * 1.2 + 11.0, 4);
  float density = mix(farShell, nearShell, 0.6);

  // Concentrate the clouds into a wavering band around the horizon so the
  // sky has a direction instead of uniform fog.
  float band = exp(-pow((d.y - 0.08 + 0.18 * (warp.x - 0.5)) * 2.4, 2.0));
  float cloud = smoothstep(0.38, 0.82, density) * (0.35 + 0.65 * band);

  // Deliberately tiny range: the void stays near-black and warm.
  float lift = 1.0 + uVelocity * 0.6;
  vec3 col = uInk * (0.82 + 0.25 * farShell);
  col = mix(col, uWarm, cloud * 0.075 * lift);
  gl_FragColor = vec4(col, 1.0); // linear; the composite pass encodes to sRGB
}
`;

export const voidCompositeFragment = /* glsl */ `
uniform sampler2D uClouds;
uniform float uTime;
uniform vec2 uMouse;
uniform vec2 uResolution;
varying vec3 vDir;
varying vec2 vUv;
${noiseGLSL}

// Stars: hash the 3D cell a ray passes through. ~0.35% of cells hold a star
// at a random point inside; distance to it gives a ~1px soft dot. Cells live
// on direction space, so stars are fixed to the world and wheel with the camera.
float stars(vec3 d) {
  vec3 p = d * 190.0;
  vec3 id = floor(p);
  float h = hash13(id);
  if (h < 0.9965) return 0.0;
  vec3 star = vec3(hash13(id + 1.3), hash13(id + 7.1), hash13(id + 3.7)) * 0.6 + 0.2;
  float dist = length(fract(p) - star);
  float twinkle = 0.65 + 0.35 * sin(uTime * (1.0 + h * 3.0) + h * 40.0);
  return smoothstep(0.09, 0.0, dist) * twinkle * (h - 0.9965) / 0.0035;
}

void main() {
  vec2 parallax = uMouse * (5.0 / uResolution); // a few pixels, no more
  vec3 col = texture2D(uClouds, vUv + parallax).rgb;

  vec3 d = normalize(vDir);
  col += vec3(0.95, 0.88, 0.80) * stars(d + vec3(parallax * 0.4, 0.0)) * 0.55;

  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  // +-0.5 LSB of noise, after encoding, breaks up 8-bit banding in the near-blacks.
  gl_FragColor.rgb += (hash12(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) / 255.0;
}
`;
