import { mulberry32, pick, randInt, randRange } from '../../utils/random';

/**
 * Procedural Cubist compositions.
 *
 * A composition is plain data: a list of flat shapes on a 1000 × 1250 canvas.
 * The same data is drawn twice, as SVG in the studio (so shapes can be clicked
 * and dragged) and onto a <canvas> that becomes the texture of the large
 * painting in the 3D gallery.
 *
 * To make the result look *composed* rather than random, generation runs in
 * layers, the way a Cubist picture is built:
 *   1. ground   – the background faceted into a jittered grid of planes
 *   2. planes   – large translucent "viewpoint" planes cutting through
 *   3. subject  – a motif (portrait, still life or guitar) whose parts are
 *                 seen from two angles at once
 *   4. accents  – patterned pieces, small circles and strong ink lines
 */

export const CANVAS_W = 1000;
export const CANVAS_H = 1250;

export type Vec = [number, number];
export type ShapeRole = 'ground' | 'subject' | 'accent' | 'line';
export type Fill = 'solid' | 'stripes' | 'dots';

export interface Shape {
  id: string;
  role: ShapeRole;
  /** Points relative to (x, y). Lines are open paths; everything else is closed. */
  points: Vec[];
  x: number;
  y: number;
  rotation: number; // degrees
  scale: number;
  color: number; // index into the palette list for this role
  opacity: number;
  fill: Fill;
  strokeWidth: number; // 0 = no outline
}

export interface Composition {
  seed: number;
  palette: number;
  motif: Motif;
  shapes: Shape[];
}

export type Motif = 'portrait' | 'still life' | 'guitar';

export interface Palette {
  name: string;
  paper: string;
  ink: string;
  ground: string[];
  subject: string[];
  accent: string[];
}

export const PALETTES: Palette[] = [
  {
    name: 'Blue Period',
    paper: '#e9e4d8',
    ink: '#14161c',
    ground: ['#1d3557', '#24476b', '#3b5f84', '#5f7f99', '#8fa5b5'],
    subject: ['#cfd8de', '#6d8ea8', '#2b4a6b', '#a9bccb'],
    accent: ['#e8c46a', '#c9d6df', '#0e1a2b'],
  },
  {
    name: 'Rose Period',
    paper: '#f3e6da',
    ink: '#2a1d1b',
    ground: ['#d9a79a', '#c98b7f', '#e6c3b3', '#b9786b', '#efd9c8'],
    subject: ['#f3e1d3', '#a95f55', '#d48f7b', '#7d4a46'],
    accent: ['#3c6e8f', '#f0c987', '#2a1d1b'],
  },
  {
    name: 'Analytic Ochre',
    paper: '#e6dcc6',
    ink: '#221c17',
    ground: ['#8a6f4e', '#a68a62', '#6e5a42', '#c2a878', '#52463a'],
    subject: ['#d8c39b', '#7a6248', '#b59a6c', '#3e352c'],
    accent: ['#e9dcc0', '#2b2520', '#9c8462'],
  },
  {
    name: 'Synthetic Collage',
    paper: '#efe6d2',
    ink: '#111111',
    ground: ['#e8dcc2', '#c9b48a', '#2f3b45', '#d9cdb2', '#a43d2e'],
    subject: ['#c8402c', '#1f4e79', '#e3b23c', '#f2ebdc'],
    accent: ['#111111', '#2e7d5b', '#f2ebdc'],
  },
  {
    name: 'Mediterranean',
    paper: '#f6efe0',
    ink: '#111111',
    ground: ['#0f6e8c', '#f1e3c6', '#e07a3f', '#1a4d5c', '#f6c453'],
    subject: ['#f7efe0', '#d64933', '#2a9d8f', '#264653'],
    accent: ['#111111', '#f6c453', '#e76f51'],
  },
];

/** The list of colours a shape picks from, based on its role. */
export function roleColors(palette: Palette, role: ShapeRole): string[] {
  switch (role) {
    case 'ground':
      return palette.ground;
    case 'subject':
      return palette.subject;
    case 'accent':
      return palette.accent;
    case 'line':
      return [palette.ink, ...palette.accent];
  }
}

export function colorOf(shape: Shape, palette: Palette): string {
  const list = roleColors(palette, shape.role);
  return list[((shape.color % list.length) + list.length) % list.length];
}

/* ------------------------------------------------------------------ */
/* Geometry helpers                                                     */
/* ------------------------------------------------------------------ */

