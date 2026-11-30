import type { ArtistId } from '../data/artists';
import { createStore } from '../utils/store';

/** Where the visitor is standing in the Grand Hall: the centre, or in front of a gallery. */
export type LobbyFocus = 'overview' | ArtistId;

/** A walking order for the visitor (from the tour control, a click on the floor, ...). */
export interface WalkGoal {
  /** Walk to the centre of the hall, or to the front of a gallery. */
  focus?: LobbyFocus;
  /** Or walk to a point on the floor, [x, z] in metres. */
  point?: [number, number];
  /** Changes on every order, so repeating the same order still triggers it. */
  nonce: number;
}

interface AvatarState {
  /** Updated by the 3D hall as the visitor walks around. */
  nearby: LobbyFocus;
  /** The latest walking order, consumed by the 3D hall. */
  goal: WalkGoal | null;
  /** Where the visitor appears when the hall is (re)entered. */
  spawn: LobbyFocus;
}

/**
 * Shared between the HTML interface and the 3D hall (React context does not
 * reach inside the <Canvas>, see utils/store.ts).
 */
export const avatarStore = createStore<AvatarState>({
  nearby: 'overview',
  goal: null,
  spawn: 'overview',
});

let nonce = 0;

export function walkTo(target: LobbyFocus | [number, number]) {
  nonce += 1;
  avatarStore.set({ goal: typeof target === 'string' ? { focus: target, nonce } : { point: target, nonce } });
}
