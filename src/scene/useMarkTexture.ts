import { useEffect, useMemo } from 'react';
import { LinearFilter, TextureLoader } from 'three';

/**
 * The mark's SDF texture (generated at prebuild). Returned immediately and
 * filled when the PNG arrives; it is ~120 KiB and only sampled in the finale,
 * so it is always loaded long before it is visible.
 */
export function useMarkTexture() {
  const texture = useMemo(() => {
    const t = new TextureLoader().load('/claude-mark-sdf.png');
    // Distances, not colours: no colour-space decode, no mipmaps (fwidth AA
    // needs the exact texel values, and mip averaging would round the spokes).
    t.generateMipmaps = false;
    t.minFilter = LinearFilter;
    t.magFilter = LinearFilter;
    return t;
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}
