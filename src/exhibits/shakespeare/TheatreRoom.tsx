import { Environment, Sparkles, Stars } from '@react-three/drei';
import Crowd from '../../scenes/Crowd';
import { THEATRE_CROWD } from '../../data/crowd';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import { ROOM_WORKS, type RoomWork } from '../../data/collection';
import type { StoryId } from '../../data/stories';
import { useCanvasTexture } from '../../hooks/useCanvasTexture';
import { Explorer, radiusReach, type World } from '../../scenes/Explorer';
import { AimedSpotLight } from '../../scenes/sceneHelpers';
import { useSurface } from '../../scenes/surfaces';
import { HungWork } from '../../scenes/WallGallery';
import { galleryStore, openStation, STAGE_STATION } from '../../state/gallery';
import { settingsStore } from '../../state/settings';
import { useStore } from '../../utils/store';
import type { RoomProps } from '../registry';
import { stagePhase, startStory, theatreStore } from './theatreStore';

/**
 * Gallery III: an Elizabethan playhouse modelled on the Globe (1599).
 *
 * A twenty-sided timber "wooden O" with three tiers of galleries around an
 * open yard, a thatched roof, and a thrust stage under a painted "heavens"
 * held up by two pillars. Behind the stage, the tiring-house front has two
 * doors, a curtained discovery space and a musicians' gallery above.
 *
 * The visitor stands in the yard, as the groundlings did, and walks up to
 * the stage to choose a play.
 */

const SIDES = 20;
const SEG = (Math.PI * 2) / SIDES;
const R_YARD = 10; // posts at the yard's edge
const R_OUT = 13.6; // outer wall
const FLOORS = [0.45, 3.6, 6.6]; // gallery floor heights
const EAVES = 9.6;
const RIDGE = 11.6;
const STAGE_TOP = 1.5;
const FRONS_Z = -R_YARD * Math.cos(Math.PI / 4); // the tiring-house front, between the posts at ±45° from the stage axis
const STAGE_FRONT = -1.6;
const STAGE_HALF = 6;
const PILLAR_X = 3.6;
const PILLAR_Z = -3.1;
const HEAVENS_Y = 8.6;

/** Segment i faces the direction (sin φ, cos φ) with φ = i × SEG. Segment 0 is the entrance (+z); the stage is at −z. */
const STAGE_SEGMENTS = new Set([8, 9, 10, 11, 12]);
const SEGMENTS = Array.from({ length: SIDES }, (_, i) => i).filter((i) => !STAGE_SEGMENTS.has(i));
const ENTRANCE = 0;

const MOOD: Record<StoryId | 'idle', string> = {
  idle: '#ffd9a0',
  love: '#ffb4c0',
  ambition: '#ffcf7a',
  betrayal: '#b9b2ff',
};
const PROP_X: Record<StoryId, number> = { love: -2.4, ambition: 0, betrayal: 2.4 };
const PROP_Z = -2.6;

/* ------------------------------------------------------------------ */
/* Walking                                                              */
/* ------------------------------------------------------------------ */

const YARD_WALK = 9.35;
const inStage = (x: number, z: number) => Math.abs(x) < STAGE_HALF + 0.45 && z < STAGE_FRONT + 0.45;
const inCorridor = (x: number, z: number) => Math.abs(x) < 1.0 && z > 8.5 && z < 13.3;

function theatreWorld(onExit: () => void): World {
  let exited = false;
  return {
    spawn: { x: 0, z: 8.4, heading: Math.PI },
    // The yard is packed earth; the entrance passage is timber boards.
    surface: (x, z) => (inCorridor(x, z) && z > 9.6 ? 'wood' : 'earth'),
    isWalkable: (x, z) => ((Math.hypot(x, z) < YARD_WALK && !inStage(x, z)) || inCorridor(x, z)) && !inStage(x, z),
    obstacles: THEATRE_TEXTS.map((w) => ({ x: w.at[0], z: w.at[2], r: 1.25 })),
    cameraBlockers: [
      { x: -PILLAR_X, z: PILLAR_Z, r: 0.5 },
      { x: PILLAR_X, z: PILLAR_Z, r: 0.5 },
    ],
    cameraLimits: { minX: -10, maxX: 10, minZ: -10, maxZ: 13.2, minY: 0.6, maxY: EAVES - 0.4 },
    maxCameraDistance: 7,
    cameraAvoid: (v) => {
      // Stay inside the yard (or the entrance passage), and above the stage boards.
      const r = Math.hypot(v.x, v.z);
      if (r > 9.7 && !inCorridor(v.x, v.z)) {
        v.x *= 9.7 / r;
        v.z *= 9.7 / r;
      }
      if (inStage(v.x, v.z) && v.y < STAGE_TOP + 0.9) v.y = STAGE_TOP + 0.9;
    },
    inspectables: [
      {
        id: STAGE_STATION,
        title: 'Tonight’s repertoire',
        kicker: 'At the front of the stage',
        verb: 'Choose a play',
        look: new THREE.Vector3(0, STAGE_TOP + 1.2, -4.5),
        reach: (x, z) => (Math.abs(x) < 5 && z > STAGE_FRONT && z < STAGE_FRONT + 2.6 ? z - STAGE_FRONT : null),
        action: () => openStation(STAGE_STATION),
      },
      ...THEATRE_TEXTS.map((w) => ({
        id: w.id,
        title: w.title,
        kicker: w.date,
        verb: 'Read',
        look: new THREE.Vector3(...w.at),
        reach: radiusReach(w.at[0] + Math.sin(w.facing) * 1.6, w.at[2] + Math.cos(w.facing) * 1.6, 1.9),
        action: () => galleryStore.set({ viewing: w.id }),
      })),
    ],
    onStep: (_x, z) => {
      if (!exited && z > 12.9) {
        exited = true;
        onExit();
      }
    },
  };
}

