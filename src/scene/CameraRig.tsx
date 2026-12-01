import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CatmullRomCurve3, MathUtils, PerspectiveCamera, Vector2, Vector3 } from 'three';
import { clamp01, damp } from '../lib/easing';
import { pointer } from '../lib/pointer';
import { scrollState } from '../lib/useScrollProgress';

type V3 = readonly [number, number, number];
interface Key {
  p: number;
  pos: V3;
  look: V3;
}

// A key on a circle around the tower's vertical axis. theta is measured from
// +z toward +x, so theta = 0 (or 2*pi) looks straight down -z at the front face.
const orbit = (p: number, theta: number, radius: number, y: number, lookY: number): Key => ({
  p,
  pos: [Math.sin(theta) * radius, y, Math.cos(theta) * radius],
  look: [0, lookY, 0],
});

// One continuous camera move. Keys sit at beat boundaries plus extra keys
// wherever the path curves hard (the ASCENT orbit), because Catmull-Rom only
// approximates a circle well with ~45 degree spacing.
const KEYS: readonly Key[] = [
  { p: 0.0, pos: [0, 14, 62], look: [0, 12, 0] }, // VOID: far and level
  { p: 0.06, pos: [3, 11, 50], look: [0, 9, 0] },
  orbit(0.12, 0.25, 34, 5, 3), // FOUNDATION: descend...
  orbit(0.21, 0.45, 22, 1.6, 4.5), // ...low, tilted up at the base
  orbit(0.3, 0.6, 18, 3, 6),
  orbit(0.3625, 1.385, 18, 6.5, 8.5), // ASCENT: 180 degree crane-orbit, rising with the floors
  orbit(0.425, 2.17, 18.5, 10.5, 11.5),
  orbit(0.4875, 2.955, 19, 15, 14.5),
  orbit(0.55, 3.74, 19, 19, 17),
  orbit(0.63, 4.05, 14, 15.5, 13.5), // CORTEX: push in to the lattice, just outside the exploded shell
  orbit(0.72, 4.45, 15, 14.5, 13),
  orbit(0.8, 5.1, 20, 16, 12.5), // REASSEMBLY: ease back out
  orbit(0.88, 5.8, 27, 19, 13),
  orbit(0.94, 6.15, 36, 22, 17), // FINALE: back and up, squaring onto the mark
  orbit(1.0, Math.PI * 2, 40, 21, 19),
];

const BASE_FOV = 40; // degrees, vertical, at landscape aspect
const FOV_PUSH = 5; // extra degrees at full scroll velocity
const MOUSE_MAX = MathUtils.degToRad(3);
const MOUSE_DAMPING = 0.04;
const TEXT_CLEARANCE = 0.16; // fraction of width the tower shifts right on landscape

/**
 * Global progress -> curve parameter. CatmullRomCurve3.getPoint(t) hits
 * control point k exactly at t = k / (n - 1), so we find the key segment that
 * contains p and interpolate linearly inside it. Keys keep their scroll
 * positions no matter how far apart they are in space.
 */
function curveParam(p: number): number {
  let k = 0;
  while (k < KEYS.length - 2 && p >= KEYS[k + 1]!.p) k++;
  const a = KEYS[k]!;
  const b = KEYS[k + 1]!;
  return (k + clamp01((p - a.p) / (b.p - a.p))) / (KEYS.length - 1);
}

export function CameraRig() {
  const curves = useMemo(
    () => ({
      // Centripetal parameterisation avoids cusps and overshoot loops where
      // keys are unevenly spaced (the push-in at CORTEX).
      pos: new CatmullRomCurve3(KEYS.map((k) => new Vector3(...k.pos)), false, 'centripetal'),
      look: new CatmullRomCurve3(KEYS.map((k) => new Vector3(...k.look)), false, 'centripetal'),
    }),
    [],
  );
  const tmp = useRef({ pos: new Vector3(), look: new Vector3(), mouse: new Vector2() });

  useEffect(() => {
    if (import.meta.env.DEV) {
      console.assert(KEYS.every((k, i) => i === 0 || k.p > KEYS[i - 1]!.p), 'CameraRig: keys must be ordered by p');
      console.assert(curveParam(0) === 0 && curveParam(1) === 1, 'CameraRig: curveParam endpoints');
    }
  }, []);

  useFrame((state, delta) => {
    const cam = state.camera;
    if (!(cam instanceof PerspectiveCamera)) return;
    const { pos, look, mouse } = tmp.current;
    const p = scrollState.progress;

    const t = curveParam(p);
    curves.pos.getPoint(t, pos);
    curves.look.getPoint(t, look);
    cam.position.copy(pos);
    cam.lookAt(look);

    // Mouse: a few degrees of head turn after the lookAt, heavily damped.
    mouse.lerp(pointer, damp(MOUSE_DAMPING, delta));
    cam.rotateY(-mouse.x * MOUSE_MAX);
    cam.rotateX(mouse.y * MOUSE_MAX);

    // Portrait: widen vertical FOV so the horizontal framing holds (capped so
    // tall phones don't go fisheye). Velocity adds a slight push.
    const aspect = state.size.width / state.size.height;
    const fit = aspect < 1 ? Math.min(1 / aspect, 1.9) : 1;
    const baseFov = MathUtils.radToDeg(2 * Math.atan(Math.tan(MathUtils.degToRad(BASE_FOV / 2)) * fit));
    cam.fov = baseFov + Math.abs(scrollState.velocity) * FOV_PUSH;

    // Landscape: shift the projection (not the camera) so the tower sits right
    // of the text column; recentre for the finale mark. filmOffset moves the
    // frustum by skew / filmWidth of the near-plane half-extent, so to move
    // the image by a fraction f of screen width: skew = -f * filmWidth * 2 tan(fov/2) * aspect.
    const shift = aspect > 1.1 ? TEXT_CLEARANCE * (1 - MathUtils.smoothstep(p, 0.88, 0.96)) : 0;
    cam.filmOffset = -shift * cam.getFilmWidth() * 2 * Math.tan(MathUtils.degToRad(cam.fov / 2)) * aspect;

    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }, -2);

  return null;
}
