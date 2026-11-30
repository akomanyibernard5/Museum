import { sound } from './soundscape';

/** Photo mode: save what the camera sees as a PNG (the canvas keeps its last frame for this). */
export function takePhoto() {
  const canvas = document.querySelector<HTMLCanvasElement>('.scene-canvas canvas');
  if (!canvas) return;
  sound.click();
  // A soft camera flash.
  const flash = document.createElement('div');
  flash.className = 'photo-flash';
  document.body.appendChild(flash);
  window.setTimeout(() => flash.remove(), 700);
  canvas.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement('a');
    const d = new Date();
    a.download = `house-of-makers-${d.toISOString().slice(0, 16).replace(/[:T]/g, '-')}.png`;
    a.href = URL.createObjectURL(blob);
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }, 'image/png');
}
