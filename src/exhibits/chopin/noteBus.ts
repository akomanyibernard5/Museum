/**
 * A tiny event channel: the HTML piano announces notes, and the 3D room
 * listens (to press the 3D keys, fire particles and pulse the lights).
 */
export interface NoteEvent {
  type: 'on' | 'off';
  midi: number;
  velocity: number;
}

type Listener = (e: NoteEvent) => void;
const listeners = new Set<Listener>();

export const noteBus = {
  emit(e: NoteEvent) {
    listeners.forEach((l) => l(e));
  },
  subscribe(l: Listener) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
};

/** MIDI note numbers: 60 = middle C (C4). A piano spans 21 (A0) to 108 (C8). */
export const isBlackKey = (midi: number) => [1, 3, 6, 8, 10].includes(midi % 12);
