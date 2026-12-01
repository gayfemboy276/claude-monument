import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { InstancedBufferAttribute, InstancedMesh, Vector3 } from 'three';
import type { Tier } from '../../lib/capabilities';
import { assemblyAt, dissolveAt, explodeAt, warmthAt } from '../../lib/timeline';
import { scrollState } from '../../lib/useScrollProgress';
import { MARK_SPAN } from '../../shaders/starburst';
import { createStructureMaterial, createStructureShared, type StructureShared } from '../../shaders/structure';
import { FinaleParticles } from '../FinaleParticles';
import { StarburstMark } from '../StarburstMark';
import { useMarkTexture } from '../useMarkTexture';
import { HeroPieces } from './HeroPieces';
import { Lattice } from './Lattice';
import { generateLayout, type UnitBatch } from './layout';
import { createUnitGeometry, unitHalfExtents, type UnitKind } from './unitGeometry';

const SEED = 1729;
// The mark hangs above the tower's centre, square to the final camera key
// (CameraRig: from +z, looking at y = 19). 9 world units across the viewBox.
const MARK_CENTER = new Vector3(0, 22, 0);
const MARK_SIZE = (9 / 100) * MARK_SPAN;

function createUnitMesh(kind: UnitKind, batch: UnitBatch, shared: StructureShared, explodeScale: number) {
  const geometry = createUnitGeometry(kind);
  geometry.setAttribute('aOrder', new InstancedBufferAttribute(batch.order, 1));
  geometry.setAttribute('aSeed', new InstancedBufferAttribute(batch.seed, 1));
  geometry.setAttribute('aLift', new InstancedBufferAttribute(batch.lift, 1));
  const material = createStructureMaterial(shared, unitHalfExtents(kind), { explodeScale });
  const mesh = new InstancedMesh(geometry, material, batch.count);
  mesh.instanceMatrix.array.set(batch.matrices);
  mesh.instanceMatrix.needsUpdate = true;
  // Pieces are displaced in the vertex shader, so CPU bounds would be wrong;
  // the tower is in frame for the whole page anyway.
  mesh.frustumCulled = false;
  return mesh;
}

export function Monument({ tier }: { tier: Tier }) {
  const built = useMemo(() => {
    const layout = generateLayout({ seed: SEED, density: tier.kind === 'full' ? 1 : 0.6 });
    const shared = createStructureShared();
    shared.uCoreY.value = layout.top / 2;
    const meshes = [
      createUnitMesh('plate', layout.plates, shared, 1),
      // The core stays nearly put when the shell blows out: it is the spine the lattice hangs on.
      createUnitMesh('column', layout.columns, shared, 0.15),
    ];
    if (import.meta.env.DEV) {
      const total = layout.plates.count + layout.columns.count;
      console.info(
        `Monument: ${total} instances, ${layout.lattice.nodeCount} nodes, ${layout.lattice.edgeCount} edges (${tier.kind})`,
      );
      if (tier.kind === 'full') console.assert(total >= 600 && total <= 1200, 'Monument: instance count outside 600-1200');
    }
    return { layout, shared, meshes };
  }, [tier.kind]);

  useEffect(
    () => () => {
      for (const mesh of built.meshes) {
        mesh.geometry.dispose();
        mesh.material.dispose();
        mesh.dispose();
      }
    },
    [built],
  );

  const markTexture = useMarkTexture();

  useFrame(() => {
    const p = scrollState.progress;
    const dissolve = dissolveAt(p);
    built.shared.uAssembly.value = assemblyAt(p);
    built.shared.uExplode.value = explodeAt(p);
    built.shared.uWarmth.value = warmthAt(p);
    built.shared.uDissolve.value = dissolve;
    // Fully dissolved: every fragment would discard, so skip the draw calls.
    for (const mesh of built.meshes) mesh.visible = dissolve < 1;
  });

  return (
    <>
      {built.meshes.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
      <HeroPieces shared={built.shared} top={built.layout.top} />
      <Lattice lattice={built.layout.lattice} />
      <FinaleParticles
        tier={tier}
        texture={markTexture}
        markCenter={MARK_CENTER}
        markSize={MARK_SIZE}
        towerTop={built.layout.top}
        towerRadius={built.layout.topRadius + 1}
      />
      <StarburstMark texture={markTexture} center={MARK_CENTER} size={MARK_SIZE} />
    </>
  );
}
