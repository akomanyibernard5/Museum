import { ContactShadows, Sparkles } from '@react-three/drei';
import Crowd from '../../scenes/Crowd';
import { PICASSO_CROWD } from '../../data/crowd';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useCanvasTexture } from '../../hooks/useCanvasTexture';
import { ROOM_WORKS } from '../../data/collection';
import { Explorer, frontReach, radiusReach, type World } from '../../scenes/Explorer';
import { ExitDoor, WallWithDoor } from '../../scenes/roomKit';
import { AimedSpotLight } from '../../scenes/sceneHelpers';
import { Surface } from '../../scenes/surfaces';
import { HungWork } from '../../scenes/WallGallery';
import { galleryStore, openStation, STUDIO_STATION } from '../../state/gallery';
import { settingsStore } from '../../state/settings';
import { mulberry32 } from '../../utils/random';
import { useStore } from '../../utils/store';
import type { RoomProps } from '../registry';
import { PALETTES, generateComposition } from './composition';
import { drawComposition } from './drawComposition';
import { picassoStore } from './picassoStore';

/**
 * Gallery I: a bright, angular white-cube gallery whose walls are tilted and
 * layered like the planes of a Cubist painting. The large canvas shows the
 * visitor's composition from the studio, updated live.
 */
/* A white gallery, 20 × 18 m. */
const HALF_X = 10;
const HALF_Z = 9;
const HEIGHT = 9;
const EASEL = { x: -2.2, z: -5.6 };
const SCULPTURE = { x: 2.8, z: -4.2 };

