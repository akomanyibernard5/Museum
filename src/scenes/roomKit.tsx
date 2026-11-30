import { useCanvasTexture } from '../hooks/useCanvasTexture';

/**
 * Small pieces shared by the gallery rooms.
 */

/** Rotate a point (x, z) about the origin by `angle` (same convention as rotation.y), then move it by (ox, oz). */
export function placed(x: number, z: number, angle: number, ox = 0, oz = 0): [number, number] {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [x * c + z * s + ox, -x * s + z * c + oz];
}

interface DoorProps {
  /** Centre of the doorway at floor level. */
  position: [number, number, number];
  /** Which way the doorway faces into the room (rotation.y). */
  rotationY: number;
  width?: number;
  height?: number;
  frameColor?: string;
}

/**
 * The doorway back to the Grand Hall: a framed opening glowing with the
 * hall's light, with a sign above. Walking through it returns to the hall.
 */
export function ExitDoor({ position, rotationY, width = 2.2, height = 3.1, frameColor = '#c8a96a' }: DoorProps) {
  const glow = useCanvasTexture(256, 512, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#fff6e2');
    g.addColorStop(1, '#e8c890');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  const sign = useCanvasTexture(512, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#e8cd8c';
    ctx.font = '600 50px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('To the Grand Hall', w / 2, h / 2);
  });
  const t = 0.12;
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, height / 2, -0.05]}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial map={glow} toneMapped={false} />
      </mesh>
      {[-1, 1].map((d) => (
        <mesh key={d} position={[d * (width / 2 + t / 2), height / 2, 0.02]} castShadow>
          <boxGeometry args={[t, height + t, 0.2]} />
          <meshStandardMaterial color={frameColor} metalness={0.8} roughness={0.35} />
        </mesh>
      ))}
      <mesh position={[0, height + t / 2, 0.02]}>
        <boxGeometry args={[width + t * 2, t, 0.2]} />
        <meshStandardMaterial color={frameColor} metalness={0.8} roughness={0.35} />
      </mesh>
      <mesh position={[0, height + 0.45, 0.04]}>
        <planeGeometry args={[2, 0.5]} />
        <meshBasicMaterial map={sign} transparent toneMapped={false} />
      </mesh>
      <pointLight position={[0, height * 0.6, 0.8]} intensity={0.8} distance={5} decay={1.5} color="#ffe2b8" />
    </group>
  );
}

/** A plain wall with a doorway cut in the middle (local coordinates: the wall runs along x, faces +z). */
export function WallWithDoor({ length, height, doorWidth = 2.2, doorHeight = 3.1, children }: { length: number; height: number; doorWidth?: number; doorHeight?: number; children: (size: [number, number]) => JSX.Element }) {
  const side = (length - doorWidth) / 2;
  return (
    <group>
      {[-1, 1].map((d) => (
        <mesh key={d} position={[d * (doorWidth / 2 + side / 2), height / 2, -0.15]} receiveShadow>
          <boxGeometry args={[side, height, 0.3]} />
          {children([side, height])}
        </mesh>
      ))}
      <mesh position={[0, doorHeight + (height - doorHeight) / 2, -0.15]} receiveShadow>
        <boxGeometry args={[doorWidth, height - doorHeight, 0.3]} />
        {children([doorWidth, height - doorHeight])}
      </mesh>
    </group>
  );
}
