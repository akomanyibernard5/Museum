import Box from '@cloudscape-design/components/box';
import Button from '@cloudscape-design/components/button';
import ButtonGroup from '@cloudscape-design/components/button-group';
import Container from '@cloudscape-design/components/container';
import FormField from '@cloudscape-design/components/form-field';
import Header from '@cloudscape-design/components/header';
import Slider from '@cloudscape-design/components/slider';
import SpaceBetween from '@cloudscape-design/components/space-between';
import { AnimatePresence, motion } from 'framer-motion';
import { Layers, Paintbrush, RotateCcw, RotateCw, Shuffle } from 'lucide-react';
import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { galleryStore, openStation, STUDIO_STATION } from '../../state/gallery';
import { useStore } from '../../utils/store';
import type { OverlayProps } from '../registry';
import {
  bringToFront,
  CANVAS_H,
  CANVAS_W,
  colorOf,
  cycleColor,
  generateComposition,
  PALETTES,
  rearrange,
  updateShape,
  type Composition,
  type Shape,
} from './composition';
import { picassoStore } from './picassoStore';

const setComposition = (fn: (c: Composition) => Composition) => picassoStore.set((s) => ({ composition: fn(s.composition) }));

const newSeed = () => Math.floor(Math.random() * 1_000_000);

/**
 * The Cubist Studio: an SVG version of the composition that visitors can edit.
 * Every change updates the shared store, and the painting in the 3D gallery
 * redraws itself from the same data.
 */
