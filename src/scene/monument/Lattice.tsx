// The CORTEX interior: instanced nodes + one instanced ribbon mesh for every
// connection. Two draw calls for the whole network.
import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending,
  BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  ShaderMaterial,
} from 'three';
import { latticeAt } from '../../lib/timeline';
import { scrollState } from '../../lib/useScrollProgress';
import { createLatticeLineUniforms, latticeLineFragment, latticeLineVertex } from '../../shaders/latticeLines';
import { createLatticeNodeUniforms, latticeNodeFragment, latticeNodeVertex } from '../../shaders/latticeNodes';
import type { LatticeData } from './layout';
import { createUnitGeometry } from './unitGeometry';

function createNodes(lattice: LatticeData) {
  const geometry = createUnitGeometry('node', 2);
  geometry.setAttribute('aSeed', new InstancedBufferAttribute(lattice.nodeSeed, 1));
  const uniforms = createLatticeNodeUniforms();
  const material = new ShaderMaterial({ vertexShader: latticeNodeVertex, fragmentShader: latticeNodeFragment, uniforms });
  const mesh = new InstancedMesh(geometry, material, lattice.nodeCount);
  const m = new Matrix4();
  for (let i = 0; i < lattice.nodeCount; i++) {
    m.makeTranslation(lattice.nodes[i * 3]!, lattice.nodes[i * 3 + 1]!, lattice.nodes[i * 3 + 2]!);
    mesh.setMatrixAt(i, m);
  }
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

function createLines(lattice: LatticeData) {
  // One ribbon: x along the line (0..1), y across it (-1..1).
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.setAttribute('aStart', new InstancedBufferAttribute(lattice.edgeStart, 3));
  geometry.setAttribute('aEnd', new InstancedBufferAttribute(lattice.edgeEnd, 3));
  geometry.setAttribute('aSeed', new InstancedBufferAttribute(lattice.edgeSeed, 1));
  geometry.instanceCount = lattice.edgeCount;
  const uniforms = createLatticeLineUniforms();
  const material = new ShaderMaterial({
    vertexShader: latticeLineVertex,
    fragmentShader: latticeLineFragment,
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    premultipliedAlpha: true,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false; // positions come from instance attributes
  return { mesh, uniforms };
}

export function Lattice({ lattice }: { lattice: LatticeData }) {
  const built = useMemo(() => ({ nodes: createNodes(lattice), lines: createLines(lattice) }), [lattice]);

  useEffect(
    () => () => {
      for (const { mesh } of [built.nodes, built.lines]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      built.nodes.mesh.dispose();
    },
    [built],
  );

  useFrame(({ clock }) => {
    const reveal = latticeAt(scrollState.progress);
    const time = clock.elapsedTime;
    built.nodes.uniforms.uReveal.value = reveal;
    built.nodes.uniforms.uTime.value = time;
    built.lines.uniforms.uReveal.value = reveal;
    built.lines.uniforms.uTime.value = time;
    // Fully hidden outside CORTEX/REASSEMBLY: skip both draw calls entirely.
    built.nodes.mesh.visible = built.lines.mesh.visible = reveal > 0;
  });

  return (
    <>
      <primitive object={built.nodes.mesh} />
      <primitive object={built.lines.mesh} />
    </>
  );
}