function ellipse(cx: number, cy: number, rx: number, ry: number, steps = 28, from = 0, to = Math.PI * 2): Vec[] {
  const pts: Vec[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = from + ((to - from) * i) / steps;
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return pts;
}

function rect(cx: number, cy: number, w: number, h: number): Vec[] {
  return [
    [cx - w / 2, cy - h / 2],
    [cx + w / 2, cy - h / 2],
    [cx + w / 2, cy + h / 2],
    [cx - w / 2, cy + h / 2],
  ];
}

/** An almond / lens shape, as used for eyes and mouths. */
function lens(cx: number, cy: number, w: number, h: number): Vec[] {
  const pts: Vec[] = [];
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    pts.push([cx - w / 2 + w * t, cy - Math.sin(t * Math.PI) * h]);
  }
  for (let i = steps - 1; i > 0; i--) {
    const t = i / steps;
    pts.push([cx - w / 2 + w * t, cy + Math.sin(t * Math.PI) * h * 0.8]);
  }
  return pts;
}

function rotatePoints(points: Vec[], cx: number, cy: number, degrees: number): Vec[] {
  const a = (degrees * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return points.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]);
}

/* ------------------------------------------------------------------ */
/* Generator                                                            */
/* ------------------------------------------------------------------ */

class Builder {
  shapes: Shape[] = [];
  private n = 0;

  add(role: ShapeRole, absolute: Vec[], opts: Partial<Omit<Shape, 'id' | 'role' | 'points' | 'x' | 'y'>> = {}) {
    // Store points relative to the centroid so rotation/scale pivot nicely.
    let cx = 0;
    let cy = 0;
    absolute.forEach(([x, y]) => {
      cx += x;
      cy += y;
    });
    cx /= absolute.length;
    cy /= absolute.length;
    this.shapes.push({
      id: `s${this.n++}`,
      role,
      points: absolute.map(([x, y]) => [Math.round((x - cx) * 10) / 10, Math.round((y - cy) * 10) / 10]),
      x: cx,
      y: cy,
      rotation: 0,
      scale: 1,
      color: 0,
      opacity: 1,
      fill: 'solid',
      strokeWidth: role === 'line' ? 5 : 2.5,
      ...opts,
    });
  }
}

function buildGround(b: Builder, rng: () => number) {
  const cols = 4;
  const rows = 5;
  const grid: Vec[][] = [];
  for (let r = 0; r <= rows; r++) {
    const row: Vec[] = [];
    for (let c = 0; c <= cols; c++) {
      const edgeX = c === 0 || c === cols;
      const edgeY = r === 0 || r === rows;
      const x = (c / cols) * CANVAS_W + (edgeX ? 0 : randRange(rng, -0.32, 0.32) * (CANVAS_W / cols));
      const y = (r / rows) * CANVAS_H + (edgeY ? 0 : randRange(rng, -0.32, 0.32) * (CANVAS_H / rows));
      row.push([x, y]);
    }
    grid.push(row);
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = grid[r][c];
      const bb = grid[r][c + 1];
      const cc = grid[r + 1][c + 1];
      const d = grid[r + 1][c];
      // Darker tones gather near the edges, lighter ones near the middle,
      // which pulls the eye toward the subject.
      const centrality = 1 - Math.hypot(c + 0.5 - cols / 2, r + 0.5 - rows / 2) / 3.2;
      const tone = () => {
        const base = centrality > 0.45 ? [1, 3, 4] : [0, 2, 3];
        return pick(rng, base);
      };
      if (rng() < 0.45) {
        const flip = rng() < 0.5;
        b.add('ground', flip ? [a, bb, cc] : [a, bb, d], { color: tone() });
        b.add('ground', flip ? [a, cc, d] : [bb, cc, d], { color: tone() });
      } else {
        b.add('ground', [a, bb, cc, d], { color: tone() });
      }
    }
  }
}

function buildPlanes(b: Builder, rng: () => number, cx: number, cy: number, count: number) {
  for (let i = 0; i < count; i++) {
    const size = randRange(rng, 220, 420);
    const px = cx + randRange(rng, -260, 260);
    const py = cy + randRange(rng, -320, 320);
    const sides = rng() < 0.5 ? 3 : 4;
    const pts = ellipse(px, py, size, size * randRange(rng, 0.5, 1), sides, rng() * Math.PI, rng() * Math.PI + Math.PI * 2).slice(0, sides);
    b.add(rng() < 0.6 ? 'subject' : 'ground', pts, {
      color: randInt(rng, 0, 4),
      opacity: randRange(rng, 0.42, 0.62),
      fill: rng() < 0.25 ? 'stripes' : 'solid',
      strokeWidth: 2,
    });
  }
}

