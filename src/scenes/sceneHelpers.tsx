import type { SpotLightProps } from '@react-three/fiber';
import { forwardRef, useMemo } from 'react';
import * as THREE from 'three';

/**
 * A spotlight that points at a given spot. (A Three.js spotlight aims at a
 * "target" object, and that target must be part of the scene to work, a classic
 * beginner trap, so it is wrapped up here.)
 */
export const AimedSpotLight = forwardRef<THREE.SpotLight, Omit<SpotLightProps, 'target' | 'ref'> & { target: [number, number, number] }>(
  function AimedSpotLight({ target, ...props }, ref) {
    const targetObject = useMemo(() => new THREE.Object3D(), []);
    return (
      <>
        <primitive object={targetObject} position={target} />
        <spotLight ref={ref} {...props} target={targetObject} />
      </>
    );
  },
);
