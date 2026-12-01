import { Environment, Sparkles, SpotLight, useTexture } from '@react-three/drei';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { ARTISTS, type Artist, type ArtistId, type LobbyWall } from '../data/artists';
import { useCanvasTexture } from '../hooks/useCanvasTexture';
import { LobbyExplorer } from '../scenes/LobbyExplorer';
import { ReflectiveFloor } from '../scenes/ReflectiveFloor';
import { AimedSpotLight } from '../scenes/sceneHelpers';
import { PlasterMaterial, useStoneFloor } from '../scenes/surfaces';
import { avatarStore, walkTo, type LobbyFocus } from '../state/avatar';
import { useDaylight } from '../state/daylight';
import Crowd from '../scenes/Crowd';
import { hallCrowd } from '../data/crowd';
import { settingsStore } from '../state/settings';
import { BENCHES, doorX, HALL_HALF, HALL_HEIGHT, OPENING_HEIGHT, OPENING_WIDTH, RECESS_DEPTH, SLOT_SPACING, WALLS } from '../utils/lobbyLayout';
import { drawDoorGlow, drawEntranceSign, drawGallerySign } from '../utils/proceduralArt';
import { useStore } from '../utils/store';

/** Other visitors in the hall (each loads on its own, so the hall never waits for them). */
const HALL_CROWD = hallCrowd();

export type { LobbyFocus };

export interface MuseumLobbyProps {
  entering: ArtistId | null;
  firstVisit: boolean;
  onSelect: (id: ArtistId) => void;
  onWalkIn: (id: ArtistId) => void;
  onEntered: (id: ArtistId) => void;
  onReady: () => void;
}

const PLASTER = '#e6dccb';
const GOLD = '#c8a96a';
const WALL_THICKNESS = 0.4;

/**
 * The Grand Hall: a 48 × 48 m stone hall with fifteen gallery doorways, five
 * on each of three walls, each framing a portrait of the maker inside.
 * Brass candle chandeliers hang from the ceiling; a round bench sits under
 * the largest one, beneath the oculus.
 */
