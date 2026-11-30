import Box from '@cloudscape-design/components/box';
import Button from '@cloudscape-design/components/button';
import Container from '@cloudscape-design/components/container';
import ExpandableSection from '@cloudscape-design/components/expandable-section';
import Header from '@cloudscape-design/components/header';
import KeyValuePairs from '@cloudscape-design/components/key-value-pairs';
import Select from '@cloudscape-design/components/select';
import SpaceBetween from '@cloudscape-design/components/space-between';
import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import { ARTISTS, ARTIST_BY_ID, FIELDS, type ArtistId, type Field } from '../data/artists';
import { galleryStore, toggleRecording } from '../state/gallery';
import { useStore } from '../utils/store';
import Minimap from './Minimap';
import { formatHour, useDaylight } from '../state/daylight';
import { settingsStore } from '../state/settings';
import type { LobbyFocus } from '../state/avatar';

interface LobbyOverlayProps {
  focus: LobbyFocus;
  onWalkTo: (focus: LobbyFocus) => void;
  onEnter: (id: ArtistId) => void;
  onInfo: (id: ArtistId) => void;
  onAbout: () => void;
}

const isFocus = (id: string): id is LobbyFocus => id === 'overview' || ARTISTS.some((a) => a.id === id);

function Keys({ keys }: { keys: string[] }) {
  return (
    <span className="keys">
      {keys.map((k) => (
        <kbd key={k}>{k}</kbd>
      ))}
    </span>
  );
}

/**
 * HTML layer over the Grand Hall: the controls, a "walk to" shortcut and, when
 * the visitor stands in front of a gallery, a card with an Enter button.
 * Visitors who never touch the 3D view can still reach everything from here.
 */
export default function LobbyOverlay({ focus, onWalkTo, onEnter, onInfo, onAbout }: LobbyOverlayProps) {
  const artist = focus === 'overview' ? null : ARTIST_BY_ID[focus];
  const [helpOpen, setHelpOpen] = useState(true);
  const playing = useStore(galleryStore, (s) => s.playing);

  return (
    <div className="lobby-overlay">
      <Minimap />
      <div className="hall-caption ui">
        <Container
          header={
            <Header variant="h3" description={`House of Makers · ${ARTISTS.length} galleries open`}>
              The Grand Hall
            </Header>
          }
        >
          <SpaceBetween size="s">
          <DaylightNote />
          <Button iconName="status-info" onClick={onAbout}>
            Click here for more info
          </Button>
          <ExpandableSection headerText="Controls" expanded={helpOpen} onChange={({ detail }) => setHelpOpen(detail.expanded)}>
            <KeyValuePairs
              columns={2}
              minColumnWidth={100}
              items={[
                { label: 'Walk', value: <Keys keys={['W', 'A', 'S', 'D']} /> },
                { label: 'Run', value: <Keys keys={['Shift']} /> },
                { label: 'Look', value: 'Drag' },
                { label: 'Zoom', value: 'Scroll' },
                { label: 'Walk to a spot', value: 'Click the floor' },
                { label: 'Enter', value: 'Walk in, or press Enter' },
                { label: 'View a work', value: <Box>Stand in front, press <Keys keys={['E']} /></Box> },
              ]}
            />
          </ExpandableSection>
          </SpaceBetween>
        </Container>
      </div>

      <div className="lobby-bottom">
        <AnimatePresence mode="wait">
          {artist && (
            <motion.div
              key={artist.id}
              className="station-card ui"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            >
              <Container
                header={
                  <Header
                    variant="h2"
                    description={`Gallery ${artist.gallery} · ${artist.exhibitTitle} · ${artist.lifespan} · ${artist.country}`}
                    actions={
                      <SpaceBetween direction="horizontal" size="xs">
                        {artist.id === 'chopin' && (
                          <Button iconName={playing === 'nocturne' ? 'pause' : 'play'} onClick={() => toggleRecording('nocturne')}>
                            {playing === 'nocturne' ? 'Pause' : 'Nocturne Op. 9 No. 2'}
                          </Button>
                        )}
                        <Button iconName="status-info" onClick={() => onInfo(artist.id)}>
                          About
                        </Button>
                        <Button variant="primary" onClick={() => onEnter(artist.id)}>
                          Enter gallery <kbd className="kbd-on-primary">E</kbd>
                        </Button>
                      </SpaceBetween>
                    }
                  >
                    {artist.name}
                  </Header>
                }
              >
                <Box color="text-body-secondary">
                  <span className="station-tagline">{artist.tagline}</span>
                </Box>
              </Container>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="tour ui">
          <Select
            ariaLabel="Walk to a gallery"
            placeholder="Walk to a gallery…"
            filteringType="auto"
            expandToViewport
            selectedOption={null}
            onChange={({ detail }) => detail.selectedOption.value && isFocus(detail.selectedOption.value) && onWalkTo(detail.selectedOption.value)}
            options={[
              { value: 'overview', label: 'The entrance', iconName: 'location-pin' },
              ...(Object.keys(FIELDS) as Field[]).map((f) => ({
                label: FIELDS[f],
                options: ARTISTS.filter((a) => a.field === f).map((a) => ({ value: a.id, label: a.name, description: `Gallery ${a.gallery} · ${a.exhibitTitle}` })),
              })),
            ]}
          />
        </div>
      </div>
    </div>
  );
}

/** The hall's light right now: it follows the visitor's clock (or the time chosen in the settings). */
function DaylightNote() {
  const day = useDaylight();
  const live = useStore(settingsStore, (s) => s.timeOfDay === 'live');
  return (
    <Box variant="small" color="text-body-secondary">
      Light in the hall: <strong>{day.label}</strong>
      {live ? ` · ${formatHour(day.hour)}, following your clock` : ' · chosen in the settings'}
    </Box>
  );
}
