import Box from '@cloudscape-design/components/box';
import Button from '@cloudscape-design/components/button';
import Container from '@cloudscape-design/components/container';
import SpaceBetween from '@cloudscape-design/components/space-between';
import { AnimatePresence, motion } from 'framer-motion';
import { galleryStore } from '../state/gallery';
import { useStore } from '../utils/store';

/**
 * "Press E" prompt shown when the visitor stands in front of something:
 * a work on the wall, the piano, the easel, the stage. Shared by every space.
 */
export default function InspectPrompt() {
  const near = useStore(galleryStore, (s) => s.near);
  const busy = useStore(galleryStore, (s) => !!s.viewing || !!s.station);
  const show = near && !busy && !near.silent;
  return (
    <div className="inspect-prompt">
      <AnimatePresence>
        {show && (
          <motion.div
            key={near.id}
            className="ui"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.22 }}
          >
            <Container>
              <SpaceBetween direction="horizontal" size="s" alignItems="center">
                <Box>
                  <Box variant="awsui-key-label">{near.kicker}</Box>
                  <Box variant="strong">{near.title}</Box>
                </Box>
                <Button variant="primary" onClick={near.action}>
                  {near.verb} <kbd className="kbd-on-primary">E</kbd>
                </Button>
              </SpaceBetween>
            </Container>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
