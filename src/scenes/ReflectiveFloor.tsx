import { MeshReflectorMaterial } from '@react-three/drei';
import * as THREE from 'three';
import { settingsStore } from '../state/settings';
import { useStore } from '../utils/store';

interface ReflectiveFloorProps {
  size?: [number, number];
  color: string;
  position?: [number, number, number];
  mixStrength?: number;
  roughness?: number;
  /** Optional real textures (colour, normal and roughness maps). */
  textures?: { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture };
}

/**
 * A polished floor with blurred reflections. In low-quality mode (switched on
 * automatically when the frame rate drops) it becomes a plain glossy floor,
 * because real-time reflections render the scene a second time.
 */
export function ReflectiveFloor({
  size = [40, 40],
  color,
  position = [0, 0, 0],
  mixStrength = 30,
  roughness = 0.8,
  textures,
}: ReflectiveFloorProps) {
  const lowQuality = useStore(settingsStore, (s) => s.lowQuality);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={position} receiveShadow>
      <planeGeometry args={size} />
      {lowQuality ? (
        <meshStandardMaterial color={color} roughness={0.32} metalness={textures ? 0 : 0.25} {...textures} />
      ) : (
        <MeshReflectorMaterial
          blur={textures ? [600, 300] : [400, 120]}
          resolution={textures ? 1024 : 512}
          mixBlur={1}
          mixStrength={mixStrength}
          roughness={roughness}
          depthScale={1.1}
          minDepthThreshold={0.4}
          maxDepthThreshold={1.4}
          color={color}
          metalness={textures ? 0.05 : 0.5}
          mirror={0}
          {...textures}
        />
      )}
    </mesh>
  );
}
