import type { IUniform, ShaderMaterialParameters } from 'three';

const cache = new WeakMap<object, [ShaderMaterialParameters]>();

/**
 * Constructor args for a JSX <shaderMaterial>, so the material keeps OUR
 * uniforms object. The `uniforms` prop is not safe here: R3F 9 copies it
 * uniform by uniform, so per-frame `u.x.value = n` writes land on the copy
 * and never reach the GPU. Cached per uniforms object because R3F rebuilds
 * the material whenever an args entry changes by reference.
 */
export function materialArgs(uniforms: Record<string, IUniform>): [ShaderMaterialParameters] {
  let args = cache.get(uniforms);
  if (!args) cache.set(uniforms, (args = [{ uniforms }]));
  return args;
}