/* ------------------------------------------------------------------ */
/* Wall texts in the yard                                               */
/* ------------------------------------------------------------------ */

const THEATRE_TEXTS = ROOM_WORKS.shakespeare;

/* ------------------------------------------------------------------ */
/* Room                                                                 */
/* ------------------------------------------------------------------ */

export default function TheatreRoom({ onReady, onExit }: RoomProps) {
  useEffect(() => {
    onReady();
  }, [onReady]);
  const exitRef = useRef(onExit);
  exitRef.current = onExit;
  const world = useMemo(() => theatreWorld(() => exitRef.current()), []);

  return (
    <>
      <color attach="background" args={['#070a16']} />
      <fog attach="fog" args={['#0a0d1a', 26, 70]} />
      <NightSky />
      <Lighting />

      <Suspense fallback={null}>
        <Playhouse />
        <Stage />
        <TiringHouse />
        <Heavens />
        {THEATRE_TEXTS.map((w) => (
          <TextStand key={w.id} work={w} />
        ))}
      </Suspense>
      <Props />
      <Chandeliers />
      <Sparkles count={60} scale={[14, 6, 8]} position={[0, 4.5, -3]} size={2} speed={0.1} color="#ffd9a0" opacity={0.35} />

      <Environment files="/textures/museum_of_ethnography_1k.hdr" environmentIntensity={0.18} />
      <Explorer world={world} />
      <Crowd people={THEATRE_CROWD} />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Sky and light                                                        */
/* ------------------------------------------------------------------ */

function NightSky() {
  return (
    <>
      <Stars radius={90} depth={30} count={3500} factor={4} saturation={0} fade speed={0.3} />
      {/* The moon, high over the open roof. */}
      <mesh position={[-28, 52, -40]}>
        <sphereGeometry args={[2.4, 32, 32]} />
        <meshBasicMaterial color="#f2efe4" toneMapped={false} />
      </mesh>
    </>
  );
}

function Lighting() {
  const lowQuality = useStore(settingsStore, (s) => s.lowQuality);
  const storyId = useStore(theatreStore, (s) => s.storyId);
  const phase = useStore(theatreStore, stagePhase);
  const centre = useRef<THREE.SpotLight>(null);
  const sides = useRef<(THREE.SpotLight | null)[]>([]);
  const mood = useMemo(() => new THREE.Color(), []);
  const idle = useMemo(() => new THREE.Color(MOOD.idle), []);

  useFrame((_, dt) => {
    mood.set(MOOD[storyId ?? 'idle']);
    const playing = phase !== 'idle';
    if (centre.current) {
      centre.current.intensity = THREE.MathUtils.damp(centre.current.intensity, playing ? 5.5 : 3.2, 2.5, dt);
      centre.current.color.lerp(mood, 1 - Math.exp(-2 * dt));
    }
    sides.current.forEach((l) => {
      if (!l) return;
      l.intensity = THREE.MathUtils.damp(l.intensity, playing ? 1.2 : 2.4, 2.5, dt);
      l.color.lerp(idle, 1 - Math.exp(-2 * dt));
    });
  });

  return (
    <>
      <ambientLight intensity={0.32} color="#a9b6e0" />
      <hemisphereLight args={['#7d8fc8', '#4a3220', 0.75]} />
      {/* Moonlight through the open roof. */}
      <directionalLight
        position={[-14, 26, -10]}
        intensity={1.0}
        color="#b8c8ff"
        castShadow={!lowQuality}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-16}
        shadow-camera-right={16}
        shadow-camera-top={16}
        shadow-camera-bottom={-16}
        shadow-camera-far={60}
        shadow-bias={-0.0004}
      />
      {/* Stage lights hung from the top gallery facing the stage. */}
      <AimedSpotLight
        ref={centre}
        position={[0, 9.2, 7.5]}
        target={[0, STAGE_TOP, -3.8]}
        angle={0.28}
        penumbra={0.7}
        intensity={3.2}
        decay={0}
        distance={30}
        color={MOOD.idle}
        castShadow={!lowQuality}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
      />
      {[-1, 1].map((d, i) => (
        <AimedSpotLight
          key={d}
          ref={(l: THREE.SpotLight | null) => {
            sides.current[i] = l;
          }}
          position={[d * 8, 8.6, 4]}
          target={[d * 1.8, STAGE_TOP + 1, -4.6]}
          angle={0.4}
          penumbra={0.8}
          intensity={2.4}
          decay={0}
          distance={28}
          color={MOOD.idle}
        />
      ))}
      {/* Soft warm light washing the yard and the galleries. */}
      <pointLight position={[0, 7.5, 3]} intensity={1.6} distance={22} decay={1} color="#ffcf9a" />
      {/* Lanterns on the yard posts. */}
      {[1, 4, 7, 13, 16, 19].map((i) => {
        const a = i * SEG + SEG / 2;
        return <pointLight key={i} position={[Math.sin(a) * (R_YARD - 0.5), 2.6, Math.cos(a) * (R_YARD - 0.5)]} intensity={2.6} distance={13} decay={1.2} color="#ffb867" />;
      })}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Materials                                                            */
/* ------------------------------------------------------------------ */

function useMaterials() {
  const planks = useSurface('oak_wood_planks', [2, 2]);
  const timber = useSurface('medieval_wood', [1, 3]);
  const plaster = useSurface('plastered_wall_02', [1.2, 3]);
  const thatch = useSurface('thatch_roof_angled', [2, 1.4]);
  const yard = useSurface('clay_floor_001', [7, 7]);
  const velvet = useSurface('velour_velvet', [3, 3]);
  return useMemo(
    () => ({
      floor: new THREE.MeshStandardMaterial({ ...planks, color: '#a8846a' }),
      timber: new THREE.MeshStandardMaterial({ ...timber, color: '#8a6a52' }),
      darkTimber: new THREE.MeshStandardMaterial({ ...timber, color: '#4a3527' }),
      plaster: new THREE.MeshStandardMaterial({ ...plaster, color: '#efe6d4' }),
      thatch: new THREE.MeshStandardMaterial({ ...thatch, color: '#b59a6e', side: THREE.DoubleSide }),
      yard: new THREE.MeshStandardMaterial({ ...yard, color: '#8f7a64' }),
      velvet: new THREE.MeshStandardMaterial({ ...velvet, color: '#8e1c24', side: THREE.DoubleSide }),
      painted: new THREE.MeshStandardMaterial({ ...timber, color: '#7d2f24' }),
      gilt: new THREE.MeshStandardMaterial({ color: '#c9a45c', metalness: 0.9, roughness: 0.35 }),
      marble: new THREE.MeshPhysicalMaterial({ color: '#d8cdbd', roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.4 }),
      iron: new THREE.MeshStandardMaterial({ color: '#1e1b19', metalness: 0.7, roughness: 0.5 }),
    }),
    [planks, timber, plaster, thatch, yard, velvet],
  );
}
type Materials = ReturnType<typeof useMaterials>;

/** A flat ring segment between two radii, `thickness` thick, facing segment direction φ = 0 (+z). */
function useSegmentGeometry(r1: number, r2: number, thickness: number, halfAngle = SEG / 2) {
  return useMemo(() => {
    const s = new THREE.Shape();
    const p = (r: number, a: number) => [Math.sin(a) * r, -Math.cos(a) * r] as const; // (x, −z)
    s.moveTo(...p(r1, -halfAngle));
    s.lineTo(...p(r2, -halfAngle));
    s.lineTo(...p(r2, halfAngle));
    s.lineTo(...p(r1, halfAngle));
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: thickness, bevelEnabled: false });
    g.rotateX(-Math.PI / 2);
    // Planar UVs in metres, so the planks have a consistent size.
    const pos = g.attributes.position as THREE.BufferAttribute;
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uv[i * 2] = pos.getX(i) / 2.5;
      uv[i * 2 + 1] = pos.getZ(i) / 2.5;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return g;
  }, [r1, r2, thickness, halfAngle]);
}

/* ------------------------------------------------------------------ */
/* The "wooden O"                                                       */
/* ------------------------------------------------------------------ */

const CHORD_IN = 2 * R_YARD * Math.sin(SEG / 2);
const APOTHEM_IN = R_YARD * Math.cos(SEG / 2);
const CHORD_OUT = 2 * R_OUT * Math.sin(SEG / 2);
const APOTHEM_OUT = R_OUT * Math.cos(SEG / 2);

function Playhouse() {
  const m = useMaterials();
  const floorGeo = useSegmentGeometry(R_YARD - 0.05, R_OUT, 0.22);
  const roofGeo = useMemo(() => {
    // Two pitched slopes per segment, meeting at a ridge, like the Globe's thatch.
    const g = new THREE.BufferGeometry();
    const h = SEG / 2 + 0.002;
    const rIn = R_YARD - 0.7;
    const rMid = (R_YARD + R_OUT) / 2;
    const rOut = R_OUT + 0.6;
    const pt = (r: number, a: number, y: number) => [Math.sin(a) * r, y, Math.cos(a) * r];
    const verts = [
      ...pt(rIn, -h, EAVES), ...pt(rMid, -h, RIDGE), ...pt(rMid, h, RIDGE),
      ...pt(rIn, -h, EAVES), ...pt(rMid, h, RIDGE), ...pt(rIn, h, EAVES),
      ...pt(rMid, -h, RIDGE), ...pt(rOut, -h, EAVES - 0.4), ...pt(rOut, h, EAVES - 0.4),
      ...pt(rMid, -h, RIDGE), ...pt(rOut, h, EAVES - 0.4), ...pt(rMid, h, RIDGE),
    ];
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    const uv = [0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1].map((v, i) => (i % 2 ? v : v * 1.2));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return g;
  }, []);
  const yardGeo = useMemo(() => {
    const g = new THREE.CircleGeometry(R_YARD + 0.05, SIDES, Math.PI / 2 - SEG / 2);
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);

  // Balusters for every gallery rail, as one instanced mesh.
  const balusters = useMemo(() => {
    const out: THREE.Matrix4[] = [];
    const per = 11;
    for (const i of SEGMENTS) {
      for (let t = 0; t < FLOORS.length; t++) {
        if (i === ENTRANCE && t === 0) continue;
        for (let k = 0; k < per; k++) {
          const along = ((k + 0.5) / per - 0.5) * CHORD_IN * 0.96;
          const local = new THREE.Vector3(along, FLOORS[t] + 0.22 + 0.42, APOTHEM_IN - 0.05);
          const mat = new THREE.Matrix4().makeRotationY(i * SEG).multiply(new THREE.Matrix4().makeTranslation(local.x, local.y, local.z));
          out.push(mat);
        }
      }
    }
    return out;
  }, []);
  const balusterRef = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = balusterRef.current;
    if (!mesh) return;
    balusters.forEach((mat, i) => mesh.setMatrixAt(i, mat));
    mesh.instanceMatrix.needsUpdate = true;
  }, [balusters]);

  // Timber studs in the half-timbered outer wall.
  const studs = useMemo(() => {
    const out: THREE.Matrix4[] = [];
    for (const i of SEGMENTS) {
      for (let k = 0; k <= 3; k++) {
        const along = (k / 3 - 0.5) * CHORD_OUT * 0.98;
        out.push(new THREE.Matrix4().makeRotationY(i * SEG).multiply(new THREE.Matrix4().makeTranslation(along, EAVES / 2, APOTHEM_OUT - 0.12)));
      }
    }
    return out;
  }, []);
  const studRef = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = studRef.current;
    if (!mesh) return;
    studs.forEach((mat, i) => mesh.setMatrixAt(i, mat));
    mesh.instanceMatrix.needsUpdate = true;
  }, [studs]);

  return (
    <group>
      {/* The yard: packed earth, open to the sky. */}
      <mesh geometry={yardGeo} material={m.yard} receiveShadow />

      {SEGMENTS.map((i) => (
        <group key={i} rotation={[0, i * SEG, 0]}>
          {/* Gallery floors (the entrance passage has no bottom floor). */}
          {FLOORS.map((y, t) =>
            i === ENTRANCE && t === 0 ? null : (
              <mesh key={t} geometry={floorGeo} material={m.floor} position={[0, y, 0]} castShadow receiveShadow />
            ),
          )}
          {/* Rails along each gallery's front */}
          {FLOORS.map((y, t) =>
            i === ENTRANCE && t === 0 ? null : (
              <group key={`r${t}`}>
                <mesh position={[0, y + 1.08, APOTHEM_IN - 0.05]} material={m.timber} castShadow>
                  <boxGeometry args={[CHORD_IN, 0.1, 0.16]} />
                </mesh>
                <mesh position={[0, y + 0.27, APOTHEM_IN - 0.05]} material={m.timber}>
                  <boxGeometry args={[CHORD_IN, 0.08, 0.12]} />
                </mesh>
              </group>
            ),
          )}
          {/* Panelled skirt under the lowest gallery */}
          {i !== ENTRANCE && (
            <mesh position={[0, FLOORS[0] / 2, APOTHEM_IN - 0.02]} material={m.darkTimber} receiveShadow>
              <boxGeometry args={[CHORD_IN, FLOORS[0], 0.06]} />
            </mesh>
          )}
          {/* Benches: two rows on each tier */}
          {FLOORS.map((y, t) =>
            i === ENTRANCE && t === 0
              ? null
              : [11.1, 12.4].map((r) => (
                  <mesh key={`b${t}${r}`} position={[0, y + 0.22 + 0.42, r * Math.cos(SEG / 2)]} material={m.timber} castShadow receiveShadow>
                    <boxGeometry args={[2 * r * Math.sin(SEG / 2) * 0.92, 0.07, 0.34]} />
                  </mesh>
                )),
          )}
          {/* Outer wall: lime plaster between oak studs and rails. The entrance has a doorway. */}
          {i === ENTRANCE ? (
            <EntranceWall m={m} />
          ) : (
            <mesh position={[0, EAVES / 2, APOTHEM_OUT]} material={m.plaster} receiveShadow>
              <boxGeometry args={[CHORD_OUT, EAVES, 0.2]} />
            </mesh>
          )}
          {FLOORS.slice(1).map((y) => (
            <mesh key={`w${y}`} position={[0, y + 0.11, APOTHEM_OUT - 0.14]} material={m.darkTimber}>
              <boxGeometry args={[CHORD_OUT, 0.24, 0.1]} />
            </mesh>
          ))}
          {/* Ceiling under the roof */}
          <mesh geometry={roofGeo} material={m.thatch} castShadow receiveShadow />
        </group>
      ))}

      {/* The roof continues over the tiring house. */}
      {[...STAGE_SEGMENTS].map((i) => (
        <mesh key={`roof${i}`} geometry={roofGeo} material={m.thatch} rotation={[0, i * SEG, 0]} castShadow />
      ))}

      {/* Posts at every corner of the yard, from the ground to the eaves. */}
      {Array.from({ length: SIDES }, (_, k) => k).map((k) => {
        const a = k * SEG + SEG / 2;
        const stageAngle = Math.abs(Math.atan2(Math.sin(a - Math.PI), Math.cos(a - Math.PI)));
        if (stageAngle < Math.PI / 4 - 0.01) return null;
        return (
          <group key={k} position={[Math.sin(a) * R_YARD, 0, Math.cos(a) * R_YARD]} rotation={[0, a, 0]}>
            <mesh position={[0, EAVES / 2, 0]} material={m.timber} castShadow receiveShadow>
              <boxGeometry args={[0.28, EAVES, 0.28]} />
            </mesh>
            {/* Brackets under each floor */}
            {FLOORS.slice(1).map((y) => (
              <mesh key={y} position={[0, y - 0.35, -0.25]} rotation={[0.6, 0, 0]} material={m.timber}>
                <boxGeometry args={[0.16, 0.9, 0.14]} />
              </mesh>
            ))}
            {/* A lantern on every other post */}
            {k % 2 === 0 && <Lantern m={m} />}
          </group>
        );
      })}

      <instancedMesh ref={balusterRef} args={[undefined, undefined, balusters.length]} material={m.timber} castShadow>
        <cylinderGeometry args={[0.035, 0.045, 0.78, 8]} />
      </instancedMesh>
      <instancedMesh ref={studRef} args={[undefined, undefined, studs.length]} material={m.darkTimber}>
        <boxGeometry args={[0.2, EAVES, 0.08]} />
      </instancedMesh>
    </group>
  );
}

