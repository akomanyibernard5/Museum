import { useFrame } from '@react-three/fiber';
import { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { ArtistId } from '../../data/artists';
import type { CollectionItem } from '../../data/collection';
import { GALLERIES, wallTexts, type Gallery, type GalleryWork } from '../../data/galleries';
import { Explorer, frontReach, radiusReach, type Inspectable, type World } from '../../scenes/Explorer';
import { ReflectiveFloor } from '../../scenes/ReflectiveFloor';
import { ExitDoor, WallWithDoor } from '../../scenes/roomKit';
import { AimedSpotLight } from '../../scenes/sceneHelpers';
import { Surface, useSurface } from '../../scenes/surfaces';
import { HungWork } from '../../scenes/WallGallery';
import { galleryStore, openStation } from '../../state/gallery';
import { setSoundSource } from '../../utils/spatialAudio';
import Crowd from '../../scenes/Crowd';
import { galleryCrowd } from '../../data/crowd';
import { useStore } from '../../utils/store';
import type { RoomProps } from '../registry';

/**
 * The gallery room used by Galleries IV–XV: a 22 × 18 m room whose walls,
 * floor and light come from the gallery's theme, with its works hung
 * automatically (the first, large, on the back wall), two wall texts by the
 * door, and a reading desk, a gramophone or a bench in the middle.
 */

const HALF_X = 11;
const HALF_Z = 9;
const HEIGHT = 7.5;
const CENTRE = { x: 0, z: 0.5 };

export const stationId = (id: ArtistId) => `station-${id}`;

interface Placed {
  item: CollectionItem;
  at: [number, number, number];
  facing: number;
}

/** Hang the works: back wall, then both side walls, then the wall texts either side of the door. */
function layout(g: Gallery): Placed[] {
  const asItem = (w: GalleryWork): CollectionItem => ({ ...w, artist: g.id, side: 1, slot: 0 });
  const [feature, ...rest] = g.works;
  const placed: Placed[] = [];
  if (feature) {
    const k = feature.scale ?? 1;
    const aspect = feature.aspect ?? 0.75;
    const h = aspect < 1 ? 2.3 * k : (2.6 / aspect) * k;
    placed.push({ item: asItem(feature), at: [0, Math.max(2.9, h / 2 + 1.1), -HALF_Z + 0.06], facing: 0 });
  }
  // Side walls: split the rest, spaced evenly along each wall.
  const left = rest.filter((_, i) => i % 2 === 0);
  const right = rest.filter((_, i) => i % 2 === 1);
  const along = (n: number) => (n === 1 ? [-1] : n === 2 ? [-3.5, 2.5] : [-5.2, -0.4, 4.4]);
  left.forEach((w, i) => placed.push({ item: asItem(w), at: [-HALF_X + 0.06, 2.85, along(left.length)[i]], facing: Math.PI / 2 }));
  right.forEach((w, i) => placed.push({ item: asItem(w), at: [HALF_X - 0.06, 2.85, along(right.length)[i]], facing: -Math.PI / 2 }));
  // Wall texts beside the door, facing into the room.
  wallTexts(g.id).forEach((t, i) => placed.push({ item: asItem(t), at: [(i === 0 ? -1 : 1) * 6.2, 2.7, HALF_Z - 0.06], facing: Math.PI }));
  return placed;
}

function galleryWorld(g: Gallery, placed: Placed[], onExit: () => void): World {
  let exited = false;
  const hasStation = !!(g.readings?.length || g.records?.length);
  const inspectables: Inspectable[] = placed.map(({ item, at, facing }) => ({
    id: item.id,
    title: item.title,
    kicker: item.date,
    verb: item.kind === 'image' ? 'View' : 'Read',
    look: new THREE.Vector3(...at),
    reach: frontReach(at[0], at[2], Math.sin(facing), Math.cos(facing), 3.6, Math.max(1.5, (item.scale ?? 1) * 1.3)),
    action: () => galleryStore.set({ viewing: item.id }),
  }));
  if (hasStation) {
    inspectables.push({
      id: stationId(g.id),
      title: g.records?.length ? 'The gramophone' : 'The reading desk',
      kicker: g.records?.length ? 'Her own recordings, 1923 and 1925' : 'In the writer’s own words',
      verb: g.records?.length ? 'Listen' : 'Read',
      look: new THREE.Vector3(CENTRE.x, 1.1, CENTRE.z),
      reach: radiusReach(CENTRE.x, CENTRE.z + 1.2, 1.5),
      action: () => openStation(stationId(g.id)),
    });
  }
  return {
    spawn: { x: 0, z: HALF_Z - 4.2, heading: Math.PI },
    surface: g.theme.surface,
    isWalkable: (x, z) => (Math.abs(x) < HALF_X - 0.45 && Math.abs(z) < HALF_Z - 0.45) || (Math.abs(x) < 0.9 && z > 0 && z < HALF_Z + 0.4),
    obstacles: [{ x: CENTRE.x, z: CENTRE.z, r: (hasStation ? 0.55 : 1.15) + 0.4 }],
    cameraBlockers: [],
    cameraLimits: { minX: -HALF_X + 0.4, maxX: HALF_X - 0.4, minZ: -HALF_Z + 0.4, maxZ: HALF_Z - 0.3, minY: 0.6, maxY: HEIGHT - 0.8 },
    maxCameraDistance: 6.5,
    inspectables,
    onStep: (_x, z) => {
      if (!exited && z > HALF_Z - 0.1) {
        exited = true;
        onExit();
      }
    },
  };
}

export default function GalleryRoom({ id, onReady, onExit }: RoomProps & { id: ArtistId }) {
  const g = GALLERIES[id]!;
  useEffect(() => {
    onReady();
  }, [onReady]);
  // Records play from the gramophone in the middle of the room.
  useEffect(() => {
    if (!g.records?.length) return;
    setSoundSource([CENTRE.x, 1.1, CENTRE.z]);
    return () => setSoundSource(null);
  }, [g]);
  const exitRef = useRef(onExit);
  exitRef.current = onExit;
  const placed = useMemo(() => layout(g), [g]);
  // Other visitors: two friends at the main work, one at the first work on the left wall.
  const people = useMemo(() => {
    const feature = g.works.length ? placed[0] : null;
    const side = placed.find((p, i) => i > 0 && p.facing === Math.PI / 2) ?? null;
    return galleryCrowd(id, feature ? feature.at : null, side);
  }, [placed, g, id]);
  const world = useMemo(() => galleryWorld(g, placed, () => exitRef.current()), [g, placed]);
  const t = g.theme;
  const b = t.brightness;

  return (
    <>
      <color attach="background" args={[t.ceiling]} />
      <ambientLight intensity={0.55 + 0.4 * b} color={t.light} />
      <hemisphereLight args={[t.light, '#3a2c20', 0.75 + 0.6 * b]} />
      {/* Wall washers on the three hung walls */}
      <AimedSpotLight position={[0, HEIGHT - 0.3, 1]} target={[0, 2.8, -HALF_Z]} angle={0.75} penumbra={0.85} intensity={1.6 + 1.2 * b} decay={0} distance={24} color={t.light} castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} />
      {[-1, 1].map((d) => (
        <AimedSpotLight key={d} position={[d * 4, HEIGHT - 0.3, 0]} target={[d * HALF_X, 2.8, 0]} angle={0.85} penumbra={0.85} intensity={1.3 + 1.1 * b} decay={0} distance={20} color={t.light} />
      ))}
      <AimedSpotLight position={[0, HEIGHT - 0.3, -2]} target={[0, 2.7, HALF_Z]} angle={0.8} penumbra={0.85} intensity={0.9 + 0.8 * b} decay={0} distance={20} color={t.light} />

      <Suspense fallback={null}>
        <Shell g={g} />
        {placed.map((p) => (
          <HungWork key={p.item.id} item={p.item} position={p.at} rotationY={p.facing} labelSide={1} />
        ))}
      </Suspense>
      {g.records?.length ? <Gramophone /> : g.readings?.length ? <ReadingDesk /> : <Bench />}

      <Explorer world={world} />
      <Crowd people={people} />
    </>
  );
}

