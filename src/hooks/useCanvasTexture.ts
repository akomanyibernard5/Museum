import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

let fontsPromise: Promise<void> | null = null;

/** Resolves once the museum fonts are ready, so text drawn on canvases uses them. */
export function fontsReady(): Promise<void> {
  if (!fontsPromise) {
    fontsPromise = (async () => {
      try {
        if (!document.fonts) return;
        await Promise.all([
          document.fonts.load('600 64px "Cormorant Garamond"'),
          document.fonts.load('italic 400 64px "Cormorant Garamond"'),
          document.fonts.load('600 32px "Open Sans"'),
        ]);
        await document.fonts.ready;
      } catch {
        /* fall back to system fonts */
      }
    })();
  }
  return fontsPromise;
}

/**
 * Creates a Three.js texture from a 2D canvas drawing function.
 * This is how the museum gets signs, posters and patterns without loading any
 * image files: everything is painted procedurally at runtime.
 */
export function useCanvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  deps: unknown[] = [],
): THREE.CanvasTexture {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }, [width, height]);

  useEffect(() => {
    let cancelled = false;
    const paint = () => {
      if (cancelled) return;
      const ctx = (texture.image as HTMLCanvasElement).getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);
      draw(ctx, width, height);
      texture.needsUpdate = true;
    };
    paint(); // draw immediately with fallback fonts…
    void fontsReady().then(paint); // …and again once the real fonts load
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [texture, ...deps]);

  useEffect(() => () => texture.dispose(), [texture]);

  return texture;
}
