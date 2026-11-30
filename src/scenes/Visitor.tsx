import { useFrame } from '@react-three/fiber';
import { forwardRef, useMemo, useRef, type MutableRefObject } from 'react';
import * as THREE from 'three';
import { useCanvasTexture } from '../hooks/useCanvasTexture';

/** What the controller tells the body each frame. */
export interface Gait {
  /** Current walking speed, metres per second. */
  speed: number;
  /** Walk-cycle angle; the controller advances it in step with the distance walked. */
  phase: number;
}

const SKIN = '#c79a76';
const HAIR = '#2a1c13';
const COAT = '#2e3a4f';
const COAT_DARK = '#243043';
const TROUSERS = '#25221f';
const SHOES = '#120f0d';
const SCARF = '#c8a96a';

/** Reference running speed: the limbs reach their full swing here. */
const FULL_SWING_SPEED = 2.8;

type Joint = THREE.Group | null;

/**
 * A simple stand-in visitor (shown while the realistic one loads), about 1.85 m tall, built from capsules and spheres like
 * the rest of the museum (no model files). Hips, knees, shoulders and elbows
 * are separate groups, and the walk cycle swings them in opposition.
 *
 * Local axes: +Z is forward, the feet stand on y = 0.
 */
export const Visitor = forwardRef<THREE.Group, { gait: MutableRefObject<Gait> }>(function Visitor({ gait }, ref) {
  const body = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const hipL = useRef<Joint>(null);
  const hipR = useRef<Joint>(null);
  const kneeL = useRef<Joint>(null);
  const kneeR = useRef<Joint>(null);
  const shoulderL = useRef<Joint>(null);
  const shoulderR = useRef<Joint>(null);
  const elbowL = useRef<Joint>(null);
  const elbowR = useRef<Joint>(null);
  const swing = useRef(0); // eased amount of motion, 0 = standing still

  const materials = useMemo(
    () => ({
      skin: new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.65 }),
      hair: new THREE.MeshStandardMaterial({ color: HAIR, roughness: 0.85 }),
      coat: new THREE.MeshStandardMaterial({ color: COAT, roughness: 0.8 }),
      coatDark: new THREE.MeshStandardMaterial({ color: COAT_DARK, roughness: 0.85 }),
      trousers: new THREE.MeshStandardMaterial({ color: TROUSERS, roughness: 0.9 }),
      shoes: new THREE.MeshStandardMaterial({ color: SHOES, roughness: 0.4, metalness: 0.1 }),
      scarf: new THREE.MeshStandardMaterial({ color: SCARF, roughness: 0.7 }),
      eyes: new THREE.MeshBasicMaterial({ color: '#1a1410' }),
    }),
    [],
  );

  useFrame((state, dt) => {
    const { speed, phase } = gait.current;
    const target = Math.min(1.3, speed / FULL_SWING_SPEED);
    swing.current = THREE.MathUtils.damp(swing.current, target, 10, dt);
    const a = swing.current;
    const t = state.clock.elapsedTime;

    const legL = Math.sin(phase);
    const legR = Math.sin(phase + Math.PI);
    // Negative x rotation swings a limb forward (towards +Z).
    if (hipL.current) hipL.current.rotation.x = -legL * 0.55 * a;
    if (hipR.current) hipR.current.rotation.x = -legR * 0.55 * a;
    // The knee bends while the leg swings forward, and stays nearly straight while it carries the weight.
    if (kneeL.current) kneeL.current.rotation.x = 0.04 + Math.max(0, Math.cos(phase)) * 0.85 * a;
    if (kneeR.current) kneeR.current.rotation.x = 0.04 + Math.max(0, Math.cos(phase + Math.PI)) * 0.85 * a;
    // Arms swing against the legs.
    if (shoulderL.current) shoulderL.current.rotation.x = legL * 0.45 * a;
    if (shoulderR.current) shoulderR.current.rotation.x = legR * 0.45 * a;
    if (elbowL.current) elbowL.current.rotation.x = -0.18 - Math.max(0, -legL) * 0.5 * a;
    if (elbowR.current) elbowR.current.rotation.x = -0.18 - Math.max(0, -legR) * 0.5 * a;

    // Body bob (two bounces per stride), a slight forward lean, and breathing when idle.
    const breathe = Math.sin(t * 1.6) * 0.008 * (1 - Math.min(1, a));
    if (body.current) body.current.position.y = Math.abs(Math.cos(phase)) * 0.045 * a;
    if (torso.current) {
      torso.current.rotation.x = 0.06 * a;
      torso.current.rotation.y = Math.sin(phase) * 0.08 * a;
      torso.current.scale.set(1 + breathe, 1 + breathe * 0.5, 1 + breathe);
    }
    if (head.current) {
      // Idle visitors glance around the hall now and then.
      head.current.rotation.y = (1 - Math.min(1, a * 2)) * Math.sin(t * 0.35) * 0.35;
      head.current.rotation.x = -0.04 * a;
    }
  });

  return (
    <group ref={ref}>
      <group ref={body}>
        {/* Legs */}
        <Leg side={-1} hip={hipL} knee={kneeL} materials={materials} />
        <Leg side={1} hip={hipR} knee={kneeR} materials={materials} />

        <group ref={torso} position={[0, 0.98, 0]}>
          {/* Pelvis */}
          <mesh position={[0, 0, 0]} material={materials.trousers} castShadow>
            <capsuleGeometry args={[0.13, 0.08, 6, 14]} />
          </mesh>
          {/* Coat: a slightly flared body with a darker hem */}
          <mesh position={[0, 0.28, 0]} scale={[1, 1, 0.68]} material={materials.coat} castShadow>
            <cylinderGeometry args={[0.2, 0.21, 0.54, 20]} />
          </mesh>
          <mesh position={[0, 0.02, 0]} scale={[1, 1, 0.7]} material={materials.coatDark} castShadow>
            <cylinderGeometry args={[0.215, 0.235, 0.16, 20]} />
          </mesh>
          {/* Shoulders */}
          <mesh position={[0, 0.53, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.7]} material={materials.coat} castShadow>
            <capsuleGeometry args={[0.09, 0.26, 6, 14]} />
          </mesh>
          {/* Scarf */}
          <mesh position={[0, 0.6, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.8, 1]} material={materials.scarf} castShadow>
            <torusGeometry args={[0.085, 0.04, 10, 20]} />
          </mesh>
          <mesh position={[0.06, 0.42, 0.135]} rotation={[0.12, 0, 0.08]} material={materials.scarf} castShadow>
            <boxGeometry args={[0.07, 0.24, 0.03]} />
          </mesh>

          <Arm side={-1} shoulder={shoulderL} elbow={elbowL} materials={materials} />
          <Arm side={1} shoulder={shoulderR} elbow={elbowR} materials={materials} />

          {/* Neck and head */}
          <mesh position={[0, 0.64, 0]} material={materials.skin}>
            <cylinderGeometry args={[0.045, 0.05, 0.08, 12]} />
          </mesh>
          <group ref={head} position={[0, 0.78, 0]}>
            <mesh scale={[0.92, 1.1, 1]} material={materials.skin} castShadow>
              <sphereGeometry args={[0.11, 24, 20]} />
            </mesh>
            {/* Hair: a cap over the top and back of the head */}
            <mesh position={[0, 0.025, -0.012]} scale={[0.98, 1.08, 1.04]} material={materials.hair} castShadow>
              <sphereGeometry args={[0.115, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
            </mesh>
            <mesh position={[0, -0.01, -0.04]} scale={[0.95, 1, 0.85]} material={materials.hair}>
              <sphereGeometry args={[0.11, 18, 14]} />
            </mesh>
            {/* Eyes, nose and ears, so you can tell which way the visitor is facing */}
            {[-1, 1].map((d) => (
              <mesh key={d} position={[d * 0.037, 0.012, 0.098]} material={materials.eyes}>
                <sphereGeometry args={[0.011, 8, 8]} />
              </mesh>
            ))}
            <mesh position={[0, -0.018, 0.108]} rotation={[0.3, 0, 0]} material={materials.skin}>
              <coneGeometry args={[0.016, 0.04, 8]} />
            </mesh>
            {[-1, 1].map((d) => (
              <mesh key={d} position={[d * 0.1, 0, 0]} scale={[0.4, 1, 0.7]} material={materials.skin}>
                <sphereGeometry args={[0.028, 10, 8]} />
              </mesh>
            ))}
          </group>
        </group>
      </group>
    </group>
  );
});

