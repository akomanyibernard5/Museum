import { useFrame, useThree } from '@react-three/fiber';
import { Suspense, useEffect, useImperativeHandle, useRef, type Ref } from 'react';
import * as THREE from 'three';
import ErrorBoundary from '../components/ErrorBoundary';
import { avatarStore, type WalkGoal } from '../state/avatar';
import { galleryStore, inputBlocked } from '../state/gallery';
import { crowdObstacles } from '../state/crowd';
import { visitorPose } from '../state/pose';
import { settingsStore } from '../state/settings';
import { sound, type Surface } from '../utils/soundscape';
import RealisticVisitor from './RealisticVisitor';
import { ContactShadow, type Gait, Visitor } from './Visitor';

/**
 * The visitor's body and the third-person camera, shared by every space in
 * the museum. Each space describes itself with a `World` (where you can walk,
 * what blocks the camera, what you can look at); the Explorer does the rest.
 *
 *   W A S D / arrow keys   walk (relative to the camera)
 *   Shift                  run
 *   E                      look closer at / use what you're standing in front of
 *   drag                   look around
 *   scroll                 move the camera closer / further
 *   click the floor        walk there
 */

// Real human speeds: the motion captures are timed to match them (see RealisticVisitor).
const WALK_SPEED = 1.45; // m/s, an easy museum stroll
const RUN_SPEED = 3.6;
const AUTO_SPEED = 1.6; // walking somewhere on its own
const AUTO_JOG_SPEED = 3.1; // ...when it is far away
const STRIDE = 2.7; // walk-cycle radians per metre (used by the simple fallback figure)

const CAMERA_HEIGHT = 1.6; // the camera looks at the visitor's shoulders
const SHOULDER_OFFSET = 0.38; // over-the-shoulder framing, metres to the right
const MIN_DIST = 1.6;
const MIN_PITCH = -0.08;
const MAX_PITCH = 0.95;

const MOVE_KEYS: Record<string, [number, number]> = {
  w: [0, 1],
  arrowup: [0, 1],
  s: [0, -1],
  arrowdown: [0, -1],
  a: [-1, 0],
  arrowleft: [-1, 0],
  d: [1, 0],
  arrowright: [1, 0],
};

export interface Circle {
  x: number;
  z: number;
  r: number;
}

export interface Waypoint {
  x: number;
  z: number;
  heading?: number; // turn to face this way on arrival
}

/** Something the visitor can stand in front of and press E for. */
export interface Inspectable {
  id: string;
  title: string;
  /** Small line above the title in the prompt (a date, "Play the piano"...). */
  kicker: string;
  verb: string;
  /** Where the visitor glances while standing there. */
  look: THREE.Vector3;
  /** How far away the visitor is, if they count as standing in front of it; otherwise null. */
  reach: (x: number, z: number) => number | null;
  action: () => void;
  /** E works, but no prompt is shown (the interface already offers this, e.g. the gallery card in the hall). */
  silent?: boolean;
}

export interface World {
  spawn: Required<Waypoint>;
  isWalkable: (x: number, z: number) => boolean;
  obstacles: Circle[];
  /** Tall things the camera must not pass through (columns, pillars...). */
  cameraBlockers: Circle[];
  cameraLimits: { minX: number; maxX: number; minZ: number; maxZ: number; minY: number; maxY: number };
  maxCameraDistance: number;
  /** Extra camera rule (e.g. keep out of the plinth). */
  cameraAvoid?: (v: THREE.Vector3) => void;
  /** Plan a walk to a point (e.g. around an obstacle). */
  route?: (ax: number, az: number, b: Waypoint) => Waypoint[];
  /** Turn a walking order from the interface into a destination. */
  goalFor?: (goal: WalkGoal) => Waypoint | null;
  inspectables: Inspectable[];
  /** What the floor is made of, for footstep sounds (or a function of where you stand). */
  surface: Surface | ((x: number, z: number) => Surface);
  /** Called every frame after the visitor moves (to detect doorways, nearby galleries...). */
  onStep?: (x: number, z: number, walking: { auto: boolean; pathLeft: number }) => void;
}

