import Box from '@cloudscape-design/components/box';
import Button from '@cloudscape-design/components/button';
import ExpandableSection from '@cloudscape-design/components/expandable-section';
import Grid from '@cloudscape-design/components/grid';
import Header from '@cloudscape-design/components/header';
import KeyValuePairs from '@cloudscape-design/components/key-value-pairs';
import Modal from '@cloudscape-design/components/modal';
import SpaceBetween from '@cloudscape-design/components/space-between';
import { ARTIST_BY_ID } from '../data/artists';
import { COLLECTION_BY_ID, RECORDINGS } from '../data/collection';
import { galleryStore, openArtwork, toggleRecording } from '../state/gallery';
import { useStore } from '../utils/store';

/** Close-up view of a work from the Grand Hall walls (opened with E or a click). */
export default function ArtworkModal() {
  const id = useStore(galleryStore, (s) => s.viewing);
  const playing = useStore(galleryStore, (s) => s.playing);
  const item = id ? COLLECTION_BY_ID[id] : null;
  const artist = item ? ARTIST_BY_ID[item.artist] : null;
  const recording = item?.listen ? RECORDINGS[item.listen] : null;
  const isPlaying = !!recording && playing === recording.id;
  const close = () => openArtwork(null);

  return (
    <Modal
      visible={!!item}
      onDismiss={close}
      size="large"
      header={
        item &&
        artist && (
          <Header variant="h2" description={`${artist.name} · ${item.date}`}>
            {item.title}
          </Header>
        )
      }
      footer={
        <Box float="right">
          <SpaceBetween direction="horizontal" size="xs">
            {recording && (
              <Button iconName={isPlaying ? 'pause' : 'play'} onClick={() => toggleRecording(recording.id)}>
                {isPlaying ? 'Pause' : `Listen: ${recording.nickname ?? recording.title}`}
              </Button>
            )}
            <Button variant="primary" onClick={close}>
              Close
            </Button>
          </SpaceBetween>
        </Box>
      }
    >
      {item && artist && (
        <Grid gridDefinition={[{ colspan: { default: 12, s: 7 } }, { colspan: { default: 12, s: 5 } }]}>
          <div className="artwork-view">
            {item.image ? (
              <img src={item.image} alt={`${item.title}, ${item.date}`} />
            ) : (
              <div className="artwork-text">
                {item.text?.map((line, i) => (
                  <p key={i}>{line}</p>
                ))}
              </div>
            )}
          </div>
          <SpaceBetween size="l">
            <Box variant="p" color="text-body-secondary">
              <span className="artwork-caption">{item.caption}</span>
            </Box>
            <KeyValuePairs
              columns={1}
              items={[
                { label: artist.role[0].toUpperCase() + artist.role.slice(1), value: `${artist.name} (${artist.lifespan})` },
                { label: 'Date', value: item.date },
                { label: 'Medium', value: item.medium },
                { label: 'Source and licence', value: item.credit },
                ...(recording ? [{ label: 'Recording', value: `${recording.title} (composed ${recording.composed}). ${recording.credit}` }] : []),
              ]}
            />
            {item.image && item.text && (
              <ExpandableSection headerText="Read an excerpt" defaultExpanded>
                <div className="artwork-text is-small">
                  {item.text.map((line, i) => (
                    <p key={i}>{line}</p>
                  ))}
                </div>
              </ExpandableSection>
            )}
          </SpaceBetween>
        </Grid>
      )}
    </Modal>
  );
}
