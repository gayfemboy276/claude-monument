import { BufferGeometry, Float32BufferAttribute } from 'three';

/** One triangle covering clip space (-1..1) with no diagonal seam. Not frustum-culled by callers. */
export function createFullscreenTriangle(): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  return g;
}
