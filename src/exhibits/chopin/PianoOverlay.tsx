import Alert from '@cloudscape-design/components/alert';
import Box from '@cloudscape-design/components/box';
import Button from '@cloudscape-design/components/button';
import Container from '@cloudscape-design/components/container';
import Header from '@cloudscape-design/components/header';
import Slider from '@cloudscape-design/components/slider';
import SpaceBetween from '@cloudscape-design/components/space-between';
import ToggleButton from '@cloudscape-design/components/toggle-button';
import { AnimatePresence, motion } from 'framer-motion';
import { CloudRain, Waves } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { RECORDINGS, RECORDING_IDS } from '../../data/collection';
import { galleryStore, openStation, PIANO_STATION, stopRecording, toggleRecording } from '../../state/gallery';
import { settingsStore } from '../../state/settings';
import { audio, midiToName } from '../../utils/audio';
import { useStore } from '../../utils/store';
import type { OverlayProps } from '../registry';
import { isBlackKey, noteBus } from './noteBus';

/** Computer keys → semitones above the lowest visible C (a common DAW layout). */
const KEY_MAP = ['a', 'w', 's', 'e', 'd', 'f', 't', 'g', 'y', 'h', 'u', 'j', 'k', 'o', 'l', 'p', ';', "'"];
const VISIBLE_KEYS = 25; // two octaves plus the top C


