import { useTexture } from '@react-three/drei';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { ARTIST_BY_ID } from '../data/artists';
import type { CollectionItem } from '../data/collection';
import { useCanvasTexture } from '../hooks/useCanvasTexture';
import { galleryStore, openArtwork } from '../state/gallery';
import { useStore } from '../utils/store';

const SERIF = '"Cormorant Garamond", Georgia, serif';
const SANS = '"Open Sans", "Helvetica Neue", Arial, sans-serif';

const LABEL_Y = 1.55;

/** A 1×1 placeholder so useTexture always gets a list. */
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

/** Size of a work on the wall, in metres. */
function sizeOf(item: CollectionItem): [number, number] {
  const k = item.scale ?? 1;
  if (item.kind === 'text') return [1.9 * k, 2.5 * k];
  const aspect = item.aspect ?? 0.75;
  return aspect < 1 ? [2.3 * aspect * k, 2.3 * k] : [2.6 * k, (2.6 / aspect) * k];
}

/** Text panels: printed wall texts in the museum's serif. */
function drawWallText(ctx: CanvasRenderingContext2D, w: number, h: number, item: CollectionItem) {
  ctx.fillStyle = '#f1ead9';
  ctx.fillRect(0, 0, w, h);
  const pad = w * 0.1;
  ctx.fillStyle = '#8a6d3b';
  ctx.font = `600 ${w * 0.03}px ${SANS}`;
  ctx.textBaseline = 'top';
  ctx.fillText(`${ARTIST_BY_ID[item.artist].name.toUpperCase()} · ${item.date}`, pad, pad);
  ctx.fillStyle = '#1d1a17';
  ctx.font = `600 ${w * 0.078}px ${SERIF}`;
  let y = pad + w * 0.06;
  y = wrap(ctx, item.title, pad, y, w - pad * 2, w * 0.09);
  ctx.fillStyle = '#8a6d3b';
  ctx.fillRect(pad, y + w * 0.02, w * 0.12, 3);
  y += w * 0.07;
  const poem = item.text && item.text.length > 6;
  ctx.fillStyle = '#2b2520';
  ctx.font = `${poem ? 'italic 400' : '400'} ${w * (poem ? 0.044 : 0.046)}px ${SERIF}`;
  for (const para of item.text ?? []) {
    y = wrap(ctx, para, pad, y, w - pad * 2, w * (poem ? 0.056 : 0.062));
    if (!poem) y += w * 0.03;
  }
}

function wrap(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lineH: number) {
  let line = '';
  for (const word of text.split(' ')) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y);
      line = word;
      y += lineH;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, y);
  return y + lineH;
}

/** The small museum label beside each work. */
function drawLabel(ctx: CanvasRenderingContext2D, w: number, h: number, item: CollectionItem) {
  ctx.fillStyle = '#f4efe6';
  ctx.fillRect(0, 0, w, h);
  const pad = w * 0.07;
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#1d1a17';
  ctx.font = `700 ${w * 0.058}px ${SANS}`;
  let y = wrap(ctx, item.title, pad, pad, w - pad * 2, w * 0.072);
  ctx.font = `400 ${w * 0.048}px ${SANS}`;
  ctx.fillStyle = '#4b443c';
  y = wrap(ctx, `${item.date} · ${item.medium}`, pad, y + 2, w - pad * 2, w * 0.062);
  ctx.font = `italic 400 ${w * 0.06}px ${SERIF}`;
  ctx.fillStyle = '#2b2520';
  wrap(ctx, item.caption, pad, y + w * 0.02, w - pad * 2, w * 0.068);
  ctx.font = `600 ${w * 0.04}px ${SANS}`;
  ctx.fillStyle = '#8a6d3b';
  ctx.fillText('PRESS E OR CLICK TO VIEW', pad, h - pad - w * 0.04);
}

const FRAME_WOOD = new THREE.MeshStandardMaterial({ color: '#2a1d14', roughness: 0.45, metalness: 0.05 });
const FRAME_GILT = new THREE.MeshStandardMaterial({ color: '#b8955a', roughness: 0.32, metalness: 0.9 });
const MAT_BOARD = new THREE.MeshStandardMaterial({ color: '#efe9dc', roughness: 0.95 });