function galleryWorld(onExit: () => void): World {
  let exited = false;
  return {
    spawn: { x: 0, z: 7.4, heading: Math.PI },
    surface: 'concrete',
    isWalkable: (x, z) => (Math.abs(x) < HALF_X - 0.45 && Math.abs(z) < HALF_Z - 0.45) || (Math.abs(x) < 0.9 && z > 0 && z < HALF_Z + 0.4),
    obstacles: [
      { x: SCULPTURE.x, z: SCULPTURE.z, r: 0.95 + 0.4 },
      { x: EASEL.x, z: EASEL.z, r: 0.6 + 0.4 },
    ],
    cameraBlockers: [],
    cameraLimits: { minX: -HALF_X + 0.4, maxX: HALF_X - 0.4, minZ: -HALF_Z + 0.4, maxZ: HALF_Z - 0.3, minY: 0.6, maxY: HEIGHT - 1 },
    maxCameraDistance: 6.5,
    inspectables: [
      {
        id: STUDIO_STATION,
        title: 'The Cubist Studio',
        kicker: 'Make your own composition',
        verb: 'Open the studio',
        look: new THREE.Vector3(EASEL.x, 1.6, EASEL.z),
        reach: radiusReach(EASEL.x, EASEL.z + 1.4, 1.4),
        action: () => openStation(STUDIO_STATION),
      },
      ...ROOM_WORKS.picasso.map((w) => ({
        id: w.id,
        title: w.title,
        kicker: w.date,
        verb: w.kind === 'image' ? 'View' : 'Read',
        look: new THREE.Vector3(...w.at),
        reach: frontReach(w.at[0], w.at[2], Math.sin(w.facing), Math.cos(w.facing), 3.4, 1.5),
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

export default function PicassoRoom({ onReady, onExit }: RoomProps) {
  useEffect(() => {
    onReady();
  }, [onReady]);
  const exitRef = useRef(onExit);
  exitRef.current = onExit;
  const world = useMemo(() => galleryWorld(() => exitRef.current()), []);

  const lowQuality = useStore(settingsStore, (s) => s.lowQuality);

  return (
    <>
      <color attach="background" args={['#e9e3d7']} />
      <fog attach="fog" args={['#e9e3d7', 16, 34]} />

      <ambientLight intensity={0.9} color="#fff6ea" />
      <hemisphereLight args={['#ffffff', '#b8a990', 0.8]} />
      <directionalLight
        position={[6, 12, 8]}
        intensity={1.8}
        castShadow={!lowQuality}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
        shadow-bias={-0.0005}
      />
      <AimedSpotLight position={[-2.2, 8, -1]} target={[-2.2, 3, -8.6]} angle={0.5} penumbra={0.6} intensity={2.2} decay={0} distance={14} />

      <Suspense fallback={null}>
        <Architecture />
        {ROOM_WORKS.picasso.map((w) => (
          <HungWork key={w.id} item={{ ...w, side: 1, slot: 0 }} position={w.at} rotationY={w.facing} labelSide={1} />
        ))}
      </Suspense>
      <LivePainting />
      <Easel />
      <FragmentSculpture />
      {/* Track lights along the side walls */}
      {[-1, 1].map((d) => (
        <AimedSpotLight key={d} position={[d * 6.5, 8.4, 0]} target={[d * 9.8, 3, 0]} angle={0.75} penumbra={0.8} intensity={1.6} decay={0} distance={14} color="#fff4e6" />
      ))}

      <ContactShadows position={[0, 0.01, 0]} opacity={0.35} scale={30} blur={2.4} far={6} resolution={512} />
      <Sparkles count={50} scale={[16, 6, 12]} position={[0, 3.5, -2]} size={3} speed={0.15} color="#c8553d" opacity={0.35} />

      <Explorer world={world} />
      <Crowd people={PICASSO_CROWD} />
    </>
  );
}

/* Angular walls and floating colour planes. */
function Architecture() {
  const planes = useMemo(
    () => [
      { pos: [-4.8, 4.6, -8.6], rot: [0, 0.15, 0.12], size: [5, 7], color: '#2f5d8a' },
      { pos: [4.2, 5.2, -8.7], rot: [0, -0.1, -0.2], size: [6, 5.5], color: '#c8553d' },
      { pos: [1.2, 7.8, -8.75], rot: [0, 0, 0.5], size: [7, 2.4], color: '#e3b23c' },
      { pos: [6.8, 2.2, -7.6], rot: [0, -0.4, 0.05], size: [2.4, 4.4], color: '#1c1c1c' },
      { pos: [-8.6, 6.6, -5.5], rot: [0, 0.7, -0.25], size: [3.4, 4], color: '#e9dcc0' },
    ],
    [],
  );

  return (
    <group>
      {/* Floor: pale polished concrete. */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[HALF_X * 2, HALF_Z * 2]} />
        <Surface name="concrete_floor_02" size={[HALF_X * 2, HALF_Z * 2]} tile={5} color="#cfc8bd" roughness={0.55} normal={0.5} plain />
      </mesh>
      {/* Back wall, side walls and the front wall with the door. */}
      <mesh position={[0, HEIGHT / 2, -HALF_Z - 0.15]} receiveShadow>
        <boxGeometry args={[HALF_X * 2, HEIGHT, 0.3]} />
        <Surface name="white_plaster_02" size={[HALF_X * 2, HEIGHT]} tile={4} color="#f4f0e8" normal={0.3} plain />
      </mesh>
      {[-1, 1].map((d) => (
        <mesh key={d} position={[d * (HALF_X + 0.15), HEIGHT / 2, 0]} receiveShadow>
          <boxGeometry args={[0.3, HEIGHT, HALF_Z * 2]} />
          <Surface name="white_plaster_02" size={[HALF_Z * 2, HEIGHT]} tile={4} color="#f2ede4" normal={0.3} plain />
        </mesh>
      ))}
      <group position={[0, 0, HALF_Z]} rotation={[0, Math.PI, 0]}>
        <WallWithDoor length={HALF_X * 2} height={HEIGHT}>
          {(size) => <Surface name="white_plaster_02" size={size} tile={4} color="#f2ede4" normal={0.3} plain />}
        </WallWithDoor>
        <ExitDoor position={[0, 0, 0]} rotationY={0} frameColor="#1c1c1c" />
      </group>
      <mesh position={[0, HEIGHT, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[HALF_X * 2, HALF_Z * 2]} />
        <meshStandardMaterial color="#efeae0" roughness={1} />
      </mesh>
      {/* Colour planes layered behind the paintings, like pieces of collage. */}
      {planes.map((p, i) => (
        <mesh key={i} position={p.pos as [number, number, number]} rotation={p.rot as [number, number, number]}>
          <planeGeometry args={p.size as [number, number]} />
          <meshStandardMaterial color={p.color} roughness={0.85} side={THREE.DoubleSide} />
        </mesh>
      ))}
      {/* Black "drawn" lines across the wall. */}
      {[
        { pos: [-1.5, 6.6, -8.7], rot: 0.35, len: 9 },
        { pos: [2.8, 1.2, -8.7], rot: -0.2, len: 8 },
        { pos: [5.2, 5, -8.7], rot: 1.35, len: 7 },
      ].map((l, i) => (
        <mesh key={i} position={l.pos as [number, number, number]} rotation={[0, 0, l.rot]}>
          <planeGeometry args={[l.len, 0.05]} />
          <meshBasicMaterial color="#141414" />
        </mesh>
      ))}
    </group>
  );
}

/* The big canvas mirrors the studio composition. */
function LivePainting() {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 1000;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }, []);
  const dirty = useRef(true);

  // Redraw at most once per frame, only when the composition changed.
  useEffect(() => picassoStore.subscribe(() => (dirty.current = true)), []);
  useEffect(() => () => texture.dispose(), [texture]);
  useFrame(() => {
    if (!dirty.current) return;
    dirty.current = false;
    const canvas = texture.image as HTMLCanvasElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawComposition(ctx, picassoStore.get().composition, canvas.width, canvas.height);
    texture.needsUpdate = true;
  });

  const label = useCanvasTexture(512, 300, (ctx, cw, ch) => {
    ctx.fillStyle = '#f4efe6';
    ctx.fillRect(0, 0, cw, ch);
    ctx.fillStyle = '#1d1a17';
    ctx.font = '700 30px "Open Sans", Arial, sans-serif';
    ctx.fillText('Your composition', 34, 60);
    ctx.fillStyle = '#4b443c';
    ctx.font = '400 23px "Open Sans", Arial, sans-serif';
    ['Made by you in the Cubist Studio,', 'in the spirit of Cubism.', 'Not a work by Picasso.'].forEach((t, i) => ctx.fillText(t, 34, 108 + i * 34));
    ctx.fillStyle = '#9b4430';
    ctx.font = '600 19px "Open Sans", Arial, sans-serif';
    ctx.fillText('THE EASEL IN FRONT OF YOU OPENS THE STUDIO', 34, ch - 34);
  });
  const w = 3.6;
  const h = 4.5;
  return (
    <group position={[-2.2, 3.15, -8.7]}>
      <mesh position={[w / 2 + 0.75, 1.55 - 3.15, 0.03]}>
        <planeGeometry args={[0.72, 0.42]} />
        <meshStandardMaterial map={label} roughness={0.9} />
      </mesh>
      {/* Frame: deep black box */}
      <mesh position={[0, 0, -0.04]} castShadow>
        <boxGeometry args={[w + 0.24, h + 0.24, 0.12]} />
        <meshStandardMaterial color="#151515" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0, 0.03]}>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial map={texture} roughness={0.85} />
      </mesh>
    </group>
  );
}

/** A painter's easel: press E here to open the Cubist Studio. */
function Easel() {
  const near = useStore(galleryStore, (s) => s.near?.id === STUDIO_STATION);
  const glow = useRef<THREE.MeshBasicMaterial>(null);
  useFrame((_, dt) => {
    if (glow.current) glow.current.opacity = THREE.MathUtils.damp(glow.current.opacity, near ? 0.5 : 0.18, 4, dt);
  });
  const wood = <meshStandardMaterial color="#8a6a48" roughness={0.6} />;
  const canvas = useCanvasTexture(256, 320, (ctx, w, h) => drawComposition(ctx, generateComposition(1907, 0), w, h));
  return (
    <group position={[EASEL.x, 0, EASEL.z]} rotation={[0, 0, 0]}>
      {/* Three legs */}
      {[-0.4, 0.4].map((x) => (
        <mesh key={x} position={[x * 0.9, 0.95, 0.12]} rotation={[0.08, 0, x * -0.12]} castShadow>
          <boxGeometry args={[0.06, 1.95, 0.05]} />
          {wood}
        </mesh>
      ))}
      <mesh position={[0, 0.9, -0.35]} rotation={[-0.35, 0, 0]} castShadow>
        <boxGeometry args={[0.05, 1.9, 0.05]} />
        {wood}
      </mesh>
      <mesh position={[0, 0.95, 0.17]} castShadow>
        <boxGeometry args={[0.9, 0.05, 0.1]} />
        {wood}
      </mesh>
      {/* A small canvas on it */}
      <mesh position={[0, 1.45, 0.17]} rotation={[-0.08, 0, 0]} castShadow>
        <boxGeometry args={[0.72, 0.9, 0.03]} />
        <meshStandardMaterial color="#f2ece0" />
      </mesh>
      <mesh position={[0, 1.45, 0.19]} rotation={[-0.08, 0, 0]}>
        <planeGeometry args={[0.66, 0.84]} />
        <meshStandardMaterial map={canvas} roughness={0.85} />
      </mesh>
      {/* A soft ring on the floor shows where to stand */}
      <mesh position={[0, 0.01, 1.4]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.55, 0.62, 48]} />
        <meshBasicMaterial ref={glow} color="#c8553d" transparent opacity={0.18} depthWrite={false} />
      </mesh>
    </group>
  );
}

/**
 * A head built from flat facets, floating above a plinth. Click it and it
 * breaks apart into fragments: the same subject from many angles.
 * Its colours follow the palette chosen in the studio.
 */
function FragmentSculpture() {
  const paletteIndex = useStore(picassoStore, (s) => s.composition.palette);
  const exploded = useStore(picassoStore, (s) => s.exploded);
  const palette = PALETTES[paletteIndex];
  const group = useRef<THREE.Group>(null);
  const meshes = useRef<(THREE.Mesh | null)[]>([]);
  const progress = useRef(0);
  const [hovered, setHovered] = useState(false);

  const facets = useMemo(() => {
    const rng = mulberry32(1881);
    return Array.from({ length: 22 }, (_, i) => {
      // Points on an egg-shaped "head".
      const theta = rng() * Math.PI * 2;
      const phi = Math.acos(rng() * 2 - 1);
      const dir = new THREE.Vector3(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta));
      const home = dir.clone().multiply(new THREE.Vector3(0.75, 1.0, 0.7));
      const shape = new THREE.Shape();
      const sides = rng() < 0.5 ? 3 : 4;
      const r = 0.35 + rng() * 0.35;
      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * Math.PI * 2 + rng() * 0.6;
        const x = Math.cos(a) * r * (0.7 + rng() * 0.5);
        const y = Math.sin(a) * r * (0.7 + rng() * 0.5);
        if (k === 0) shape.moveTo(x, y);
        else shape.lineTo(x, y);
      }
      shape.closePath();
      const geometry = new THREE.ShapeGeometry(shape);
      const rotation = new THREE.Euler(rng() * 0.8 - 0.4, rng() * 0.8 - 0.4, rng() * Math.PI);
      const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir).multiply(new THREE.Quaternion().setFromEuler(rotation));
      return { geometry, home, dir, quaternion, colorRole: i % 3, colorIndex: Math.floor(rng() * 4), spin: rng() * 2 - 1 };
    });
  }, []);

  useEffect(() => () => facets.forEach((f) => f.geometry.dispose()), [facets]);

  useEffect(() => {
    document.body.style.cursor = hovered ? 'pointer' : '';
    return () => {
      document.body.style.cursor = '';
    };
  }, [hovered]);

  useFrame((state, dt) => {
    const reduced = settingsStore.get().reducedMotion;
    progress.current = THREE.MathUtils.damp(progress.current, exploded ? 1 : 0, reduced ? 20 : 2.6, dt);
    const t = progress.current;
    if (group.current && !reduced) group.current.rotation.y += dt * 0.25;
    facets.forEach((f, i) => {
      const m = meshes.current[i];
      if (!m) return;
      const spread = 0.2 + t * 1.3;
      m.position.copy(f.home).addScaledVector(f.dir, spread * (0.6 + (i % 5) * 0.12));
      m.quaternion.copy(f.quaternion);
      if (t > 0.001) m.rotateZ(t * f.spin * 1.4 + (reduced ? 0 : Math.sin(state.clock.elapsedTime + i) * 0.1 * t));
    });
  });

  const colorFor = (role: number, index: number) => {
    const list = role === 0 ? palette.subject : role === 1 ? palette.ground : palette.accent;
    return list[index % list.length];
  };

  const toggle = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 6) return;
    picassoStore.set((s) => ({ exploded: !s.exploded }));
  };

  return (
    <group position={[2.8, 0, -4.2]}>
      <mesh position={[0, 0.6, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.3, 1.2, 1.3]} />
        <meshStandardMaterial color="#f4f0e8" roughness={0.8} />
      </mesh>
      <group
        ref={group}
        position={[0, 2.85, 0]}
        onClick={toggle}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
        }}
        onPointerOut={() => setHovered(false)}
      >
        {facets.map((f, i) => (
          <mesh
            key={i}
            ref={(m) => {
              meshes.current[i] = m;
            }}
            geometry={f.geometry}
            castShadow
          >
            <meshStandardMaterial color={colorFor(f.colorRole, f.colorIndex)} roughness={0.7} side={THREE.DoubleSide} flatShading />
          </mesh>
        ))}
        {/* Invisible sphere to make clicking easy. */}
        <mesh>
          <sphereGeometry args={[1.15, 16, 16]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>
    </group>
  );
}
