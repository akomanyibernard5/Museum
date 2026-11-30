import { PerformanceMonitor } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { updateListener } from '../utils/spatialAudio';
import { Bloom, EffectComposer, N8AO, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { Suspense } from 'react';
import MuseumLobby from '../components/MuseumLobby';
import type { ArtistId } from '../data/artists';
import { EXHIBITS } from '../exhibits/registry';
import { settingsStore } from '../state/settings';
import { useStore } from '../utils/store';

export type View = { kind: 'lobby' } | { kind: 'exhibit'; id: ArtistId };

export interface MuseumSceneProps {
  view: View;
  entering: ArtistId | null;
  firstVisit: boolean;
  onSelect: (id: ArtistId) => void;
  onWalkIn: (id: ArtistId) => void;
  onEntered: (id: ArtistId) => void;
  onReady: () => void;
  onExit: () => void;
}

/**
 * The single WebGL canvas for the whole museum. Only one space is mounted at a
 * time (the lobby or one exhibit), which keeps memory and GPU use low.
 */
export default function MuseumScene({ view, entering, firstVisit, onSelect, onWalkIn, onEntered, onReady, onExit }: MuseumSceneProps) {
  const lowQuality = useStore(settingsStore, (s) => s.lowQuality);
  const Room = view.kind === 'exhibit' ? EXHIBITS[view.id].Room : null;

  return (
    <div className="scene-canvas" aria-hidden="true">
      <Canvas
        shadows="soft"
        dpr={lowQuality ? [1, 1.25] : [1, 1.75]}
        gl={{ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true /* for photo mode */ }}
        camera={{ fov: 46, near: 0.05, far: 150, position: [0, 6, 16] }}
      >
        {/* If the frame rate keeps dropping, switch to the lighter rendering mode. */}
        <PerformanceMonitor onDecline={() => settingsStore.set({ lowQuality: true })} />
        <SpatialListener />
        <Suspense fallback={null}>
          {view.kind === 'lobby' || !Room ? (
            <MuseumLobby
              key="lobby"
              entering={entering}
              firstVisit={firstVisit}
              onSelect={onSelect}
              onWalkIn={onWalkIn}
              onEntered={onEntered}
              onReady={onReady}
            />
          ) : (
            <Room key={view.id} onReady={onReady} onExit={onExit} />
          )}
        </Suspense>

        {/* Film-like finish: contact shadows in corners and creases (ambient occlusion), a soft glow
            around bright lights, filmic tone mapping and a gentle vignette. Off in performance mode. */}
        {!lowQuality && (
          <EffectComposer multisampling={4}>
            <N8AO aoRadius={0.9} distanceFalloff={0.8} intensity={2.4} quality="medium" halfRes />
            <Bloom mipmapBlur luminanceThreshold={0.92} luminanceSmoothing={0.2} intensity={0.32} />
            <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
            <Vignette offset={0.32} darkness={0.5} />
          </EffectComposer>
        )}
      </Canvas>
    </div>
  );
}

/** Keeps the 3D-audio listener's ears at the camera. */
function SpatialListener() {
  useFrame(({ camera }) => updateListener(camera));
  return null;
}
