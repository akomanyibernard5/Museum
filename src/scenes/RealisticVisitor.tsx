import { useTexture } from '@react-three/drei';
import { useFrame, useLoader } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import type { Gait } from './Visitor';

/**
 * A realistic museum visitor: a scanned-quality human (Microsoft Rocketbox,
 * MIT licence) with motion-captured idle, look-around, walk and run
 * animations, plus blinking, eye movements and a head that turns towards
 * nearby artworks.
 *
 * Model and textures: /public/models/visitor (see README for credits).
 */

const BASE = '/models/visitor/';
const MODEL = `${BASE}visitor.fbx`;
export const CLIPS = `${BASE}animations.json`;
const TEXTURES = {
  bodyColor: `${BASE}m014_body_color.jpg`,
  bodyNormal: `${BASE}m014_body_normal.jpg`,
  headColor: `${BASE}m014_head_color.jpg`,
  headNormal: `${BASE}m014_head_normal.jpg`,
  opacity: `${BASE}m014_opacity_color.png`,
};

/** Stride lengths of the motion captures (walk ≈ 1.0 m/s, run ≈ 3.1 m/s, measured from their root motion). */
const WALK_STRIDE = 1.214;
const RUN_STRIDE = 2.357;

/** The FBX references .tga textures we replace with web formats, so don't try to load them. */
const ignoreTga = { path: '', setPath() { return this; }, load: () => new THREE.Texture() };
export const configureLoader = (loader: FBXLoader) => {
  const manager = new THREE.LoadingManager();
  manager.addHandler(/\.tga$/i, ignoreTga as unknown as THREE.Loader);
  loader.manager = manager;
};

/** Start downloading the visitor while the intro plays. */
export function preloadVisitor() {
  useLoader.preload(FBXLoader, MODEL, configureLoader);
  useLoader.preload(THREE.FileLoader, CLIPS);
  useTexture.preload(Object.values(TEXTURES));
}

const smooth = (a: number, b: number, x: number) => THREE.MathUtils.smoothstep(x, a, b);

interface Props {
  gait: MutableRefObject<Gait>;
  /** A point the visitor should glance at (an artwork nearby), or null. */
  lookTarget: MutableRefObject<THREE.Vector3 | null>;
}

