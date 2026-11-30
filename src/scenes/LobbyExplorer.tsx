import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { ARTISTS, type ArtistId } from '../data/artists';
import { avatarStore, type LobbyFocus } from '../state/avatar';
import {
  doorOf,
  doorToWorld,
  ENTRANCE_SPOT,
  galleryInFront,
  HALL_HALF,
  HALL_HEIGHT,
  insideSpot,
  isWalkable,
  OBSTACLES,
  OPENING_WIDTH,
  PLINTH_RADIUS,
  recessAt,
  stationSpot,
  worldToDoor,
} from '../utils/lobbyLayout';
import { Explorer, type ExplorerHandle, type Waypoint, type World } from './Explorer';

interface Props {
  entering: ArtistId | null;
  firstVisit: boolean;
  /** The visitor walked through a gallery opening by themselves. */
  onWalkIn: (id: ArtistId) => void;
  /** The visitor has finished walking into the gallery we asked them to enter. */
  onEntered: (id: ArtistId) => void;
}

/** If the straight line from a to b crosses the central plinth, add a detour around it. */
function routeAroundPlinth(ax: number, az: number, b: Waypoint): Waypoint[] {
  const dx = b.x - ax;
  const dz = b.z - az;
  const len2 = dx * dx + dz * dz;
  if (len2 < 1e-6) return [b];
  const t = THREE.MathUtils.clamp(-(ax * dx + az * dz) / len2, 0, 1);
  const cx = ax + dx * t;
  const cz = az + dz * t;
  const clearance = PLINTH_RADIUS + 1.3;
  const d = Math.hypot(cx, cz);
  if (d >= clearance) return [b];
  let nx = cx;
  let nz = cz;
  if (d < 0.3) {
    nx = -dz;
    nz = dx;
  }
  const n = Math.hypot(nx, nz) || 1;
  return [{ x: (nx / n) * clearance, z: (nz / n) * clearance }, b];
}

const RECESS_DEPTH_LOOK = 2.9;

const spotFor = (focus: LobbyFocus) => (focus === 'overview' ? ENTRANCE_SPOT : stationSpot(focus));

/** The Grand Hall as a walkable world: its walls, columns, plinth, the works on its walls and its three doorways. */
export function LobbyExplorer({ entering, firstVisit, onWalkIn, onEntered }: Props) {
  const handle = useRef<ExplorerHandle>(null);
  const callbacks = useRef({ onWalkIn, onEntered });
  callbacks.current = { onWalkIn, onEntered };
  const enteringRef = useRef(entering);
  enteringRef.current = entering;
  const walkedIn = useRef<ArtistId | null>(null);
  const enteredReported = useRef(false);

  const world = useMemo<World>(() => {
    const s = spotFor(avatarStore.get().spawn);
    const lim = HALL_HALF - 0.35;
    return {
      spawn: { x: s.x, z: s.z, heading: s.heading },
      isWalkable,
      surface: 'stone',
      obstacles: OBSTACLES,
      cameraBlockers: [],
      cameraLimits: { minX: -lim, maxX: lim, minZ: -lim, maxZ: lim, minY: 0.5, maxY: HALL_HEIGHT - 0.6 },
      maxCameraDistance: 8,
      cameraAvoid: (v) => {
        // Never inside the central bench.
        const cd = Math.hypot(v.x, v.z);
        if (cd < PLINTH_RADIUS + 0.4 && v.y < 1.2) {
          const sc = (PLINTH_RADIUS + 0.4) / (cd || 1);
          v.x *= sc;
          v.z *= sc;
        }
      },
      route: routeAroundPlinth,
      goalFor: (goal) => spotFor(goal.focus ?? 'overview'),
      // Each doorway: stand in front of it and press E to go in.
      inspectables: ARTISTS.map((a) => ({
        id: `door-${a.id}`,
        title: a.name,
        kicker: `Gallery ${a.gallery} · ${a.exhibitTitle}`,
        verb: 'Enter',
        look: doorToWorld(a.door, [0, 3.4, -RECESS_DEPTH_LOOK]),
        reach: (x: number, z: number) => {
          const [lx, lz] = worldToDoor(a.door, x, z);
          return Math.abs(lx) < 2.6 && lz > 0.4 && lz < 6.5 ? lz : null;
        },
        action: () => callbacks.current.onWalkIn(a.id),
        silent: true, // the gallery card offers “Enter gallery (E)”
      })),
      onStep: (x, z, walking) => {
        // Which gallery are we near?
        const nearby: LobbyFocus = galleryInFront(x, z) ?? 'overview';
        if (avatarStore.get().nearby !== nearby) avatarStore.set({ nearby });

        // Did we walk through a doorway?
        const recess = recessAt(x, z);
        if (!recess) {
          walkedIn.current = null;
          return;
        }
        const [, lz] = worldToDoor(doorOf(recess), x, z);
        if (enteringRef.current === recess && !walking.auto) {
          if (!enteredReported.current) {
            enteredReported.current = true;
            callbacks.current.onEntered(recess);
          }
        } else if (!enteringRef.current && lz < -0.6 && walkedIn.current !== recess) {
          walkedIn.current = recess;
          callbacks.current.onWalkIn(recess);
        }
      },
    };
  }, []);

  // Entering a gallery: walk to its front (if needed), then through the opening.
  useEffect(() => {
    if (!entering) return;
    const h = handle.current;
    const inside = insideSpot(entering);
    if (h) {
      const p = h.position;
      const [lx, lz] = worldToDoor(doorOf(entering), p.x, p.z);
      const lined = Math.abs(lx) < OPENING_WIDTH / 2 - 0.6 && lz < 7;
      h.walk(lined ? [inside] : [...routeAroundPlinth(p.x, p.z, stationSpot(entering)), inside], true);
    }
    // Safety net: never leave the visitor stuck in the hall.
    const timer = window.setTimeout(() => {
      if (enteredReported.current) return;
      enteredReported.current = true;
      callbacks.current.onEntered(entering);
    }, 26000);
    return () => window.clearTimeout(timer);
  }, [entering]);

  const arriveFrom = useMemo(() => (firstVisit ? new THREE.Vector3(0, 7.5, HALL_HALF - 0.8) : undefined), [firstVisit]);
  return <Explorer world={world} arriveFrom={arriveFrom} handle={handle} />;
}
