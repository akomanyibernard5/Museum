import { AnimatePresence, motion, type MotionStyle } from 'framer-motion';
import type { Artist } from '../data/artists';
import { cssVars } from '../utils/css';

interface ExhibitTransitionProps {
  visible: boolean;
  artist: Artist | null; // null = returning to the Grand Hall
  reducedMotion: boolean;
}

/**
 * A black "veil" that fades in while one space unloads and the next loads,
 * showing a title card like the opening of a film chapter.
 */
export default function ExhibitTransition({ visible, artist, reducedMotion }: ExhibitTransitionProps) {
  const d = reducedMotion ? 0.15 : 0.65;
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="veil"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: d, ease: [0.65, 0, 0.35, 1] }}
          style={cssVars({ '--accent': artist?.accent.primary ?? '#c8a96a' }) as MotionStyle}
          aria-live="polite"
        >
          <motion.div
            className="veil-card"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: d, delay: reducedMotion ? 0 : 0.2 }}
          >
            {artist ? (
              <>
                <p className="eyebrow">Gallery {artist.gallery}</p>
                <h2 className="veil-title">{artist.name}</h2>
                <div className="veil-rule" />
                <p className="veil-sub">{artist.exhibitTitle}</p>
              </>
            ) : (
              <>
                <p className="eyebrow">Returning to</p>
                <h2 className="veil-title">The Grand Hall</h2>
                <div className="veil-rule" />
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
