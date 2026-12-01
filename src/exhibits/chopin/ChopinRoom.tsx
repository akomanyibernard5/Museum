import { Environment, Lightformer, Sparkles, SpotLight } from '@react-three/drei';
import Crowd from '../../scenes/Crowd';
import { CHOPIN_CROWD } from '../../data/crowd';
import { useFrame } from '@react-three/fiber';
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useCanvasTexture } from '../../hooks/useCanvasTexture';
import { ROOM_WORKS } from '../../data/collection';
import { Explorer, frontReach, radiusReach, type World } from '../../scenes/Explorer';
import { AimedSpotLight } from '../../scenes/sceneHelpers';
import { ReflectiveFloor } from '../../scenes/ReflectiveFloor';
import { ExitDoor, placed, WallWithDoor } from '../../scenes/roomKit';
import { Surface, useSurface } from '../../scenes/surfaces';
import { HungWork } from '../../scenes/WallGallery';
import { galleryStore, openStation, PIANO_STATION } from '../../state/gallery';
import { setSoundSource } from '../../utils/spatialAudio';
import { settingsStore } from '../../state/settings';
import { drawManuscript } from '../../utils/proceduralArt';
import { useStore } from '../../utils/store';
import type { RoomProps } from '../registry';
import { isBlackKey, noteBus } from './noteBus';

/**
 * Gallery II: a moonlit salon in deep navy. A grand piano built from simple
 * shapes stands in the centre; every note presses a real 3D key, releases a
 * spiral of light and briefly brightens the piano's spotlight.
 */
/* The salon: 18 × 16 m, the piano near the middle, the door behind you as you enter. */
const HALF_X = 9;
const HALF_Z = 8;
const HEIGHT = 9;
const PIANO = { x: 0, z: 0.4, rot: -0.18 };

function salonWorld(onExit: () => void): World {
  let exited = false;
  const at = (x: number, z: number) => placed(x, z, PIANO.rot, PIANO.x, PIANO.z);
  const [sx, sz] = at(0, 1.05); // where you stand to play
  const [kx, kz] = at(0, 0.1); // the keyboard
  const obstacles = [
    { p: at(0, -0.35), r: 0.75 },
    { p: at(-0.15, -1.2), r: 0.85 },
    { p: at(-0.45, -1.85), r: 0.55 },
  ].map((o) => ({ x: o.p[0], z: o.p[1], r: o.r + 0.4 }));
  return {
    spawn: { x: 0, z: 6.4, heading: Math.PI },
    surface: 'parquet',
    isWalkable: (x, z) => (Math.abs(x) < HALF_X - 0.45 && Math.abs(z) < HALF_Z - 0.45) || (Math.abs(x) < 0.9 && z > 0 && z < HALF_Z + 0.4),
    obstacles,
    cameraBlockers: [],
    cameraLimits: { minX: -HALF_X + 0.4, maxX: HALF_X - 0.4, minZ: -HALF_Z + 0.4, maxZ: HALF_Z - 0.3, minY: 0.6, maxY: HEIGHT - 1 },
    maxCameraDistance: 6,
    inspectables: [
      {
        id: PIANO_STATION,
        title: 'Chopin’s piano',
        kicker: 'Listen, or play it yourself',
        verb: 'Sit at the piano',
        look: new THREE.Vector3(kx, 1.0, kz),
        reach: radiusReach(sx, sz, 1.3),
        action: () => openStation(PIANO_STATION),
      },
      ...ROOM_WORKS.chopin.map((w) => ({
        id: w.id,
        title: w.title,
        kicker: w.date,
        verb: 'Read',
        look: new THREE.Vector3(...w.at),
        reach: frontReach(w.at[0], w.at[2], Math.sin(w.facing), Math.cos(w.facing), 3.4, 1.4),
        action: () => galleryStore.set({ viewing: w.id }),
      })),
    ],
    onStep: (_x, z) => {
      if (!exited && z > HALF_Z - 0.1) {
        exited = true;
        onExit();
      }
    },
  };
}

