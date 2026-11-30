import { createElement, lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { ArtistId } from '../data/artists';

/**
 * Every exhibit has two parts:
 *   Room    – the 3D environment, rendered inside the <Canvas>
 *   Overlay – the HTML interface on top (piano keys, studio tools, the script)
 *
 * Both are lazy-loaded: the code for an exhibit is only downloaded when a
 * visitor approaches it. Adding a new artist = one entry here.
 */

export interface RoomProps {
  onReady: () => void;
  /** The visitor walked back out through the door. */
  onExit: () => void;
}

export interface OverlayProps {
  /** True when 3D is unavailable and the overlay must stand on its own. */
  standalone: boolean;
}

interface ExhibitModules {
  Room: LazyExoticComponent<ComponentType<RoomProps>>;
  Overlay: LazyExoticComponent<ComponentType<OverlayProps>>;
  preload: () => void;
}

function exhibit(
  loadRoom: () => Promise<{ default: ComponentType<RoomProps> }>,
  loadOverlay: () => Promise<{ default: ComponentType<OverlayProps> }>,
): ExhibitModules {
  return {
    Room: lazy(loadRoom),
    Overlay: lazy(loadOverlay),
    preload: () => {
      void loadRoom();
      void loadOverlay();
    },
  };
}

/** Galleries IV–XV share one room template and one overlay, configured by data/galleries.ts. */
function galleryExhibit(id: ArtistId): ExhibitModules {
  return exhibit(
    () => import('./gallery/GalleryRoom').then((m) => ({ default: (p: RoomProps) => createElement(m.default, { ...p, id }) })),
    () => import('./gallery/GalleryOverlay').then((m) => ({ default: (p: OverlayProps) => createElement(m.default, { ...p, id }) })),
  );
}

export const EXHIBITS: Record<ArtistId, ExhibitModules> = {
  picasso: exhibit(
    () => import('./picasso/PicassoRoom'),
    () => import('./picasso/PicassoStudio'),
  ),
  chopin: exhibit(
    () => import('./chopin/ChopinRoom'),
    () => import('./chopin/PianoOverlay'),
  ),
  shakespeare: exhibit(
    () => import('./shakespeare/TheatreRoom'),
    () => import('./shakespeare/StoryOverlay'),
  ),
  leonardo: galleryExhibit('leonardo'),
  michelangelo: galleryExhibit('michelangelo'),
  rembrandt: galleryExhibit('rembrandt'),
  cezanne: galleryExhibit('cezanne'),
  lautrec: galleryExhibit('lautrec'),
  douglas: galleryExhibit('douglas'),
  bessie: galleryExhibit('bessie'),
  hughes: galleryExhibit('hughes'),
  frost: galleryExhibit('frost'),
  voltaire: galleryExhibit('voltaire'),
  chekhov: galleryExhibit('chekhov'),
  dostoevsky: galleryExhibit('dostoevsky'),
};