export default function PianoOverlay({ standalone }: OverlayProps) {
  const [octave, setOctave] = useState(4);
  const [held, setHeld] = useState<Set<number>>(() => new Set());
  const [sustain, setSustain] = useState(false);
  const [ambience, setAmbience] = useState(false);
  const atPiano = useStore(galleryStore, (s) => s.station === PIANO_STATION);
  const playing = useStore(galleryStore, (s) => s.playing);
  const active = standalone || atPiano;
  const activeRef = useRef(active);
  activeRef.current = active;
  // Standing up from the piano releases any held notes.
  useEffect(() => {
    if (!active) heldRef.current.forEach((m) => noteOff(m));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);
  const volume = useStore(settingsStore, (s) => s.volume);
  const muted = useStore(settingsStore, (s) => s.muted);
  const heldRef = useRef(held);
  heldRef.current = held;
  const pointerDown = useRef(false);

  const base = (octave + 1) * 12; // MIDI number of the lowest visible C

  const noteOn = useCallback((midi: number, velocity = 0.78) => {
    audio.playNote(midi, velocity);
    noteBus.emit({ type: 'on', midi, velocity });
    setHeld((h) => new Set(h).add(midi));
  }, []);

  const noteOff = useCallback((midi: number) => {
    audio.releaseNote(midi);
    noteBus.emit({ type: 'off', midi, velocity: 0 });
    setHeld((h) => {
      if (!h.has(midi)) return h;
      const next = new Set(h);
      next.delete(midi);
      return next;
    });
  }, []);

  const releaseAll = useCallback(() => {
    heldRef.current.forEach((m) => noteOff(m));
  }, [noteOff]);

  const stopEverything = useCallback(() => {
    releaseAll();
    audio.stopAll();
    stopRecording();
    setAmbience(false);
  }, [releaseAll]);

  // Computer keyboard playing.
  useEffect(() => {
    const isTyping = (t: EventTarget | null) => t instanceof HTMLElement && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA');
    const onDown = (e: KeyboardEvent) => {
      // Only while sitting at the piano: otherwise W A S D are for walking.
      if (!activeRef.current || e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      const k = e.key.toLowerCase();
      if (k === 'z' || k === 'x') {
        releaseAll();
        setOctave((o) => Math.min(6, Math.max(2, o + (k === 'x' ? 1 : -1))));
        return;
      }
      const i = KEY_MAP.indexOf(k);
      if (i < 0) return;
      e.preventDefault();
      if (e.repeat) return;
      noteOn(base + i);
    };
    const onUp = (e: KeyboardEvent) => {
      if (!activeRef.current) return;
      const i = KEY_MAP.indexOf(e.key.toLowerCase());
      if (i >= 0) noteOff(base + i);
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [base, noteOn, noteOff, releaseAll]);

  // Mouse/trackpad: releasing anywhere ends a glissando.
  useEffect(() => {
    const up = () => (pointerDown.current = false);
    window.addEventListener('pointerup', up);
    return () => window.removeEventListener('pointerup', up);
  }, []);

  // Leaving the exhibit silences everything.
  useEffect(() => () => stopEverything(), [stopEverything]);

  const toggleSustain = () => {
    const next = !sustain;
    setSustain(next);
    audio.setSustain(next, heldRef.current);
  };

  const toggleAmbience = () => {
    if (ambience) audio.stopAmbience();
    else audio.startAmbience();
    setAmbience(!ambience);
  };

  // Build the on-screen keyboard.
  const keys = Array.from({ length: VISIBLE_KEYS }, (_, i) => base + i);
  const whites = keys.filter((m) => !isBlackKey(m));
  const whiteWidth = 100 / whites.length;

  const keyHandlers = (midi: number) => ({
    onPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      // Release capture so sliding onto other keys triggers them (glissando).
      e.currentTarget.releasePointerCapture?.(e.pointerId);
      pointerDown.current = true;
      noteOn(midi);
    },
    onPointerEnter: () => {
      if (pointerDown.current) noteOn(midi);
    },
    onPointerUp: () => noteOff(midi),
    onPointerLeave: () => {
      if (heldRef.current.has(midi)) noteOff(midi);
    },
    onKeyDown: (e: ReactKeyboardEvent) => {
      if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
        e.preventDefault();
        e.stopPropagation();
        noteOn(midi);
        window.setTimeout(() => noteOff(midi), 350);
      }
    },
  });

  return (
    <div className={`piano-overlay ${standalone ? 'is-standalone' : ''}`}>
      <motion.aside
        className="placard ui"
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.5 }}
      >
        <Container header={<Header variant="h3">Why Chopin matters</Header>}>
          <Box variant="p" color="text-body-secondary">
            Chopin made the piano <em>sing</em>. He turned small forms (the nocturne, the étude, the mazurka) into intimate poetry, and carried the
            dances of his Polish homeland into Romantic music.
          </Box>
        </Container>
      </motion.aside>

      <AnimatePresence>
      {active && (
      <motion.section
        key="dock"
        className="piano-dock ui"
        aria-label="Chopin’s piano"
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 20 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      >
        <Container
          header={
            <Header
              variant="h3"
              description="Four of Chopin’s own works, in real recordings, or play the piano yourself."
              actions={
                !standalone && (
                  <Button iconName="close" onClick={() => openStation(null)}>
                    Step away
                  </Button>
                )
              }
            >
              Recital
            </Header>
          }
          footer={
            <Box variant="small" color="text-body-secondary" textAlign="center">
              Click, tap or slide across the keys · Keyboard: A–&apos; plays, W E T Y U O P for sharps · Z / X change octave
            </Box>
          }
        >
        <SpaceBetween size="s">
        <div className="recital">
          {RECORDING_IDS.filter((id) => RECORDINGS[id].artist === 'chopin').map((id) => {
            const r = RECORDINGS[id];
            const on = playing === id;
            return (
              <button key={id} className={`recital-item ${on ? 'is-playing' : ''}`} onClick={() => toggleRecording(id)} aria-pressed={on}>
                <span className="recital-icon" aria-hidden="true">{on ? '❚❚' : '▶'}</span>
                <span className="recital-text">
                  <span className="recital-title">{r.nickname ?? r.title}</span>
                  <span className="recital-meta">{r.nickname ? `${r.title} · ` : ''}{r.composed} · {r.performer}</span>
                </span>
              </button>
            );
          })}
        </div>
        <div className="piano-controls">
          <SpaceBetween direction="horizontal" size="xs" alignItems="center">
            <ToggleButton pressed={sustain} onChange={toggleSustain} iconSvg={<Waves size={16} />} pressedIconSvg={<Waves size={16} />}>
              Sustain
            </ToggleButton>
            <ToggleButton pressed={ambience} onChange={toggleAmbience} iconSvg={<CloudRain size={16} />} pressedIconSvg={<CloudRain size={16} />}>
              Night ambience
            </ToggleButton>
          </SpaceBetween>

          <div className="piano-controls-end">
            <SpaceBetween direction="horizontal" size="xs" alignItems="center">
              <Button
                variant="icon"
                iconName="subtract-minus"
                ariaLabel="Octave down (Z)"
                onClick={() => {
                  releaseAll();
                  setOctave((o) => Math.max(2, o - 1));
                }}
              />
              <Box variant="awsui-key-label">C{octave}</Box>
              <Button
                variant="icon"
                iconName="add-plus"
                ariaLabel="Octave up (X)"
                onClick={() => {
                  releaseAll();
                  setOctave((o) => Math.min(6, o + 1));
                }}
              />
              <div className="volume">
                <Slider
                  min={0}
                  max={100}
                  step={1}
                  value={Math.round((muted ? 0 : volume) * 100)}
                  valueFormatter={(v) => `${v}%`}
                  ariaLabel="Piano volume"
                  onChange={({ detail }) => settingsStore.set({ volume: detail.value / 100, muted: false })}
                />
              </div>
              <Button iconName="stop-circle" onClick={stopEverything} ariaLabel="Stop all sound">
                Stop sound
              </Button>
            </SpaceBetween>
          </div>
        </div>

        {!audio.supported && (
          <Alert type="warning">This browser doesn’t support Web Audio, so the piano is silent, but the light still responds.</Alert>
        )}

        <div className="keyboard" onContextMenu={(e) => e.preventDefault()}>
          {whites.map((midi) => {
            const offset = midi - base;
            const label = KEY_MAP[offset];
            return (
              <button
                key={midi}
                className={`key white ${held.has(midi) ? 'is-down' : ''}`}
                aria-label={`Play ${midiToName(midi)}`}
                {...keyHandlers(midi)}
              >
                {label && <span className="key-hint">{label.toUpperCase()}</span>}
                {midi % 12 === 0 && <span className="key-name">C{midi / 12 - 1}</span>}
              </button>
            );
          })}
          {keys
            .filter((m) => isBlackKey(m))
            .map((midi) => {
              const whitesBefore = whites.filter((w) => w < midi).length;
              const label = KEY_MAP[midi - base];
              return (
                <button
                  key={midi}
                  className={`key black ${held.has(midi) ? 'is-down' : ''}`}
                  style={{ left: `calc(${whitesBefore * whiteWidth}% - ${whiteWidth * 0.3}%)`, width: `${whiteWidth * 0.6}%` }}
                  aria-label={`Play ${midiToName(midi)}`}
                  {...keyHandlers(midi)}
                >
                  {label && <span className="key-hint">{label.toUpperCase()}</span>}
                </button>
              );
            })}
        </div>
        </SpaceBetween>
        </Container>
      </motion.section>
      )}
      </AnimatePresence>
    </div>
  );
}
