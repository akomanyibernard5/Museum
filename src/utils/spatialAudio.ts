import * as THREE from 'three';
import { audio } from './audio';

/**
 * 3D sound for the recordings: they play from a place in the room (the piano,
 * the gramophone) through a head-related (HRTF) panner, so they fade as you
 * walk away and move between your ears as you turn. Where a room has no
 * source, the sound simply follows you.
 */

let panner: PannerNode | null = null;
const connected = new WeakSet<HTMLMediaElement>();
let source: THREE.Vector3 | null = null;
const listenerPos = new THREE.Vector3();

function ensurePanner(): PannerNode | null {
  if (panner) return panner;
  const g = audio.graph();
  if (!g) return null;
  panner = g.ctx.createPanner();
  panner.panningModel = 'HRTF';
  panner.distanceModel = 'inverse';
  panner.refDistance = 2.2;
  panner.rolloffFactor = 1.1;
  panner.maxDistance = 60;
  panner.connect(g.bus);
  return panner;
}

/** Route a media element through the spatial panner (once). Returns false if Web Audio is unavailable. */
export function spatialise(el: HTMLMediaElement): boolean {
  const p = ensurePanner();
  const g = audio.graph();
  if (!p || !g) return false;
  if (!connected.has(el)) {
    g.ctx.createMediaElementSource(el).connect(p);
    connected.add(el);
  }
  el.volume = 1; // the museum's master volume now applies
  return true;
}

/** Where recordings come from in the current room (null: they follow the listener). */
export function setSoundSource(pos: [number, number, number] | null) {
  source = pos ? new THREE.Vector3(...pos) : null;
}

const fwd = new THREE.Vector3();
const up = new THREE.Vector3();

/** Called every frame with the camera, so the listener's ears are where the camera is. */
export function updateListener(camera: THREE.Camera) {
  const g = panner ? audio.graph() : null;
  if (!g || !panner) return;
  const l = g.ctx.listener;
  const t = g.ctx.currentTime;
  camera.getWorldPosition(listenerPos);
  camera.getWorldDirection(fwd);
  up.set(0, 1, 0).applyQuaternion(camera.quaternion);
  if (l.positionX) {
    l.positionX.setTargetAtTime(listenerPos.x, t, 0.05);
    l.positionY.setTargetAtTime(listenerPos.y, t, 0.05);
    l.positionZ.setTargetAtTime(listenerPos.z, t, 0.05);
    l.forwardX.setTargetAtTime(fwd.x, t, 0.05);
    l.forwardY.setTargetAtTime(fwd.y, t, 0.05);
    l.forwardZ.setTargetAtTime(fwd.z, t, 0.05);
    l.upX.setTargetAtTime(up.x, t, 0.05);
    l.upY.setTargetAtTime(up.y, t, 0.05);
    l.upZ.setTargetAtTime(up.z, t, 0.05);
  } else {
    l.setPosition(listenerPos.x, listenerPos.y, listenerPos.z);
    l.setOrientation(fwd.x, fwd.y, fwd.z, up.x, up.y, up.z);
  }
  const s = source ?? listenerPos; // no source: the sound stays with you
  panner.positionX.setTargetAtTime(s.x, t, 0.05);
  panner.positionY.setTargetAtTime(s.y, t, 0.05);
  panner.positionZ.setTargetAtTime(s.z, t, 0.05);
}