function Lantern({ m }: { m: Materials }) {
  return (
    <group position={[0, 2.5, -0.32]}>
      <mesh material={m.iron} position={[0, 0.28, 0.1]}>
        <boxGeometry args={[0.04, 0.04, 0.3]} />
      </mesh>
      <mesh material={m.iron}>
        <boxGeometry args={[0.2, 0.28, 0.2]} />
      </mesh>
      <mesh>
        <boxGeometry args={[0.16, 0.22, 0.16]} />
        <meshBasicMaterial color="#ffc77a" toneMapped={false} />
      </mesh>
    </group>
  );
}

/** The entrance passage: the outer wall has a doorway back to the Grand Hall. */
function EntranceWall({ m }: { m: Materials }) {
  const glow = useCanvasTexture(256, 512, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#fff3d8');
    g.addColorStop(1, '#e6c28a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  const sign = useCanvasTexture(512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#2a1d14';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#c9a45c';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = '#e8cd8c';
    ctx.font = '600 44px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('To the Grand Hall', w / 2, h / 2 + 2);
  });
  const doorW = 2;
  const doorH = 3;
  const side = (CHORD_OUT - doorW) / 2;
  return (
    <group>
      {[-1, 1].map((d) => (
        <mesh key={d} position={[d * (doorW / 2 + side / 2), EAVES / 2, APOTHEM_OUT]} material={m.plaster}>
          <boxGeometry args={[side, EAVES, 0.2]} />
        </mesh>
      ))}
      <mesh position={[0, doorH + (EAVES - doorH) / 2, APOTHEM_OUT]} material={m.plaster}>
        <boxGeometry args={[doorW, EAVES - doorH, 0.2]} />
      </mesh>
      {/* Light from the hall beyond */}
      <mesh position={[0, doorH / 2, APOTHEM_OUT + 0.4]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[doorW, doorH]} />
        <meshBasicMaterial map={glow} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, doorH + 0.45, APOTHEM_OUT - 0.12]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[1.8, 0.45]} />
        <meshStandardMaterial map={sign} roughness={0.6} />
      </mesh>
      {/* Passage floor and side walls */}
      <mesh position={[0, 0.01, (APOTHEM_IN + APOTHEM_OUT) / 2]} rotation={[-Math.PI / 2, 0, 0]} material={m.floor} receiveShadow>
        <planeGeometry args={[CHORD_IN, APOTHEM_OUT - APOTHEM_IN + 0.3]} />
      </mesh>
      {[-1, 1].map((d) => (
        <mesh key={d} position={[d * 1.15, FLOORS[1] / 2, (APOTHEM_IN + APOTHEM_OUT) / 2]} material={m.darkTimber}>
          <boxGeometry args={[0.12, FLOORS[1], APOTHEM_OUT - APOTHEM_IN]} />
        </mesh>
      ))}
      <pointLight position={[0, 2.6, APOTHEM_OUT - 0.8]} intensity={1.2} distance={6} decay={1.5} color="#ffd9a0" />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Stage                                                                */
