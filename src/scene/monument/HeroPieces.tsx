// The four non-instanced pieces, built with denser geometry for close-ups:
// the shard that floats alone in the VOID and lands as the capstone at the end
// of ASCENT, and three crown blades that arrive with the last storey.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Euler, Mesh, MathUtils, OctahedronGeometry, Quaternion, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { beats } from '../../content';
import { clamp01, spring } from '../../lib/easing';
import { assemblyAt, beatLocal } from '../../lib/timeline';
import { scrollState } from '../../lib/useScrollProgress';
import { createStructureMaterial, type StructureShared } from '../../shaders/structure';

const ascent = beats[2];
const BLADE = { w: 0.45, h: 3.6, d: 1.5 };
const NO_SEAMS = new Vector3(1e3, 1e3, 1e3); // a faceted shard has no box edges to light

interface Props {
  shared: StructureShared;
  top: number;
}

export function HeroPieces({ shared, top }: Props) {
  const pieces = useMemo(() => {
    const shardGeometry = new OctahedronGeometry(1, 0).scale(0.55, 1.9, 0.55);
    const shardMaterial = createStructureMaterial(shared, NO_SEAMS, { hero: true, explodeScale: 0 });
    const shard = new Mesh(shardGeometry, shardMaterial);

    const bladeGeometry = new RoundedBoxGeometry(BLADE.w, BLADE.h, BLADE.d, 4, 0.08);
    const bladeMaterial = createStructureMaterial(shared, new Vector3(BLADE.w / 2, BLADE.h / 2, BLADE.d / 2), { hero: true });
    const blades = [0, 1, 2].map((i) => {
      const theta = 0.3 + (i / 3) * Math.PI * 2;
      const blade = new Mesh(bladeGeometry, bladeMaterial);
      blade.position.set(Math.cos(theta) * 1.3, top + BLADE.h / 2, Math.sin(theta) * 1.3);
      blade.rotation.y = Math.PI / 2 - theta;
      return blade;
    });

    return { shard, shardGeometry, shardMaterial, blades, bladeGeometry, bladeMaterial };
  }, [shared, top]);

  useEffect(
    () => () => {
      pieces.shardGeometry.dispose();
      pieces.shardMaterial.dispose();
      pieces.bladeGeometry.dispose();
      pieces.bladeMaterial.dispose();
    },
    [pieces],
  );

  const tmp = useRef({ spin: new Quaternion(), rest: new Quaternion(), euler: new Euler() });

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const p = scrollState.progress;
    const { shard, bladeMaterial } = pieces;

    bladeMaterial.uniforms.uArrive.value = clamp01((assemblyAt(p) - 0.86) / 0.1);
    const present = shared.uDissolve.value < 1; // gone in the finale: skip the draw calls
    shard.visible = present;
    for (const blade of pieces.blades) blade.visible = present;

    // Shard: hovers at eye level in the VOID, rises ahead of the build through
    // ASCENT, then drops onto the crown with the same spring as the instances.
    const tA = beatLocal(p, ascent);
    const land = spring(clamp01((tA - 0.82) / 0.18));
    const bob = Math.sin(t * 0.6) * 0.35;
    const hoverY = MathUtils.lerp(12, top + 6, MathUtils.smoothstep(tA, 0, 0.8)) + bob;
    shard.position.set(0, MathUtils.lerp(hoverY, top + 3.4, land), 0);

    // Slerp from a slow tumble to upright, so landing never snaps the angle.
    const { spin, rest, euler } = tmp.current;
    spin.setFromEuler(euler.set(0.25 * Math.sin(t * 0.21), t * 0.2, 0.12));
    shard.quaternion.slerpQuaternions(spin, rest, clamp01(land));
  });

  return (
    <>
      <primitive object={pieces.shard} />
      {pieces.blades.map((blade) => (
        <primitive key={blade.uuid} object={blade} />
      ))}
    </>
  );
}