export default function ChopinRoom({ onReady, onExit }: RoomProps) {
  useEffect(() => {
    onReady();
  }, [onReady]);
  // The recordings play from the piano.
  useEffect(() => {
    setSoundSource([PIANO.x, 1.1, PIANO.z]);
    return () => setSoundSource(null);
  }, []);
  const exitRef = useRef(onExit);
  exitRef.current = onExit;
  const world = useMemo(() => salonWorld(() => exitRef.current()), []);

  const pulse = useRef(0); // rises on each note, decays over time
  const pianoLight = useRef<THREE.SpotLight>(null);

  useEffect(
    () =>
      noteBus.subscribe((e) => {
        if (e.type === 'on') pulse.current = Math.min(1, pulse.current + 0.35 * e.velocity);
      }),
    [],
  );

  useFrame((_, dt) => {
    pulse.current = Math.max(0, pulse.current - dt * 1.2);
    if (pianoLight.current) pianoLight.current.intensity = 2.4 + pulse.current * 2.2;
  });

  return (
    <>
      <color attach="background" args={['#050a18']} />
      <fog attach="fog" args={['#060c1d', 9, 30]} />

      <ambientLight intensity={0.75} color="#9fb2e6" />
      <hemisphereLight args={['#7a96dc', '#4a3828', 1.1]} />
      {/* Warm light washing the wall texts on both side walls. */}
      {[-1, 1].map((d) => (
        <AimedSpotLight key={d} position={[d * 4.5, 8.2, 0]} target={[d * 8.9, 2.8, 0]} angle={0.7} penumbra={0.8} intensity={2.2} decay={0} distance={14} color="#ffe2b8" />
      ))}
      {/* Candle sconces between the wall texts. */}
      {[-1, 1].map((d) => (
        <group key={`s${d}`} position={[d * 8.75, 3.3, 0]}>
          <mesh>
            <boxGeometry args={[0.12, 0.5, 0.12]} />
            <meshStandardMaterial color="#c8a96a" metalness={0.9} roughness={0.3} />
          </mesh>
          <mesh position={[-d * 0.12, 0.34, 0]}>
            <sphereGeometry args={[0.06, 12, 12]} />
            <meshBasicMaterial color="#ffd08a" toneMapped={false} />
          </mesh>
          <pointLight position={[-d * 0.4, 0.4, 0]} intensity={1.6} distance={9} decay={1.3} color="#ffcf9a" />
        </group>
      ))}
      <spotLight
        ref={pianoLight}
        position={[0.5, 7.5, 2.5]}
        angle={0.45}
        penumbra={0.9}
        intensity={2.4}
        decay={0}
        distance={14}
        color="#cfe0ff"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
      />

      <Suspense fallback={null}>
        <Salon />
      </Suspense>
      <Windows />
      <GrandPiano />
      <NoteParticles />
      <FlowingStaves />
      <Sparkles count={120} scale={[18, 8, 14]} position={[0, 4, -2]} size={2} speed={0.18} color="#9fc0ff" opacity={0.55} />

      {/* Soft studio lighting used only for reflections on the black lacquer. */}
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={2} color="#a9c4ff" position={[0, 6, -6]} scale={[10, 3, 1]} />
        <Lightformer form="circle" intensity={1.5} color="#ffffff" position={[4, 5, 4]} scale={3} />
        <Lightformer form="rect" intensity={0.8} color="#4b6bd6" position={[-6, 3, 0]} rotation={[0, Math.PI / 2, 0]} scale={[8, 4, 1]} />
      </Environment>

      <Explorer world={world} />
      <Crowd people={CHOPIN_CROWD} />
    </>
  );
}

