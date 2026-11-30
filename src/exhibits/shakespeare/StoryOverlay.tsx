import Box from '@cloudscape-design/components/box';
import Button from '@cloudscape-design/components/button';
import ColumnLayout from '@cloudscape-design/components/column-layout';
import Container from '@cloudscape-design/components/container';
import Header from '@cloudscape-design/components/header';
import SpaceBetween from '@cloudscape-design/components/space-between';
import StatusIndicator from '@cloudscape-design/components/status-indicator';
import { AnimatePresence, motion } from 'framer-motion';
import { Crown, Flower2, Wine } from 'lucide-react';
import { useEffect, useState } from 'react';
import { countScenes, STORIES, STORY_IDS, type StoryId } from '../../data/stories';
import { galleryStore, openStation, STAGE_STATION } from '../../state/gallery';
import { settingsStore } from '../../state/settings';
import { useStore } from '../../utils/store';
import type { OverlayProps } from '../registry';
import { goToNode, leaveStory, markScene, startStory, theatreStore } from './theatreStore';

/** The prop on stage for each play: Juliet's rose, Macbeth's crown, the poisoned cup in Hamlet. */
const ICONS: Record<StoryId, typeof Flower2> = { love: Flower2, ambition: Crown, betrayal: Wine };
const LINE_DELAY = 1300; // ms between lines appearing

/**
 * Tonight's repertoire: the script panel. Lines appear one at a time, like
 * actors taking their cue; the choices of what to watch next appear once the
 * scene has been spoken. Click the script to reveal it all at once.
 */
export default function StoryOverlay({ standalone }: OverlayProps) {
  const storyId = useStore(theatreStore, (s) => s.storyId);
  const nodeId = useStore(theatreStore, (s) => s.nodeId);
  const discovered = useStore(theatreStore, (s) => s.discovered);
  const run = useStore(theatreStore, (s) => s.run);
  const reducedMotion = useStore(settingsStore, (s) => s.reducedMotion);
  const open = useStore(galleryStore, (s) => s.station === STAGE_STATION);

  // Leaving the exhibit resets the stage.
  useEffect(() => () => leaveStory(), []);

  const story = storyId ? STORIES[storyId] : null;
  const node = story && nodeId ? story.nodes[nodeId] : null;
  const visible = standalone || open;

  return (
    <div className={`story-overlay ${standalone ? 'is-standalone' : ''}`}>
      <AnimatePresence mode="wait">
        {visible &&
          (!story || !node || !nodeId ? (
            <Repertoire key="chooser" discovered={discovered} standalone={standalone} />
          ) : (
            <Scene key={`${run}-${story.id}-${nodeId}`} storyId={story.id} nodeId={nodeId} discovered={discovered} reducedMotion={reducedMotion} standalone={standalone} />
          ))}
      </AnimatePresence>
    </div>
  );
}

const StepAway = ({ standalone }: { standalone: boolean }) =>
  standalone ? null : (
    <Button iconName="close" onClick={() => openStation(null)}>
      Step away
    </Button>
  );

function Repertoire({ discovered, standalone }: { discovered: string[]; standalone: boolean }) {
  return (
    <motion.section
      className="story-chooser ui"
      aria-label="Tonight’s repertoire"
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 16 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
    >
      <Container
        header={
          <Header
            variant="h2"
            description="Key scenes from three of Shakespeare’s plays, in his own words. Choose a play, or click its prop on the stage."
            actions={<StepAway standalone={standalone} />}
          >
            Tonight’s repertoire
          </Header>
        }
      >
        <ColumnLayout columns={3} borders="vertical">
          {STORY_IDS.map((id) => {
            const s = STORIES[id];
            const Icon = ICONS[id];
            const seen = discovered.filter((d) => d.startsWith(`${id}:`)).length;
            const total = countScenes(s);
            return (
              <SpaceBetween key={id} size="xs">
                <span className={`playbill-icon playbill-${id}`}>
                  <Icon size={18} aria-hidden="true" />
                </span>
                <Box variant="awsui-key-label">
                  {s.theme} · {s.written}
                </Box>
                <Box variant="h3" padding="n">
                  {s.title}
                </Box>
                <Box variant="small" color="text-body-secondary">
                  {s.logline}
                </Box>
                <StatusIndicator type={seen === total ? 'success' : seen > 0 ? 'in-progress' : 'pending'}>
                  {seen} of {total} scenes seen
                </StatusIndicator>
                <Button onClick={() => startStory(id)} iconName="arrow-right" iconAlign="right">
                  Watch
                </Button>
              </SpaceBetween>
            );
          })}
        </ColumnLayout>
      </Container>
    </motion.section>
  );
}

