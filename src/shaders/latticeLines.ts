// LATTICE LINES: every connection is one instance of a 4-vertex ribbon,
// expanded in the vertex shader to face the camera, so the whole network is a
// single draw call with real width control (GL lines are 1px everywhere).
// Light packets travel along each line with fract(along - time * speed).
import { Color } from 'three';
import { palette } from '../lib/palette';

/**
 * - uReveal  float 0..1    - lattice visibility (latticeAt(progress)); each
 *                            line grows from its start node, staggered by aSeed.
 * - uTime    float seconds - drives the packets.
 * - uSpeed   float ~0.35   - packet speed in line-lengths per second.
 * - uWidth   float world   - ribbon half-width.
 * - uLine    vec3          - resting line colour (--bone, dim).
 * - uPacket  vec3          - packet colour (--terracotta, bright: blooms in stage 7).
 */
export const createLatticeLineUniforms = () => ({
  uReveal: { value: 0 },
  uTime: { value: 0 },
  uSpeed: { value: 0.35 },
  uWidth: { value: 0.022 },
  uLine: { value: new Color(palette.bone) },
  uPacket: { value: new Color(palette.terracotta) },
});
export type LatticeLineUniforms = ReturnType<typeof createLatticeLineUniforms>;

// position.x: 0..1 along the line; position.y: -1..1 across it.
export const latticeLineVertex = /* glsl */ `
attribute vec3 aStart;
attribute vec3 aEnd;
attribute float aSeed;
uniform float uReveal;
uniform float uWidth;
varying float vAlong;
varying float vAcross;
varying float vSeed;
varying float vGrow;

void main() {
  // Lines start after the nodes have begun to appear, staggered per line.
  float grow = clamp(uReveal * 1.6 - 0.3 - aSeed * 0.5, 0.0, 1.0);
  if (grow <= 0.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  vec3 dir = aEnd - aStart;
  vec3 p = aStart + dir * position.x * grow;
  // Widen perpendicular to both the line and the view ray: always face-on.
  vec3 side = normalize(cross(dir, cameraPosition - p));
  p += side * position.y * uWidth;

  vAlong = position.x * grow;
  vAcross = position.y;
  vSeed = aSeed;
  vGrow = grow;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

export const latticeLineFragment = /* glsl */ `
uniform float uTime;
uniform float uSpeed;
uniform vec3 uLine;
uniform vec3 uPacket;
varying float vAlong;
varying float vAcross;
varying float vSeed;
varying float vGrow;

void main() {
  float core = 1.0 - abs(vAcross);
  core *= core; // soft falloff across the ribbon, no hard edge

  // The travelling band: fract() wraps the phase, so a bright head with a
  // decaying tail runs from start to end and repeats. Per-line phase offset
  // keeps the network from pulsing in lockstep.
  float band = fract(vAlong - uTime * uSpeed + vSeed * 7.0);
  float packet = smoothstep(0.85, 0.97, band) * (1.0 - smoothstep(0.97, 1.0, band));

  vec3 col = uLine * 0.22 + uPacket * packet * 1.8;
  float alpha = core * (0.5 + packet) * smoothstep(0.0, 0.2, vGrow);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  // Premultiply after encoding; the material blends additively (ONE, ONE).
  gl_FragColor = vec4(gl_FragColor.rgb * alpha, alpha);
}
`;
