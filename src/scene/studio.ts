import type {Level} from './quality';
import type {CrewId} from '../crew';
import {
  FRONT,
  TURN_TILE,
  MATERIAL_TILE,
  TurnSequence,
  frameRect,
  type TurnState,
  type FrameImage
} from './orbit';
import {canvasPainter, Finish, SpriteStage, type Painter, type Preference} from './sprites';

const ART = 1280;
const MAP = 768;
const clamp = (n: number) => Math.max(-1, Math.min(1, n));
const smooth = (v: number) => {
  const t = Math.min(1, Math.max(0, v));
  return t * t * (3 - 2 * t);
};
const presets = {
  day: [-0.55, 0.85],
  dusk: [0.83, 0],
  moon: [-0.73, -0.88]
} as const;
export type Preset = keyof typeof presets;
export type LightPoint = {x: number; y: number};

export function daylight(x: number, y: number) {
  const day = smooth((y - 0.04) / 0.79);
  const moon = 1 - smooth((y + 0.84) / 0.7);
  const dusk = 1 - moon - day;
  const tint = (a: number[], b: number[], c: number[]) =>
    'rgb(' + a.map((v, i) => Math.round(v * day + b[i] * dusk + c[i] * moon)).join(',') + ')';
  return {
    preset: day > 0.5 ? 'day' : moon > 0.5 ? 'moon' : 'dusk',
    x: 50 + 46 * clamp(x) + '%',
    y: 62 - 48 * Math.abs(clamp(y)) + '%',
    sky: tint([82, 174, 237], [152, 77, 118], [19, 27, 74]),
    haze: tint([185, 232, 255], [252, 135, 77], [59, 88, 151]),
    key: tint([255, 255, 239], [255, 239, 165], [186, 221, 254]),
    shadow: tint([164, 190, 224], [150, 83, 123], [71, 89, 163]),
    mid: tint([245, 246, 251], [251, 168, 127], [135, 173, 237]),
    day,
    moon,
    dusk
  };
}

// Keep the image sharp and the controls useful without shaders. A soft
// two-colour wash follows the light. Canvas never reads back a GPU texture.
function studioCanvas(canvas: HTMLCanvasElement): Painter {
  const painter = canvasPainter(canvas);
  const ctx = canvas.getContext('2d')!;
  return {
    ...painter,
    paint(batch) {
      painter.paint(batch);
      const size = canvas.width;
      const x = batch.data[14],
        y = batch.data[15];
      const {key, shadow, mid, dusk, moon} = daylight(x, y);
      ctx.save();
      ctx.resetTransform();
      ctx.globalCompositeOperation = 'multiply';
      const sun = ctx.createRadialGradient(
        (0.5 + 0.55 * x) * size,
        (0.58 - 0.43 * Math.abs(y)) * size,
        0,
        (0.5 + 0.55 * x) * size,
        (0.58 - 0.43 * Math.abs(y)) * size,
        1.08 * size
      );
      sun.addColorStop(0, key);
      sun.addColorStop(0.37, mid);
      sun.addColorStop(0.96, shadow);
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, size, size);
      const hotspot = ctx.createRadialGradient(
        (0.5 + 0.55 * x) * size,
        (0.58 - 0.43 * Math.abs(y)) * size,
        0,
        (0.5 + 0.55 * x) * size,
        (0.58 - 0.43 * Math.abs(y)) * size,
        0.45 * size
      );
      hotspot.addColorStop(0, key);
      hotspot.addColorStop(1, 'transparent');
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = 0.33 + 0.18 * dusk - 0.14 * moon;
      ctx.fillStyle = hotspot;
      ctx.fillRect(0, 0, size, size);
      // Restore the original cut-out after the opaque multiply gradient.
      ctx.globalCompositeOperation = 'destination-in';
      ctx.globalAlpha = 1;
      const [u, v, w, h] = batch.atlas.studio;
      ctx.drawImage(batch.image, u, v, w, h, 0, 0, size, size);
      ctx.restore();
    }
  };
}

/** Reuse the decoded portrait. Only this optional mode requests a small
 * material map. The staging canvas is bounded even on very large displays. */
