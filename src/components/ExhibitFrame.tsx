import Button from '@cloudscape-design/components/button';
import Container from '@cloudscape-design/components/container';
import Header from '@cloudscape-design/components/header';
import SpaceBetween from '@cloudscape-design/components/space-between';
import { motion } from 'framer-motion';
import { Suspense } from 'react';
import { ARTIST_BY_ID, type ArtistId } from '../data/artists';
import { EXHIBITS } from '../exhibits/registry';
import { cssVars } from '../utils/css';

interface ExhibitFrameProps {
  id: ArtistId;
  standalone: boolean;
  onBack: () => void;
  onInfo: () => void;
}

/**
 * The shared HTML chrome of every exhibit (title, back and info buttons),
 * wrapping the exhibit's own overlay interface.
 */
export default function ExhibitFrame({ id, standalone, onBack, onInfo }: ExhibitFrameProps) {
  const artist = ARTIST_BY_ID[id];
  const Overlay = EXHIBITS[id].Overlay;

  return (
    <div className={`exhibit-frame exhibit-${id}`} style={cssVars({ '--accent': artist.accent.primary, '--accent-glow': artist.accent.glow })}>
      <motion.div
        className="exhibit-title ui"
        initial={{ opacity: 0, x: -12 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.5, delay: 0.3 }}
      >
        <Container
          header={
            <Header variant="h2" description={`Gallery ${artist.gallery} · ${artist.exhibitTitle} · ${artist.lifespan} · ${artist.country}`}>
              {artist.name}
            </Header>
          }
        >
          <SpaceBetween direction="horizontal" size="xs">
            <Button iconName="arrow-left" onClick={onBack}>
              Grand Hall
            </Button>
            <Button iconName="status-info" onClick={onInfo}>
              About the {artist.role}
            </Button>
          </SpaceBetween>
        </Container>
      </motion.div>

      <Suspense fallback={null}>
        <Overlay standalone={standalone} />
      </Suspense>
    </div>
  );
}
