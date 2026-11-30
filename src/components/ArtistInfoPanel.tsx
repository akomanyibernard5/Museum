import Alert from '@cloudscape-design/components/alert';
import Box from '@cloudscape-design/components/box';
import Button, { type ButtonProps } from '@cloudscape-design/components/button';
import Container from '@cloudscape-design/components/container';
import ExpandableSection from '@cloudscape-design/components/expandable-section';
import Header from '@cloudscape-design/components/header';
import KeyValuePairs from '@cloudscape-design/components/key-value-pairs';
import SpaceBetween from '@cloudscape-design/components/space-between';
import TextContent from '@cloudscape-design/components/text-content';
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef } from 'react';
import type { Artist } from '../data/artists';

interface ArtistInfoPanelProps {
  artist: Artist | null;
  onClose: () => void;
}

/**
 * The wall text for an artist, as a side panel. All content comes from
 * data/artists.ts. Works without 3D, so the information is always accessible.
 */
export default function ArtistInfoPanel({ artist, onClose }: ArtistInfoPanelProps) {
  const closeRef = useRef<ButtonProps.Ref>(null);

  useEffect(() => {
    if (artist) closeRef.current?.focus();
  }, [artist]);

  return (
    <AnimatePresence>
      {artist && (
        <motion.aside
          key={artist.id}
          className="info-panel ui"
          role="dialog"
          aria-labelledby="info-title"
          initial={{ x: '-104%' }}
          animate={{ x: 0 }}
          exit={{ x: '-104%' }}
          transition={{ type: 'spring', stiffness: 260, damping: 32 }}
        >
          <Container
            header={
              <Header
                variant="h1"
                description={`Gallery ${artist.gallery} · ${artist.exhibitTitle}`}
                actions={<Button ref={closeRef} variant="icon" iconName="close" ariaLabel="Close artist information" onClick={onClose} />}
              >
                <span id="info-title">{artist.name}</span>
              </Header>
            }
          >
            <SpaceBetween size="l">
              <KeyValuePairs
                columns={2}
                items={[
                  { label: 'Lifespan', value: artist.lifespan },
                  { label: 'Origin', value: artist.birthPlace },
                  { label: 'Discipline', value: artist.discipline },
                ]}
              />

              <ExpandableSection headerText="Biography" defaultExpanded>
                <Box variant="p">{artist.biography}</Box>
              </ExpandableSection>

              <ExpandableSection headerText="Artistic significance" defaultExpanded>
                <Box variant="p">{artist.significance}</Box>
              </ExpandableSection>

              <Alert type="info" header="Did you know?">
                {artist.interestingFact}
              </Alert>

              <ExpandableSection headerText="How to explore this gallery" defaultExpanded>
                <TextContent>
                  <ul>
                    {artist.instructions.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ul>
                </TextContent>
              </ExpandableSection>
            </SpaceBetween>
          </Container>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
