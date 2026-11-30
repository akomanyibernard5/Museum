import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import ArtistInfoPanel from './components/ArtistInfoPanel';
import ArtworkModal from './components/ArtworkModal';
import InspectPrompt from './components/InspectPrompt';
import ErrorBoundary from './components/ErrorBoundary';
import ExhibitFrame from './components/ExhibitFrame';
import ExhibitTransition from './components/ExhibitTransition';
import FallbackLobby from './components/FallbackLobby';
import LoadingScreen from './components/LoadingScreen';
import LobbyOverlay from './components/LobbyOverlay';
import AboutModal from './components/AboutModal';
import Navigation from './components/Navigation';
import { ARTIST_BY_ID, type ArtistId } from './data/artists';
import { EXHIBITS } from './exhibits/registry';
import type { View } from './scenes/MuseumScene';
import { avatarStore, walkTo, type LobbyFocus } from './state/avatar';
import { galleryStore, openStation, stopRecording } from './state/gallery';
import { settingsStore } from './state/settings';
import { cssVars } from './utils/css';
import { useStore } from './utils/store';
import { installClickSounds, sound, type Mood } from './utils/soundscape';
import { takePhoto } from './utils/photo';
import { isWebGLAvailable, sleep } from './utils/webgl';

/** Key presses that happened while the artwork view was open. */
const modalKeys = new WeakSet<KeyboardEvent>();

// The 3D scene is code-split: its download starts during the intro.
const MuseumScene = lazy(() => import('./scenes/MuseumScene'));

/**
 * App is the museum's "director". It owns:
 *   view     – which space is mounted (lobby or an exhibit)
 *   entering – the gallery the visitor is currently walking into
 * The visitor's position in the hall lives in state/avatar.ts, because the 3D
 * hall updates it every frame.
 *   veil     – the fade-to-black title card shown between spaces
 */
