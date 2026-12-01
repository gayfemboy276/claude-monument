import { Canvas } from '@react-three/fiber';
import type { Tier } from '../lib/capabilities';
import { palette } from '../lib/palette';
import { CameraRig } from './CameraRig';
import { FrameDriver } from './FrameDriver';
import { Ground } from './Ground';
import { Void } from './Void';

export function Stage({ tier }: { tier: Tier }) {
  return (
    <Canvas
      dpr={tier.dpr}
      frameloop="never"
      flat // no tone mapping: the palette is authored as final colours
      gl={{ antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' }}
      camera={{ fov: 40, near: 0.1, far: 400, position: [0, 14, 62] }}
      onCreated={({ gl }) => gl.setClearColor(palette.ink)}
    >
      <FrameDriver />
      <CameraRig />
      <Void />
      <Ground />
    </Canvas>
  );
}