/* Floor, walls, ceiling and the wall texts. */
function Salon() {
  const parquet = useSurface('herringbone_parquet', [HALF_X / 1.5, HALF_Z / 1.5]);
  const wall = (size: [number, number]) => <Surface name="white_plaster_02" size={size} color="#4a5f96" normal={0.4} plain />;
  return (
    <group>
      <ReflectiveFloor size={[HALF_X * 2, HALF_Z * 2]} color="#8c7560" mixStrength={3} roughness={0.9} textures={parquet} />
      {/* Side walls, painted deep blue, with a wooden dado */}
      {[-1, 1].map((d) => (
        <group key={d} position={[d * HALF_X, 0, 0]} rotation={[0, -d * (Math.PI / 2), 0]}>
          <mesh position={[0, HEIGHT / 2, -0.15]} receiveShadow>
            <boxGeometry args={[HALF_Z * 2, HEIGHT, 0.3]} />
            {wall([HALF_Z * 2, HEIGHT])}
          </mesh>
          <mesh position={[0, 0.6, 0.02]}>
            <boxGeometry args={[HALF_Z * 2, 1.2, 0.06]} />
            <meshStandardMaterial color="#3a2518" roughness={0.5} />
          </mesh>
          <mesh position={[0, 1.23, 0.06]}>
            <boxGeometry args={[HALF_Z * 2, 0.06, 0.1]} />
            <meshStandardMaterial color="#c8a96a" metalness={0.8} roughness={0.35} />
          </mesh>
        </group>
      ))}
      {/* Front wall, with the door back to the hall */}
      <group position={[0, 0, HALF_Z]} rotation={[0, Math.PI, 0]}>
        <WallWithDoor length={HALF_X * 2} height={HEIGHT}>
          {wall}
        </WallWithDoor>
        <ExitDoor position={[0, 0, 0]} rotationY={0} />
      </group>
      {/* Ceiling with a gilt cornice */}
      <mesh position={[0, HEIGHT, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[HALF_X * 2, HALF_Z * 2]} />
        <meshStandardMaterial color="#0d1630" roughness={1} />
      </mesh>
      {ROOM_WORKS.chopin.map((w) => (
        <HungWork key={w.id} item={{ ...w, side: 1, slot: 0 }} position={w.at} rotationY={w.facing} labelSide={1} />
      ))}
    </group>
  );
}

/* Tall arched windows with moonlight streaming in. */
function Windows() {
  const lowQuality = useStore(settingsStore, (s) => s.lowQuality);
  const xs = [-5, 0, 5];
  return (
    <group position={[0, 0, -8]}>
      <mesh position={[0, 6, -0.2]}>
        <boxGeometry args={[24, 12, 0.3]} />
        <meshStandardMaterial color="#0b142b" roughness={0.9} />
      </mesh>
      {xs.map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh position={[0, 4.6, 0]}>
            <planeGeometry args={[2.4, 5.6]} />
            <meshBasicMaterial color="#5c7fd0" toneMapped={false} transparent opacity={0.85} />
          </mesh>
          <mesh position={[0, 7.4, 0]}>
            <circleGeometry args={[1.2, 48, 0, Math.PI]} />
            <meshBasicMaterial color="#6d8ed9" toneMapped={false} transparent opacity={0.85} />
          </mesh>
          {/* Mullions */}
          <mesh position={[0, 5.2, 0.03]}>
            <boxGeometry args={[0.06, 7, 0.04]} />
            <meshStandardMaterial color="#0b142b" />
          </mesh>
          {[3.2, 5, 6.8].map((y) => (
            <mesh key={y} position={[0, y, 0.03]}>
              <boxGeometry args={[2.4, 0.05, 0.04]} />
              <meshStandardMaterial color="#0b142b" />
            </mesh>
          ))}
        </group>
      ))}
      {/* Volumetric moonbeams (skipped in performance mode). */}
      {!lowQuality &&
        xs.map((x) => (
          <SpotLight
            key={x}
            position={[x, 7, 0.3]}
            target-position={[x * 0.4, 0, 8]}
            distance={12}
            angle={0.35}
            attenuation={9}
            anglePower={5}
            intensity={0.6}
            opacity={0.35}
            color="#8fb0ff"
            decay={0}
          />
        ))}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Grand piano                                                          */
/* ------------------------------------------------------------------ */

const LOWEST = 21; // A0
const HIGHEST = 108; // C8
const KEYBOARD_WIDTH = 1.42;
const WHITE_COUNT = 52;
const WHITE_W = KEYBOARD_WIDTH / WHITE_COUNT;

/** Where each of the 88 keys sits, and which instanced mesh draws it. */
function buildKeyLayout() {
  const keys: { midi: number; black: boolean; index: number; x: number }[] = [];
  let whiteIndex = 0;
  let blackIndex = 0;
  for (let midi = LOWEST; midi <= HIGHEST; midi++) {
    const black = isBlackKey(midi);
    if (black) {
      keys.push({ midi, black, index: blackIndex++, x: -KEYBOARD_WIDTH / 2 + whiteIndex * WHITE_W });
    } else {
      keys.push({ midi, black, index: whiteIndex, x: -KEYBOARD_WIDTH / 2 + whiteIndex * WHITE_W + WHITE_W / 2 });
      whiteIndex++;
    }
  }
  return keys;
}

/** The outline of a grand piano seen from above (front edge at y = 0, tail at y = 2.2). */
function pianoShape() {
  const s = new THREE.Shape();
  s.moveTo(-0.76, 0);
  s.lineTo(0.76, 0);
  s.lineTo(0.76, 0.75);
  s.bezierCurveTo(0.76, 1.35, 0.05, 1.25, -0.15, 1.95);
  s.quadraticCurveTo(-0.35, 2.3, -0.76, 2.2);
  s.lineTo(-0.76, 0);
  return s;
}

function GrandPiano() {
  const layout = useMemo(buildKeyLayout, []);
  const whiteRef = useRef<THREE.InstancedMesh>(null);
  const blackRef = useRef<THREE.InstancedMesh>(null);
  const press = useRef(new Float32Array(HIGHEST + 1)); // 0..1 per key, animated
  const held = useRef(new Set<number>());
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tint = useMemo(() => new THREE.Color(), []);
  const music = useCanvasTexture(256, 320, drawManuscript);

  const bodyGeometry = useMemo(() => new THREE.ExtrudeGeometry(pianoShape(), { depth: 0.32, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2, curveSegments: 48 }), []);
  const lidGeometry = useMemo(() => new THREE.ExtrudeGeometry(pianoShape(), { depth: 0.025, bevelEnabled: false, curveSegments: 48 }), []);
  useEffect(
    () => () => {
      bodyGeometry.dispose();
      lidGeometry.dispose();
    },
    [bodyGeometry, lidGeometry],
  );

  // Position one key, pressed by `amount` (0 = up, 1 = fully down).
  const placeKey = (key: (typeof layout)[number], amount: number) => {
    const mesh = key.black ? blackRef.current : whiteRef.current;
    if (!mesh) return;
    if (key.black) dummy.position.set(key.x, 0.045 - amount * 0.012, -0.055);
    else dummy.position.set(key.x, 0.012 - amount * 0.01, 0);
    dummy.rotation.set(amount * 0.05, 0, 0);
    dummy.updateMatrix();
    mesh.setMatrixAt(key.index, dummy.matrix);
    const base = key.black ? '#111111' : '#f3efe6';
    tint.set(base).lerp(new THREE.Color(key.black ? '#3d6bff' : '#a9c8ff'), amount * 0.8);
    mesh.setColorAt(key.index, tint);
  };

  useLayoutEffect(() => {
    layout.forEach((k) => placeKey(k, 0));
    [whiteRef.current, blackRef.current].forEach((m) => {
      if (!m) return;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout]);

  useEffect(
    () =>
      noteBus.subscribe((e) => {
        if (e.type === 'on') held.current.add(e.midi);
        else held.current.delete(e.midi);
      }),
    [],
  );

  // Animate keys toward their target each frame (only those that are moving).
  useFrame((_, dt) => {
    let changed = false;
    for (const key of layout) {
      const target = held.current.has(key.midi) ? 1 : 0;
      const current = press.current[key.midi];
      if (Math.abs(current - target) < 0.001) continue;
      const next = THREE.MathUtils.damp(current, target, target ? 30 : 14, dt);
      press.current[key.midi] = Math.abs(next - target) < 0.002 ? target : next;
      placeKey(key, press.current[key.midi]);
      changed = true;
    }
    if (changed) {
      [whiteRef.current, blackRef.current].forEach((m) => {
        if (!m) return;
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      });
    }
  });

  const lacquer = (
    <meshPhysicalMaterial color="#050506" roughness={0.18} metalness={0.1} clearcoat={1} clearcoatRoughness={0.08} />
  );

  return (
    <group position={[0, 0, 0.4]} rotation={[0, -0.18, 0]}>
      {/* Case: the extruded outline, rotated to lie flat with the keyboard facing +Z. */}
      <mesh geometry={bodyGeometry} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.66, 0]} castShadow receiveShadow>
        {lacquer}
      </mesh>
      {/* Gold-coloured plate and strings glimpsed under the lid */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.05, 1.0, -1.0]}>
        <planeGeometry args={[1.2, 1.6]} />
        <meshStandardMaterial color="#8a6a32" metalness={0.8} roughness={0.35} />
      </mesh>
      {/* Lid, hinged on the left (bass) side and propped open. */}
      <group position={[-0.76, 1.0, 0]} rotation={[0, 0, 0.62]}>
        <mesh geometry={lidGeometry} rotation={[-Math.PI / 2, 0, 0]} position={[0.76, 0, 0]} castShadow>
          {lacquer}
        </mesh>
      </group>
      <mesh position={[0.62, 1.36, -0.95]} rotation={[0, 0, 0.35]}>
        <cylinderGeometry args={[0.008, 0.008, 0.85, 8]} />
        <meshStandardMaterial color="#111" />
      </mesh>

      {/* Key bed and the 88 keys (two instanced meshes: 52 white, 36 black). */}
      <group position={[0, 0.86, 0.12]}>
        <mesh position={[0, -0.02, -0.02]} receiveShadow>
          <boxGeometry args={[1.52, 0.04, 0.26]} />
          {lacquer}
        </mesh>
        <instancedMesh ref={whiteRef} args={[undefined, undefined, WHITE_COUNT]} castShadow receiveShadow>
          <boxGeometry args={[WHITE_W * 0.94, 0.022, 0.2]} />
          <meshStandardMaterial roughness={0.35} />
        </instancedMesh>
        <instancedMesh ref={blackRef} args={[undefined, undefined, 36]} castShadow>
          <boxGeometry args={[WHITE_W * 0.55, 0.026, 0.12]} />
          <meshStandardMaterial roughness={0.3} />
        </instancedMesh>
      </group>
      {/* Fallboard and cheek blocks */}
      <mesh position={[0, 0.95, -0.01]}>
        <boxGeometry args={[1.48, 0.12, 0.05]} />
        {lacquer}
      </mesh>
      {[-1, 1].map((d) => (
        <mesh key={d} position={[d * 0.74, 0.9, 0.12]}>
          <boxGeometry args={[0.04, 0.1, 0.28]} />
          {lacquer}
        </mesh>
      ))}
      {/* Music stand with sheet music */}
      <group position={[0, 1.18, -0.12]} rotation={[-0.25, 0, 0]}>
        <mesh>
          <boxGeometry args={[0.66, 0.36, 0.015]} />
          {lacquer}
        </mesh>
        <mesh position={[0, 0.01, 0.01]}>
          <planeGeometry args={[0.28, 0.34]} />
          <meshStandardMaterial map={music} roughness={0.9} />
        </mesh>
      </group>
      {/* Legs */}
      {[
        [-0.64, 0.12],
        [0.64, 0.12],
        [-0.55, 1.95],
      ].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.33, -z]} castShadow>
          <cylinderGeometry args={[0.055, 0.04, 0.66, 16]} />
          {lacquer}
        </mesh>
      ))}
      {/* Pedal lyre */}
      <mesh position={[0, 0.3, -0.18]}>
        <boxGeometry args={[0.16, 0.6, 0.05]} />
        {lacquer}
      </mesh>
      {[-0.045, 0, 0.045].map((x) => (
        <mesh key={x} position={[x, 0.06, -0.12]}>
          <boxGeometry args={[0.025, 0.012, 0.08]} />
          <meshStandardMaterial color="#c8a96a" metalness={1} roughness={0.25} />
        </mesh>
      ))}
      {/* Bench */}
      <group position={[0, 0, 0.75]}>
        <mesh position={[0, 0.5, 0]} castShadow>
          <boxGeometry args={[0.9, 0.08, 0.38]} />
          <meshStandardMaterial color="#14182a" roughness={0.7} />
        </mesh>
        {[
          [-0.4, -0.15],
          [0.4, -0.15],
          [-0.4, 0.15],
          [0.4, 0.15],
        ].map(([x, z], i) => (
          <mesh key={i} position={[x, 0.24, z]}>
            <cylinderGeometry args={[0.025, 0.02, 0.48, 8]} />
            {lacquer}
          </mesh>
        ))}
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Particles that rise from the keys with every note                    */
/* ------------------------------------------------------------------ */

