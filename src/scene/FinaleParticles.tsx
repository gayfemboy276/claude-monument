import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { AdditiveBlending, BufferAttribute, BufferGeometry, type Points, type Texture, type Vector3 } from 'three';
import type { Tier } from '../lib/capabilities';
import { finaleAt, markAt } from '../lib/timeline';
import { scrollState } from '../lib/useScrollProgress';
import { createFinaleUniforms, finaleFragment, finaleVertex } from '../shaders/finale';
import sdf from '../shaders/markSdf.json';
import { materialArgs } from './materialArgs';

const COUNT = { full: 80000, mobile: 20000 } as const;

interface Props {
  tier: Tier;
  texture: Texture;
  markCenter: Vector3;
  markSize: number;
  towerTop: number;
  towerRadius: number;
}

export function FinaleParticles({ tier, texture, markCenter, markSize, towerTop, towerRadius }: Props) {
  const dpr = useThree((s) => s.viewport.dpr);
  const points = useRef<Points>(null);

  const uniforms = useMemo(() => {
    const u = createFinaleUniforms(texture, sdf.range);
    u.uMarkCenter.value.copy(markCenter);
    u.uMarkSize.value = markSize;
    u.uTowerTop.value = towerTop;
    u.uTowerRadius.value = towerRadius;
    return u;
  }, [texture, markCenter, markSize, towerTop, towerRadius]);

  const geometry = useMemo(() => {
    const n = COUNT[tier.kind];
    const g = new BufferGeometry();
    // Seeds only: start, target and path are all derived in the vertex shader.
    g.setAttribute('position', new BufferAttribute(Float32Array.from({ length: n * 3 }, Math.random), 3));
    g.setAttribute('aSeed', new BufferAttribute(Float32Array.from({ length: n }, Math.random), 1));
    return g;
  }, [tier.kind]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame(({ clock }) => {
    const p = scrollState.progress;
    const finale = finaleAt(p);
    uniforms.uFinale.value = finale;
    uniforms.uFade.value = markAt(p);
    uniforms.uTime.value = clock.elapsedTime;
    uniforms.uPixelRatio.value = dpr;
    if (points.current) points.current.visible = finale > 0; // no draw call before the finale
  });

  return (
    <points ref={points} geometry={geometry} frustumCulled={false}>
      <shaderMaterial
        vertexShader={finaleVertex}
        fragmentShader={finaleFragment}
        args={materialArgs(uniforms)}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
        premultipliedAlpha
      />
    </points>
  );
}