export default function PicassoStudio({ standalone }: OverlayProps) {
  const composition = useStore(picassoStore, (s) => s.composition);
  const selectedId = useStore(picassoStore, (s) => s.selectedId);
  const atEasel = useStore(galleryStore, (s) => s.station === STUDIO_STATION);
  const open = standalone || atEasel;
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null);

  const palette = PALETTES[composition.palette];
  const selected = composition.shapes.find((s) => s.id === selectedId) ?? null;
  const select = (id: string | null) => picassoStore.set({ selectedId: id });

  // Convert a pointer position on screen into canvas coordinates.
  const toCanvas = (e: { clientX: number; clientY: number }) => {
    const svg = svgRef.current;
    const ctm = svg?.getScreenCTM();
    if (!svg || !ctm) return { x: 0, y: 0 };
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    return { x: p.x, y: p.y };
  };

  const onShapeDown = (e: ReactPointerEvent, shape: Shape) => {
    e.stopPropagation();
    select(shape.id);
    const p = toCanvas(e);
    drag.current = { id: shape.id, dx: p.x - shape.x, dy: p.y - shape.y };
    svgRef.current?.setPointerCapture(e.pointerId);
  };

  const onMove = (e: ReactPointerEvent) => {
    if (!drag.current) return;
    const p = toCanvas(e);
    const { id, dx, dy } = drag.current;
    setComposition((c) => updateShape(c, id, { x: p.x - dx, y: p.y - dy }));
  };

  const endDrag = () => {
    drag.current = null;
  };

  // Keyboard editing for the selected shape. Runs in the capture phase so it
  // can claim Escape/arrow keys before the museum's global shortcuts.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const id = picassoStore.get().selectedId;
      const target = e.target as HTMLElement | null;
      if (!id || (target && target.tagName === 'INPUT')) return;
      const shape = picassoStore.get().composition.shapes.find((s) => s.id === id);
      if (!shape) return;
      const step = e.shiftKey ? 40 : 10;
      const moves: Record<string, Partial<Shape>> = {
        ArrowLeft: { x: shape.x - step },
        ArrowRight: { x: shape.x + step },
        ArrowUp: { y: shape.y - step },
        ArrowDown: { y: shape.y + step },
        q: { rotation: shape.rotation - 15 },
        e: { rotation: shape.rotation + 15 },
        '-': { scale: Math.max(0.3, shape.scale - 0.1) },
        '=': { scale: Math.min(2.5, shape.scale + 0.1) },
        '+': { scale: Math.min(2.5, shape.scale + 0.1) },
      };
      let handled = true;
      if (moves[e.key]) setComposition((c) => updateShape(c, id, moves[e.key]));
      else if (e.key === 'c') setComposition((c) => cycleColor(c, id));
      else if (e.key === 'f') setComposition((c) => bringToFront(c, id));
      else if (e.key === 'Escape') select(null);
      else handled = false;
      if (handled) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  const rotateBy = (deg: number) => selected && setComposition((c) => updateShape(c, selected.id, { rotation: selected.rotation + deg }));
  const scaleBy = (d: number) =>
    selected && setComposition((c) => updateShape(c, selected.id, { scale: Math.min(2.5, Math.max(0.3, selected.scale + d)) }));

  const generate = () => {
    const next = generateComposition(newSeed());
    picassoStore.set({ composition: next, original: next, selectedId: null });
  };
  const reset = () => picassoStore.set((s) => ({ composition: s.original, selectedId: null }));
  const shuffle = () => setComposition((c) => rearrange(c, newSeed()));
  const setPalette = (i: number) => setComposition((c) => ({ ...c, palette: i }));

  const onTool = (id: string) => {
    if (!selected) return;
    if (id === 'rotate-left') rotateBy(-15);
    else if (id === 'rotate-right') rotateBy(15);
    else if (id === 'smaller') scaleBy(-0.1);
    else if (id === 'larger') scaleBy(0.1);
    else if (id === 'colour') setComposition((c) => cycleColor(c, selected.id));
    else if (id === 'front') setComposition((c) => bringToFront(c, selected.id));
  };
  const icon = (Icon: typeof Layers) => <Icon size={16} strokeWidth={2} />;

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.section
            className={`studio ui ${standalone ? 'is-standalone' : ''}`}
            aria-label="The Cubist Studio"
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 40 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          >
            <Container
              header={
                <Header
                  variant="h2"
                  description="The Cubist Studio"
                  actions={
                    !standalone && (
                      <Button iconName="close" onClick={() => openStation(null)}>
                        Step away
                      </Button>
                    )
                  }
                >
                  Many viewpoints, one canvas
                </Header>
              }
              footer={
                <Box variant="small" color="text-body-secondary">
                  Drag shapes to move them · Arrow keys nudge · Q / E rotate · C recolours · F brings to front
                </Box>
              }
            >
            <SpaceBetween size="m">
            <Box variant="p" color="text-body-secondary">
              Picasso and Braque broke objects into planes seen from several viewpoints at once. Try it: this generator builds a new composition in that spirit, and you can rearrange it. It is your picture, not a reproduction of a Picasso.
            </Box>

            <div className="studio-canvas-wrap">
              <svg
                ref={svgRef}
                className="studio-canvas"
                viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
                onPointerMove={onMove}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                onPointerDown={() => select(null)}
                role="img"
                aria-label={`An original Cubist composition: a ${composition.motif} in the ${palette.name} palette. ${composition.shapes.length} shapes.`}
              >
                <defs>
                  {composition.shapes
                    .filter((s) => s.fill !== 'solid')
                    .map((s) => (
                      <pattern
                        key={s.id}
                        id={`pat-${s.id}`}
                        patternUnits="userSpaceOnUse"
                        width={18}
                        height={18}
                        patternTransform={s.fill === 'stripes' ? 'rotate(45)' : undefined}
                      >
                        <rect width={18} height={18} fill={colorOf(s, palette)} />
                        {s.fill === 'stripes' ? (
                          <rect width={7} height={18} fill={palette.ink} opacity={0.85} />
                        ) : (
                          <circle cx={9} cy={9} r={3.6} fill={palette.ink} opacity={0.85} />
                        )}
                      </pattern>
                    ))}
                </defs>
                <rect width={CANVAS_W} height={CANVAS_H} fill={palette.paper} />
                {composition.shapes.map((s) => {
                  const pts = s.points.map((p) => p.join(',')).join(' ');
                  const isSel = s.id === selectedId;
                  const fill = s.fill === 'solid' ? colorOf(s, palette) : `url(#pat-${s.id})`;
                  return (
                    <g
                      key={s.id}
                      transform={`translate(${s.x} ${s.y}) rotate(${s.rotation}) scale(${s.scale})`}
                      className="studio-shape"
                      onPointerDown={(e) => onShapeDown(e, s)}
                    >
                      {s.role === 'line' ? (
                        <>
                          {/* A wider invisible stroke makes thin lines easy to grab. */}
                          <polyline points={pts} fill="none" stroke="transparent" strokeWidth={36 / s.scale} />
                          <polyline points={pts} fill="none" stroke={colorOf(s, palette)} strokeWidth={s.strokeWidth / s.scale} strokeLinecap="round" opacity={s.opacity} />
                        </>
                      ) : (
                        <polygon
                          points={pts}
                          fill={fill}
                          fillOpacity={s.opacity}
                          stroke={s.strokeWidth > 0 ? palette.ink : 'none'}
                          strokeOpacity={Math.min(1, s.opacity + 0.2)}
                          strokeWidth={s.strokeWidth / s.scale}
                          strokeLinejoin="round"
                        />
                      )}
                      {isSel && (
                        <polygon
                          points={pts}
                          fill="none"
                          stroke="#c8a96a"
                          strokeWidth={4}
                          strokeDasharray="14 10"
                          vectorEffect="non-scaling-stroke"
                          className="studio-selection"
                        />
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Tools for the selected shape */}
            <FormField
              label="Selected shape"
              description={selected ? (selected.role === 'line' ? 'A line' : `A ${selected.role} plane`) : 'Click a shape on the canvas to select it.'}
            >
              <ButtonGroup
                variant="icon"
                ariaLabel="Shape tools"
                onItemClick={({ detail }) => onTool(detail.id)}
                items={[
                  { type: 'icon-button', id: 'rotate-left', text: 'Rotate left (Q)', iconSvg: icon(RotateCcw), disabled: !selected },
                  { type: 'icon-button', id: 'rotate-right', text: 'Rotate right (E)', iconSvg: icon(RotateCw), disabled: !selected },
                  { type: 'icon-button', id: 'smaller', text: 'Smaller (−)', iconName: 'zoom-out', disabled: !selected },
                  { type: 'icon-button', id: 'larger', text: 'Larger (+)', iconName: 'zoom-in', disabled: !selected },
                  { type: 'icon-button', id: 'colour', text: 'Change colour (C)', iconSvg: icon(Paintbrush), disabled: !selected },
                  { type: 'icon-button', id: 'front', text: 'Bring to front (F)', iconSvg: icon(Layers), disabled: !selected },
                ]}
              />
            </FormField>

            {selected && (
              <FormField label="Angle">
                <Slider
                  min={-180}
                  max={180}
                  step={1}
                  value={Math.round(((((selected.rotation + 180) % 360) + 360) % 360) - 180)}
                  valueFormatter={(v) => `${v}°`}
                  ariaLabel="Rotation angle"
                  onChange={({ detail }) => setComposition((c) => updateShape(c, selected.id, { rotation: detail.value }))}
                />
              </FormField>
            )}

            <FormField label="Palette" description={palette.name}>
              <div className="palette-row" role="radiogroup" aria-label="Colour palette">
                {PALETTES.map((p, i) => (
                  <button
                    key={p.name}
                    className={`palette-chip ${i === composition.palette ? 'is-active' : ''}`}
                    onClick={() => setPalette(i)}
                    role="radio"
                    aria-checked={i === composition.palette}
                    title={p.name}
                    aria-label={`${p.name} palette`}
                  >
                    {[p.ground[0], p.subject[1], p.accent[0], p.subject[0]].map((c, k) => (
                      <span key={k} style={{ background: c }} />
                    ))}
                  </button>
                ))}
              </div>
            </FormField>

            <SpaceBetween direction="horizontal" size="xs">
              <Button iconSvg={icon(Shuffle)} onClick={shuffle}>
                Rearrange
              </Button>
              <Button iconName="undo" onClick={reset}>
                Reset
              </Button>
            </SpaceBetween>
            <Button variant="primary" fullWidth iconName="refresh" onClick={generate}>
              Generate new artwork
            </Button>
            </SpaceBetween>
            </Container>
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
}
