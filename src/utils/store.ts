import { useSyncExternalStore } from 'react';

/**
 * A tiny global store (about 20 lines) used instead of a state library.
 *
 * Why not React context? React Three Fiber's <Canvas> is a separate React
 * renderer, and in R3F v8 context does not flow into it. Module-level stores
 * work on both sides: the 3D room and the HTML overlay can share state.
 */
export interface Store<T> {
  get: () => T;
  set: (patch: Partial<T> | ((state: T) => Partial<T>)) => void;
  subscribe: (listener: () => void) => () => void;
}

export function createStore<T extends object>(initial: T): Store<T> {
  let state = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => state,
    set: (patch) => {
      const next = typeof patch === 'function' ? patch(state) : patch;
      state = { ...state, ...next };
      listeners.forEach((l) => l());
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/**
 * Read a slice of a store inside a component. The selector should return a
 * primitive or an existing reference (never build a new object in it).
 */
export function useStore<T extends object, S>(store: Store<T>, selector: (state: T) => S): S {
  return useSyncExternalStore(store.subscribe, () => selector(store.get()), () => selector(store.get()));
}