const MAX_PARTICLES = 2400;
const LOW = new THREE.Color('#3f6dff');
const MID = new THREE.Color('#bfe0ff');
const HIGH = new THREE.Color('#ffd58a');

function pitchColor(midi: number, out: THREE.Color) {
  const t = THREE.MathUtils.clamp((midi - 36) / 60, 0, 1);
  return t < 0.5 ? out.copy(LOW).lerp(MID, t * 2) : out.copy(MID).lerp(HIGH, (t - 0.5) * 2);
}

/** A circular, soft-edged sprite drawn on a canvas, used for each particle. */
function useDotTexture() {
  return useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d');
    if (ctx) {
      const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.35, 'rgba(255,255,255,0.6)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
    }
    return new THREE.CanvasTexture(c);
  }, []);
}

/**
 * A fixed pool of particles (no allocation while playing). Each note
 * "spawns" 40 of them by reusing the oldest slots in the pool.
 */
function NoteParticles() {
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_PARTICLES * 3).fill(-999), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(MAX_PARTICLES * 3), 3));
    return g;
  }, []);
  const sprite = useDotTexture();
  const sim = useRef({
    velocity: new Float32Array(MAX_PARTICLES * 3),
    base: new Float32Array(MAX_PARTICLES * 3),
    life: new Float32Array(MAX_PARTICLES),
    seed: new Float32Array(MAX_PARTICLES),
    cursor: 0,
    alive: 0,
  });
  const color = useMemo(() => new THREE.Color(), []);

  useEffect(
    () => () => {
      geometry.dispose();
      sprite.dispose();
    },
    [geometry, sprite],
  );

  useEffect(
    () =>
      noteBus.subscribe((e) => {
        if (e.type !== 'on') return;
        const s = sim.current;
        const pos = geometry.getAttribute('position') as THREE.BufferAttribute;
        pitchColor(e.midi, color);
        // The key's x position on the piano (rotated slightly, like the piano).
        const keyX = -KEYBOARD_WIDTH / 2 + ((e.midi - LOWEST) / (HIGHEST - LOWEST)) * KEYBOARD_WIDTH;
        const count = Math.round(26 + e.velocity * 26);
        for (let n = 0; n < count; n++) {
          const i = s.cursor;
          s.cursor = (s.cursor + 1) % MAX_PARTICLES;
          const a = Math.random() * Math.PI * 2;
          const speed = 0.25 + Math.random() * 0.6;
          pos.setXYZ(i, keyX * Math.cos(-0.18) + (Math.random() - 0.5) * 0.06, 1.0, 0.55 + keyX * Math.sin(0.18) + (Math.random() - 0.5) * 0.06);
          s.velocity[i * 3] = Math.cos(a) * speed * 0.6;
          s.velocity[i * 3 + 1] = 0.9 + Math.random() * 1.3 * e.velocity;
          s.velocity[i * 3 + 2] = Math.sin(a) * speed * 0.6 - 0.25;
          s.base[i * 3] = color.r;
          s.base[i * 3 + 1] = color.g;
          s.base[i * 3 + 2] = color.b;
          s.life[i] = 1;
          s.seed[i] = Math.random() * 100;
        }
        s.alive = MAX_PARTICLES;
        pos.needsUpdate = true;
      }),
    [geometry, color],
  );

  useFrame((state, dt) => {
    const s = sim.current;
    if (s.alive === 0) return;
    const step = Math.min(dt, 0.05);
    const pos = geometry.getAttribute('position') as THREE.BufferAttribute;
    const col = geometry.getAttribute('color') as THREE.BufferAttribute;
    const p = pos.array as Float32Array;
    const c = col.array as Float32Array;
    const t = state.clock.elapsedTime;
    let alive = 0;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      if (s.life[i] <= 0) continue;
      alive++;
      s.life[i] -= step / 3.2;
      const k = i * 3;
      // A gentle swirl: each particle drifts sideways on its own slow sine wave.
      s.velocity[k] += Math.sin(t * 1.3 + s.seed[i]) * 0.6 * step;
      s.velocity[k + 2] += Math.cos(t * 1.1 + s.seed[i]) * 0.6 * step;
      s.velocity[k + 1] *= 0.992;
      s.velocity[k] *= 0.99;
      s.velocity[k + 2] *= 0.99;
      p[k] += s.velocity[k] * step;
      p[k + 1] += s.velocity[k + 1] * step;
      p[k + 2] += s.velocity[k + 2] * step;
      // Fade out by darkening (additive blending makes black invisible).
      const fade = Math.max(0, s.life[i]) ** 1.6;
      c[k] = s.base[k] * fade;
      c[k + 1] = s.base[k + 1] * fade;
      c[k + 2] = s.base[k + 2] * fade;
      if (s.life[i] <= 0) p[k + 1] = -999;
    }
    s.alive = alive;
    pos.needsUpdate = true;
    col.needsUpdate = true;
  });

  return (
    <points geometry={geometry} frustumCulled={false}>
      <pointsMaterial
        size={0.07}
        map={sprite}
        vertexColors
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        sizeAttenuation
        toneMapped={false}
      />
    </points>
  );
}

