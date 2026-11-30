import * as THREE from 'three';
import { ARTISTS, ARTIST_BY_ID, type ArtistId, type Door, type LobbyWall } from '../data/artists';

/**
 * The Grand Hall's geometry in one place.
 *
 * The hall is 48 × 48 m. Three of its walls (left, back, right) each have five
 * doorways, one per gallery; the fourth is the entrance. Each doorway is built
 * once in "door coordinates" (the opening faces +Z at z = 0, its recess goes
 * back to z = −RECESS_DEPTH) and placed along its wall. These helpers convert
 * door points (like "5 m in front of the doorway") into world points.
 */

export const HALL_HALF = 24;
export const HALL_HEIGHT = 12;
export const SLOT_SPACING = 8; // metres between doorway centres along a wall
export const OPENING_WIDTH = 4.2;
export const OPENING_HEIGHT = 6.2;
export const RECESS_DEPTH = 3;

export const WALLS: Record<LobbyWall | 'front', { position: [number, number, number]; rotationY: number }> = {
  left: { position: [-HALL_HALF, 0, 0], rotationY: Math.PI / 2 },
  back: { position: [0, 0, -HALL_HALF], rotationY: 0 },
  right: { position: [HALL_HALF, 0, 0], rotationY: -Math.PI / 2 },
  front: { position: [0, 0, HALL_HALF], rotationY: Math.PI },
};

const Y_AXIS = new THREE.Vector3(0, 1, 0);

export function wallToWorld(wall: LobbyWall, local: [number, number, number]): THREE.Vector3 {
  const w = WALLS[wall];
  return new THREE.Vector3(...local).applyAxisAngle(Y_AXIS, w.rotationY).add(new THREE.Vector3(...w.position));
}

/** The inverse of wallToWorld for a point on the floor: world [x, z] → the wall's local [x, z]. */
export function worldToWall(wall: LobbyWall, x: number, z: number): [number, number] {
  const w = WALLS[wall];
  const dx = x - w.position[0];
  const dz = z - w.position[2];
  const c = Math.cos(-w.rotationY);
  const s = Math.sin(-w.rotationY);
  return [dx * c + dz * s, -dx * s + dz * c];
}

/** Where a doorway's centre is along its wall (wall-local x). */
export const doorX = (door: Door) => door.slot * SLOT_SPACING;

export function doorToWorld(door: Door, local: [number, number, number]): THREE.Vector3 {
  return wallToWorld(door.wall, [doorX(door) + local[0], local[1], local[2]]);
}

/** World [x, z] → the doorway's own [x, z] (x across the opening, z out into the hall). */
export function worldToDoor(door: Door, x: number, z: number): [number, number] {
  const [lx, lz] = worldToWall(door.wall, x, z);
  return [lx - doorX(door), lz];
}

export const doorOf = (id: ArtistId) => ARTIST_BY_ID[id].door;

/* ------------------------------------------------------------------ */
/* Walking around the hall                                              */
/* ------------------------------------------------------------------ */

/** How close the visitor's body may come to a wall (metres). */
export const BODY_RADIUS = 0.4;

/** Where the visitor first stands: just inside the entrance, facing the installation. */
export const ENTRANCE_SPOT = { x: 0, z: HALL_HALF - 5, heading: Math.PI };

/** Standing in front of a gallery's doorway, facing it. */
export function stationSpot(id: ArtistId) {
  const door = doorOf(id);
  const p = doorToWorld(door, [0, 0, 5.5]);
  return { x: p.x, z: p.z, heading: WALLS[door.wall].rotationY + Math.PI };
}

/** A step inside the doorway: reaching it enters the gallery. */
export function insideSpot(id: ArtistId) {
  const p = doorToWorld(doorOf(id), [0, 0, -1.6]);
  return { x: p.x, z: p.z };
}

/** Round obstacles on the floor: the round bench in the middle and the other benches. */
export const PLINTH_RADIUS = 2;
export const BENCHES: Array<{ x: number; z: number; rotationY: number }> = [
  { x: -9, z: 0, rotationY: Math.PI / 2 },
  { x: 9, z: 0, rotationY: Math.PI / 2 },
  { x: 0, z: -9, rotationY: 0 },
  { x: -9, z: 9, rotationY: Math.PI / 4 },
  { x: 9, z: 9, rotationY: -Math.PI / 4 },
];
export const OBSTACLES: Array<{ x: number; z: number; r: number }> = [
  { x: 0, z: 0, r: PLINTH_RADIUS + BODY_RADIUS },
  ...BENCHES.flatMap((b) =>
    [-1, 1].map((d) => ({ x: b.x + Math.cos(b.rotationY) * d * 0.7, z: b.z - Math.sin(b.rotationY) * d * 0.7, r: 0.55 + BODY_RADIUS })),
  ),
];

/** Is this floor point inside one of the gallery doorways (where walking is allowed)? Returns that gallery. */
export function recessAt(x: number, z: number): ArtistId | null {
  for (const a of ARTISTS) {
    const [lx, lz] = worldToDoor(a.door, x, z);
    if (Math.abs(lx) < OPENING_WIDTH / 2 - BODY_RADIUS && lz > -RECESS_DEPTH + BODY_RADIUS && lz < 1) return a.id;
  }
  return null;
}

/** Can the visitor stand here? (Inside the hall walls, or inside a doorway.) */
export function isWalkable(x: number, z: number): boolean {
  const inner = HALL_HALF - BODY_RADIUS;
  if (Math.abs(x) < inner && Math.abs(z) < inner) return true;
  return recessAt(x, z) !== null;
}

/** Which gallery is the visitor standing in front of (within a few metres of its doorway)? */
export function galleryInFront(x: number, z: number): ArtistId | null {
  let best: ArtistId | null = null;
  let bestD = Infinity;
  for (const a of ARTISTS) {
    const [lx, lz] = worldToDoor(a.door, x, z);
    if (Math.abs(lx) < 3.6 && lz < 8 && lz > -RECESS_DEPTH) {
      const d = Math.hypot(lx, lz);
      if (d < bestD) {
        bestD = d;
        best = a.id;
      }
    }
  }
  return best;
}