function buildPortrait(b: Builder, rng: () => number, cx: number, cy: number) {
  const tilt = randRange(rng, -8, 8);
  // Halo plane behind the head.
  b.add('subject', rotatePoints(ellipse(cx + 20, cy - 10, 330, 400, 6, rng()), cx, cy, tilt), { color: 3, opacity: 0.85 });
  // Frontal half of the face…
  const front = ellipse(cx, cy, 190, 260, 16, Math.PI / 2, (Math.PI * 3) / 2);
  b.add('subject', rotatePoints(front, cx, cy, tilt), { color: 0 });
  // …and a profile half, shifted, with a nose: two viewpoints in one face.
  const profile = ellipse(cx + 40, cy - 25, 180, 255, 16, -Math.PI / 2, Math.PI / 2);
  profile.splice(7, 0, [cx + 270, cy - 10]);
  b.add('subject', rotatePoints(profile, cx, cy, tilt), { color: 1, opacity: 0.94 });
  // Hair, as a crescent of planes.
  b.add('subject', rotatePoints(ellipse(cx - 30, cy - 200, 230, 120, 8, Math.PI, Math.PI * 2), cx, cy, tilt), { color: 3, fill: rng() < 0.5 ? 'stripes' : 'solid' });
  // Eyes: one frontal, one in profile, at different heights.
  b.add('accent', lens(cx - 85, cy - 45, 110, 30), { color: 1 });
  b.add('accent', ellipse(cx - 85, cy - 45, 16, 16, 12), { color: 2, strokeWidth: 0 });
  b.add('accent', rotatePoints(lens(cx + 120, cy - 90, 80, 22), cx + 120, cy - 90, 25), { color: 1 });
  b.add('accent', ellipse(cx + 128, cy - 86, 12, 12, 12), { color: 2, strokeWidth: 0 });
  // Nose and mouth.
  b.add('subject', [[cx + 5, cy - 70], [cx + 50, cy + 70], [cx - 25, cy + 60]], { color: 2 });
  b.add('subject', lens(cx + 20, cy + 135, 100, 20), { color: 2 });
  // Neck and shoulders.
  b.add('subject', rect(cx + 15, cy + 330, 130, 170), { color: 2, opacity: 0.95 });
  b.add('subject', [[cx - 330, CANVAS_H + 20], [cx - 140, cy + 400], [cx + 200, cy + 390], [cx + 380, CANVAS_H + 20]], { color: 3 });
}

function buildStillLife(b: Builder, rng: () => number, cx: number, cy: number) {
  // A tilted tabletop seen from above while the objects are seen from the side.
  b.add('subject', [[cx - 420, cy + 120], [cx + 380, cy + 40], [cx + 460, cy + 420], [cx - 360, cy + 520]], { color: 3 });
  b.add('accent', rect(cx - 150, cy - 40, 260, 340), { color: 2, fill: 'stripes', opacity: 0.9 }); // "newspaper"
  b.add('subject', rect(cx + 60, cy - 30, 120, 380), { color: 1 }); // bottle
  b.add('subject', rect(cx + 60, cy - 270, 50, 140), { color: 1 });
  b.add('subject', rect(cx + 60, cy - 30, 120, 380).map(([x, y]) => [x + 35, y + 20] as Vec), { color: 0, opacity: 0.55 }); // second view of the bottle
  b.add('subject', [[cx + 160, cy - 40], [cx + 290, cy - 40], [cx + 260, cy + 140], [cx + 190, cy + 140]], { color: 0, opacity: 0.85 }); // glass
  for (let i = 0; i < 3; i++) {
    const fx = cx - 240 + i * 90 + randRange(rng, -20, 20);
    const fy = cy + 230 + randRange(rng, -20, 20);
    b.add('accent', ellipse(fx, fy, 55, 55, 18), { color: i % 2 === 0 ? 1 : 0 });
  }
  b.add('accent', ellipse(cx - 90, cy + 360, 80, 80, 18), { color: 2, strokeWidth: 3 });
}

function buildGuitar(b: Builder, rng: () => number, cx: number, cy: number) {
  const tilt = randRange(rng, -18, -6);
  b.add('subject', rotatePoints(ellipse(cx - 30, cy + 170, 210, 200, 22), cx, cy, tilt), { color: 0 });
  b.add('subject', rotatePoints(ellipse(cx + 20, cy - 60, 160, 150, 22), cx, cy, tilt), { color: 1, opacity: 0.92 });
  b.add('subject', rotatePoints(rect(cx + 40, cy + 90, 170, 340), cx, cy, tilt), { color: 2, opacity: 0.55 }); // a flattened side view
  b.add('subject', rotatePoints(rect(cx + 10, cy - 420, 80, 520), cx, cy, tilt), { color: 3 }); // neck
  b.add('accent', rotatePoints(ellipse(cx, cy + 60, 62, 62, 18), cx, cy, tilt), { color: 2, strokeWidth: 0 }); // sound hole
  b.add('accent', rotatePoints(rect(cx, cy + 250, 160, 26), cx, cy, tilt), { color: 1 });
  for (let i = -1.5; i <= 1.5; i++) {
    b.add('line', rotatePoints([[cx + i * 14, cy + 250], [cx + i * 12, cy - 660]], cx, cy, tilt), { color: 0, strokeWidth: 2.5 });
  }
}