export default function MuseumLobby({ entering, firstVisit, onSelect, onWalkIn, onEntered, onReady }: MuseumLobbyProps) {
  const [hovered, setHovered] = useState<ArtistId | null>(null);
  const focus = useStore(avatarStore, (s) => s.nearby);

  useEffect(() => {
    onReady();
  }, [onReady]);

  useEffect(() => {
    document.body.style.cursor = hovered ? 'pointer' : '';
    return () => {
      document.body.style.cursor = '';
    };
  }, [hovered]);

  return (
    <>
      <color attach="background" args={['#0d0b09']} />
      <fog attach="fog" args={['#14110e', 40, 95]} />

      <LobbyLights />
      <Suspense fallback={null}>
        <LobbyArchitecture />
        {(['left', 'back', 'right'] as LobbyWall[]).map((w) => (
          <HallWall key={w} wall={w} />
        ))}
      </Suspense>
      <EntranceWall />
      <CentralBench />
      <Chandeliers />

      {ARTISTS.map((artist) => (
        <GalleryDoorway
          key={artist.id}
          artist={artist}
          focused={focus === artist.id}
          hovered={hovered === artist.id}
          onHover={(on) => setHovered((h) => (on ? artist.id : h === artist.id ? null : h))}
          onSelect={() => onSelect(artist.id)}
        />
      ))}

      <DustMotes />

      {/* A real museum interior (Poly Haven HDRI, CC0), used only for reflections on metal, glass and stone. */}
      <Environment files="/textures/museum_of_ethnography_1k.hdr" environmentIntensity={0.45} />

      <LobbyExplorer entering={entering} firstVisit={firstVisit} onWalkIn={onWalkIn} onEntered={onEntered} />
      <Crowd people={HALL_CROWD} />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Lighting                                                             */
/* ------------------------------------------------------------------ */

/** The sky seen through the oculus and skylights; its colour follows the time of day. */
const SKY = new THREE.MeshBasicMaterial({ color: '#f5e7cf', toneMapped: false });
/** How bright the chandeliers' candles are (0..1), set from the time of day. */
const candleLevel = { value: 0.3 };

/**
 * The hall's light follows the time of day (by default the visitor's clock):
 * the sun's angle and colour through the oculus, the sky in the skylights,
 * the fill light and the chandeliers all ease towards the current daylight.
 */
function LobbyLights() {
  const lowQuality = useStore(settingsStore, (s) => s.lowQuality);
  const day = useDaylight();
  const sun = useRef<THREE.DirectionalLight>(null);
  const ambient = useRef<THREE.AmbientLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const shaft = useRef<THREE.SpotLight>(null);
  const target = useMemo(
    () => ({
      sunColor: new THREE.Color(day.sunColor),
      sky: new THREE.Color(day.sky),
      sunPos: new THREE.Vector3(
        Math.cos(day.elevation) * Math.sin(day.azimuth) * 30,
        Math.sin(day.elevation) * 30,
        Math.cos(day.elevation) * Math.cos(day.azimuth) * 30,
      ),
    }),
    [day.sunColor, day.sky, day.elevation, day.azimuth],
  );

  useFrame((_, dt) => {
    const k = 1 - Math.exp(-dt * 0.8); // slow, smooth changes
    if (sun.current) {
      sun.current.intensity = THREE.MathUtils.lerp(sun.current.intensity, 1.6 * day.sun, k);
      sun.current.color.lerp(target.sunColor, k);
      sun.current.position.lerp(target.sunPos, k);
    }
    if (ambient.current) ambient.current.intensity = THREE.MathUtils.lerp(ambient.current.intensity, 0.06 + 0.32 * day.ambient, k);
    if (hemi.current) hemi.current.intensity = THREE.MathUtils.lerp(hemi.current.intensity, 0.12 + 0.75 * day.ambient, k);
    if (shaft.current) shaft.current.color.lerp(target.sunColor, k);
    SKY.color.lerp(target.sky, k);
    candleLevel.value = THREE.MathUtils.lerp(candleLevel.value, day.candles, k);
  });

  return (
    <>
      <ambientLight ref={ambient} intensity={0.34} color="#fff3e6" />
      <hemisphereLight ref={hemi} args={['#f7f1ea', '#2a241e', 0.75]} />
      {/* Sunlight through the oculus, moving with the time of day. */}
      <directionalLight
        ref={sun}
        position={[target.sunPos.x, target.sunPos.y, target.sunPos.z]}
        intensity={1.6 * day.sun}
        color={day.sunColor}
        castShadow={!lowQuality}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-27}
        shadow-camera-right={27}
        shadow-camera-top={27}
        shadow-camera-bottom={-27}
        shadow-camera-near={1}
        shadow-camera-far={80}
        shadow-bias={-0.0004}
      />
      {/* A visible shaft of light falling from the oculus (only while the sun is up). */}
      {!lowQuality && day.sun > 0.05 && (
        <SpotLight
          ref={shaft}
          position={[0, HALL_HEIGHT - 0.1, 0]}
          target-position={[-target.sunPos.x * 0.12, 0, -target.sunPos.z * 0.12]}
          distance={HALL_HEIGHT + 4}
          angle={0.3}
          attenuation={HALL_HEIGHT}
          anglePower={4}
          intensity={1.2 * day.sun}
          opacity={0.22 * day.sun}
          color={day.sunColor}
          decay={0}
        />
      )}
      {/* Wide washes of light on the three gallery walls. */}
      {(['left', 'back', 'right'] as LobbyWall[]).map((w) => {
        const wall = WALLS[w];
        const nx = Math.sin(wall.rotationY);
        const nz = Math.cos(wall.rotationY);
        return (
          <AimedSpotLight
            key={w}
            position={[wall.position[0] + nx * 16, HALL_HEIGHT - 0.5, wall.position[2] + nz * 16]}
            target={[wall.position[0], 4, wall.position[2]]}
            angle={1.0}
            penumbra={0.9}
            intensity={0.2 + 1.0 * day.ambient}
            decay={0}
            distance={40}
            color="#ffe9cc"
          />
        );
      })}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Architecture                                                         */
/* ------------------------------------------------------------------ */

function LobbyArchitecture() {
  const size = HALL_HALF * 2;
  const floor = useStoneFloor(size);
  return (
    <group>
      {/* Click (or tap) the floor to walk there. */}
      <group
        onClick={(e: ThreeEvent<MouseEvent>) => {
          if (e.delta > 6) return; // a drag to look around, not a click
          e.stopPropagation();
          walkTo([e.point.x, e.point.z]);
        }}
      >
        <ReflectiveFloor size={[size, size]} color="#a8a196" mixStrength={1.4} roughness={1} textures={floor} />
      </group>

      {/* Coffered ceiling */}
      <mesh position={[0, HALL_HEIGHT, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[size, size]} />
        <meshStandardMaterial color="#1a1612" roughness={1} />
      </mesh>
      {[-16, -8, 8, 16].map((x) => (
        <mesh key={x} position={[x, HALL_HEIGHT - 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1.2, 36]} />
          <primitive object={SKY} attach="material" />
        </mesh>
      ))}
      <mesh position={[0, HALL_HEIGHT - 0.03, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <circleGeometry args={[3.6, 64]} />
        <primitive object={SKY} attach="material" />
      </mesh>
      <mesh position={[0, HALL_HEIGHT - 0.06, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[3.7, 0.08, 12, 96]} />
        <meshStandardMaterial color={GOLD} metalness={1} roughness={0.3} />
      </mesh>

      {/* Benches for resting between galleries */}
      {BENCHES.map((b, i) => (
        <group key={i} position={[b.x, 0, b.z]} rotation={[0, b.rotationY, 0]}>
          <mesh position={[0, 0.46, 0]} castShadow receiveShadow>
            <boxGeometry args={[2.2, 0.08, 0.55]} />
            <meshStandardMaterial color="#4a3426" roughness={0.55} />
          </mesh>
          {[-0.9, 0.9].map((x) => (
            <mesh key={x} position={[x, 0.22, 0]} castShadow>
              <boxGeometry args={[0.08, 0.44, 0.5]} />
              <meshStandardMaterial color="#1e1b19" metalness={0.7} roughness={0.4} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

/** One of the three gallery walls: plaster, with five openings, a cornice and a skirting line. */
function HallWall({ wall }: { wall: LobbyWall }) {
  const w = WALLS[wall];
  const length = HALL_HALF * 2;
  const openings = [-2, -1, 0, 1, 2].map((slot) => slot * SLOT_SPACING);
  // Solid pieces between (and beyond) the openings.
  const pieces: Array<[number, number]> = [];
  let start = -HALL_HALF;
  for (const x of openings) {
    pieces.push([start, x - OPENING_WIDTH / 2]);
    start = x + OPENING_WIDTH / 2;
  }
  pieces.push([start, HALL_HALF]);
  const header = HALL_HEIGHT - OPENING_HEIGHT;
  return (
    <group position={w.position} rotation={[0, w.rotationY, 0]}>
      {pieces.map(([a, b]) => (
        <mesh key={a} position={[(a + b) / 2, HALL_HEIGHT / 2, -WALL_THICKNESS / 2]} receiveShadow castShadow>
          <boxGeometry args={[b - a, HALL_HEIGHT, WALL_THICKNESS]} />
          <PlasterMaterial size={[b - a, HALL_HEIGHT]} color={PLASTER} />
        </mesh>
      ))}
      {openings.map((x) => (
        <mesh key={x} position={[x, OPENING_HEIGHT + header / 2, -WALL_THICKNESS / 2]} receiveShadow>
          <boxGeometry args={[OPENING_WIDTH, header, WALL_THICKNESS]} />
          <PlasterMaterial size={[OPENING_WIDTH, header]} color={PLASTER} />
        </mesh>
      ))}
      {/* Cornice and skirting */}
      <mesh position={[0, HALL_HEIGHT - 0.35, 0.05]}>
        <boxGeometry args={[length, 0.3, 0.12]} />
        <meshStandardMaterial color="#cbbfa9" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.15, 0.03]}>
        <boxGeometry args={[length, 0.3, 0.06]} />
        <meshStandardMaterial color="#2a241e" roughness={0.6} />
      </mesh>
    </group>
  );
}

function EntranceWall() {
  const w = WALLS.front;
  const glow = useCanvasTexture(256, 512, drawDoorGlow);
  const sign = useCanvasTexture(1024, 256, drawEntranceSign);
  return (
    <group position={w.position} rotation={[0, w.rotationY, 0]}>
      <mesh position={[0, HALL_HEIGHT / 2, -WALL_THICKNESS / 2]} receiveShadow>
        <boxGeometry args={[HALL_HALF * 2, HALL_HEIGHT, WALL_THICKNESS]} />
        <meshStandardMaterial color="#d9cfbe" roughness={0.92} />
      </mesh>
      {/* The doors we came in through, glowing with daylight. */}
      <mesh position={[0, 3.5, 0.02]}>
        <planeGeometry args={[4.4, 7]} />
        <meshBasicMaterial map={glow} toneMapped={false} />
      </mesh>
      <Frame width={4.4} height={7} />
      <mesh position={[0, 9.2, 0.03]}>
        <planeGeometry args={[8, 2]} />
        <meshBasicMaterial map={sign} transparent toneMapped={false} />
      </mesh>
    </group>
  );
}

function Frame({ width, height, z = 0.06 }: { width: number; height: number; z?: number }) {
  const t = 0.12;
  return (
    <group position={[0, height / 2, z]}>
      {[1, -1].map((s) => (
        <mesh key={`h${s}`} position={[0, (s * height) / 2, 0]}>
          <boxGeometry args={[width + t * 2, t, t]} />
          <meshStandardMaterial color={GOLD} metalness={1} roughness={0.3} />
        </mesh>
      ))}
      {[-1, 1].map((d) => (
        <mesh key={d} position={[d * (width / 2 + t / 2), 0, 0]}>
          <boxGeometry args={[t, height, t]} />
          <meshStandardMaterial color={GOLD} metalness={1} roughness={0.3} />
        </mesh>
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Gallery doorways                                                     */
/* ------------------------------------------------------------------ */

interface DoorwayProps {
  artist: Artist;
  focused: boolean;
  hovered: boolean;
  onHover: (on: boolean) => void;
  onSelect: () => void;
}

/** The portrait framed at the back of a doorway, softly lit. */
function DoorPortrait({ src, glowRef }: { src: string; glowRef: React.RefObject<THREE.MeshStandardMaterial> }) {
  const tex = useTexture(src);
  useEffect(() => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
  }, [tex]);
  const img = tex.image as { width: number; height: number } | undefined;
  const aspect = img ? img.width / img.height : 0.75;
  const h = 3.2;
  const w = Math.min(3.2, h * aspect);
  return (
    <group position={[0, OPENING_HEIGHT / 2 + 0.2, -RECESS_DEPTH + 0.04]}>
      <mesh position={[0, 0, -0.01]}>
        <planeGeometry args={[w + 0.36, h + 0.36]} />
        <meshStandardMaterial color="#efe9dc" roughness={0.95} />
      </mesh>
      <mesh>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial ref={glowRef} map={tex} emissiveMap={tex} emissive="#ffffff" emissiveIntensity={0.3} roughness={0.7} />
      </mesh>
      <group position={[0, -(h + 0.36) / 2, 0.01]}>
        <Frame width={w + 0.36} height={h + 0.36} z={0} />
      </group>
    </group>
  );
}

function GalleryDoorway({ artist, focused, hovered, onHover, onSelect }: DoorwayProps) {
  const wall = WALLS[artist.door.wall];
  const x = doorX(artist.door);
  const sign = useCanvasTexture(
    1024,
    256,
    (ctx, w, h) =>
      drawGallerySign(ctx, w, h, {
        gallery: artist.gallery,
        name: artist.name,
        meta: `${artist.lifespan} · ${artist.exhibitTitle}`,
        accent: '#8a6d3b',
      }),
    [artist.id],
  );
  const portrait = useRef<THREE.MeshStandardMaterial>(null);
  const threshold = useRef<THREE.MeshBasicMaterial>(null);
  const cove = useRef<THREE.MeshBasicMaterial>(null);
  const accent = useMemo(() => new THREE.Color(artist.accent.glow), [artist.accent.glow]);

  // Brighten the doorway when hovered or approached.
  useFrame((_, dt) => {
    const active = hovered || focused;
    if (portrait.current) portrait.current.emissiveIntensity = THREE.MathUtils.damp(portrait.current.emissiveIntensity, hovered ? 0.75 : focused ? 0.6 : 0.3, 4, dt);
    if (threshold.current) threshold.current.opacity = THREE.MathUtils.damp(threshold.current.opacity, active ? 1 : 0.3, 4, dt);
    if (cove.current) cove.current.opacity = THREE.MathUtils.damp(cove.current.opacity, active ? 0.9 : 0.45, 4, dt);
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 6) return; // it was a drag (looking around), not a click
    onSelect();
  };

  return (
    <group position={wall.position} rotation={[0, wall.rotationY, 0]}>
      <group position={[x, 0, 0]}>
        {/* The recess behind the opening */}
        {[-1, 1].map((d) => (
          <mesh key={d} position={[d * (OPENING_WIDTH / 2 + 0.1), OPENING_HEIGHT / 2, -RECESS_DEPTH / 2 - 0.2]} receiveShadow>
            <boxGeometry args={[0.2, OPENING_HEIGHT, RECESS_DEPTH]} />
            <meshStandardMaterial color="#cfc4b2" roughness={0.95} />
          </mesh>
        ))}
        <mesh position={[0, OPENING_HEIGHT / 2, -RECESS_DEPTH - 0.1]} receiveShadow>
          <boxGeometry args={[OPENING_WIDTH + 0.4, OPENING_HEIGHT, 0.2]} />
          <meshStandardMaterial color={artist.accent.secondary} roughness={0.95} />
        </mesh>
        <mesh position={[0, OPENING_HEIGHT + 0.1, -RECESS_DEPTH / 2 - 0.2]}>
          <boxGeometry args={[OPENING_WIDTH + 0.4, 0.2, RECESS_DEPTH]} />
          <meshStandardMaterial color="#1c1916" roughness={1} />
        </mesh>
        {/* A cove of light along the top of the recess, in the gallery's colour */}
        <mesh position={[0, OPENING_HEIGHT - 0.02, -RECESS_DEPTH + 0.3]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[OPENING_WIDTH - 0.3, 0.3]} />
          <meshBasicMaterial ref={cove} color={accent} transparent opacity={0.45} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.005, -RECESS_DEPTH / 2 - 0.2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[OPENING_WIDTH, RECESS_DEPTH]} />
          <meshStandardMaterial color="#1f1b17" roughness={0.4} metalness={0.2} />
        </mesh>

        <Suspense fallback={null}>
          <DoorPortrait src={artist.portrait} glowRef={portrait} />
        </Suspense>

        {/* Pilasters framing the doorway */}
        {[-1, 1].map((d) => (
          <group key={d} position={[d * (OPENING_WIDTH / 2 + 0.35), 0, 0.12]}>
            <mesh position={[0, OPENING_HEIGHT / 2 + 0.3, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.5, OPENING_HEIGHT + 0.6, 0.24]} />
              <meshStandardMaterial color="#d8cdb8" roughness={0.8} />
            </mesh>
            <mesh position={[0, 0.2, 0.02]}>
              <boxGeometry args={[0.62, 0.4, 0.3]} />
              <meshStandardMaterial color="#bdb3a2" roughness={0.85} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, OPENING_HEIGHT + 0.25, 0.14]}>
          <boxGeometry args={[OPENING_WIDTH + 1.3, 0.22, 0.26]} />
          <meshStandardMaterial color="#d8cdb8" roughness={0.8} />
        </mesh>

        {/* Glowing threshold line on the floor */}
        <mesh position={[0, 0.01, 0.15]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[OPENING_WIDTH - 0.3, 0.06]} />
          <meshBasicMaterial ref={threshold} color={accent} transparent opacity={0.3} toneMapped={false} />
        </mesh>

        {/* Engraved sign above the doorway */}
        <mesh position={[0, OPENING_HEIGHT + 1.35, 0.02]}>
          <planeGeometry args={[5.6, 1.4]} />
          <meshBasicMaterial map={sign} transparent toneMapped={false} />
        </mesh>

        {/* Invisible click target covering the opening */}
        <mesh
          position={[0, OPENING_HEIGHT / 2, 0.05]}
          onClick={handleClick}
          onPointerOver={(e) => {
            e.stopPropagation();
            onHover(true);
          }}
          onPointerOut={() => onHover(false)}
        >
          <planeGeometry args={[OPENING_WIDTH, OPENING_HEIGHT]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Chandeliers and the central bench                                    */
/* ------------------------------------------------------------------ */

/** Where the chandeliers hang: a large one under the oculus, four smaller ones around the hall. */
const CHANDELIERS: Array<{ x: number; z: number; size: number; drop: number }> = [
  { x: 0, z: 0, size: 1.5, drop: 4.2 },
  { x: -12, z: -12, size: 0.9, drop: 3.4 },
  { x: 12, z: -12, size: 0.9, drop: 3.4 },
  { x: -12, z: 12, size: 0.9, drop: 3.4 },
  { x: 12, z: 12, size: 0.9, drop: 3.4 },
];

const BRASS = new THREE.MeshStandardMaterial({ color: '#c29a55', metalness: 1, roughness: 0.28 });
const CANDLE = new THREE.MeshStandardMaterial({ color: '#f4ecdc', roughness: 0.6 });
const FLAME = new THREE.MeshBasicMaterial({ color: '#ffd28a', toneMapped: false });
const CRYSTAL = new THREE.MeshPhysicalMaterial({ color: '#ffffff', metalness: 0.1, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.85 });

/** A brass chandelier with two tiers of candle lights and hanging crystal drops. */
function Chandelier({ x, z, size, drop }: { x: number; z: number; size: number; drop: number }) {
  const reduced = useStore(settingsStore, (s) => s.reducedMotion);
  const group = useRef<THREE.Group>(null);
  const light = useRef<THREE.PointLight>(null);
  const crystals = useRef<THREE.InstancedMesh>(null);
  const seed = useMemo(() => x * 0.37 + z * 0.11, [x, z]);

  // Candles on two rings; crystals hanging under both rings.
  const tiers = useMemo(
    () => [
      { r: 1.35 * size, y: 0, n: 14 },
      { r: 0.8 * size, y: 0.55 * size, n: 9 },
    ],
    [size],
  );
  const drops = useMemo(() => {
    const out: THREE.Matrix4[] = [];
    tiers.forEach((t) => {
      const n = t.n * 2;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2;
        const m = new THREE.Matrix4().makeTranslation(Math.cos(a) * t.r, t.y - 0.22 * size - (k % 2) * 0.08 * size, Math.sin(a) * t.r);
        out.push(m.multiply(new THREE.Matrix4().makeScale(size, size * 1.6, size)));
      }
    });
    return out;
  }, [tiers, size]);
  useEffect(() => {
    const mesh = crystals.current;
    if (!mesh) return;
    drops.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.instanceMatrix.needsUpdate = true;
  }, [drops]);

  // A very slow sway, and candle flicker.
  useFrame((state) => {
    if (reduced) return;
    const t = state.clock.elapsedTime;
    if (group.current) {
      group.current.rotation.z = Math.sin(t * 0.35 + seed) * 0.006;
      group.current.rotation.x = Math.cos(t * 0.29 + seed) * 0.006;
    }
    if (light.current) {
      const base = (size > 1 ? 2.6 : 1.5) * (0.4 + 1.5 * candleLevel.value); // brighter at night
      light.current.intensity = base * (1 + Math.sin(t * 7.3 + seed) * 0.03 + Math.sin(t * 13.1 + seed * 2) * 0.02);
    }
  });

  const top = HALL_HEIGHT;
  const bodyY = top - drop;
  return (
    <group position={[x, 0, z]}>
      {/* Ceiling rose and chain */}
      <mesh position={[0, top - 0.05, 0]} material={BRASS}>
        <cylinderGeometry args={[0.35 * size, 0.25 * size, 0.1, 24]} />
      </mesh>
      <mesh position={[0, top - (drop - 0.9 * size) / 2, 0]} material={BRASS}>
        <cylinderGeometry args={[0.025, 0.025, drop - 0.9 * size, 8]} />
      </mesh>
      <group ref={group} position={[0, bodyY, 0]}>
        {/* Central stem with finials */}
        <mesh position={[0, 0.25 * size, 0]} material={BRASS} castShadow>
          <cylinderGeometry args={[0.07 * size, 0.1 * size, 1.4 * size, 16]} />
        </mesh>
        <mesh position={[0, -0.55 * size, 0]} material={BRASS}>
          <sphereGeometry args={[0.17 * size, 20, 16]} />
        </mesh>
        <mesh position={[0, -0.78 * size, 0]} material={BRASS}>
          <coneGeometry args={[0.08 * size, 0.28 * size, 16]} />
        </mesh>
        {tiers.map((t, ti) => (
          <group key={ti} position={[0, t.y, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} material={BRASS} castShadow>
              <torusGeometry args={[t.r, 0.035 * size, 10, 64]} />
            </mesh>
            {/* Arms from the stem to the ring */}
            {Array.from({ length: 4 }, (_, k) => (
              <mesh key={k} rotation={[0, (k / 4) * Math.PI + Math.PI / 8, Math.PI / 2]} material={BRASS}>
                <cylinderGeometry args={[0.018 * size, 0.018 * size, t.r * 2, 8]} />
              </mesh>
            ))}
            {Array.from({ length: t.n }, (_, k) => {
              const a = (k / t.n) * Math.PI * 2;
              return (
                <group key={k} position={[Math.cos(a) * t.r, 0, Math.sin(a) * t.r]}>
                  <mesh position={[0, 0.04 * size, 0]} material={BRASS}>
                    <cylinderGeometry args={[0.06 * size, 0.035 * size, 0.06 * size, 12]} />
                  </mesh>
                  <mesh position={[0, 0.16 * size, 0]} material={CANDLE}>
                    <cylinderGeometry args={[0.025 * size, 0.025 * size, 0.2 * size, 10]} />
                  </mesh>
                  <mesh position={[0, 0.29 * size, 0]} material={FLAME} scale={[1, 1.8, 1]}>
                    <sphereGeometry args={[0.022 * size, 10, 8]} />
                  </mesh>
                </group>
              );
            })}
          </group>
        ))}
        <instancedMesh ref={crystals} args={[undefined, undefined, drops.length]} material={CRYSTAL}>
          <octahedronGeometry args={[0.045, 0]} />
        </instancedMesh>
        <pointLight ref={light} position={[0, 0.2 * size, 0]} intensity={size > 1 ? 2.6 : 1.5} distance={size > 1 ? 22 : 15} decay={1.1} color="#ffcf8f" />
      </group>
    </group>
  );
}

function Chandeliers() {
  return (
    <>
      {CHANDELIERS.map((c, i) => (
        <Chandelier key={i} {...c} />
      ))}
    </>
  );
}

/** A round, upholstered museum bench in the middle of the hall, under the great chandelier. */
function CentralBench() {
  return (
    <group>
      <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.85, 1.9, 0.4, 64]} />
        <meshStandardMaterial color="#2a211b" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.48, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.95, 1.95, 0.16, 64]} />
        <meshPhysicalMaterial color="#6e2a24" roughness={0.85} sheen={1} sheenColor="#b5524a" sheenRoughness={0.6} />
      </mesh>
      <mesh position={[0, 0.4, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.95, 0.02, 8, 96]} />
        <meshStandardMaterial color={GOLD} metalness={1} roughness={0.3} />
      </mesh>
    </group>
  );
}

function DustMotes() {
  const reducedMotion = useStore(settingsStore, (s) => s.reducedMotion);
  return (
    <Sparkles
      count={220}
      scale={[44, 10, 44]}
      position={[0, 5, 0]}
      size={2.2}
      speed={reducedMotion ? 0 : 0.2}
      opacity={0.45}
      color="#f5deb3"
    />
  );
}
