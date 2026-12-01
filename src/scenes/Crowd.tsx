import { Html, useTexture } from '@react-three/drei';
import { useFrame, useLoader } from '@react-three/fiber';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { AVATARS, type AvatarKey, type PersonSpec } from '../data/crowd';
import { crowdObstacles } from '../state/crowd';
import { galleryStore } from '../state/gallery';
import { visitorPose } from '../state/pose';
import { settingsStore } from '../state/settings';
import { useStore } from '../utils/store';
import { CLIPS, configureLoader } from './RealisticVisitor';

/**
 * Other people exploring the museum: Microsoft Rocketbox avatars (MIT
 * licence) animated with the same motion captures as your visitor. They
 * stand in front of the works, turn their heads to the art and to each
 * other, point at what caught their eye, talk with their hands, stroll
 * between doorways, and what they say appears in a speech bubble above them.
 */

/** Speech bubbles show only for people this close to the camera (metres). */
const BUBBLE_RANGE = 15;
const WALK_SPEED = 0.95;
const WALK_STRIDE = 1.214;

export default function Crowd({ people }: { people: PersonSpec[] }) {
  const enabled = useStore(settingsStore, (s) => s.crowd);
  const lowQuality = useStore(settingsStore, (s) => s.lowQuality);
  if (!enabled) return null;
  // In performance mode, keep every other person.
  const shown = lowQuality ? people.filter((_, i) => i % 2 === 0) : people;
  return (
    <>
      {shown.map((p, i) => (
        <Suspense key={i} fallback={null}>
          <Person spec={p} />
        </Suspense>
      ))}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Loading: one model and one set of materials per avatar, cloned per person */
/* ------------------------------------------------------------------ */

const materialCache = new Map<AvatarKey, Record<string, THREE.Material>>();

function materialsFor(key: AvatarKey, tex: { body: THREE.Texture; head: THREE.Texture; hair: THREE.Texture }) {
  let m = materialCache.get(key);
  if (!m) {
    tex.body.colorSpace = tex.head.colorSpace = tex.hair.colorSpace = THREE.SRGBColorSpace;
    m = {
      body: new THREE.MeshStandardMaterial({ map: tex.body, roughness: 0.8 }),
      head: new THREE.MeshStandardMaterial({ map: tex.head, roughness: 0.55 }),
      hair: new THREE.MeshStandardMaterial({ map: tex.hair, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.6 }),
    };
    materialCache.set(key, m);
  }
  return m;
}

let parsedClips: THREE.AnimationClip[] | null = null;
const clipsFrom = (json: string) =>
  (parsedClips ??= (JSON.parse(json) as THREE.AnimationClipJSON[]).map((c) => THREE.AnimationClip.parse(c)));

/* ------------------------------------------------------------------ */
/* One person                                                           */
/* ------------------------------------------------------------------ */

const UP = new THREE.Vector3(0, 1, 0);

/** Rotate `bone` (in world space) so the direction to `child` turns towards `dir`, by `w` (0..1). */
function aimBone(bone: THREE.Object3D, child: THREE.Object3D, dir: THREE.Vector3, w: number, s: Scratch) {
  if (w < 0.001 || !bone.parent) return;
  bone.getWorldPosition(s.a);
  child.getWorldPosition(s.b);
  s.cur.subVectors(s.b, s.a).normalize();
  s.q.setFromUnitVectors(s.cur, dir);
  s.q.slerp(s.ident, 1 - w);
  bone.getWorldQuaternion(s.wq);
  s.wq.premultiply(s.q);
  bone.parent.getWorldQuaternion(s.pq);
  bone.quaternion.copy(s.pq.invert().multiply(s.wq));
  bone.updateMatrixWorld(true);
}

interface Scratch {
  a: THREE.Vector3;
  b: THREE.Vector3;
  cur: THREE.Vector3;
  dir: THREE.Vector3;
  fwd: THREE.Vector3;
  side: THREE.Vector3;
  q: THREE.Quaternion;
  wq: THREE.Quaternion;
  pq: THREE.Quaternion;
  ident: THREE.Quaternion;
  look: THREE.Vector3;
  cam: THREE.Vector3;
}

function Person({ spec }: { spec: PersonSpec }) {
  const avatar = AVATARS[spec.avatar];
  const fbx = useLoader(FBXLoader, avatar.model, configureLoader);
  const clipsJson = useLoader(THREE.FileLoader, CLIPS) as unknown as string;
  const tex = useTexture({ body: avatar.body, head: avatar.head, hair: avatar.hair });

  // A clone of the avatar with its own skeleton; only the mid-detail mesh is kept.
  const { root, bones } = useMemo(() => {
    const mats = materialsFor(spec.avatar, tex);
    const root = cloneSkinned(fbx);
    // Keep one skinned mesh: the mid-detail one if the model has it, otherwise the most detailed.
    const meshes: THREE.SkinnedMesh[] = [];
    root.traverse((o) => (o as THREE.SkinnedMesh).isSkinnedMesh && meshes.push(o as THREE.SkinnedMesh));
    const keep = meshes.find((m) => /midpoly/i.test(m.name)) ?? meshes.find((m) => /hipoly/i.test(m.name)) ?? meshes[0];
    for (const mesh of meshes) {
      if (mesh !== keep) {
        mesh.removeFromParent();
        continue;
      }
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      mesh.material = ([] as THREE.Material[]).concat(mesh.material).map((m) => {
        const n = m.name.toLowerCase();
        return n.includes('head') ? mats.head : n.includes('opacity') ? mats.hair : mats.body;
      });
    }
    if (import.meta.env.DEV) {
      const w = window as unknown as { __crowd?: unknown[] };
      (w.__crowd ??= []).push(root);
    }
    const find = (n: string) => root.getObjectByName(n) as THREE.Bone | undefined;
    const upper = find('Bip01_R_UpperArm');
    const fore = upper?.children.find((c) => (c as THREE.Bone).isBone) as THREE.Bone | undefined;
    const hand = find('Bip01_R_Hand');
    return { root, bones: { head: find('Bip01_Head'), upper, fore, hand } };
  }, [fbx, tex, spec.avatar]);

  const { mixer, actions, durations } = useMemo(() => {
    const mixer = new THREE.AnimationMixer(root);
    const actions: Record<string, THREE.AnimationAction> = {};
    const durations: Record<string, number> = {};
    for (const clip of clipsFrom(clipsJson)) {
      if (clip.name === 'run') continue;
      const a = mixer.clipAction(clip);
      a.setEffectiveWeight(clip.name === 'idle' ? 1 : 0);
      a.play();
      actions[clip.name] = a;
      durations[clip.name] = clip.duration;
    }
    actions.walk.timeScale = 0;
    actions.look.setLoop(THREE.LoopOnce, 1);
    // Everyone breathes and sways at their own pace.
    actions.idle.time = Math.random() * durations.idle;
    actions.idle.timeScale = 0.85 + Math.random() * 0.3;
    return { mixer, actions, durations };
  }, [root, clipsJson]);

  useEffect(() => () => void mixer.stopAllAction(), [mixer]);

  // Take up room on the floor so your visitor walks round them.
  const obstacle = useMemo(() => ({ x: spec.at[0], z: spec.at[1], r: 0.42 + 0.4 }), [spec]);
  useEffect(() => {
    crowdObstacles.push(obstacle);
    return () => {
      const i = crowdObstacles.indexOf(obstacle);
      if (i >= 0) crowdObstacles.splice(i, 1);
    };
  }, [obstacle]);

  const group = useRef<THREE.Group>(null);
  const bubbleAnchor = useRef<THREE.Group>(null);
  const [line, setLine] = useState<string | null>(null);
  const [near, setNear] = useState(false);
  const overlayOpen = useStore(galleryStore, (s) => !!(s.viewing || s.station));

  const st = useRef({
    x: spec.at[0],
    z: spec.at[1],
    heading: spec.facing ?? 0,
    leg: 0, // index into the stroll path
    wait: spec.path ? 0 : Infinity,
    cycle: Math.random(),
    move: 0,
    lineIndex: 0,
    clock: -(spec.delay ?? Math.random() * 4), // < 0: waiting to start
    speaking: false,
    pointing: false,
    point: 0,
    talk: 0,
    lookAtArt: true,
    nextGlance: 3 + Math.random() * 4,
    headYaw: 0,
    headPitch: 0,
    lookW: 0,
    nextLook: 5 + Math.random() * 10,
    near: false,
  });
  const s = useMemo<Scratch>(
    () => ({
      a: new THREE.Vector3(),
      b: new THREE.Vector3(),
      cur: new THREE.Vector3(),
      dir: new THREE.Vector3(),
      fwd: new THREE.Vector3(),
      side: new THREE.Vector3(),
      q: new THREE.Quaternion(),
      wq: new THREE.Quaternion(),
      pq: new THREE.Quaternion(),
      ident: new THREE.Quaternion(),
      look: new THREE.Vector3(),
      cam: new THREE.Vector3(),
    }),
    [],
  );
  const art = useMemo(() => (spec.look ? new THREE.Vector3(...spec.look) : null), [spec]);
  const partner = useMemo(() => (spec.partner ? new THREE.Vector3(spec.partner[0], 1.6, spec.partner[1]) : null), [spec]);
  const pointAt = useMemo(() => (spec.pointAt ? new THREE.Vector3(...spec.pointAt) : art), [spec, art]);

  useFrame(({ camera }, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const t = st.current;
    const g = group.current;
    if (!g) return;

    // 1. Strolling: walk the path, pausing at each stop; give way to your visitor.
    let speed = 0;
    let lookOverride: THREE.Vector3 | null = null;
    if (spec.path) {
      const stop = spec.path[t.leg];
      if (t.wait > 0) {
        t.wait -= dt;
        if (stop.look) lookOverride = s.look.set(...stop.look);
        if (stop.heading !== undefined) t.heading = dampAngle(t.heading, stop.heading, 3, dt);
        if (t.wait <= 0) t.leg = (t.leg + 1) % spec.path.length;
      } else {
        const dx = stop.x - t.x;
        const dz = stop.z - t.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.15) {
          t.wait = stop.wait ?? 0.01;
        } else {
          const want = Math.atan2(dx, dz);
          t.heading = dampAngle(t.heading, want, 4, dt);
          // Someone in the way (you)? Wait for them to pass.
          const px = visitorPose.x - t.x;
          const pz = visitorPose.z - t.z;
          const blocked = Math.hypot(px, pz) < 1.6 && px * Math.sin(t.heading) + pz * Math.cos(t.heading) > 0;
          speed = blocked ? 0 : Math.min(WALK_SPEED, d * 1.5 + 0.3) * Math.max(0, Math.cos(angleDiff(t.heading, want)));
          t.x += Math.sin(t.heading) * speed * dt;
          t.z += Math.cos(t.heading) * speed * dt;
        }
      }
      obstacle.x = t.x;
      obstacle.z = t.z;
    } else if (art && spec.facing === undefined) {
      t.heading = Math.atan2(art.x - t.x, art.z - t.z);
    }
    g.position.set(t.x, 0, t.z);
    g.rotation.y = t.heading;

    // 2. Talking: say each line in turn, then listen for a while.
    const lines = spec.lines;
    if (lines.length) {
      t.clock += dt;
      const speakFor = 3.6;
      const period = spec.period ?? 9;
      if (t.clock >= 0) {
        const speaking = t.clock < speakFor;
        if (speaking !== t.speaking) {
          t.speaking = speaking;
          const raw = lines[t.lineIndex % lines.length];
          t.pointing = typeof raw !== 'string';
          setLine(speaking ? (typeof raw === 'string' ? raw : raw[0]) : null);
          if (!speaking) t.lineIndex++;
        }
        if (t.clock > period) t.clock -= period;
      }
    }
    const gesture = t.speaking ? (t.pointing ? 'point' : 'talk') : null;
    const sinceStart = t.clock;
    t.point = THREE.MathUtils.damp(t.point, gesture === 'point' && sinceStart < 2.8 && speed === 0 ? 1 : 0, 5, dt);
    t.talk = THREE.MathUtils.damp(t.talk, gesture && (gesture === 'talk' || sinceStart >= 2.8) && speed === 0 ? 1 : 0, 4, dt);

    // 3. Body animation: idle, the occasional look around, walking in step.
    t.move = THREE.MathUtils.damp(t.move, THREE.MathUtils.smoothstep(speed, 0.08, 0.5), 8, dt);
    t.cycle = (t.cycle + dt * (speed > 0.05 ? speed / WALK_STRIDE : 0.2 / WALK_STRIDE)) % 1;
    actions.walk.time = t.cycle * durations.walk;
    if (t.move < 0.05 && !t.speaking && !lookOverride) {
      t.nextLook -= dt;
      if (t.nextLook <= 0 && !actions.look.isRunning()) {
        actions.look.reset().play();
        t.nextLook = 12 + Math.random() * 14;
      }
    }
    const looking = actions.look.isRunning() && actions.look.time < durations.look - 0.6;
    t.lookW = THREE.MathUtils.damp(t.lookW, looking && t.move < 0.2 && !t.speaking ? 1 : 0, 3, dt);
    const idleW = 1 - t.move;
    actions.idle.setEffectiveWeight(idleW * (1 - t.lookW));
    actions.look.setEffectiveWeight(idleW * t.lookW);
    actions.walk.setEffectiveWeight(t.move);
    mixer.update(dt);
    g.updateMatrixWorld(true);

    // 4. Arms: point at the work, or talk with the hand.
    const { upper, fore, hand, head } = bones;
    if (upper && fore && hand) {
      const pt = pointAt ?? lookOverride;
      if (t.point > 0.001 && pt) {
        upper.getWorldPosition(s.a);
        s.dir.subVectors(pt, s.a).normalize();
        aimBone(upper, fore, s.dir, t.point * 0.95, s);
        aimBone(fore, hand, s.dir, t.point, s);
      }
      if (t.talk > 0.001) {
        // Forearm raised in front, moving gently as if explaining something.
        const now = performance.now() / 1000;
        s.fwd.set(Math.sin(t.heading), 0, Math.cos(t.heading));
        s.side.crossVectors(UP, s.fwd); // the person's left
        s.dir
          .copy(s.fwd)
          .multiplyScalar(0.85)
          .addScaledVector(UP, 0.12 + Math.sin(now * 2.3 + t.x) * 0.12)
          .addScaledVector(s.side, -0.35 + Math.sin(now * 1.7 + t.z) * 0.15)
          .normalize();
        aimBone(fore, hand, s.dir, t.talk * 0.75 * (1 - t.point), s);
      }
    }

    // 5. Head: towards the art, the friend they're talking to, or a stop on their walk.
    t.nextGlance -= dt;
    if (t.nextGlance <= 0) {
      t.lookAtArt = !t.lookAtArt;
      t.nextGlance = 2.5 + Math.random() * 4;
    }
    const target =
      lookOverride ??
      (t.point > 0.3 ? (pointAt ?? lookOverride) : partner && (!art || !t.lookAtArt || t.speaking) ? partner : art) ??
      null;
    if (head?.parent) {
      let yaw = 0;
      let pitch = 0;
      if (target && t.move < 0.6) {
        head.getWorldPosition(s.a);
        s.cur.subVectors(target, s.a);
        const flat = Math.hypot(s.cur.x, s.cur.z);
        yaw = angleDiff(Math.atan2(s.cur.x, s.cur.z), t.heading);
        yaw = Math.abs(yaw) > 1.8 ? 0 : THREE.MathUtils.clamp(yaw, -1.05, 1.05);
        pitch = THREE.MathUtils.clamp(Math.atan2(s.cur.y, flat), -0.45, 0.5);
      }
      t.headYaw = THREE.MathUtils.damp(t.headYaw, yaw, 3.5, dt);
      t.headPitch = THREE.MathUtils.damp(t.headPitch, pitch, 3.5, dt);
      head.getWorldQuaternion(s.wq);
      s.q.setFromAxisAngle(UP, t.headYaw);
      s.side.set(Math.cos(t.heading + t.headYaw), 0, -Math.sin(t.heading + t.headYaw));
      s.pq.setFromAxisAngle(s.side, -t.headPitch);
      s.wq.premultiply(s.q).premultiply(s.pq);
      head.parent.getWorldQuaternion(s.pq);
      head.quaternion.copy(s.pq.invert().multiply(s.wq));

      // The speech bubble floats above the head.
      if (bubbleAnchor.current) {
        head.getWorldPosition(s.a);
        g.worldToLocal(s.a);
        bubbleAnchor.current.position.set(s.a.x, s.a.y + 0.45, s.a.z);
      }
    }

    // 6. Show bubbles only for people near the camera.
    camera.getWorldPosition(s.cam);
    const isNear = Math.hypot(s.cam.x - t.x, s.cam.z - t.z) < BUBBLE_RANGE;
    if (isNear !== t.near) {
      t.near = isNear;
      setNear(isNear);
    }
  });

  return (
    <group ref={group} position={[spec.at[0], 0, spec.at[1]]}>
      <primitive object={root} scale={0.01} />
      <group ref={bubbleAnchor} position={[0, 2.1, 0]}>
        {line && near && !overlayOpen && (
          <Html center zIndexRange={[4, 0]} style={{ pointerEvents: 'none' }}>
            <div className="crowd-bubble" key={line}>
              {line}
            </div>
          </Html>
        )}
      </group>
    </group>
  );
}

const angleDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const dampAngle = (from: number, to: number, lambda: number, dt: number) => from + angleDiff(to, from) * (1 - Math.exp(-lambda * dt));
