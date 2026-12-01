import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { InstancedBufferAttribute, InstancedMesh } from 'three';
import type { Tier } from '../../lib/capabilities';
import { assemblyAt } from '../../lib/timeline';
import { scrollState } from '../../lib/useScrollProgress';
import { createStructureMaterial, createStructureShared, type StructureShared } from '../../shaders/structure';
import { HeroPieces } from './HeroPieces';
import { generateLayout, type UnitBatch } from './layout';
import { createUnitGeometry, unitHalfExtents, type UnitKind } from './unitGeometry';

const SEED = 1729;

function createUnitMesh(kind: UnitKind, batch: UnitBatch, shared: StructureShared) {
  const geometry = createUnitGeometry(kind);
  geometry.setAttribute('aOrder', new InstancedBufferAttribute(batch.order, 1));
  geometry.setAttribute('aSeed', new InstancedBufferAttribute(batch.seed, 1));
  geometry.setAttribute('aLift', new InstancedBufferAttribute(batch.lift, 1));
  const mesh = new InstancedMesh(geometry, createStructureMaterial(shared, unitHalfExtents(kind)), batch.count);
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
    const meshes = [createUnitMesh('plate', layout.plates, shared), createUnitMesh('column', layout.columns, shared)];
    if (import.meta.env.DEV) {
      const total = layout.plates.count + layout.columns.count;
      console.info(`Monument: ${total} instances (${tier.kind})`);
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

  useFrame(() => {
    built.shared.uAssembly.value = assemblyAt(scrollState.progress);
  });

  return (
    <>
      {built.meshes.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
      <HeroPieces shared={built.shared} top={built.layout.top} />
    </>
  );
}
