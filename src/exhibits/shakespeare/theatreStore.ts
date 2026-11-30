import { STORIES, type StoryId } from '../../data/stories';
import { createStore } from '../../utils/store';

/** Shared between the story overlay and the 3D stage (curtains, props, lights). */
interface TheatreState {
  storyId: StoryId | null;
  nodeId: string | null;
  /** Scenes seen this visit, as "storyId:nodeId". */
  discovered: string[];
  /** Increments on every (re)start so the script panel replays from the top. */
  run: number;
}

export const theatreStore = createStore<TheatreState>({ storyId: null, nodeId: null, discovered: [], run: 0 });

export const startStory = (id: StoryId) => theatreStore.set((s) => ({ storyId: id, nodeId: STORIES[id].start, run: s.run + 1 }));
export const goToNode = (nodeId: string) => theatreStore.set({ nodeId });
export const leaveStory = () => theatreStore.set({ storyId: null, nodeId: null });

/** Remember that this scene has been seen. */
export function markScene(storyId: StoryId, nodeId: string) {
  const key = `${storyId}:${nodeId}`;
  theatreStore.set((s) => (s.discovered.includes(key) ? {} : { discovered: [...s.discovered, key] }));
}

/** 'idle' = choosing a story, 'playing' = mid-story, 'ended' = at an ending. */
export function stagePhase(s: TheatreState): 'idle' | 'playing' | 'ended' {
  if (!s.storyId || !s.nodeId) return 'idle';
  return STORIES[s.storyId].nodes[s.nodeId]?.ending ? 'ended' : 'playing';
}
