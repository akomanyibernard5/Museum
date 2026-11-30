import { useEffect, useRef } from 'react';
import { ARTISTS, ARTIST_BY_ID, FIELDS, type Field } from '../data/artists';
import { walkTo } from '../state/avatar';
import { visitorPose } from '../state/pose';
import { BENCHES, doorToWorld, HALL_HALF, PLINTH_RADIUS } from '../utils/lobbyLayout';

const SIZE = 184;
const PAD = 12;
const FIELD_COLOUR: Record<Field, string> = { art: '#c8a96a', music: '#7fa6e8', words: '#d98c7a' };

const toMap = (v: number) => PAD + ((v + HALL_HALF) / (HALL_HALF * 2)) * (SIZE - PAD * 2);
const fromMap = (m: number) => ((m - PAD) / (SIZE - PAD * 2)) * HALL_HALF * 2 - HALL_HALF;

/**
 * A live plan of the Grand Hall: the fifteen doorways (coloured by wing),
 * the benches, and you. It works like a touch pad: just move the mouse over
 * it and the visitor walks towards that spot (over a doorway, to stand in
 * front of that gallery). Move off the map and the visitor stops.
 */
export default function Minimap() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const label = useRef<HTMLDivElement>(null);
  const doors = useRef(
    ARTISTS.map((a) => {
      const p = doorToWorld(a.door, [0, 0, 0.6]);
      return { id: a.id, x: p.x, z: p.z, colour: FIELD_COLOUR[a.field] };
    }),
  );

  useEffect(() => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = SIZE * dpr;
    c.height = SIZE * dpr;
    ctx.scale(dpr, dpr);
    let raf = 0;
    const draw = () => {
      ctx.clearRect(0, 0, SIZE, SIZE);
      // Hall outline and the entrance
      ctx.strokeStyle = 'rgba(244,239,230,0.45)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(PAD, PAD, SIZE - PAD * 2, SIZE - PAD * 2);
      ctx.fillStyle = 'rgba(255,240,210,0.8)';
      ctx.fillRect(SIZE / 2 - 8, SIZE - PAD - 1.5, 16, 3);
      // Round bench and benches
      ctx.fillStyle = 'rgba(244,239,230,0.25)';
      ctx.beginPath();
      ctx.arc(toMap(0), toMap(0), (PLINTH_RADIUS / (HALL_HALF * 2)) * (SIZE - PAD * 2), 0, Math.PI * 2);
      ctx.fill();
      for (const b of BENCHES) {
        ctx.save();
        ctx.translate(toMap(b.x), toMap(b.z));
        ctx.rotate(-b.rotationY);
        ctx.fillRect(-4, -1.5, 8, 3);
        ctx.restore();
      }
      // Doorways
      for (const d of doors.current) {
        ctx.fillStyle = d.colour;
        ctx.beginPath();
        ctx.arc(toMap(d.x), toMap(d.z), 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
      // You
      const { x, z, heading } = visitorPose;
      if (Math.abs(x) <= HALL_HALF + 4 && Math.abs(z) <= HALL_HALF + 4) {
        ctx.save();
        ctx.translate(toMap(x), toMap(z));
        ctx.rotate(-heading + Math.PI);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(0, -6);
        ctx.lineTo(4.5, 5);
        ctx.lineTo(0, 2.5);
        ctx.lineTo(-4.5, 5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  const pointAt = (e: React.MouseEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return { x: fromMap(e.clientX - r.left), z: fromMap(e.clientY - r.top), mx: e.clientX - r.left, my: e.clientY - r.top };
  };

  // Steer by hovering: send a new walking order when the pointer has moved enough, at most every 120 ms.
  const last = useRef({ t: 0, x: Infinity, z: Infinity, door: '' });

  const steer = (e: React.MouseEvent, force = false) => {
    const { x, z, mx, my } = pointAt(e);
    const hit = doors.current.find((d) => Math.hypot(toMap(d.x) - mx, toMap(d.z) - my) < 8);
    if (label.current) {
      label.current.textContent = hit ? `Gallery ${ARTIST_BY_ID[hit.id].gallery} · ${ARTIST_BY_ID[hit.id].name}` : 'Move over the map to walk';
    }
    const now = performance.now();
    const l = last.current;
    if (hit) {
      if (force || hit.id !== l.door) {
        walkTo(hit.id);
        last.current = { t: now, x: Infinity, z: Infinity, door: hit.id };
      }
      return;
    }
    const tx = Math.max(-HALL_HALF + 1, Math.min(HALL_HALF - 1, x));
    const tz = Math.max(-HALL_HALF + 1, Math.min(HALL_HALF - 1, z));
    if (force || (now - l.t > 120 && Math.hypot(tx - l.x, tz - l.z) > 0.6)) {
      walkTo([tx, tz]);
      last.current = { t: now, x: tx, z: tz, door: '' };
    }
  };

  /** Leaving the map stops the visitor where they are. */
  const onLeave = () => {
    walkTo([visitorPose.x, visitorPose.z]);
    last.current = { t: 0, x: Infinity, z: Infinity, door: '' };
    if (label.current) label.current.textContent = 'Move over the map to walk';
  };

  return (
    <div className="minimap ui" aria-label="Map of the Grand Hall">
      <canvas ref={canvas} style={{ width: SIZE, height: SIZE }} onMouseMove={(e) => steer(e)} onClick={(e) => steer(e, true)} onMouseLeave={onLeave} />
      <div ref={label} className="minimap-label">
        Move over the map to walk
      </div>
      <div className="minimap-key">
        {(Object.keys(FIELDS) as Field[]).map((f) => (
          <span key={f}>
            <i style={{ background: FIELD_COLOUR[f] }} /> {FIELDS[f]}
          </span>
        ))}
      </div>
    </div>
  );
}
