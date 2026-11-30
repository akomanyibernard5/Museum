import { createStore } from '../../utils/store';
import { generateComposition, type Composition } from './composition';

/** Shared between the HTML studio and the 3D gallery painting. */
interface PicassoState {
  composition: Composition;
  original: Composition; // for "Reset"
  selectedId: string | null;
  exploded: boolean; // the 3D sculpture
}

const first = generateComposition(1907, 2);

export const picassoStore = createStore<PicassoState>({
  composition: first,
  original: first,
  selectedId: null,
  exploded: false,
});
