import { RECORDINGS, type RecordingId } from '../data/collection';
import { settingsStore } from './settings';
import { spatialise } from '../utils/spatialAudio';
import { createStore } from '../utils/store';

/**
 * The wall collection in the Grand Hall: which work the visitor is standing
 * in front of, which one is open in the detail view, and the Nocturne
 * recording that can be played from the Chopin wall.
 */
export interface NearInfo {
  id: string;
  title: string;
  kicker: string;
  verb: string;
  action: () => void;
  silent?: boolean;
}

export const galleryStore = createStore<{
  /** What the visitor is standing in front of (an artwork, the piano, the stage...). */
  near: NearInfo | null;
  /** The artwork open in the close-up view. */
  viewing: string | null;
  /** An exhibit's hands-on panel that is open (the piano, the studio, the script). */
  station: string | null;
  /** The Chopin recording that is playing. */
  playing: RecordingId | null;
}>({
  near: null,
  viewing: null,
  station: null,
  playing: null,
});

/** The hands-on stations inside the galleries. */
export const STUDIO_STATION = 'picasso-studio';
export const PIANO_STATION = 'chopin-piano';
export const STAGE_STATION = 'shakespeare-stage';

export const openArtwork = (id: string | null) => galleryStore.set({ viewing: id });
export const openStation = (id: string | null) => galleryStore.set({ station: id });

/** While a close-up or a hands-on panel is open, the keyboard belongs to it (the piano uses A–L!). */
export const inputBlocked = () => {
  const s = galleryStore.get();
  return !!s.viewing || !!s.station;
};

let audio: HTMLAudioElement | null = null;
let current: RecordingId | null = null;

let spatial = false;

function applyVolume() {
  if (!audio || spatial) return; // when spatialised, the museum's master volume applies instead
  const { volume, muted } = settingsStore.get();
  audio.volume = muted ? 0 : volume;
}
settingsStore.subscribe(applyVolume);

/** Play a Chopin recording, or pause it if it is the one already playing. */
export function toggleRecording(id: RecordingId) {
  if (typeof Audio === 'undefined') return;
  if (!audio) {
    audio = new Audio();
    audio.preload = 'auto';
    audio.addEventListener('ended', () => galleryStore.set({ playing: null }));
    audio.addEventListener('pause', () => galleryStore.set({ playing: null }));
    audio.addEventListener('play', () => galleryStore.set({ playing: current }));
  }
  // Play through the 3D panner (from the piano or gramophone) when Web Audio is available.
  if (!spatial) spatial = spatialise(audio);
  applyVolume();
  if (galleryStore.get().playing === id) {
    audio.pause();
    return;
  }
  if (current !== id) {
    current = id;
    audio.src = RECORDINGS[id].src;
  }
  void audio.play().catch(() => galleryStore.set({ playing: null }));
}

export const stopRecording = () => {
  if (audio && !audio.paused) audio.pause();
};
