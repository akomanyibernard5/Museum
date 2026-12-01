import type { Circle } from '../scenes/Explorer';

/**
 * Other visitors take up room: each one registers a circle here (updated as
 * they walk), and the Explorer keeps your visitor out of them.
 */
export const crowdObstacles: Circle[] = [];
