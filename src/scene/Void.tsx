import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { HalfFloatType, OrthographicCamera, WebGLRenderTarget, type Mesh } from 'three';
import { damp } from '../lib/easing';
import { pointer } from '../lib/pointer';
import { scrollState } from '../lib/useScrollProgress';
import {
  createVoidCloudUniforms,
  createVoidCompositeUniforms,
  voidCloudFragment,
  voidCompositeFragment,
  voidVertex,
} from '../shaders/void';
import { createFullscreenTriangle } from './fullscreenTriangle';
import { materialArgs } from './materialArgs';

// The cloud mesh lives in the main scene so compileAsync warms its shader,
// but on its own layer: the main camera never draws it, cloudCam draws only it.
const CLOUD_LAYER = 1;
const CLOUD_SCALE = 0.25; // cloud target resolution relative to the drawing buffer
const MOUSE_DAMPING = 0.05;

export function Void() {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const dpr = useThree((s) => s.viewport.dpr);

  const geometry = useMemo(createFullscreenTriangle, []);
  // Half float: an 8-bit target would band visibly in gradients this dark.
  const target = useMemo(() => new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false }), []);
  const cloudCam = useMemo(() => {
    const cam = new OrthographicCamera();
    cam.layers.set(CLOUD_LAYER);
    return cam;
  }, []);
  const clouds = useMemo(
    () => createVoidCloudUniforms(camera.projectionMatrixInverse, camera.matrixWorld),
    [camera],
  );
  const composite = useMemo(
    () => createVoidCompositeUniforms(target.texture, camera.projectionMatrixInverse, camera.matrixWorld),
    [camera, target],
  );

  useEffect(() => {
    const w = size.width * dpr;
    const h = size.height * dpr;
    target.setSize(Math.max(1, Math.round(w * CLOUD_SCALE)), Math.max(1, Math.round(h * CLOUD_SCALE)));
    composite.uResolution.value.set(w, h);
  }, [size, dpr, target, composite]);

  useEffect(
    () => () => {
      target.dispose();
      geometry.dispose();
    },
    [target, geometry],
  );

  // Priority -1: after CameraRig (-2) has updated the camera matrices, before
  // R3F's own render of the main scene.
  useFrame(({ gl, scene, clock }, delta) => {
    const time = clock.elapsedTime;
    clouds.uTime.value = time;
    clouds.uVelocity.value = Math.abs(scrollState.velocity);
    composite.uTime.value = time;
    composite.uMouse.value.lerp(pointer, damp(MOUSE_DAMPING, delta));

    gl.setRenderTarget(target);
    gl.render(scene, cloudCam);
    gl.setRenderTarget(null);
  }, -1);

  const onCloudMesh = (mesh: Mesh | null) => mesh?.layers.set(CLOUD_LAYER);

  return (
    <>
      <mesh ref={onCloudMesh} geometry={geometry} frustumCulled={false}>
        <shaderMaterial
          vertexShader={voidVertex}
          fragmentShader={voidCloudFragment}
          args={materialArgs(clouds)}
          depthTest={false}
          depthWrite={false}
        />
      </mesh>
      <mesh geometry={geometry} frustumCulled={false} renderOrder={-1000}>
        <shaderMaterial
          vertexShader={voidVertex}
          fragmentShader={voidCompositeFragment}
          args={materialArgs(composite)}
          depthTest={false}
          depthWrite={false}
        />
      </mesh>
    </>
  );
}