/* ------------------------------------------------------------------ */

function Stage() {
  const m = useMaterials();
  const boards = useSurface('oak_wood_planks', [3, 3]);
  const depth = STAGE_FRONT - FRONS_Z;
  return (
    <group>
      {/* The platform, skirted in black cloth */}
      <mesh position={[0, STAGE_TOP / 2, (STAGE_FRONT + FRONS_Z) / 2]} castShadow receiveShadow>
        <boxGeometry args={[STAGE_HALF * 2, STAGE_TOP, depth]} />
        <meshStandardMaterial color="#14100d" roughness={0.95} />
      </mesh>
      <mesh position={[0, STAGE_TOP + 0.002, (STAGE_FRONT + FRONS_Z) / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[STAGE_HALF * 2, depth]} />
        <meshStandardMaterial {...boards} color="#9a7a5e" roughness={0.85} />
      </mesh>
      {/* Edge board */}
      <mesh position={[0, STAGE_TOP - 0.06, STAGE_FRONT + 0.03]} material={m.timber}>
        <boxGeometry args={[STAGE_HALF * 2 + 0.1, 0.14, 0.08]} />
      </mesh>
      {/* The two great pillars holding up the heavens, painted to look like marble */}
      {[-1, 1].map((d) => (
        <group key={d} position={[d * PILLAR_X, STAGE_TOP, PILLAR_Z]}>
          <mesh position={[0, 0.25, 0]} material={m.painted} castShadow>
            <boxGeometry args={[0.9, 0.5, 0.9]} />
          </mesh>
          <mesh position={[0, (HEAVENS_Y - STAGE_TOP) / 2, 0]} material={m.marble} castShadow receiveShadow>
            <cylinderGeometry args={[0.28, 0.34, HEAVENS_Y - STAGE_TOP - 0.6, 32]} />
          </mesh>
          <mesh position={[0, HEAVENS_Y - STAGE_TOP - 0.3, 0]} material={m.gilt} castShadow>
            <cylinderGeometry args={[0.46, 0.3, 0.5, 32]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Heavens() {
  const m = useMaterials();
  // The painted underside: sun, moon, stars and the signs of the zodiac.
  const sky = useCanvasTexture(1024, 512, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, w * 0.6);
    g.addColorStop(0, '#24356b');
    g.addColorStop(1, '#0d1430');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    ctx.fillStyle = '#e8cd8c';
    for (let i = 0; i < 160; i++) {
      const x = rnd() * w;
      const y = rnd() * h;
      const r = 1 + rnd() * 3;
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2;
        const rr = k % 2 ? r * 0.4 : r;
        ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      ctx.fill();
    }
    // Zodiac ring
    ctx.strokeStyle = '#c9a45c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2, 330, 200, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2, 270, 150, 0, 0, Math.PI * 2);
    ctx.stroke();
    const signs = ['♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓'];
    ctx.fillStyle = '#e8cd8c';
    ctx.font = '34px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    signs.forEach((s, i) => {
      const a = (i / 12) * Math.PI * 2;
      ctx.fillText(s, w / 2 + Math.cos(a) * 300, h / 2 + Math.sin(a) * 175);
    });
    // Sun
    ctx.fillStyle = '#f0c45c';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 56, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(w / 2 + Math.cos(a - 0.08) * 60, h / 2 + Math.sin(a - 0.08) * 60);
      ctx.lineTo(w / 2 + Math.cos(a) * (i % 2 ? 92 : 112), h / 2 + Math.sin(a) * (i % 2 ? 92 : 112));
      ctx.lineTo(w / 2 + Math.cos(a + 0.08) * 60, h / 2 + Math.sin(a + 0.08) * 60);
      ctx.fill();
    }
    // Crescent moon
    ctx.fillStyle = '#e8e2d0';
    ctx.beginPath();
    ctx.arc(150, 120, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#16204a';
    ctx.beginPath();
    ctx.arc(168, 108, 42, 0, Math.PI * 2);
    ctx.fill();
  });
  const zBack = FRONS_Z;
  const zFront = PILLAR_Z - 0.6;
  const depth = zFront - zBack;
  return (
    <group>
      <mesh position={[0, HEAVENS_Y + 0.2, (zBack + zFront) / 2]} material={m.painted} castShadow>
        <boxGeometry args={[STAGE_HALF * 2 + 0.6, 0.4, depth]} />
      </mesh>
      <mesh position={[0, HEAVENS_Y - 0.005, (zBack + zFront) / 2]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[STAGE_HALF * 2 + 0.4, depth - 0.1]} />
        <meshStandardMaterial map={sky} emissiveMap={sky} emissive="#ffffff" emissiveIntensity={0.18} roughness={0.8} />
      </mesh>
      {/* Gilded fascia along the front */}
      <mesh position={[0, HEAVENS_Y + 0.2, zFront + 0.02]} material={m.gilt}>
        <boxGeometry args={[STAGE_HALF * 2 + 0.7, 0.14, 0.06]} />
      </mesh>
      {/* The "hut" above, with its own little thatched gable */}
      <mesh position={[0, HEAVENS_Y + 1.4, (zBack + zFront) / 2 - 0.4]} material={m.plaster} castShadow>
        <boxGeometry args={[5, 2, depth - 1]} />
      </mesh>
      <mesh position={[0, HEAVENS_Y + 2.4 + 0.9, (zBack + zFront) / 2 - 0.4]} rotation={[0, 0, Math.PI / 4]} material={m.thatch} castShadow>
        <boxGeometry args={[2.6, 2.6, depth - 0.8]} />
      </mesh>
    </group>
  );
}

/** The tiring-house front behind the stage: doors, discovery space, musicians' gallery. */
function TiringHouse() {
  const m = useMaterials();
  const phase = useStore(theatreStore, stagePhase);
  const reduced = useStore(settingsStore, (s) => s.reducedMotion);
  const width = Math.abs(FRONS_Z) * 2;
  const height = EAVES - STAGE_TOP;
  const curtains = useRef<(THREE.Mesh | null)[]>([]);
  const motto = useCanvasTexture(1024, 96, (ctx, w, h) => {
    ctx.fillStyle = '#5a2019';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#e8cd8c';
    ctx.font = '600 46px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TOTUS MUNDUS AGIT HISTRIONEM', w / 2, h / 2 + 3);
  });

  // The curtain of the discovery space opens while a scene is being played.
  const drape = useMemo(() => {
    const g = new THREE.PlaneGeometry(1.5, 3.2, 40, 1);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(pos.getX(i) * 22) * 0.05);
    g.computeVertexNormals();
    return g;
  }, []);
  const open = useRef(0);
  useFrame((_, dt) => {
    open.current = THREE.MathUtils.damp(open.current, phase === 'idle' ? 0 : 1, reduced ? 20 : 1.6, dt);
    curtains.current.forEach((c, i) => {
      if (!c) return;
      const d = i === 0 ? -1 : 1;
      c.scale.x = 1 - open.current * 0.72;
      c.position.x = d * (0.75 + open.current * 0.55) * (1 - open.current * 0.15);
    });
  });

  const z = FRONS_Z;
  const doorY = STAGE_TOP + 1.4;
  return (
    <group>
      {/* The wall itself, in painted timber */}
      <mesh position={[0, STAGE_TOP + height / 2, z - 0.15]} material={m.painted} receiveShadow>
        <boxGeometry args={[width, height, 0.3]} />
      </mesh>
      {/* A closed box behind it (the actors' dressing rooms) */}
      <mesh position={[0, EAVES / 2, z - 3.6]} material={m.plaster}>
        <boxGeometry args={[width + 3, EAVES, 7]} />
      </mesh>
      {/* Two doors, where actors made their entrances and exits */}
      {[-1, 1].map((d) => (
        <group key={d} position={[d * 3.9, doorY, z + 0.02]}>
          <mesh material={m.darkTimber} castShadow>
            <boxGeometry args={[1.3, 2.8, 0.1]} />
          </mesh>
          <mesh position={[0, 0, 0.06]} material={m.gilt}>
            <boxGeometry args={[1.5, 0.1, 0.05]} />
          </mesh>
          <mesh position={[0, 1.45, 0.05]} material={m.gilt}>
            <boxGeometry args={[1.6, 0.14, 0.08]} />
          </mesh>
          {[-0.68, 0.68].map((x) => (
            <mesh key={x} position={[x, 0, 0.05]} material={m.gilt}>
              <boxGeometry args={[0.1, 2.9, 0.08]} />
            </mesh>
          ))}
          <mesh position={[0.4, 0, 0.08]} material={m.iron}>
            <sphereGeometry args={[0.05, 12, 12]} />
          </mesh>
        </group>
      ))}
      {/* Columns between them */}
      {[-5.6, -2.2, 2.2, 5.6].map((x) => (
        <mesh key={x} position={[x, STAGE_TOP + 1.7, z + 0.15]} material={m.marble} castShadow>
          <cylinderGeometry args={[0.16, 0.18, 3.4, 20]} />
        </mesh>
      ))}
      {/* The discovery space, with its curtain */}
      <mesh position={[0, STAGE_TOP + 1.6, z + 0.01]}>
        <planeGeometry args={[2.9, 3.2]} />
        <meshStandardMaterial color="#060403" />
      </mesh>
      {[0, 1].map((i) => (
        <mesh
          key={i}
          ref={(c) => {
            curtains.current[i] = c;
          }}
          geometry={drape}
          material={m.velvet}
          position={[(i === 0 ? -1 : 1) * 0.75, STAGE_TOP + 1.6, z + 0.12]}
          castShadow
        />
      ))}
      <mesh position={[0, STAGE_TOP + 3.3, z + 0.12]} material={m.gilt}>
        <boxGeometry args={[3.2, 0.16, 0.12]} />
      </mesh>
      {/* Musicians' gallery above */}
      <group position={[0, STAGE_TOP + 3.6, z]}>
        <mesh position={[0, 0, 0.45]} material={m.floor} castShadow receiveShadow>
          <boxGeometry args={[width - 1, 0.18, 0.9]} />
        </mesh>
        <mesh position={[0, 0.55, 0.88]} material={m.timber}>
          <boxGeometry args={[width - 1, 0.08, 0.1]} />
        </mesh>
        {Array.from({ length: 34 }, (_, k) => (
          <mesh key={k} position={[(k / 33 - 0.5) * (width - 1.4), 0.3, 0.88]} material={m.timber}>
            <cylinderGeometry args={[0.03, 0.04, 0.48, 8]} />
          </mesh>
        ))}
        {/* Arched openings into the dark */}
        {[-4.4, -1.5, 1.5, 4.4].map((x) => (
          <group key={x} position={[x, 1.25, 0.02]}>
            <mesh>
              <planeGeometry args={[1.8, 2]} />
              <meshStandardMaterial color="#0a0706" />
            </mesh>
            <mesh position={[0, 1, 0]}>
              <circleGeometry args={[0.9, 32, 0, Math.PI]} />
              <meshStandardMaterial color="#0a0706" />
            </mesh>
            <mesh position={[0, -1.02, 0.02]} material={m.gilt}>
              <boxGeometry args={[1.9, 0.06, 0.04]} />
            </mesh>
          </group>
        ))}
      </group>
      {/* The motto said to have hung over the Globe: "All the world plays the actor". */}
      <mesh position={[0, STAGE_TOP + 7.1, z + 0.02]}>
        <planeGeometry args={[width - 2, (width - 2) * (96 / 1024)]} />
        <meshStandardMaterial map={motto} roughness={0.7} />
      </mesh>
    </group>
  );
}

/** Candle chandeliers over the stage, as in indoor Jacobean playhouses. */
function Chandeliers() {
  const reduced = useStore(settingsStore, (s) => s.reducedMotion);
  const lights = useRef<(THREE.PointLight | null)[]>([]);
  useFrame((state) => {
    if (reduced) return;
    const t = state.clock.elapsedTime;
    lights.current.forEach((l, i) => {
      if (l) l.intensity = 1.25 + Math.sin(t * 7 + i * 2) * 0.08 + Math.sin(t * 13 + i) * 0.05;
    });
  });
  return (
    <>
      {[-2.6, 2.6].map((x, i) => (
        <group key={x} position={[x, 6.4, -4.4]}>
          <mesh position={[0, 1.1, 0]}>
            <cylinderGeometry args={[0.01, 0.01, 2.2, 6]} />
            <meshStandardMaterial color="#1e1b19" />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.55, 0.03, 8, 40]} />
            <meshStandardMaterial color="#2a2522" metalness={0.6} roughness={0.5} />
          </mesh>
          {Array.from({ length: 10 }, (_, k) => {
            const a = (k / 10) * Math.PI * 2;
            return (
              <group key={k} position={[Math.cos(a) * 0.55, 0.12, Math.sin(a) * 0.55]}>
                <mesh>
                  <cylinderGeometry args={[0.022, 0.022, 0.22, 8]} />
                  <meshStandardMaterial color="#f2ead8" roughness={0.6} />
                </mesh>
                <mesh position={[0, 0.15, 0]}>
                  <sphereGeometry args={[0.025, 8, 8]} />
                  <meshBasicMaterial color="#ffcf7a" toneMapped={false} />
                </mesh>
              </group>
            );
          })}
          <pointLight
            ref={(l) => {
              lights.current[i] = l;
            }}
            position={[0, 0.3, 0]}
            intensity={1.25}
            distance={9}
            decay={1.4}
            color="#ffbf6e"
          />
        </group>
      ))}
    </>
  );
}