interface SceneProps {
  storyId: StoryId;
  nodeId: string;
  discovered: string[];
  reducedMotion: boolean;
  standalone: boolean;
}

function Scene({ storyId, nodeId, discovered, reducedMotion, standalone }: SceneProps) {
  const story = STORIES[storyId];
  const node = story.nodes[nodeId];
  const [revealed, setRevealed] = useState(reducedMotion ? node.lines.length : 1);
  const done = revealed >= node.lines.length;

  // Reveal the next line after a pause.
  useEffect(() => {
    if (done) return;
    const t = window.setTimeout(() => setRevealed((r) => r + 1), LINE_DELAY);
    return () => window.clearTimeout(t);
  }, [revealed, done]);

  useEffect(() => {
    markScene(storyId, nodeId);
  }, [storyId, nodeId]);

  const Icon = ICONS[storyId];
  const total = countScenes(story);
  const seen = discovered.filter((d) => d.startsWith(`${storyId}:`)).length;

  return (
    <motion.section
      className={`script ui script-${storyId}`}
      aria-label={`${story.title}, ${node.heading}`}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.4 }}
    >
      <Container
        header={
          <Header
            variant="h2"
            description={`${node.heading} · ${node.place}`}
            actions={
              <SpaceBetween direction="horizontal" size="xs">
                <Button iconName="list-view" onClick={leaveStory}>
                  All plays
                </Button>
                <StepAway standalone={standalone} />
              </SpaceBetween>
            }
          >
            <span className="script-titles">
              <Icon size={16} aria-hidden="true" /> {story.title}
            </span>
          </Header>
        }
      >
        {/* Clicking the script reveals the remaining lines at once. */}
        <div className="script-body" aria-live="polite" onClick={() => setRevealed(node.lines.length)} role="presentation">
          {node.lines.slice(0, revealed).map((line, i) => (
            <motion.p
              key={i}
              className={line.speaker ? 'line' : 'direction'}
              initial={reducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            >
              {line.speaker && <span className="speaker">{line.speaker}</span>}
              <span className="words">
                {line.speaker
                  ? line.text.split(' / ').map((verse, k, all) => (
                      <span key={k}>
                        {verse}
                        {k < all.length - 1 && <br />}
                      </span>
                    ))
                  : line.text}
              </span>
            </motion.p>
          ))}
        </div>

        <div className="script-foot">
          {!done && (
            <Button iconName="angle-right-double" onClick={() => setRevealed(node.lines.length)}>
              Reveal the scene
            </Button>
          )}

          {done && node.choices && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }}>
              <SpaceBetween size="xs">
                <Box variant="awsui-key-label">{node.choices.length > 1 ? 'Which scene next?' : 'Next scene'}</Box>
                {node.choices.map((c) => (
                  <Button key={c.next} fullWidth wrapText iconName="arrow-right" onClick={() => goToNode(c.next)}>
                    {c.label}
                  </Button>
                ))}
              </SpaceBetween>
            </motion.div>
          )}

          {done && node.ending && (
            <motion.div className="ending" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6 }}>
              <SpaceBetween size="s" alignItems="center">
                <StatusIndicator type="success">Exeunt · the end of {story.title}</StatusIndicator>
                <Box variant="h2" padding="n">
                  “{node.ending.name}”
                </Box>
                <Box color="text-body-secondary">
                  You have seen {seen} of {total} scenes. {seen < total ? 'Watch again and choose a different scene to see the rest.' : 'You have seen every scene.'}
                </Box>
                <SpaceBetween direction="horizontal" size="xs">
                  <Button variant="primary" iconName="undo" onClick={() => startStory(storyId)}>
                    Watch again
                  </Button>
                  <Button iconName="list-view" onClick={leaveStory}>
                    Choose another play
                  </Button>
                </SpaceBetween>
              </SpaceBetween>
            </motion.div>
          )}
        </div>
      </Container>
    </motion.section>
  );
}
