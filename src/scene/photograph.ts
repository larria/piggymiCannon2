import type {PortraitLight, daylight} from './studio';

type Lighting = ReturnType<typeof daylight>;
const base = import.meta.env.BASE_URL + 'valley/';

async function landscape(name: string) {
  const image = new Image();
  image.src = base + name + '.webp';
  try {
    await image.decode();
    return image;
  } catch {
    return null;
  }
}

// Draw the same sky behind the cut-out. The portrait itself is copied before
// any await, so a drag or a preset transition cannot change the saved moment.
async function sky(c: CanvasRenderingContext2D, light: Lighting) {
  const [horizon, stars] = await Promise.all([
    landscape('horizon'),
    light.moon > 0 ? landscape('stars') : null
  ]);
  const s = c.canvas.width;
  const x = parseFloat(light.x) / 100,
    y = parseFloat(light.y) / 100;
  c.scale(s, s);
  if (stars) {
    c.globalAlpha = light.moon;
    const w = stars.naturalWidth / Math.min(stars.naturalWidth, stars.naturalHeight);
    const h = stars.naturalHeight / Math.min(stars.naturalWidth, stars.naturalHeight);
    c.drawImage(stars, (1 - w) / 2, (1 - h) / 2, w, h);
  }
  c.globalAlpha = 0.85;
  const glow = c.createRadialGradient(x, y, 0, x, y, Math.hypot(Math.max(x, 1 - x), Math.max(y, 1 - y)));
  glow.addColorStop(0.034, '#fffdf183');
  glow.addColorStop(0.036, '#fff8df75');
  glow.addColorStop(0.041, '#fffce019');
  glow.addColorStop(0.18, '#fffce000');
  c.fillStyle = glow;
  c.fillRect(0, 0, 1, 1);
  if (horizon) c.drawImage(horizon, 0, 0.5, 1, 0.5);
  c.globalAlpha = 1;
  c.translate(x, y);
  c.scale(0.98, 0.94);
  const gradient = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  gradient.addColorStop(0, light.key);
  gradient.addColorStop(0.44, light.haze);
  gradient.addColorStop(1, light.sky);
  c.fillStyle = gradient;
  c.fillRect(-2, -2, 4, 4);
}

export async function photograph(
  image: HTMLImageElement,
  orbit: HTMLCanvasElement | undefined,
  light: PortraitLight | undefined,
  zoom: boolean,
  x: number,
  y: number
) {
  const out = document.createElement('canvas');
  try {
    const lighting = light?.capture(out);
    if (!lighting) {
      const side = orbit?.width || image.naturalWidth;
      if (!side || (!orbit && side !== 1440)) throw new Error('Portrait not ready');
      out.width = out.height = side;
      const ctx = out.getContext('2d')!;
      ctx.imageSmoothingQuality = 'high';
      if (zoom) ctx.drawImage(image, (x - 0.5) * side, (y - 0.5) * side, side * 2, side * 2);
      else ctx.drawImage(orbit ?? image, 0, 0, side, side);
    }
    const ctx = out.getContext('2d')!;
    ctx.globalCompositeOperation = 'destination-over';
    if (lighting) await sky(ctx, lighting);
    else {
      const gradient = ctx.createRadialGradient(
        0.5 * out.width,
        out.height,
        0,
        0.5 * out.width,
        out.height,
        1.16 * out.height
      );
      gradient.addColorStop(0.25, '#fffcee');
      gradient.addColorStop(0.65, '#bae7ff');
      gradient.addColorStop(1, '#5baff2');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, out.width, out.height);
    }
    const blob = await new Promise<Blob | null>(resolve => out.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('Could not encode portrait');
    return blob;
  } finally {
    out.width = out.height = 0;
  }
}

export function downloadPhoto(blob: Blob, name: string) {
  const link = document.createElement('a');
  const path = URL.createObjectURL(blob);
  link.href = path;
  link.download = name + '.png';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(path), 30000);
}
