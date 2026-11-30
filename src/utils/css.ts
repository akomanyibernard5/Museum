import type { CSSProperties } from 'react';

/** Pass CSS custom properties (e.g. `--accent`) through React's style prop. */
export const cssVars = (vars: Record<`--${string}`, string>): CSSProperties => vars as CSSProperties;