export default function App() {
  const [about, setAbout] = useState(false);
  const [view, setView] = useState<View>({ kind: 'lobby' });
  const focus = useStore(avatarStore, (s) => s.nearby);
  const [entering, setEntering] = useState<ArtistId | null>(null);
  const [veil, setVeil] = useState<{ visible: boolean; artist: ArtistId | null }>({ visible: false, artist: null });
  const [infoId, setInfoId] = useState<ArtistId | null>(null);
  const [use3D, setUse3D] = useState(() => isWebGLAvailable());
  const [firstVisit, setFirstVisit] = useState(true);
  const reducedMotion = useStore(settingsStore, (s) => s.reducedMotion);

  const busy = useRef(false);
  const readyResolver = useRef<(() => void) | null>(null);
  const use3DRef = useRef(use3D);
  use3DRef.current = use3D;

  /** Called by the lobby / each room once it has mounted. */
  const handleSceneReady = useCallback(() => {
    readyResolver.current?.();
    readyResolver.current = null;
  }, []);

  /** Fade to black, swap spaces, wait until the new space is ready, fade back in. */
  const transitionTo = useCallback(
    async (next: View) => {
      busy.current = true;
      const reduced = settingsStore.get().reducedMotion;
      setVeil({ visible: true, artist: next.kind === 'exhibit' ? next.id : null });
      sound.whoosh();
      await sleep(reduced ? 200 : 900);
      const ready = new Promise<void>((resolve) => {
        readyResolver.current = resolve;
      });
      setInfoId(null);
      setFirstVisit(false);
      // Chopin's recordings may follow you into his salon; every other gallery has its own sound.
      if (!(next.kind === 'exhibit' && next.id === 'chopin')) stopRecording();
      galleryStore.set({ near: null, viewing: null, station: null });
      setView(next);
      if (!use3DRef.current) handleSceneReady();
      await Promise.race([ready, sleep(8000)]);
      await sleep(reduced ? 100 : 600); // let the first frames render behind the veil
      setEntering(null);
      setVeil((v) => ({ ...v, visible: false }));
      busy.current = false;
    },
    [handleSceneReady],
  );

  const enterExhibit = useCallback(
    (id: ArtistId) => {
      if (busy.current) return;
      if (view.kind === 'exhibit' && view.id === id) return;
      EXHIBITS[id].preload();
      if (view.kind === 'lobby' && use3DRef.current) {
        // The visitor walks into the gallery first; the lobby calls back when they arrive.
        busy.current = true;
        setInfoId(null);
        setEntering(id);
      } else {
        void transitionTo({ kind: 'exhibit', id });
      }
    },
    [view, transitionTo],
  );

  const handleEnteredPortal = useCallback(
    (id: ArtistId) => {
      void transitionTo({ kind: 'exhibit', id });
    },
    [transitionTo],
  );

  const returnToLobby = useCallback(() => {
    if (busy.current) return;
    if (view.kind === 'lobby') {
      walkTo('overview');
      return;
    }
    avatarStore.set({ spawn: view.id, nearby: view.id }); // arrive back in front of the gallery we just left
    void transitionTo({ kind: 'lobby' });
  }, [view, transitionTo]);

  /** Clicking a gallery in 3D: the first click walks up to it, the second enters. */
  const handleLobbySelect = useCallback(
    (id: ArtistId) => {
      if (busy.current) return;
      if (avatarStore.get().nearby === id) enterExhibit(id);
      else {
        EXHIBITS[id].preload();
        walkTo(id);
      }
    },
    [enterExhibit],
  );

  /** The tour control: walk the visitor to the centre or to a gallery. */
  const changeFocus = useCallback((f: LobbyFocus) => {
    if (busy.current) return;
    if (f !== 'overview') EXHIBITS[f].preload();
    walkTo(f);
  }, []);

  // The site opens straight into the Grand Hall: start downloading the visitor and the hall's textures at once.
  useEffect(() => {
    void import('./scenes/RealisticVisitor').then((m) => m.preloadVisitor());
    void import('./scenes/surfaces').then((m) => m.preloadSurfaces());
  }, []);

  // Sound: soft clicks on every button; the music starts with the first click or key press
  // (browsers only allow sound after one).
  useEffect(() => {
    const uninstall = installClickSounds();
    const start = () => {
      sound.start();
      window.removeEventListener('pointerdown', start);
      window.removeEventListener('keydown', start);
    };
    window.addEventListener('pointerdown', start);
    window.addEventListener('keydown', start);
    return () => {
      uninstall();
      window.removeEventListener('pointerdown', start);
      window.removeEventListener('keydown', start);
    };
  }, []);

  // The music's mood follows the space you are in.
  useEffect(() => {
    const bespoke = ['picasso', 'chopin', 'shakespeare'] as const;
    const mood: Mood =
      view.kind === 'lobby' ? 'hall' : (bespoke as readonly string[]).includes(view.id) ? (view.id as Mood) : ARTIST_BY_ID[view.id].field;
    sound.setMood(mood);
  }, [view]);

  // A soft chime when a close-up or a hands-on panel opens; the music steps back for Chopin's recordings and the piano.
  useEffect(() => {
    let prev = galleryStore.get();
    return galleryStore.subscribe(() => {
      const s = galleryStore.get();
      if ((s.viewing && s.viewing !== prev.viewing) || (s.station && s.station !== prev.station)) sound.open();
      sound.setDuck(s.playing ? 0.08 : s.station === 'chopin-piano' ? 0.2 : 1);
      prev = s;
    });
  }, []);

  // Start downloading a gallery as soon as the visitor walks up to it.
  useEffect(() => {
    if (focus !== 'overview') EXHIBITS[focus].preload();
  }, [focus]);

  // Global keyboard shortcuts (inside the museum).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (galleryStore.get().viewing || modalKeys.has(e)) return; // the artwork view handles its own keys (Escape closes it)
      if ((e.key === 'p' || e.key === 'P') && use3D && !galleryStore.get().station) {
        takePhoto();
        return;
      }
      if (e.key === 'Escape') {
        if (galleryStore.get().station) openStation(null); // step away from the piano / easel / stage
        else if (infoId) setInfoId(null);
        else returnToLobby();
      } else if (view.kind === 'lobby' && use3D) {
        // Arrow keys and WASD walk (handled by the 3D hall). Enter goes into the gallery in front of you.
        if (e.key === 'Enter' && focus !== 'overview' && target === document.body) enterExhibit(focus);
      } else if (view.kind === 'exhibit' && (e.key === 'i' || e.key === 'I')) {
        setInfoId((cur) => (cur ? null : view.id));
      }
    };
    // Note keys pressed while the artwork view was open, before its Escape handler closes it.
    const markModal = (e: KeyboardEvent) => {
      if (galleryStore.get().viewing) modalKeys.add(e);
    };
    window.addEventListener('keydown', markModal, true);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', markModal, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [view, focus, infoId, use3D, returnToLobby, enterExhibit]);

  const current = view.kind === 'lobby' ? 'lobby' : view.id;
  const accent = view.kind === 'exhibit' ? ARTIST_BY_ID[view.id].accent.primary : '#c8a96a';

  return (
    <div className="app" style={cssVars({ '--accent': accent })}>
      <>
          {use3D ? (
            <ErrorBoundary onError={() => setUse3D(false)}>
              <Suspense fallback={<LoadingScreen />}>
                <MuseumScene
                  view={view}
                  entering={entering}
                  firstVisit={firstVisit}
                  onSelect={handleLobbySelect}
                  onWalkIn={enterExhibit}
                  onEntered={handleEnteredPortal}
                  onReady={handleSceneReady}
                  onExit={returnToLobby}
                />
              </Suspense>
            </ErrorBoundary>
          ) : (
            <div className={`static-backdrop backdrop-${current}`} aria-hidden="true" />
          )}

          <Navigation current={current} onLobby={returnToLobby} onArtist={enterExhibit} onPrefetch={(id) => EXHIBITS[id].preload()} onAbout={() => setAbout(true)} />

          <main className="overlay">
            {view.kind === 'lobby' ? (
              use3D ? (
                <LobbyOverlay focus={focus} onWalkTo={changeFocus} onEnter={enterExhibit} onInfo={setInfoId} onAbout={() => setAbout(true)} />
              ) : (
                <FallbackLobby onEnter={enterExhibit} onInfo={setInfoId} />
              )
            ) : (
              <ExhibitFrame
                key={view.id}
                id={view.id}
                standalone={!use3D}
                onBack={returnToLobby}
                onInfo={() => setInfoId((cur) => (cur ? null : view.id))}
              />
            )}
            {use3D && <InspectPrompt />}
          </main>

          <ArtistInfoPanel artist={infoId ? ARTIST_BY_ID[infoId] : null} onClose={() => setInfoId(null)} />
          <ArtworkModal />
          <ExhibitTransition visible={veil.visible} artist={veil.artist ? ARTIST_BY_ID[veil.artist] : null} reducedMotion={reducedMotion} />
          <AboutModal visible={about} onClose={() => setAbout(false)} />
      </>
    </div>
  );
}