function Frame({ w, h, gilt }: { w: number; h: number; gilt: boolean }) {
  const t = 0.09;
  const d = 0.07;
  const mat = gilt ? FRAME_GILT : FRAME_WOOD;
  return (
    <group position={[0, 0, d / 2]}>
      {[1, -1].map((s) => (
        <mesh key={`h${s}`} position={[0, s * (h / 2 + t / 2), 0]} material={mat} castShadow>
          <boxGeometry args={[w + t * 2, t, d]} />
        </mesh>
      ))}
      {[1, -1].map((s) => (
        <mesh key={`v${s}`} position={[s * (w / 2 + t / 2), 0, 0]} material={mat} castShadow>
          <boxGeometry args={[t, h, d]} />
        </mesh>
      ))}
    </group>
  );
}

function Work({ item, near, textures, x, y, labelSide }: { item: CollectionItem; near: boolean; textures: Record<string, THREE.Texture>; x: number; y: number; labelSide: 1 | -1 }) {
  const [w, h] = sizeOf(item);
  const isText = item.kind === 'text';
  const margin = isText ? 0 : 0.16; // passe-partout around photographs and paper
  const panel = useCanvasTexture(760, 1000, (ctx, cw, ch) => drawWallText(ctx, cw, ch, item), [item.id]);
  const label = useCanvasTexture(512, 300, (ctx, cw, ch) => drawLabel(ctx, cw, ch, item), [item.id]);
  const [hover, setHover] = useState(false);
  const glow = useRef<THREE.MeshBasicMaterial>(null);
  const map = isText ? panel : textures[item.image!];

  useEffect(() => {
    if (!hover) return;
    document.body.style.cursor = 'pointer';
    return () => {
      document.body.style.cursor = '';
    };
  }, [hover]);

  useFrame((_, dt) => {
    if (glow.current) glow.current.opacity = THREE.MathUtils.damp(glow.current.opacity, near || hover ? 0.55 : 0, 5, dt);
  });

  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 6) return;
    openArtwork(item.id);
  };

  const fw = w + margin * 2;
  const fh = h + margin * 2;

  return (
    <group position={[x, y, 0.02]}>
      {/* A soft gold halo on the wall when you stand in front of the work. */}
      <mesh position={[0, 0, 0.005]}>
        <planeGeometry args={[fw + 0.6, fh + 0.6]} />
        <meshBasicMaterial ref={glow} color="#e8c98a" transparent opacity={0} depthWrite={false} toneMapped={false} />
      </mesh>
      {margin > 0 && (
        <mesh position={[0, 0, 0.03]} material={MAT_BOARD} receiveShadow>
          <planeGeometry args={[fw, fh]} />
        </mesh>
      )}
      <mesh
        position={[0, 0, 0.035]}
        onClick={click}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHover(true);
        }}
        onPointerOut={() => setHover(false)}
      >
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial map={map} emissiveMap={map} emissive="#ffffff" emissiveIntensity={0.16} roughness={0.7} />
      </mesh>
      <Frame w={fw} h={fh} gilt={item.artist !== 'picasso'} />
      {/* Wall label, at eye level (1.55 m) on the side away from the doorway. */}
      <mesh position={[labelSide * (fw / 2 + 0.55), LABEL_Y - y, 0.03]} onClick={click}>
        <planeGeometry args={[0.62, 0.36]} />
        <meshStandardMaterial map={label} roughness={0.9} />
      </mesh>
    </group>
  );
}

function useArtTextures(items: CollectionItem[]) {
  const srcs = useMemo(() => items.filter((c) => c.image).map((c) => c.image!), [items]);
  const loaded = useTexture(srcs.length ? srcs : [BLANK]);
  return useMemo(() => {
    const out: Record<string, THREE.Texture> = {};
    srcs.forEach((src, i) => {
      const t = loaded[i];
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      out[src] = t;
    });
    return out;
  }, [loaded, srcs]);
}

/** A work hung on any wall: `position` is the centre of the work, `rotationY` turns it to face the room. */
export function HungWork({ item, position, rotationY, labelSide = 1 }: { item: CollectionItem; position: [number, number, number]; rotationY: number; labelSide?: 1 | -1 }) {
  const near = useStore(galleryStore, (s) => s.near?.id === item.id);
  const items = useMemo(() => [item], [item]);
  const textures = useArtTextures(items);
  return (
    <group position={[position[0], 0, position[2]]} rotation={[0, rotationY, 0]}>
      <Work item={item} near={near} textures={textures} x={0} y={position[1]} labelSide={labelSide} />
    </group>
  );
}