/* ------------------------------------------------------------------ */
/* Five glowing staff lines drifting through the air                    */
/* ------------------------------------------------------------------ */

function FlowingStaves() {
  const SEGMENTS = 120;
  const lines = useMemo(
    () =>
      Array.from({ length: 5 }, (_, i) => {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array((SEGMENTS + 1) * 3), 3));
        const material = new THREE.LineBasicMaterial({ color: '#e8cd8c', transparent: true, opacity: 0.32 - i * 0.02 });
        return { object: new THREE.Line(geometry, material), offset: i * 0.12 };
      }),
    [],
  );

  useEffect(
    () => () =>
      lines.forEach((l) => {
        l.object.geometry.dispose();
        (l.object.material as THREE.Material).dispose();
      }),
    [lines],
  );

  useFrame((state) => {
    const reduced = settingsStore.get().reducedMotion;
    const t = reduced ? 0 : state.clock.elapsedTime * 0.35;
    for (const { object, offset } of lines) {
      const attr = object.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let s = 0; s <= SEGMENTS; s++) {
        const u = s / SEGMENTS;
        const x = -9 + u * 18;
        const y = 3.6 + offset + Math.sin(u * 5 + t) * 0.45 + Math.sin(u * 11 - t * 0.7) * 0.12;
        const z = -4 + Math.cos(u * 3 + t * 0.6) * 1.2;
        attr.setXYZ(s, x, y, z);
      }
      attr.needsUpdate = true;
    }
  });

  return (
    <group>
      {lines.map((l, i) => (
        <primitive key={i} object={l.object} />
      ))}
    </group>
  );
}