/** Floor, walls with a dado rail, the ceiling with a skylight, and the door back to the hall. */
function Shell({ g }: { g: Gallery }) {
  const t = g.theme;
  const floor = useSurface(t.floor, [HALF_X / 1.6, HALF_Z / 1.6]);
  const wall = (size: [number, number]) => <Surface name="white_plaster_02" size={size} tile={4} color={t.wall} normal={0.35} plain />;
  return (
    <group>
      <ReflectiveFloor size={[HALF_X * 2, HALF_Z * 2]} color={t.floorTint} mixStrength={2} roughness={1} textures={floor} />
      {/* Back and side walls */}
      <mesh position={[0, HEIGHT / 2, -HALF_Z - 0.15]} receiveShadow>
        <boxGeometry args={[HALF_X * 2, HEIGHT, 0.3]} />
        {wall([HALF_X * 2, HEIGHT])}
      </mesh>
      {[-1, 1].map((d) => (
        <mesh key={d} position={[d * (HALF_X + 0.15), HEIGHT / 2, 0]} receiveShadow>
          <boxGeometry args={[0.3, HEIGHT, HALF_Z * 2]} />
          {wall([HALF_Z * 2, HEIGHT])}
        </mesh>
      ))}
      <group position={[0, 0, HALF_Z]} rotation={[0, Math.PI, 0]}>
        <WallWithDoor length={HALF_X * 2} height={HEIGHT}>
          {wall}
        </WallWithDoor>
        <ExitDoor position={[0, 0, 0]} rotationY={0} frameColor={t.trim} />
      </group>
      {/* Dado rail and skirting around the room */}
      {(
        [
          [0, -HALF_Z + 0.03, 0, HALF_X * 2],
          [-HALF_X + 0.03, 0, Math.PI / 2, HALF_Z * 2],
          [HALF_X - 0.03, 0, -Math.PI / 2, HALF_Z * 2],
        ] as const
      ).map(([x, z, r, len], i) => (
        <group key={i} position={[x, 0, z]} rotation={[0, r, 0]}>
          <mesh position={[0, 1.05, 0.02]}>
            <boxGeometry args={[len, 0.06, 0.05]} />
            <meshStandardMaterial color={t.trim} metalness={0.5} roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.12, 0.02]}>
            <boxGeometry args={[len, 0.24, 0.04]} />
            <meshStandardMaterial color="#1e1a16" roughness={0.6} />
          </mesh>
        </group>
      ))}
      {/* Ceiling and a long skylight */}
      <mesh position={[0, HEIGHT, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[HALF_X * 2, HALF_Z * 2]} />
        <meshStandardMaterial color={t.ceiling} roughness={1} />
      </mesh>
      <mesh position={[0, HEIGHT - 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.2, HALF_Z * 1.5]} />
        <meshBasicMaterial color={t.light} toneMapped={false} transparent opacity={0.35 + 0.5 * t.brightness} />
      </mesh>
    </group>
  );
}

