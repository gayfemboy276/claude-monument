import { Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

// Unit archetypes. The bevel is real geometry (rounded edges with smooth
// normals), so edges catch the key light without any normal map. Instances
// are only scaled modestly, which keeps the bevel looking consistent.
export const UNITS = {
  plate: { size: [2.0, 0.2, 1.0], radius: 0.035 },
  column: { size: [0.32, 1.3, 0.32], radius: 0.04 },
  node: { size: [0.26, 0.26, 0.26], radius: 0.07 },
} as const;

export type UnitKind = keyof typeof UNITS;

export function createUnitGeometry(kind: UnitKind, segments = 2): RoundedBoxGeometry {
  const { size, radius } = UNITS[kind];
  return new RoundedBoxGeometry(size[0], size[1], size[2], segments, radius);
}

export const unitHalfExtents = (kind: UnitKind): Vector3 => {
  const [x, y, z] = UNITS[kind].size;
  return new Vector3(x / 2, y / 2, z / 2);
};
