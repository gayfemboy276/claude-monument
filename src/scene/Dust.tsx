import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { AdditiveBlending, BufferAttribute, BufferGeometry } from 'three';
import type { Tier } from '../lib/capabilities';
import { createDustUniforms, dustFragment, dustVertex } from '../shaders/dust';
import { materialArgs } from './materialArgs';

const COUNT = { full: 20000, mobile: 6000 } as const;

export function Dust({ tier }: { tier: Tier }) {
  const dpr = useThree((s) => s.viewport.dpr);
  const uniforms = useMemo(createDustUniforms, []);
  const geometry = useMemo(() => {
    const n = COUNT[tier.kind];
    const g = new BufferGeometry();
    // Seeds only: the shader turns them into positions.
    g.setAttribute('position', new BufferAttribute(Float32Array.from({ length: n * 3 }, Math.random), 3));
    g.setAttribute('aSeed', new BufferAttribute(Float32Array.from({ length: n }, Math.random), 1));
    return g;
  }, [tier.kind]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame(({ clock }) => {
    uniforms.uTime.value = clock.elapsedTime;
    uniforms.uPixelRatio.value = dpr;
  });

  return (
    <points geometry={geometry} frustumCulled={false}>
      <shaderMaterial
        vertexShader={dustVertex}
        fragmentShader={dustFragment}
        args={materialArgs(uniforms)}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
        premultipliedAlpha
      />
    </points>
  );
}