/** A padded gallery bench in the middle of the room. */
function Bench() {
  return (
    <group position={[CENTRE.x, 0, CENTRE.z]}>
      <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.4, 0.12, 0.7]} />
        <meshStandardMaterial color="#2c2622" roughness={0.85} />
      </mesh>
      {[-1.05, 1.05].map((x) => (
        <mesh key={x} position={[x, 0.2, 0]} castShadow>
          <boxGeometry args={[0.08, 0.4, 0.62]} />
          <meshStandardMaterial color="#1a1816" metalness={0.7} roughness={0.35} />
        </mesh>
      ))}
    </group>
  );
}

/** A wooden lectern with an open book: press E to read. */
function ReadingDesk() {
  const near = useStore(galleryStore, (s) => s.near?.id?.startsWith('station-') ?? false);
  const glow = useRef<THREE.MeshBasicMaterial>(null);
  useFrame((_, dt) => {
    if (glow.current) glow.current.opacity = THREE.MathUtils.damp(glow.current.opacity, near ? 0.5 : 0.16, 4, dt);
  });
  const wood = <meshStandardMaterial color="#5a3d28" roughness={0.5} />;
  return (
    <group position={[CENTRE.x, 0, CENTRE.z]}>
      <mesh position={[0, 0.03, 0]} castShadow>
        <cylinderGeometry args={[0.32, 0.38, 0.06, 24]} />
        {wood}
      </mesh>
      <mesh position={[0, 0.55, 0]} castShadow>
        <cylinderGeometry args={[0.06, 0.08, 1.05, 16]} />
        {wood}
      </mesh>
      <group position={[0, 1.12, 0.05]} rotation={[-0.4, 0, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.7, 0.04, 0.5]} />
          {wood}
        </mesh>
        {/* The open book */}
        {[-1, 1].map((d) => (
          <mesh key={d} position={[d * 0.15, 0.035, 0]} rotation={[0, 0, d * -0.08]} castShadow>
            <boxGeometry args={[0.29, 0.02, 0.4]} />
            <meshStandardMaterial color="#efe6d2" roughness={0.9} />
          </mesh>
        ))}
      </group>
      {/* A soft ring on the floor shows where to stand */}
      <mesh position={[0, 0.01, 1.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.55, 0.62, 48]} />
        <meshBasicMaterial ref={glow} color="#e8c98a" transparent opacity={0.16} depthWrite={false} />
      </mesh>
      <pointLight position={[0, 2.2, 0.4]} intensity={0.9} distance={4} decay={1.5} color="#ffe2b8" />
    </group>
  );
}

