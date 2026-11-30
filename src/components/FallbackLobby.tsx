import Alert from '@cloudscape-design/components/alert';
import Box from '@cloudscape-design/components/box';
import Button from '@cloudscape-design/components/button';
import Cards from '@cloudscape-design/components/cards';
import Header from '@cloudscape-design/components/header';
import SpaceBetween from '@cloudscape-design/components/space-between';
import { ARTISTS, type ArtistId } from '../data/artists';

interface FallbackLobbyProps {
  onEnter: (id: ArtistId) => void;
  onInfo: (id: ArtistId) => void;
}

/**
 * Used when WebGL is unavailable or the 3D view fails. Every exhibit's
 * interactive part (studio, piano, story) still works without 3D.
 */
export default function FallbackLobby({ onEnter, onInfo }: FallbackLobbyProps) {
  return (
    <div className="fallback-lobby ui">
      <SpaceBetween size="l">
        <Header variant="h1" description="The Grand Hall">
          Choose a gallery
        </Header>
        <Alert type="warning" header="Gallery mode">
          Your browser couldn’t start the 3D view, so the museum is shown without it. All the interactive exhibits still work.
        </Alert>
        <Cards
          items={ARTISTS}
          trackBy="id"
          cardsPerRow={[{ cards: 1 }, { minWidth: 640, cards: 3 }]}
          cardDefinition={{
            header: (a) => a.name,
            sections: [
              { id: 'gallery', header: 'Gallery', content: (a) => `${a.gallery} · ${a.exhibitTitle}` },
              { id: 'meta', header: 'Lived', content: (a) => `${a.lifespan} · ${a.country}` },
              { id: 'tagline', content: (a) => <Box color="text-body-secondary">{a.tagline}</Box> },
              {
                id: 'actions',
                content: (a) => (
                  <SpaceBetween direction="horizontal" size="xs">
                    <Button variant="primary" iconName="arrow-right" iconAlign="right" onClick={() => onEnter(a.id)}>
                      Enter
                    </Button>
                    <Button iconName="status-info" onClick={() => onInfo(a.id)}>
                      About
                    </Button>
                  </SpaceBetween>
                ),
              },
            ],
          }}
        />
      </SpaceBetween>
    </div>
  );
}
