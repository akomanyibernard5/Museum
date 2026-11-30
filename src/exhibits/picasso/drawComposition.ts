import { mulberry32 } from '../../utils/random';
import { CANVAS_H, CANVAS_W, colorOf, PALETTES, type Composition, type Fill } from './composition';

/** Draws a composition onto a 2D canvas. Used for the 3D gallery painting. */

const patternCache = new Map<string, HTMLCanvasElement>();

function patternTile(fill: Fill, base: string, ink: string): HTMLCanvasElement {
  const key = `${fill}|${base}|${ink}`;
  const cached = patternCache.get(key);
  if (cached) return cached;
  const tile = document.createElement('canvas');
  tile.width = 18;
  tile.height = 18;
  const ctx = tile.getContext('2d');
  if (ctx) {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 18, 18);
    ctx.fillStyle = ink;
    ctx.globalAlpha = 0.85;
    if (fill === 'stripes') ctx.fillRect(0, 0, 7, 18);
    else {
      ctx.beginPath();
      ctx.arc(9, 9, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  patternCache.set(key, tile);
  return tile;
}

export function drawComposition(ctx: CanvasRenderingContext2D, comp: Composition, width: number, height: number) {
  const palette = PALETTES[comp.palette] ?? PALETTES[0];
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = palette.paper;
  ctx.fillRect(0, 0, width, height);
  ctx.scale(width / CANVAS_W, height / CANVAS_H);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  for (const s of comp.shapes) {
    if (s.points.length < 2) continue;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate((s.rotation * Math.PI) / 180);
    ctx.scale(s.scale, s.scale);
    ctx.globalAlpha = s.opacity;
    ctx.beginPath();
    s.points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    const color = colorOf(s, palette);
    if (s.role === 'line') {
      ctx.strokeStyle = color;
      ctx.lineWidth = s.strokeWidth / s.scale;
      ctx.stroke();
    } else {
      ctx.closePath();
      if (s.fill === 'solid') {
        ctx.fillStyle = color;
      } else {
        const pattern = ctx.createPattern(patternTile(s.fill, color, palette.ink), 'repeat');
        if (pattern && s.fill === 'stripes' && typeof DOMMatrix !== 'undefined') {
          pattern.setTransform(new DOMMatrix().rotate(45));
        }
        ctx.fillStyle = pattern ?? color;
      }
      ctx.fill();
      if (s.strokeWidth > 0) {
        ctx.globalAlpha = Math.min(1, s.opacity + 0.2);
        ctx.strokeStyle = palette.ink;
        ctx.lineWidth = s.strokeWidth / s.scale;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // A faint painterly grain so the canvas doesn't look like flat vector art.
  const rng = mulberry32(comp.seed + 99);
  ctx.globalAlpha = 0.06;
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = rng() < 0.5 ? '#000' : '#fff';
    ctx.fillRect(rng() * CANVAS_W, rng() * CANVAS_H, 2 + rng() * 3, 1 + rng() * 2);
  }
  ctx.restore();
}
