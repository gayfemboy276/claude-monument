// Final grade, last in the chain. Works on linear HDR colour (the composer's
// HalfFloat buffers), before postprocessing's own sRGB encode for the screen.
//   shadows:    a small terracotta floor, strongest where luminance is ~0,
//               so pure ink reads as warm black rather than flat digital black.
//   highlights: a soft shoulder above the knee (Reinhard on the excess, so
//               the curve and its slope stay continuous at the knee), then a
//               luminance-preserving pull toward ivory: hot points end up
//               paper-white, never neon.
import { Color, Uniform } from 'three';
import { BlendFunction, Effect } from 'postprocessing';
import { palette } from '../lib/palette';

const fragment = /* glsl */ `
uniform vec3 uShadowTint;
uniform vec3 uIvory;
uniform float uLift;
uniform float uKnee;
uniform float uIvoryMix;

const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 c = inputColor.rgb;
  float l = dot(c, LUMA);

  // (1 - l)^3 confines the lift to the deep shadows; midtones barely move.
  float s = 1.0 - clamp(l, 0.0, 1.0);
  c += uShadowTint * uLift * s * s * s;

  // Shoulder: x <= k unchanged; above it the excess e maps to e / (1 + e/(1-k)),
  // which approaches (1-k) asymptotically, so the output never passes 1.0.
  vec3 e = max(c - uKnee, 0.0);
  c = min(c, vec3(uKnee)) + e / (1.0 + e / (1.0 - uKnee));

  // Hue toward ivory at the same luminance, only in the top of the range.
  float h = smoothstep(uKnee, 1.0, dot(c, LUMA));
  vec3 ivory = uIvory * (dot(c, LUMA) / dot(uIvory, LUMA));
  outputColor = vec4(mix(c, ivory, h * uIvoryMix), inputColor.a);
}
`;

export interface WarmCurveUniforms {
  uShadowTint: Uniform<Color>;
  uIvory: Uniform<Color>;
  uLift: Uniform<number>;
  uKnee: Uniform<number>;
  uIvoryMix: Uniform<number>;
}

export class WarmCurveEffect extends Effect {
  constructor() {
    // Color() converts the sRGB hex into linear, matching the buffer.
    const uniforms: WarmCurveUniforms = {
      uShadowTint: new Uniform(new Color(palette.terracotta)),
      uIvory: new Uniform(new Color(palette.paper)),
      uLift: new Uniform(0.018),
      uKnee: new Uniform(0.72),
      uIvoryMix: new Uniform(0.45),
    };
    super('WarmCurveEffect', fragment, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map<string, Uniform>(Object.entries(uniforms)),
    });
  }
}