/** Soft contact shadow under the visitor's feet (works in performance mode too). */
export function ContactShadow() {
  const shadow = useCanvasTexture(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(0,0,0,0.5)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} renderOrder={1}>
      <planeGeometry args={[1.1, 1.1]} />
      <meshBasicMaterial map={shadow} transparent depthWrite={false} />
    </mesh>
  );
}

type Materials = Record<'skin' | 'hair' | 'coat' | 'coatDark' | 'trousers' | 'shoes' | 'scarf' | 'eyes', THREE.Material>;

function Leg({ side, hip, knee, materials }: { side: -1 | 1; hip: MutableRefObject<Joint>; knee: MutableRefObject<Joint>; materials: Materials }) {
  return (
    <group ref={hip} position={[side * 0.095, 0.94, 0]}>
      <mesh position={[0, -0.22, 0]} material={materials.trousers} castShadow>
        <capsuleGeometry args={[0.07, 0.32, 6, 12]} />
      </mesh>
      <group ref={knee} position={[0, -0.45, 0]}>
        <mesh position={[0, -0.2, 0]} material={materials.trousers} castShadow>
          <capsuleGeometry args={[0.058, 0.3, 6, 12]} />
        </mesh>
        <mesh position={[0, -0.44, 0.045]} material={materials.shoes} castShadow>
          <boxGeometry args={[0.1, 0.07, 0.25]} />
        </mesh>
      </group>
    </group>
  );
}

function Arm({ side, shoulder, elbow, materials }: { side: -1 | 1; shoulder: MutableRefObject<Joint>; elbow: MutableRefObject<Joint>; materials: Materials }) {
  return (
    <group ref={shoulder} position={[side * 0.235, 0.52, 0]} rotation={[0, 0, side * 0.06]}>
      <mesh position={[0, -0.14, 0]} material={materials.coat} castShadow>
        <capsuleGeometry args={[0.058, 0.2, 6, 12]} />
      </mesh>
      <group ref={elbow} position={[0, -0.29, 0]}>
        <mesh position={[0, -0.12, 0]} material={materials.coat} castShadow>
          <capsuleGeometry args={[0.05, 0.18, 6, 12]} />
        </mesh>
        <mesh position={[0, -0.27, 0.01]} scale={[0.8, 1.1, 0.6]} material={materials.skin} castShadow>
          <sphereGeometry args={[0.05, 12, 10]} />
        </mesh>
      </group>
    </group>
  );
}