/** A wall text on a timber stand in the yard. */
function TextStand({ work }: { work: RoomWork }) {
  const m = useMaterials();
  return (
    <group>
      <HungWork item={{ ...work, side: 1, slot: 0 }} position={work.at} rotationY={work.facing} labelSide={1} />
      <group position={[work.at[0], 0, work.at[2]]} rotation={[0, work.facing, 0]}>
        {[-0.85, 0.85].map((x) => (
          <mesh key={x} position={[x, 0.95, -0.05]} material={m.timber} castShadow>
            <boxGeometry args={[0.1, 1.9, 0.1]} />
          </mesh>
        ))}
        <mesh position={[0, 2.1, -0.04]} material={m.darkTimber} castShadow>
          <boxGeometry args={[2.2, 2.8, 0.06]} />
        </mesh>
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Stage props: Juliet's rose, Macbeth's crown, Hamlet's poisoned cup    */
/* ------------------------------------------------------------------ */

function Props() {
  const storyId = useStore(theatreStore, (s) => s.storyId);
  const [hovered, setHovered] = useState<StoryId | null>(null);
  const groups = useRef<Record<StoryId, THREE.Group | null>>({ love: null, ambition: null, betrayal: null });

  useEffect(() => {
    document.body.style.cursor = hovered && !storyId ? 'pointer' : '';
    return () => {
      document.body.style.cursor = '';
    };
  }, [hovered, storyId]);

  useFrame((state, dt) => {
    const reduced = settingsStore.get().reducedMotion;
    const t = state.clock.elapsedTime;
    (Object.keys(PROP_X) as StoryId[]).forEach((id, i) => {
      const g = groups.current[id];
      if (!g) return;
      const chosen = storyId === id;
      const visible = !storyId || chosen;
      const scale = visible ? (hovered === id && !storyId ? 1.15 : 1) : 0.001;
      g.position.x = THREE.MathUtils.damp(g.position.x, chosen ? 0 : PROP_X[id], 2.5, dt);
      g.position.z = THREE.MathUtils.damp(g.position.z, chosen ? -3.6 : PROP_Z, 2.5, dt);
      g.position.y = STAGE_TOP + 0.05 + (reduced ? 0 : Math.sin(t * 1.2 + i) * 0.03);
      const s = THREE.MathUtils.damp(g.scale.x, scale, 4, dt);
      g.scale.setScalar(s);
      g.visible = s > 0.01;
      if (!reduced) g.rotation.y += dt * 0.3;
    });
  });

  const handlers = (id: StoryId) => ({
    onClick: (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      if (e.delta > 6 || theatreStore.get().storyId) return;
      startStory(id);
      openStation(STAGE_STATION);
    },
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      setHovered(id);
    },
    onPointerOut: () => setHovered((h) => (h === id ? null : h)),
  });

  const prop = (id: StoryId, children: ReactNode) => (
    <group
      key={id}
      ref={(g) => {
        groups.current[id] = g;
      }}
      position={[PROP_X[id], STAGE_TOP, PROP_Z]}
      {...handlers(id)}
    >
      {/* A small table for each prop */}
      <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.32, 0.36, 0.8, 24]} />
        <meshStandardMaterial color="#3a2418" roughness={0.6} />
      </mesh>
      <group position={[0, 0.8, 0]} scale={0.8}>
        {children}
      </group>
      <mesh position={[0, 0.9, 0]}>
        <boxGeometry args={[1, 1.8, 1]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );

  return (
    <>
      {prop('love', <Rose />)}
      {prop('ambition', <Crown />)}
      {prop('betrayal', <Goblet />)}
    </>
  );
}

