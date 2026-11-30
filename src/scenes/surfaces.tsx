import { useTexture } from '@react-three/drei';
import { useMemo } from 'react';
import * as THREE from 'three';

/**
 * Real-world surfaces from Poly Haven (CC0), 1K physically based textures:
 * colour, normal and roughness maps for each.
 */
export type SurfaceName =
  | 'beige_wall_001' // Grand Hall plaster
  | 'marble_01' // Grand Hall limestone floor
  | 'white_plaster_02' // Picasso gallery walls
  | 'concrete_floor_02' // Picasso gallery floor
  | 'herringbone_parquet' // Chopin salon floor
  | 'oak_wood_planks' // theatre stage boards
  | 'medieval_wood' // theatre timber frame
  | 'plastered_wall_02' // theatre lime plaster
  | 'thatch_roof_angled' // theatre roof
  | 'clay_floor_001' // theatre yard
  | 'velour_velvet'; // curtains, seats

const files = (name: SurfaceName) => ({
  map: `/textures/${name}_diff_1k.jpg`,
  normalMap: `/textures/${name}_nor_gl_1k.jpg`,
  roughnessMap: `/textures/${name}_rough_1k.jpg`,
});

export const preloadSurfaces = (names: SurfaceName[] = ['beige_wall_001', 'marble_01']) =>
  useTexture.preload(names.flatMap((n) => Object.values(files(n))));

export type SurfaceMaps = Record<'map' | 'normalMap' | 'roughnessMap', THREE.Texture>;

/** The three maps of a surface, tiled `repeat` times. */
export function useSurface(name: SurfaceName, repeat: [number, number], rotation = 0): SurfaceMaps {
  const base = useTexture(files(name));
  return useMemo(() => {
    const out = {} as SurfaceMaps;
    for (const key of Object.keys(base) as (keyof SurfaceMaps)[]) {
      const t = base[key].clone();
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(repeat[0], repeat[1]);
      t.rotation = rotation;
      t.center.set(0.5, 0.5);
      t.anisotropy = 8;
      if (key === 'map') t.colorSpace = THREE.SRGBColorSpace;
      t.needsUpdate = true;
      out[key] = t;
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, repeat[0], repeat[1], rotation]);
}

interface SurfaceProps {
  name: SurfaceName;
  /** Size of the surface in metres. */
  size: [number, number];
  /** Metres covered by one texture tile. */
  tile?: number;
  color?: string;
  normal?: number;
  roughness?: number;
  side?: THREE.Side;
  rotation?: number;
  /** Keep only the relief (normal + roughness), for clean painted or polished surfaces. */
  plain?: boolean;
}

/** A physically based material for a surface `size` metres across. */
export function Surface({ name, size, tile = 2.5, color = '#ffffff', normal = 0.8, roughness = 1, side, rotation = 0, plain = false }: SurfaceProps) {
  const t = useSurface(name, [size[0] / tile, size[1] / tile], rotation);
  return (
    <meshStandardMaterial
      map={plain ? null : t.map}
      normalMap={t.normalMap}
      roughnessMap={t.roughnessMap}
      color={color}
      roughness={roughness}
      normalScale={new THREE.Vector2(normal, normal)}
      side={side}
    />
  );
}

/** Plaster for a surface `size` metres wide and tall (Grand Hall). */
export function PlasterMaterial({ size, color = '#e6dccb' }: { size: [number, number]; color?: string }) {
  return <Surface name="beige_wall_001" size={size} color={color} normal={0.6} />;
}

/** Limestone tiles for a floor `size` metres square (Grand Hall). */
export function useStoneFloor(size: number) {
  return useSurface('marble_01', [size / 3, size / 3]);
}