export default function RealisticVisitor({ gait, lookTarget }: Props) {
  const fbx = useLoader(FBXLoader, MODEL, configureLoader);
  const clipsJson = useLoader(THREE.FileLoader, CLIPS) as unknown as string;
  const tex = useTexture(TEXTURES);

  // Materials: physically based skin, clothes and hair.
  const { mesh, head } = useMemo(() => {
    for (const t of [tex.bodyColor, tex.headColor, tex.opacity]) t.colorSpace = THREE.SRGBColorSpace;
    for (const t of Object.values(tex)) t.anisotropy = 8;
    let mesh: THREE.SkinnedMesh | null = null;
    let head: THREE.Bone | null = null;
    fbx.traverse((o) => {
      if ((o as THREE.SkinnedMesh).isSkinnedMesh) {
        const m = o as THREE.SkinnedMesh;
        mesh = m;
        m.castShadow = true;
        m.receiveShadow = true;
        m.frustumCulled = false;
        const old = ([] as THREE.Material[]).concat(m.material);
        m.material = old.map((mat) => {
          const name = mat.name.toLowerCase();
          if (name.includes('head')) {
            return new THREE.MeshPhysicalMaterial({
              name: mat.name,
              map: tex.headColor,
              normalMap: tex.headNormal,
              normalScale: new THREE.Vector2(0.8, 0.8),
              roughness: 0.52,
              sheen: 0.25,
              sheenColor: new THREE.Color('#ffd0b8'),
              sheenRoughness: 0.6,
            });
          }
          if (name.includes('opacity')) {
            // Hair, eyelashes and eyebrows: cut out by the texture's alpha channel.
            return new THREE.MeshStandardMaterial({
              name: mat.name,
              map: tex.opacity,
              alphaTest: 0.35,
              side: THREE.DoubleSide,
              roughness: 0.6,
            });
          }
          return new THREE.MeshStandardMaterial({
            name: mat.name,
            map: tex.bodyColor,
            normalMap: tex.bodyNormal,
            roughness: 0.78,
          });
        });
        old.forEach((mat) => mat.dispose());
      }
      if ((o as THREE.Bone).isBone && o.name === 'Bip01_Head') head = o as THREE.Bone;
    });
    return { mesh: mesh as THREE.SkinnedMesh | null, head: head as THREE.Bone | null };
  }, [fbx, tex]);

  // Animation mixer with all four clips playing; their weights are blended by speed.
  const { mixer, actions, durations } = useMemo(() => {
    const clips = (JSON.parse(clipsJson) as THREE.AnimationClipJSON[]).map((c) => THREE.AnimationClip.parse(c));
    const mixer = new THREE.AnimationMixer(fbx);
    const actions: Record<string, THREE.AnimationAction> = {};
    const durations: Record<string, number> = {};
    for (const clip of clips) {
      const a = mixer.clipAction(clip);
      a.setEffectiveWeight(clip.name === 'idle' ? 1 : 0);
      a.play();
      actions[clip.name] = a;
      durations[clip.name] = clip.duration;
    }
    // Walk and run are driven manually so their feet stay in step with the ground.
    actions.walk.timeScale = 0;
    actions.run.timeScale = 0;
    actions.look.setLoop(THREE.LoopOnce, 1);
    actions.look.clampWhenFinished = false;
    return { mixer, actions, durations };
  }, [fbx, clipsJson]);

  useEffect(
    () => () => {
      mixer.stopAllAction();
    },
    [mixer],
  );

  // Face: blink and eye movement blend shapes.
  const face = useMemo(() => {
    const dict = mesh?.morphTargetDictionary ?? {};
    const find = (suffix: string) => {
      const key = Object.keys(dict).find((k) => k.endsWith(suffix));
      return key === undefined ? -1 : dict[key];
    };
    return {
      blinkL: find('EyeBlinkLeft'),
      blinkR: find('EyeBlinkRight'),
      lookUpL: find('EyeLookUpLeft'),
      lookUpR: find('EyeLookUpRight'),
      lookDownL: find('EyeLookDownLeft'),
      lookDownR: find('EyeLookDownRight'),
      lookInL: find('EyeLookInLeft'),
      lookInR: find('EyeLookInRight'),
      lookOutL: find('EyeLookOutLeft'),
      lookOutR: find('EyeLookOutRight'),
      jaw: find('JawOpen'),
      smileL: find('MouthSmileLeft'),
      smileR: find('MouthSmileRight'),
    };
  }, [mesh]);

  const state = useRef({
    cycle: 0, // shared walk/run phase, 0..1
    wIdle: 1,
    wMove: 0,
    runMix: 0,
    lookW: 0,
    nextLook: 6 + Math.random() * 6,
    idleTime: 0,
    nextBlink: 1.5,
    blink: -1, // time since the blink started, −1 = eyes open
    eye: new THREE.Vector2(),
    eyeTarget: new THREE.Vector2(),
    nextSaccade: 0.8,
    headYaw: 0,
    headPitch: 0,
  });

  const scratch = useMemo(
    () => ({
      headPos: new THREE.Vector3(),
      headQuat: new THREE.Quaternion(),
      parentQuat: new THREE.Quaternion(),
      fwd: new THREE.Vector3(),
      to: new THREE.Vector3(),
      q: new THREE.Quaternion(),
      q2: new THREE.Quaternion(),
      rootQuat: new THREE.Quaternion(),
    }),
    [],
  );

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const s = state.current;
    const speed = gait.current.speed;

    // 1. Blend idle → walk → run by speed, keeping one shared stride phase.
    s.wMove = THREE.MathUtils.damp(s.wMove, smooth(0.08, 0.55, speed), 9, dt);
    s.runMix = THREE.MathUtils.damp(s.runMix, smooth(1.9, 3.0, speed), 6, dt);
    const stride = THREE.MathUtils.lerp(WALK_STRIDE, RUN_STRIDE, s.runMix);
    const cadence = speed > 0.05 ? speed / stride : 0.25 / stride; // keep a slow drift so a start never pops
    s.cycle = (s.cycle + dt * cadence) % 1;
    actions.walk.time = s.cycle * durations.walk;
    actions.run.time = s.cycle * durations.run;

    // Occasionally look around the hall while standing still.
    if (s.wMove < 0.05) {
      s.idleTime += dt;
      if (s.idleTime > s.nextLook && s.lookW === 0 && !lookTarget.current) {
        actions.look.reset().play();
        s.lookW = 0.0001;
      }
    } else s.idleTime = 0;
    const lookPlaying = actions.look.isRunning() && actions.look.time < durations.look - 0.6;
    s.lookW = THREE.MathUtils.damp(s.lookW, lookPlaying && s.wMove < 0.2 ? 1 : 0, 3, dt);
    if (s.lookW < 0.001 && !lookPlaying && s.idleTime > s.nextLook) {
      s.lookW = 0;
      s.idleTime = 0;
      s.nextLook = 8 + Math.random() * 10;
    }

    const idleW = 1 - s.wMove;
    actions.idle.setEffectiveWeight(idleW * (1 - s.lookW));
    actions.look.setEffectiveWeight(idleW * s.lookW);
    actions.walk.setEffectiveWeight(s.wMove * (1 - s.runMix));
    actions.run.setEffectiveWeight(s.wMove * s.runMix);
    mixer.update(dt);

    // 2. Turn the head towards a nearby artwork (after the animation has posed it).
    if (head && head.parent) {
      let yaw = 0;
      let pitch = 0;
      const target = lookTarget.current;
      if (target && s.wMove < 0.6) {
        head.getWorldPosition(scratch.headPos);
        fbx.getWorldQuaternion(scratch.rootQuat);
        scratch.fwd.set(0, 0, 1).applyQuaternion(scratch.rootQuat);
        scratch.to.copy(target).sub(scratch.headPos);
        const flat = Math.hypot(scratch.to.x, scratch.to.z);
        yaw = Math.atan2(scratch.fwd.x * scratch.to.z - scratch.fwd.z * scratch.to.x, scratch.fwd.x * scratch.to.x + scratch.fwd.z * scratch.to.z);
        yaw = -yaw;
        // Only glance at things in front; never twist round to look behind.
        yaw = Math.abs(yaw) > 1.7 ? 0 : THREE.MathUtils.clamp(yaw, -1.0, 1.0);
        pitch = THREE.MathUtils.clamp(Math.atan2(scratch.to.y, flat), -0.4, 0.45);
      }
      s.headYaw = THREE.MathUtils.damp(s.headYaw, yaw, 4, dt);
      s.headPitch = THREE.MathUtils.damp(s.headPitch, pitch, 4, dt);
      if (Math.abs(s.headYaw) > 0.002 || Math.abs(s.headPitch) > 0.002) {
        // Apply an extra rotation in world space: yaw about the up axis, then pitch about the visitor's side axis.
        head.getWorldQuaternion(scratch.headQuat);
        fbx.getWorldQuaternion(scratch.rootQuat);
        const side = scratch.to.set(1, 0, 0).applyQuaternion(scratch.rootQuat);
        scratch.q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, s.headYaw);
        const pitchQ = scratch.q2.setFromAxisAngle(side.applyQuaternion(scratch.q), -s.headPitch);
        scratch.headQuat.premultiply(scratch.q).premultiply(pitchQ);
        head.parent.getWorldQuaternion(scratch.parentQuat);
        head.quaternion.copy(scratch.parentQuat.invert().multiply(scratch.headQuat));
      }
    }

    // 3. Face: natural blinking, small eye darts, a slightly open mouth when running.
    const infl = mesh?.morphTargetInfluences;
    if (infl) {
      s.nextBlink -= dt;
      if (s.blink < 0 && s.nextBlink <= 0) {
        s.blink = 0;
        s.nextBlink = 2 + Math.random() * 4 * (Math.random() < 0.15 ? 0.2 : 1); // now and then a double blink
      }
      let lid = 0;
      if (s.blink >= 0) {
        s.blink += dt;
        const t = s.blink / 0.16;
        lid = t < 0.4 ? t / 0.4 : Math.max(0, 1 - (t - 0.4) / 0.6);
        if (t >= 1) s.blink = -1;
      }
      if (face.blinkL >= 0) infl[face.blinkL] = lid;
      if (face.blinkR >= 0) infl[face.blinkR] = lid;

      s.nextSaccade -= dt;
      if (s.nextSaccade <= 0) {
        s.nextSaccade = 0.6 + Math.random() * 2.2;
        s.eyeTarget.set((Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.4);
        if (lookTarget.current) s.eyeTarget.multiplyScalar(0.3);
      }
      // Eyes move quickly (saccades), unlike the head.
      s.eye.x = THREE.MathUtils.damp(s.eye.x, s.eyeTarget.x, 25, dt);
      s.eye.y = THREE.MathUtils.damp(s.eye.y, s.eyeTarget.y, 25, dt);
      const right = Math.max(0, s.eye.x);
      const left = Math.max(0, -s.eye.x);
      const up = Math.max(0, s.eye.y);
      const down = Math.max(0, -s.eye.y) + lid * 0.1;
      const set = (i: number, v: number) => i >= 0 && (infl[i] = v);
      // Looking right: right eye looks out, left eye looks in.
      set(face.lookOutR, right);
      set(face.lookInL, right);
      set(face.lookOutL, left);
      set(face.lookInR, left);
      set(face.lookUpL, up);
      set(face.lookUpR, up);
      set(face.lookDownL, down);
      set(face.lookDownR, down);
      set(face.jaw, s.wMove * s.runMix * 0.18);
      set(face.smileL, lookTarget.current ? 0.12 : 0.03);
      set(face.smileR, lookTarget.current ? 0.12 : 0.03);
    }
  });

  // The model is in centimetres.
  return <primitive object={fbx} scale={0.01} />;
}