function Rose() {
  const petals = useMemo(
    () =>
      Array.from({ length: 9 }, (_, i) => {
        const a = (i / 9) * Math.PI * 2;
        const r = i < 5 ? 0.09 : 0.05;
        return { pos: [Math.cos(a) * r, 0.95 + (i < 5 ? 0 : 0.05), Math.sin(a) * r] as [number, number, number], s: i < 5 ? 0.11 : 0.08 };
      }),
    [],
  );
  return (
    <group rotation={[0, 0, 0.5]} position={[0.2, 0.05, 0]}>
      <mesh position={[0, 0.45, 0]} castShadow>
        <cylinderGeometry args={[0.018, 0.022, 0.9, 8]} />
        <meshStandardMaterial color="#2f5d34" roughness={0.7} />
      </mesh>
      {[-1, 1].map((d) => (
        <mesh key={d} position={[d * 0.09, 0.45 + d * 0.08, 0]} rotation={[0, 0, d * -0.8]} scale={[0.16, 0.05, 0.08]}>
          <sphereGeometry args={[1, 12, 8]} />
          <meshStandardMaterial color="#386b3c" roughness={0.6} />
        </mesh>
      ))}
      {petals.map((p, i) => (
        <mesh key={i} position={p.pos} scale={[p.s, p.s * 1.1, p.s]} castShadow>
          <sphereGeometry args={[1, 16, 12]} />
          <meshPhysicalMaterial color="#a3122a" roughness={0.5} sheen={1} sheenColor="#ff6b7d" />
        </mesh>
      ))}
    </group>
  );
}