function buildAccents(b: Builder, rng: () => number, cx: number, cy: number) {
  const lineCount = randInt(rng, 4, 6);
  for (let i = 0; i < lineCount; i++) {
    const ax = randRange(rng, 0, CANVAS_W);
    const ay = randRange(rng, 0, CANVAS_H);
    const angle = pick(rng, [0, 90, 35, -35, 60]) + randRange(rng, -6, 6);
    const len = randRange(rng, 260, 620);
    const rad = (angle * Math.PI) / 180;
    const pts: Vec[] = [
      [ax, ay],
      [ax + Math.cos(rad) * len, ay + Math.sin(rad) * len],
    ];
    if (rng() < 0.35) pts.push([pts[1][0] + randRange(rng, -120, 120), pts[1][1] + randRange(rng, 60, 160)]);
    // Keep every line inside the picture frame (with a small bleed).
    const clamped = pts.map(([x, y]) => [Math.min(CANVAS_W + 30, Math.max(-30, x)), Math.min(CANVAS_H + 30, Math.max(-30, y))] as Vec);
    b.add('line', clamped, { color: 0, strokeWidth: randRange(rng, 3, 7) });
  }
  // Patterned fragments, typical of collage.
  b.add('accent', [[cx + 250, cy - 380], [cx + 410, cy - 330], [cx + 360, cy - 170]], { color: 1, fill: 'dots', opacity: 0.95 });
  b.add('accent', rect(cx - 330, cy + 280, 150, 90), { color: 0, fill: 'stripes', rotation: randRange(rng, -20, 20) });
  b.add('accent', ellipse(cx + 330, cy + 360, 38, 38, 16), { color: 1, strokeWidth: 0 });
  b.add('accent', ellipse(cx - 360, cy - 420, 26, 26, 14), { color: 2, strokeWidth: 0 });
}

export function generateComposition(seed: number, palette?: number): Composition {
  const rng = mulberry32(seed);
  const b = new Builder();
  const motif: Motif = pick(rng, ['portrait', 'still life', 'guitar'] as const);
  const cx = CANVAS_W * 0.5 + randRange(rng, -50, 50);
  const cy = CANVAS_H * 0.47 + randRange(rng, -40, 40);

  buildGround(b, rng);
  buildPlanes(b, rng, cx, cy, randInt(rng, 2, 3));
  if (motif === 'portrait') buildPortrait(b, rng, cx, cy);
  else if (motif === 'still life') buildStillLife(b, rng, cx, cy);
  else buildGuitar(b, rng, cx, cy);
  buildPlanes(b, rng, cx, cy, randInt(rng, 1, 2)); // a couple of planes in front, too
  buildAccents(b, rng, cx, cy);

  return { seed, palette: palette ?? randInt(rng, 0, PALETTES.length - 1), motif, shapes: b.shapes };
}

/* ------------------------------------------------------------------ */
/* Editing operations (all return a new composition: never mutate)     */
/* ------------------------------------------------------------------ */

export function updateShape(c: Composition, id: string, patch: Partial<Shape>): Composition {
  return { ...c, shapes: c.shapes.map((s) => (s.id === id ? { ...s, ...patch } : s)) };
}

export function bringToFront(c: Composition, id: string): Composition {
  const shape = c.shapes.find((s) => s.id === id);
  if (!shape) return c;
  return { ...c, shapes: [...c.shapes.filter((s) => s.id !== id), shape] };
}

export function cycleColor(c: Composition, id: string): Composition {
  const shape = c.shapes.find((s) => s.id === id);
  if (!shape) return c;
  const len = roleColors(PALETTES[c.palette], shape.role).length;
  return updateShape(c, id, { color: (shape.color + 1) % len });
}

/**
 * Rearrange: every non-background piece shifts and turns a little, as if the
 * painter walked around the subject and painted it again.
 */
export function rearrange(c: Composition, seed: number): Composition {
  const rng = mulberry32(seed);
  return {
    ...c,
    shapes: c.shapes.map((s) =>
      s.role === 'ground'
        ? s
        : {
            ...s,
            x: s.x + randRange(rng, -90, 90),
            y: s.y + randRange(rng, -90, 90),
            rotation: s.rotation + randRange(rng, -22, 22),
          },
    ),
  };
}