export interface ExplorerHandle {
  /** Walk along these points; `locked` ignores the keyboard until the walk ends. */
  walk: (points: Waypoint[], locked?: boolean) => void;
  position: THREE.Vector3;
}

interface Props {
  world: World;
  /** Start the camera here and glide in (first arrival). */
  arriveFrom?: THREE.Vector3;
  handle?: Ref<ExplorerHandle>;
}

/** Where (0..1) the segment from (ox, oz) along (dx, dz) first enters a circle, or null if it misses. */
function rayCircle(ox: number, oz: number, dx: number, dz: number, cx: number, cz: number, r: number): number | null {
  const fx = ox - cx;
  const fz = oz - cz;
  const a = dx * dx + dz * dz;
  if (a < 1e-6) return null;
  const b = 2 * (fx * dx + fz * dz);
  const c = fx * fx + fz * fz - r * r;
  if (c < 0) return null;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const t = (-b - Math.sqrt(disc)) / (2 * a);
  return t >= 0 && t <= 1 ? t : null;
}

/** Shortest signed difference between two angles. */
export function angleDelta(from: number, to: number) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

export function Explorer({ world, arriveFrom, handle }: Props) {
  const { camera, gl } = useThree();
  const visitor = useRef<THREE.Group>(null);
  const gait = useRef<Gait>({ speed: 0, phase: 0 });
  const worldRef = useRef(world);
  worldRef.current = world;

  const spawn = world.spawn;
  const pos = useRef(new THREE.Vector3(spawn.x, 0, spawn.z));
  const heading = useRef(spawn.heading);
  const path = useRef<Waypoint[]>([]);
  const locked = useRef(false);
  const stuckTime = useRef(0);
  const faceHeading = useRef<number | null>(null);
  const settleCamera = useRef(0);

  const yaw = useRef(spawn.heading + Math.PI);
  const pitch = useRef(0.16);
  const dist = useRef(3.6);
  const lookAt = useRef(new THREE.Vector3(spawn.x, CAMERA_HEIGHT, spawn.z));
  const arrivalTime = useRef(arriveFrom && !settingsStore.get().reducedMotion ? 0 : Infinity);

  const keys = useRef(new Set<string>());
  const run = useRef(false);
  const lookTarget = useRef<THREE.Vector3 | null>(null);
  const nearRef = useRef<Inspectable | null>(null);
  const stepDistance = useRef(0.3);

  useImperativeHandle(
    handle,
    () => ({
      walk: (points, lock = false) => {
        keys.current.clear();
        path.current = points.slice();
        locked.current = lock;
        stuckTime.current = 0;
      },
      position: pos.current,
    }),
    [],
  );

  // Development only: let automated tests read where the visitor is.
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    (window as unknown as { __visitor?: unknown }).__visitor = { pos: pos.current, path, keys };
  }, []);

  // First frame: glide in from the arrival point, or start right behind the visitor.
  useEffect(() => {
    if (arriveFrom && arrivalTime.current === 0) camera.position.copy(arriveFrom);
    else camera.position.set(spawn.x + Math.sin(yaw.current) * 4, CAMERA_HEIGHT + 0.8, spawn.z + Math.cos(yaw.current) * 4);
    camera.lookAt(lookAt.current);
    return () => {
      galleryStore.set({ near: null });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keyboard.
  useEffect(() => {
    const isTyping = (t: EventTarget | null) =>
      t instanceof HTMLElement && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
    const down = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target) || locked.current || inputBlocked()) return;
      const k = e.key.toLowerCase();
      run.current = e.shiftKey;
      if (k === 'e' && nearRef.current) {
        e.preventDefault();
        keys.current.clear();
        nearRef.current.action();
        return;
      }
      if (MOVE_KEYS[k]) {
        e.preventDefault();
        keys.current.add(k);
        path.current = []; // taking control cancels any automatic walk
      }
    };
    const up = (e: KeyboardEvent) => {
      run.current = e.shiftKey;
      keys.current.delete(e.key.toLowerCase());
    };
    const blur = () => keys.current.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    // Opening a panel (piano, studio, script) stops the visitor mid-step.
    const unsub = galleryStore.subscribe(() => {
      if (inputBlocked()) keys.current.clear();
    });
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      unsub();
    };
  }, []);

  // Drag to look around, scroll to zoom.
  useEffect(() => {
    const el = gl.domElement;
    let last: { x: number; y: number } | null = null;
    const down = (e: PointerEvent) => {
      last = { x: e.clientX, y: e.clientY };
    };
    const move = (e: PointerEvent) => {
      if (!last || e.buttons === 0) return;
      const dx = e.clientX - last.x;
      const dy = e.clientY - last.y;
      last = { x: e.clientX, y: e.clientY };
      yaw.current -= dx * 0.0055;
      settleCamera.current = 0;
      pitch.current = THREE.MathUtils.clamp(pitch.current + dy * 0.004, MIN_PITCH, MAX_PITCH);
    };
    const up = () => {
      last = null;
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      dist.current = THREE.MathUtils.clamp(dist.current * Math.exp(e.deltaY * 0.0012), MIN_DIST, worldRef.current.maxCameraDistance);
    };
    el.style.touchAction = 'none';
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    el.addEventListener('wheel', wheel, { passive: false });
    return () => {
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      el.removeEventListener('wheel', wheel);
    };
  }, [gl]);

  // Walking orders from the interface (tour control, floor clicks, gallery clicks).
  useEffect(() => {
    let last = avatarStore.get().goal?.nonce;
    return avatarStore.subscribe(() => {
      const goal = avatarStore.get().goal;
      if (!goal || goal.nonce === last) return;
      last = goal.nonce;
      if (locked.current) return;
      const w = worldRef.current;
      const target = goal.point ? { x: goal.point[0], z: goal.point[1] } : (w.goalFor?.(goal) ?? null);
      if (!target) return;
      const p = pos.current;
      path.current = w.route ? w.route(p.x, p.z, target) : [target];
      stuckTime.current = 0;
    });
  }, []);

  const scratch = useRef({ desired: new THREE.Vector3(), move: new THREE.Vector2() });

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const w = worldRef.current;
    const p = pos.current;
    const move = scratch.current.move.set(0, 0);
    let speed = 0;

    // 1. Decide where to go: keys first, otherwise the current automatic path.
    if (!locked.current && keys.current.size > 0) {
      let ix = 0;
      let iz = 0;
      keys.current.forEach((k) => {
        const m = MOVE_KEYS[k];
        if (m) {
          ix += m[0];
          iz += m[1];
        }
      });
      if (ix || iz) {
        // Forward is the direction the camera looks, flattened onto the floor.
        const fx = -Math.sin(yaw.current);
        const fz = -Math.cos(yaw.current);
        move.set(fx * iz - fz * ix, fz * iz + fx * ix).normalize();
        speed = run.current ? RUN_SPEED : WALK_SPEED;
      }
    } else if (path.current.length > 0) {
      const wp = path.current[0];
      const dx = wp.x - p.x;
      const dz = wp.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.12) {
        path.current.shift();
        if (path.current.length === 0) {
          if (wp.heading !== undefined) {
            faceHeading.current = wp.heading;
            settleCamera.current = 2;
          }
        }
      } else {
        move.set(dx / d, dz / d);
        // Jog when the destination is far, then slow down to a walk and a gentle stop.
        let remaining = d;
        for (let i = 1; i < path.current.length; i++) {
          remaining += Math.hypot(path.current[i].x - path.current[i - 1].x, path.current[i].z - path.current[i - 1].z);
        }
        const cruise = remaining > 9 ? AUTO_JOG_SPEED : AUTO_SPEED;
        speed = Math.min(cruise, remaining * 1.4 + 0.35);
      }
    }

    // 2. Move, sliding along walls and around obstacles.
    const prevX = p.x;
    const prevZ = p.z;
    if (speed > 0) {
      const step = speed * dt;
      let nx = p.x + move.x * step;
      let nz = p.z + move.y * step;
      for (const o of w.obstacles.length ? w.obstacles.concat(crowdObstacles) : crowdObstacles) {
        const ox = nx - o.x;
        const oz = nz - o.z;
        const od = Math.hypot(ox, oz);
        if (od < o.r && od > 1e-5) {
          nx = o.x + (ox / od) * o.r;
          nz = o.z + (oz / od) * o.r;
        }
      }
      if (w.isWalkable(nx, nz)) {
        p.x = nx;
        p.z = nz;
      } else if (w.isWalkable(nx, p.z)) {
        p.x = nx;
      } else if (w.isWalkable(p.x, nz)) {
        p.z = nz;
      }
      // People turn quickly when they set off, more gently when already walking.
      heading.current += angleDelta(heading.current, Math.atan2(move.x, move.y)) * Math.min(1, dt * (gait.current.speed < 0.5 ? 9 : 6));
      faceHeading.current = null;
    } else if (faceHeading.current !== null) {
      // Turn on the spot to face what we walked up to, like a person would.
      const delta = angleDelta(heading.current, faceHeading.current);
      heading.current += delta * Math.min(1, dt * 5);
      if (Math.abs(delta) < 0.01) faceHeading.current = null;
    }

    const moved = Math.hypot(p.x - prevX, p.z - prevZ);
    gait.current.speed = THREE.MathUtils.damp(gait.current.speed, moved / Math.max(dt, 1e-4), 12, dt);
    gait.current.phase += moved * STRIDE;

    // Footsteps: one every half stride (a longer stride when running).
    const stride = gait.current.speed > 2.3 ? 1.15 : 0.6;
    if (moved < 1e-4) {
      stepDistance.current = Math.min(stepDistance.current, stride * 0.55); // the first step comes soon after setting off
    } else {
      stepDistance.current += moved;
      if (stepDistance.current >= stride) {
        stepDistance.current -= stride;
        const floor = typeof w.surface === 'function' ? w.surface(p.x, p.z) : w.surface;
        sound.step(floor, THREE.MathUtils.clamp(gait.current.speed / 3, 0.4, 1));
      }
    }

    // An automatic walk that is blocked gives up on its waypoint after a moment.
    if (path.current.length > 0 && speed > 0 && moved < speed * dt * 0.2) {
      stuckTime.current += dt;
      if (stuckTime.current > 0.8) {
        path.current.shift();
        stuckTime.current = 0;
      }
    } else stuckTime.current = 0;
    if (path.current.length === 0) locked.current = false;

    if (visitor.current) {
      visitor.current.position.copy(p);
      visitor.current.rotation.y = heading.current;
    }
    visitorPose.x = p.x;
    visitorPose.z = p.z;
    visitorPose.heading = heading.current;

    // 3. What is the visitor standing in front of?
    let near: Inspectable | null = null;
    let best = Infinity;
    for (const it of w.inspectables) {
      const d = it.reach(p.x, p.z);
      if (d !== null && d < best) {
        best = d;
        near = it;
      }
    }
    nearRef.current = near;
    lookTarget.current = near ? near.look : null;
    const cur = galleryStore.get().near;
    if ((cur?.id ?? null) !== (near?.id ?? null)) {
      galleryStore.set({ near: near ? { id: near.id, title: near.title, kicker: near.kicker, verb: near.verb, action: near.action, silent: near.silent } : null });
    }

    w.onStep?.(p.x, p.z, { auto: path.current.length > 0, pathLeft: path.current.length });

    // 4. Camera.
    settleCamera.current = Math.max(0, settleCamera.current - dt);
    if (keys.current.size > 0) settleCamera.current = 0;
    if (locked.current || path.current.length > 0 || settleCamera.current > 0) {
      const behind = heading.current + Math.PI;
      yaw.current += angleDelta(yaw.current, behind) * Math.min(1, dt * (locked.current ? 3 : 1.6));
    }
    const h = Math.cos(pitch.current) * dist.current;
    const rx = Math.cos(yaw.current) * SHOULDER_OFFSET;
    const rz = -Math.sin(yaw.current) * SHOULDER_OFFSET;
    const desired = scratch.current.desired.set(
      p.x + rx + Math.sin(yaw.current) * h,
      CAMERA_HEIGHT + Math.sin(pitch.current) * dist.current,
      p.z + rz + Math.cos(yaw.current) * h,
    );
    const L = w.cameraLimits;
    desired.x = THREE.MathUtils.clamp(desired.x, L.minX, L.maxX);
    desired.z = THREE.MathUtils.clamp(desired.z, L.minZ, L.maxZ);
    desired.y = THREE.MathUtils.clamp(desired.y, L.minY, L.maxY);
    // Like a game camera: if something tall is between the visitor and the camera, move in front of it.
    const tx = p.x + rx;
    const tz = p.z + rz;
    let hit = 1;
    for (const o of w.cameraBlockers) {
      const t = rayCircle(tx, tz, desired.x - tx, desired.z - tz, o.x, o.z, o.r);
      if (t !== null && t < hit) hit = t;
    }
    if (hit < 1) {
      const k = Math.max(0.12, hit - 0.06);
      desired.x = tx + (desired.x - tx) * k;
      desired.z = tz + (desired.z - tz) * k;
      desired.y = CAMERA_HEIGHT + (desired.y - CAMERA_HEIGHT) * k;
    }
    w.cameraAvoid?.(desired);

    const reduced = settingsStore.get().reducedMotion;
    arrivalTime.current += dt;
    const lambda = reduced ? 30 : arrivalTime.current < 3 ? 1.6 + arrivalTime.current : 7;
    camera.position.x = THREE.MathUtils.damp(camera.position.x, desired.x, lambda, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, desired.y, lambda, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, desired.z, lambda, dt);
    lookAt.current.x = THREE.MathUtils.damp(lookAt.current.x, tx, lambda * 1.4, dt);
    lookAt.current.y = CAMERA_HEIGHT;
    lookAt.current.z = THREE.MathUtils.damp(lookAt.current.z, tz, lambda * 1.4, dt);
    camera.lookAt(lookAt.current);
  });

  // The realistic visitor loads in the background; the simple figure stands in until then (or if it fails).
  const fallback = <Visitor gait={gait} />;
  return (
    <group ref={visitor}>
      <ContactShadow />
      <ErrorBoundary onError={() => undefined} fallback={fallback}>
        <Suspense fallback={fallback}>
          <RealisticVisitor gait={gait} lookTarget={lookTarget} />
        </Suspense>
      </ErrorBoundary>
    </group>
  );
}

/** A helper for "stand in front of this spot on a wall": distance if within range and in front, else null. */
export function frontReach(cx: number, cz: number, nx: number, nz: number, range: number, halfWidth: number) {
  return (x: number, z: number) => {
    const dx = x - cx;
    const dz = z - cz;
    const along = dx * nx + dz * nz; // distance out from the wall
    const side = Math.abs(dx * nz - dz * nx);
    if (along < 0.2 || along > range || side > halfWidth) return null;
    return Math.hypot(dx, dz);
  };
}

/** "Stand near this point": distance if within range, else null. */
export function radiusReach(cx: number, cz: number, range: number) {
  return (x: number, z: number) => {
    const d = Math.hypot(x - cx, z - cz);
    return d <= range ? d : null;
  };
}