function Crown() {
  const gold = <meshStandardMaterial color="#d4af5f" metalness={1} roughness={0.22} />;
  return (
    <group position={[0, 0.12, 0]}>
      <mesh castShadow>
        <cylinderGeometry args={[0.34, 0.32, 0.22, 48, 1, true]} />
        <meshStandardMaterial color="#d4af5f" metalness={1} roughness={0.22} side={THREE.DoubleSide} />
      </mesh>
      {Array.from({ length: 7 }, (_, i) => {
        const a = (i / 7) * Math.PI * 2;
        return (
          <group key={i}>
            <mesh position={[Math.cos(a) * 0.33, 0.21, Math.sin(a) * 0.33]} castShadow>
              <coneGeometry args={[0.055, 0.22, 12]} />
              {gold}
            </mesh>
            <mesh position={[Math.cos(a) * 0.33, 0.33, Math.sin(a) * 0.33]}>
              <sphereGeometry args={[0.025, 12, 12]} />
              {gold}
            </mesh>
            <mesh position={[Math.cos(a + 0.45) * 0.335, 0, Math.sin(a + 0.45) * 0.335]}>
              <sphereGeometry args={[0.035, 12, 12]} />
              <meshPhysicalMaterial color={i % 2 ? '#b3122a' : '#1d4fb3'} roughness={0.08} clearcoat={1} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

function Goblet() {
  const geometry = useMemo(() => {
    const profile = [
      [0, 0], [0.22, 0], [0.22, 0.03], [0.07, 0.07], [0.04, 0.12], [0.035, 0.42], [0.08, 0.5],
      [0.2, 0.56], [0.26, 0.7], [0.27, 0.88], [0.255, 0.885], [0.245, 0.72], [0.19, 0.6], [0, 0.57],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    return new THREE.LatheGeometry(profile, 48);
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <group>
      <mesh geometry={geometry} castShadow>
        <meshStandardMaterial color="#c9c3b8" metalness={1} roughness={0.2} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.8, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.24, 32]} />
        <meshStandardMaterial color="#3a0610" roughness={0.1} />
      </mesh>
    </group>
  );
}
