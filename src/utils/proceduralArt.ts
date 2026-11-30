import { mulberry32 } from './random';

/**
 * Canvas drawing functions for signs, previews and surface textures.
 * Each takes (ctx, width, height) and paints procedurally: no image files.
 */

const SERIF = '"Cormorant Garamond", "Iowan Old Style", Georgia, serif';
const SANS = '"Open Sans", "Helvetica Neue", Arial, sans-serif';

function spacedText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, spacing: number) {
  // Canvas letterSpacing isn't supported everywhere, so space letters manually (centered).
  const chars = [...text];
  const widths = chars.map((c) => ctx.measureText(c).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1);
  let cursor = x - total / 2;
  const prevAlign = ctx.textAlign;
  ctx.textAlign = 'left';
  chars.forEach((c, i) => {
    ctx.fillText(c, cursor, y);
    cursor += widths[i] + spacing;
  });
  ctx.textAlign = prevAlign;
}

/** Engraved wall lettering above each gallery opening. */
export function drawGallerySign(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opts: { gallery: string; name: string; meta: string; accent: string },
) {
  ctx.clearRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = opts.accent;
  ctx.font = `500 ${h * 0.11}px ${SANS}`;
  spacedText(ctx, `GALLERY ${opts.gallery}`, w / 2, h * 0.16, h * 0.04);
  ctx.fillStyle = '#2a2520';
  // Long names ("Henri de Toulouse-Lautrec") shrink to fit the sign.
  const name = opts.name.toUpperCase();
  let size = h * 0.36;
  ctx.font = `600 ${size}px ${SERIF}`;
  while (size > h * 0.16 && ctx.measureText(name).width + name.length * size * 0.14 > w * 0.94) {
    size *= 0.94;
    ctx.font = `600 ${size}px ${SERIF}`;
  }
  spacedText(ctx, name, w / 2, h * 0.5, size * 0.14);
  ctx.fillStyle = '#5b5148';
  ctx.font = `400 ${h * 0.12}px ${SANS}`;
  spacedText(ctx, opts.meta.toUpperCase(), w / 2, h * 0.84, h * 0.03);
}

/** The museum's name lettered above the entrance. */
export function drawEntranceSign(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.clearRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#2a2520';
  ctx.font = `600 ${h * 0.4}px ${SERIF}`;
  spacedText(ctx, 'HOUSE OF MAKERS', w / 2, h * 0.38, h * 0.06);
  ctx.fillStyle = '#8a6d3b';
  ctx.font = `500 ${h * 0.13}px ${SANS}`;
  spacedText(ctx, 'A VIRTUAL MUSEUM', w / 2, h * 0.82, h * 0.06);
}

/** Glow behind the entrance doors. */
export function drawDoorGlow(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#fff7e8');
  g.addColorStop(1, '#f1d9ad');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(120, 90, 50, 0.35)';
  ctx.lineWidth = w * 0.012;
  ctx.beginPath();
  ctx.moveTo(w / 2, 0);
  ctx.lineTo(w / 2, h);
  ctx.stroke();
}

/** Sepia sheet music for the piano's music stand. */
export function drawManuscript(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = '#e9dcc0';
  ctx.fillRect(0, 0, w, h);
  const rng = mulberry32(28);
  ctx.strokeStyle = 'rgba(60, 40, 20, 0.7)';
  ctx.fillStyle = 'rgba(40, 25, 12, 0.85)';
  ctx.lineWidth = 1.2;
  for (let system = 0; system < 6; system++) {
    const top = h * 0.1 + system * h * 0.145;
    for (let l = 0; l < 5; l++) {
      ctx.beginPath();
      ctx.moveTo(w * 0.06, top + l * 6);
      ctx.lineTo(w * 0.94, top + l * 6);
      ctx.stroke();
    }
    for (let n = 0; n < 14; n++) {
      const x = w * 0.1 + n * w * 0.058 + rng() * 6;
      const y = top + Math.floor(rng() * 9) * 3;
      ctx.beginPath();
      ctx.ellipse(x, y, 3.6, 2.6, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(x + 2.6, y - 18, 1.2, 18);
    }
  }
}