/** A 1920s horn gramophone on a cabinet; its record turns while a recording plays. */
function Gramophone() {
  const playing = useStore(galleryStore, (s) => s.playing);
  const near = useStore(galleryStore, (s) => s.near?.id?.startsWith('station-') ?? false);
  const record = useRef<THREE.Mesh>(null);
  const glow = useRef<THREE.MeshBasicMaterial>(null);
  const horn = useMemo(() => {
    const pts = Array.from({ length: 16 }, (_, i) => {
      const t = i / 15;
      return new THREE.Vector2(0.03 + Math.pow(t, 2.6) * 0.42, t * 0.75);
    });
    return new THREE.LatheGeometry(pts, 40);
  }, []);
  useEffect(() => () => horn.dispose(), [horn]);
  useFrame((_, dt) => {
    if (record.current && playing) record.current.rotation.y -= dt * 3.6; // 78 rpm, slowed for the eye
    if (glow.current) glow.current.opacity = THREE.MathUtils.damp(glow.current.opacity, near ? 0.5 : 0.16, 4, dt);
  });
  return (
    <group position={[CENTRE.x, 0, CENTRE.z]}>
      <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.7, 0.9, 0.6]} />
        <meshStandardMaterial color="#4a2c1a" roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.95, 0]} castShadow>
        <boxGeometry args={[0.55, 0.1, 0.5]} />
        <meshStandardMaterial color="#3a2214" roughness={0.4} />
      </mesh>
      <mesh ref={record} position={[0, 1.01, 0]}>
        <cylinderGeometry args={[0.2, 0.2, 0.01, 48]} />
        <meshStandardMaterial color="#111" roughness={0.25} metalness={0.3} />
      </mesh>
      <mesh position={[0, 1.017, 0]}>
        <cylinderGeometry args={[0.06, 0.06, 0.004, 24]} />
        <meshStandardMaterial color="#b3122a" />
      </mesh>
      {/* Tone arm and horn */}
      <mesh position={[0.18, 1.08, -0.12]} rotation={[0, 0, 0.3]}>
        <cylinderGeometry args={[0.015, 0.02, 0.22, 10]} />
        <meshStandardMaterial color="#c9a45c" metalness={1} roughness={0.3} />
      </mesh>
      <mesh geometry={horn} position={[0.2, 1.15, -0.2]} rotation={[-0.9, 0, 0.35]} castShadow>
        <meshStandardMaterial color="#c9a45c" metalness={1} roughness={0.28} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.01, 1.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.55, 0.62, 48]} />
        <meshBasicMaterial ref={glow} color="#f6c98a" transparent opacity={0.16} depthWrite={false} />
      </mesh>
      <pointLight position={[0, 2.2, 0.4]} intensity={0.9} distance={4} decay={1.5} color="#ffd9a8" />
    </group>
  );
}