export class PortraitLight {
  private stage?: SpriteStage;
  private bitmap?: HTMLCanvasElement;
  private disposed = false;
  private observer: ResizeObserver;
  private frame = 0;
  private sequence?: TurnSequence;
  private desired = FRONT;
  private shown = FRONT;
  private state: TurnState = 'ready';
  private release = 0;
  private tween = 0;
  private epoch = 0;
  private side = 0;
  private surface?: HTMLImageElement;
  constructor(
    private host: HTMLElement,
    private portrait: HTMLImageElement,
    private pilot: CrewId,
    private driver: Preference,
    private point: LightPoint,
    private still: () => boolean,
    private update: (state: 'loading' | 'ready' | 'missing', preset: string) => void,
    private level: () => Level
  ) {
    // Observe the frame, as the light surface itself stays hidden until painted.
    const frame = host.parentElement!;
    this.side = frame.clientHeight;
    this.observer = new ResizeObserver(([entry]) => {
      this.side = entry.contentRect.height;
      this.queue();
    });
    this.observer.observe(frame);
    void this.load();
  }
  private async load() {
    const token = ++this.epoch;
    const alive = () => !this.disposed && token === this.epoch;
    const initial = daylight(this.point.x, this.point.y);
    this.update('loading', initial.preset);
    try {
      const pic = this.portrait;
      const accelerated = this.driver !== 'canvas';
      const map = accelerated ? new Image() : undefined;
      if (map) {
        this.surface = map;
        map.decoding = 'async';
        map.src = import.meta.env.BASE_URL + 'valley/' + this.pilot + '-surface.webp';
      }
      await Promise.all([pic.decode(), map?.decode()]);
      if (!alive()) return;
      if (
        pic.naturalWidth !== 1440 ||
        pic.naturalHeight !== 1440 ||
        (map && (map.naturalWidth !== MAP || map.naturalHeight !== MAP))
      )
        throw Error('Invalid light assets');
      const source = document.createElement('canvas');
      this.bitmap = source;
      source.width = ART + (map ? MAP : 0);
      source.height = ART;
      const atlas = this.compose(pic, 0, 0, pic.naturalWidth, ART, map);
      const display = document.createElement('canvas');
      this.host.replaceChildren(display);
      const stage = new SpriteStage(display, source, atlas, () => {}, studioCanvas);
      this.stage = stage;
      this.host.dataset.frame = String(FRONT);
      this.draw();
      this.host.dataset.ready = 'true';
      if (accelerated) void stage.select(this.driver);
      if (this.desired !== FRONT) this.turn(this.desired);
    } catch {
      if (alive()) this.update('missing', initial.preset);
    }
  }
  /** Only upload the two tiles in use. The colour is always at the
   * origin, the matching material immediately to its right. */
  private compose(pic: FrameImage, x: number, y: number, side: number, size: number, map?: FrameImage) {
    const c = this.bitmap!.getContext('2d')!;
    c.imageSmoothingQuality = 'high';
    c.clearRect(0, 0, size, size);
    c.drawImage(pic, x, y, side, side, 0, 0, size, size);
    const atlas: Record<string, number[]> = {studio: [0, 0, size, size]};
    if (map) {
      const cell = side === TURN_TILE ? MATERIAL_TILE : MAP;
      c.drawImage(map, (x / side) * cell, (y / side) * cell, cell, cell, size, 0, cell, cell);
      atlas.studioLight = [size, 0, cell, cell];
    }
    return atlas;
  }
  private select(index: number, pic: FrameImage, map?: FrameImage) {
    const stage = this.stage;
    if (!stage || this.disposed || index !== this.desired) return false;
    if (index !== this.shown) {
      const {x, y} = frameRect(index);
      const front = index === FRONT;
      const size = front ? ART : TURN_TILE;
      const atlas = this.compose(
        pic,
        front ? 0 : x,
        front ? 0 : y,
        front ? this.portrait.naturalWidth : TURN_TILE,
        size,
        map
      );
      Object.assign(stage.batch.atlas, atlas);
      stage.upload(size + (atlas.studioLight?.[2] || 0), size);
      this.shown = index;
      this.host.dataset.frame = String(index);
      cancelAnimationFrame(this.frame);
      this.draw();
    }
    return true;
  }
  turn(index: number) {
    this.desired = index;
    if (!this.stage || this.disposed) return;
    clearTimeout(this.release);
    const status = (state: TurnState) => {
      this.state = state;
      this.update(state, daylight(this.point.x, this.point.y).preset);
    };
    if (index === FRONT) {
      this.sequence?.pause();
      this.select(FRONT, this.portrait, this.surface);
      status('ready');
      // Passing through the centre should not start another decode.
      this.release = window.setTimeout(() => {
        this.sequence?.dispose();
        this.sequence = undefined;
      }, 600);
      return;
    }
    this.sequence ??= new TurnSequence(this.pilot, !!this.surface, status,
      (i, assets) => this.select(i, assets.image, assets.material), this.level);
    this.sequence.seek(index);
  }
  retry() {
    if (this.stage) {
      this.sequence?.retry();
      return;
    }
    if (this.portrait.naturalWidth !== 1440) {
      this.portrait.src = import.meta.env.BASE_URL + 'valley/' + this.pilot + '-portrait.webp';
    }
    void this.load();
  }
  private draw() {
    this.frame = 0;
    if (!this.stage || this.disposed) return;
    const {x, y} = this.point;
    const colour = daylight(x, y);
    const el = this.host;
    el.style.setProperty('--light-x', colour.x);
    el.style.setProperty('--light-y', colour.y);
    el.style.setProperty('--moon', String(colour.moon));
    el.style.background = `radial-gradient(ellipse 98% 94% at ${colour.x} ${colour.y},${colour.key},${colour.haze} 44%,${colour.sky})`;
    this.preview(this.stage);
    this.update(this.state, colour.preset);
  }
  private preview(stage: SpriteStage) {
    const max = this.level() === 'high' ? 2 : this.level() === 'medium' ? 1.45 : 1;
    this.paint(stage, Math.max(1, this.side), Math.min(max, devicePixelRatio));
  }
  private paint(stage: SpriteStage, size: number, ratio: number) {
    const b = stage.batch;
    b.begin(size, size);
    b.sprite('studio', 0, 0, size, size, 1, 0, 0.5, 0.5, Finish.Studio, this.point.x, this.point.y);
    stage.present(ratio, ART * ART);
  }
  /** A canvas backed by a swap chain can be empty between presentations.
   * Render at the source resolution, copy in this task, then restore the
   * preview. Ordinary drags do not read back any pixels. */
  capture(output: HTMLCanvasElement) {
    if (!this.stage || this.disposed || this.shown !== this.desired) throw new Error('View not ready');
    const size = this.shown === FRONT ? ART : TURN_TILE;
    output.width = output.height = size;
    const context = output.getContext('2d')!;
    try {
      this.paint(this.stage, size, 1);
      context.drawImage(this.host.querySelector('canvas')!, 0, 0);
    } finally {
      this.preview(this.stage);
    }
    return daylight(this.point.x, this.point.y);
  }
  private queue() {
    if (!this.frame && this.stage) this.frame = requestAnimationFrame(() => this.draw());
  }
  private stop() {
    cancelAnimationFrame(this.tween);
    this.tween = 0;
  }
  move(x: number, y: number) {
    this.stop();
    this.point.x = clamp(x);
    this.point.y = clamp(y);
    this.queue();
  }
  preset(name: Preset) {
    const [x, y] = presets[name];
    if (this.still()) return this.move(x, y);
    this.stop();
    const start = performance.now(),
      ox = this.point.x,
      oy = this.point.y;
    const animate = (time: number) => {
      const p = this.still() ? 1 : smooth((time - start) / (this.level() === 'medium' ? 240 : 480));
      this.point.x = ox + (x - ox) * p;
      this.point.y = oy + (y - oy) * p;
      this.queue();
      this.tween = p < 1 ? requestAnimationFrame(animate) : 0;
    };
    this.tween = requestAnimationFrame(animate);
  }
  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    this.stop();
    clearTimeout(this.release);
    this.sequence?.dispose();
    this.observer.disconnect();
    this.stage?.dispose();
    if (this.bitmap) this.bitmap.width = this.bitmap.height = 1;
    this.surface?.removeAttribute('src');
    this.host.replaceChildren();
    this.host.style.removeProperty('background');
    delete this.host.dataset.ready;
    delete this.host.dataset.frame;
  }
}
