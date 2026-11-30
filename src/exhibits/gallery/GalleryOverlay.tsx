import Box from '@cloudscape-design/components/box';
import Button from '@cloudscape-design/components/button';
import Cards from '@cloudscape-design/components/cards';
import Container from '@cloudscape-design/components/container';
import Header from '@cloudscape-design/components/header';
import SpaceBetween from '@cloudscape-design/components/space-between';
import Tabs from '@cloudscape-design/components/tabs';
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect } from 'react';
import { ARTIST_BY_ID, type ArtistId } from '../../data/artists';
import { RECORDINGS } from '../../data/collection';
import { GALLERIES, wallTexts, type Reading } from '../../data/galleries';
import { galleryStore, openArtwork, openStation, stopRecording, toggleRecording } from '../../state/gallery';
import { useStore } from '../../utils/store';
import type { OverlayProps } from '../registry';
import { stationId } from './GalleryRoom';

/**
 * The hands-on panel of a gallery room: the reading desk (texts in the
 * writer's own words) or the gramophone (real recordings). Without 3D, the
 * works are shown as cards too, so the gallery still works.
 */
export default function GalleryOverlay({ id, standalone }: OverlayProps & { id: ArtistId }) {
  const g = GALLERIES[id]!;
  const atStation = useStore(galleryStore, (s) => s.station === stationId(id));
  const open = standalone || atStation;
  const artist = ARTIST_BY_ID[id];

  // Leaving the room stops the music.
  useEffect(() => () => stopRecording(), []);

  const stepAway = !standalone && (
    <Button iconName="close" onClick={() => openStation(null)}>
      Step away
    </Button>
  );

  return (
    <div className={`gallery-overlay ${standalone ? 'is-standalone' : ''}`}>
      {standalone && <WorksCards id={id} />}
      <AnimatePresence>
        {open && (g.readings?.length || g.records?.length) && (
          <motion.section
            key="panel"
            className="reading-panel ui"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            aria-label={g.records?.length ? 'The gramophone' : 'The reading desk'}
          >
            {g.records?.length ? (
              <Container
                header={
                  <Header variant="h2" description={`${artist.name}’s own recordings`} actions={stepAway}>
                    The gramophone
                  </Header>
                }
              >
                <Records ids={g.records} />
              </Container>
            ) : (
              <Container
                header={
                  <Header variant="h2" description={`${artist.name}, in public-domain editions`} actions={stepAway}>
                    The reading desk
                  </Header>
                }
              >
                <Tabs
                  tabs={g.readings!.map((r, i) => ({
                    id: String(i),
                    label: r.title,
                    content: <ReadingText reading={r} />,
                  }))}
                />
              </Container>
            )}
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}

function ReadingText({ reading }: { reading: Reading }) {
  return (
    <div className="reading">
      <Box variant="small" color="text-body-secondary">
        {reading.source}
      </Box>
      <div className={`reading-text ${reading.verse ? 'is-verse' : 'is-prose'}`}>
        {reading.verse ? (
          reading.lines.map((line, i) => (line === '' ? <div key={i} className="stanza-break" /> : <p key={i}>{line}</p>))
        ) : (
          reading.lines.map((para, i) => <p key={i}>{para}</p>)
        )}
      </div>
      <Box variant="small" color="text-body-secondary">
        {reading.credit}
      </Box>
    </div>
  );
}

function Records({ ids }: { ids: NonNullable<(typeof GALLERIES)[ArtistId]>['records'] }) {
  const playing = useStore(galleryStore, (s) => s.playing);
  return (
    <SpaceBetween size="s">
      <div className="recital">
        {ids!.map((rid) => {
          const r = RECORDINGS[rid];
          const on = playing === rid;
          return (
            <button key={rid} className={`recital-item ${on ? 'is-playing' : ''}`} onClick={() => toggleRecording(rid)} aria-pressed={on}>
              <span className="recital-icon" aria-hidden="true">
                {on ? '❚❚' : '▶'}
              </span>
              <span className="recital-text">
                <span className="recital-title">{r.title}</span>
                <span className="recital-meta">
                  {r.composed} · {r.performer}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      <Box variant="small" color="text-body-secondary">
        Original 78 rpm recordings, now in the public domain in the United States. Expect the crackle of a century-old disc.
      </Box>
    </SpaceBetween>
  );
}

/** Without 3D: the works and wall texts as cards (click for the close-up). */
function WorksCards({ id }: { id: ArtistId }) {
  const g = GALLERIES[id]!;
  const items = [...g.works, ...wallTexts(id)];
  return (
    <div className="gallery-cards ui">
      <Cards
        items={items}
        trackBy="id"
        cardsPerRow={[{ cards: 1 }, { minWidth: 600, cards: 2 }, { minWidth: 900, cards: 3 }]}
        cardDefinition={{
          header: (w) => w.title,
          sections: [
            {
              id: 'image',
              content: (w) =>
                w.image ? <img className="gallery-card-image" src={w.image} alt="" loading="lazy" /> : <Box color="text-body-secondary">{w.caption}</Box>,
            },
            { id: 'date', header: 'Date', content: (w) => w.date },
            {
              id: 'open',
              content: (w) => (
                <Button iconName="zoom-in" onClick={() => openArtwork(w.id)}>
                  {w.image ? 'View' : 'Read'}
                </Button>
              ),
            },
          ],
        }}
      />
    </div>
  );
}
