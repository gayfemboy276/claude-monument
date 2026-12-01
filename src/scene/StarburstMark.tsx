import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Mesh, Texture, Vector3 } from 'three';
import { markAt } from '../lib/timeline';
import { scrollState } from '../lib/useScrollProgress';
import { createStarburstUniforms, starburstFragment, starburstVertex } from '../shaders/starburst';
import { materialArgs } from './materialArgs';

interface Props {
  texture: Texture;
  center: Vector3;
  size: number;
}

/** The finished mark: a flat quad facing +z, where the final camera key looks from. */
export function StarburstMark({ texture, center, size }: Props) {
  const uniforms = useMemo(() => createStarburstUniforms(texture), [texture]);
  const mesh = useRef<Mesh>(null);

  useFrame(() => {
    const reveal = markAt(scrollState.progress);
    uniforms.uReveal.value = reveal;
    if (mesh.current) mesh.current.visible = reveal > 0;
  });

  return (
    <mesh ref={mesh} position={center} renderOrder={10}>
      <planeGeometry args={[size, size]} />
      <shaderMaterial
        vertexShader={starburstVertex}
        fragmentShader={starburstFragment}
        args={materialArgs(uniforms)}
        transparent
        depthWrite={false}
      />
    </mesh>
  );
}
