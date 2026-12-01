import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { beats } from '../content';
import { clamp01, expoOut } from '../lib/easing';
import { beatLocal } from '../lib/timeline';
import { scrollState } from '../lib/useScrollProgress';
import { createGroundUniforms, groundFragment, groundVertex } from '../shaders/ground';
import { materialArgs } from './materialArgs';

const foundation = beats[1]; // beats is `as const`, so this index is checked at compile time

export function Ground() {
  const uniforms = useMemo(createGroundUniforms, []);

  useFrame(() => {
    const t = beatLocal(scrollState.progress, foundation);
    uniforms.uReveal.value = expoOut(clamp01(t / 0.7)); // grid draws out over 70% of FOUNDATION
    uniforms.uPulse.value = clamp01(t / 0.5); // scan ring crosses during the first half
  });

  return (
    <mesh rotation-x={-Math.PI / 2} renderOrder={-10}>
      <planeGeometry args={[300, 300]} />
      <shaderMaterial
        vertexShader={groundVertex}
        fragmentShader={groundFragment}
        args={materialArgs(uniforms)}
        transparent
        depthWrite={false}
      />
    </mesh>
  );
}
