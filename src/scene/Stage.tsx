import { useCallback, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import type { Tier } from '../lib/capabilities';
import { palette } from '../lib/palette';
import { CameraRig } from './CameraRig';
import { Dust } from './Dust';
import { FrameDriver } from './FrameDriver';
import { Ground } from './Ground';
import { PostFX } from './PostFX';
import { Monument } from './monument/Monument';
import { Void } from './Void';

export function Stage({ tier }: { tier: Tier }) {
  // Warmup phase flag, flipped once; never touched by the render loop.
  const [structure, setStructure] = useState(false);
  const onFirstFrame = useCallback(() => setStructure(true), []);

  return (
    <Canvas
      dpr={tier.dpr}
      frameloop="never"
      flat // no tone mapping: the palette is authored as final colours
      gl={{ antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' }}
      camera={{ fov: 40, near: 0.1, far: 400, position: [0, 14, 62] }}
      onCreated={({ gl }) => gl.setClearColor(palette.ink)}
    >
      <FrameDriver structure={structure} onFirstFrame={onFirstFrame} />
      <CameraRig />
      <Void />
      <Ground />
      <Dust tier={tier} />
      {structure && <Monument tier={tier} />}
      <PostFX tier={tier} />
    </Canvas>
  );
}
