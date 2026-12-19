/** A single image atlas, in painter's order. Positions use CSS pixels. */
export type Atlas = Record<string, readonly number[]>;
export type AtlasImage = HTMLImageElement | HTMLCanvasElement;
export function imageSize(image: AtlasImage) {
  return 'naturalWidth' in image
    ? ([image.naturalWidth, image.naturalHeight] as const)
    : ([image.width, image.height] as const);
}
export type Driver = 'webgpu' | 'webgl2' | 'canvas';
export type Preference = Driver | 'auto';
export const FLOATS = 16;
export const MAX_SPRITES = 256;
export const enum Finish {
  Plain,
  Sunlight,
  Grass,
  Shine,
  Silk,
  Studio,
  Portrait
}
// Portrait slots occupy the last range of effect IDs. The normal region is
// constant for each sprite, so even a blinking face keeps a 64-byte record.
export const portraitLayers: readonly string[] = [
  'mimiHead',
  'mimiBlink',
  'dadHead',
  'dadBlink',
  'foxHead',
  'foxBlink',
  'fishHead',
  'fishBlink'
];
function writeRegion(data: Float32Array, i: number, [w, h]: readonly number[], region: readonly number[]) {
  const [u, v, s, t] = region;
  data[i] = (u + 0.5) / w;
  data[i + 1] = (v + 0.5) / h;
  data[i + 2] = (s - 1) / w;
  data[i + 3] = (t - 1) / h;
}
export function normalRegions({atlas, size}: Pick<Batch, 'atlas' | 'size'>) {
  const data = new Float32Array(4 * portraitLayers.length);
  // The album and home never share a texture. The album needs just slot 0.
  const layers = atlas.studioLight ? ['studio'] : portraitLayers;
  layers.forEach((key, i) => {
    const region = atlas[key + 'Light'];
    if (region) writeRegion(data, i * 4, size, region);
  });
  return data;
}
export interface Painter {
  driver: Driver;
  canvas: HTMLCanvasElement;
  paint(batch: Batch): void;
  upload?(image: AtlasImage, width: number, height: number, facets: Float32Array<ArrayBuffer>): void;
  dispose(): void;
}

export class Batch {
  readonly data = new Float32Array(FLOATS * MAX_SPRITES);
  count = 0;
  width = 0;
  height = 0;
  readonly size: readonly [number, number];
  constructor(
    readonly atlas: Atlas,
    readonly image: AtlasImage
  ) {
    this.size = imageSize(image);
  }
  begin(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.count = 0;
  }
  // Pivot is a fraction of the sprite, in the same coordinate system as CSS transform-origin.
  sprite(
    key: string,
    x: number,
    y: number,
    w: number,
    h: number,
    alpha = 1,
    angle = 0,
    ox = 0.5,
    oy = 0.5,
    finish = Finish.Plain,
    phase = 0,
    strength = 1
  ) {
    if (alpha <= 0 || w <= 0 || h <= 0 || this.count >= MAX_SPRITES) return;
    const d = this.data,
      i = this.count++ * FLOATS;
    d[i] = x;
    d[i + 1] = y;
    d[i + 2] = w;
    d[i + 3] = h;
    writeRegion(d, i + 4, this.size, this.atlas[key]);
    d[i + 8] = Math.cos(angle);
    d[i + 9] = Math.sin(angle);
    d[i + 10] = ox;
    d[i + 11] = oy;
    d[i + 12] = Math.min(1, alpha);
    if (finish === Finish.Portrait) {
      const slot = portraitLayers.indexOf(key);
      d[i + 13] = slot >= 0 && this.atlas[key + 'Light'] ? Finish.Portrait + slot : Finish.Plain;
    } else d[i + 13] = finish;
    d[i + 14] = phase;
    d[i + 15] = strength;
  }
}

export function canvasPainter(canvas: HTMLCanvasElement): Painter {
  const c = canvas.getContext('2d')!;
  return {
    driver: 'canvas',
    canvas,
    dispose() {
      canvas.width = canvas.height = 1;
    },
    paint({width, height, image, size: [iw, ih], data: d, count}) {
      const sx = canvas.width / width,
        sy = canvas.height / height;
      c.resetTransform();
      c.clearRect(0, 0, canvas.width, canvas.height);
      for (let i = 0; i < count * FLOATS; i += FLOATS) {
        const w = d[i + 2],
          h = d[i + 3],
          ox = w * d[i + 10],
          oy = h * d[i + 11];
        c.setTransform(
          sx * d[i + 8],
          sy * d[i + 9],
          -sx * d[i + 9],
          sy * d[i + 8],
          sx * (d[i] + ox),
          sy * (d[i + 1] + oy)
        );
        c.globalAlpha = d[i + 12];
        c.drawImage(
          image,
          d[i + 4] * iw - 0.5,
          d[i + 5] * ih - 0.5,
          d[i + 6] * iw + 1,
          d[i + 7] * ih + 1,
          -ox,
          -oy,
          w,
          h
        );
      }
    }
  };
}

export function backendOrder(preference: Preference, secureGPU: boolean): Driver[] {
  if (preference === 'canvas') return ['canvas'];
  return secureGPU && preference !== 'webgl2' ? ['webgpu', 'webgl2', 'canvas'] : ['webgl2', 'canvas'];
}

export function fitPixels(w: number, h: number, dpr: number, budget: number) {
  const ratio = Math.min(dpr, 2, Math.sqrt(budget / Math.max(w * h, 1)), 4096 / Math.max(1, w, h));
  return [Math.max(1, Math.floor(w * ratio)), Math.max(1, Math.floor(h * ratio))];
}

/**
 * The first frame never waits for a GPU. Driver initialization is isolated on
 * a new canvas since a canvas whose context failed cannot change context type.
 */
export class SpriteStage {
  private painter: Painter;
  private epoch = 0;
  private revision = 0;
  private disposed = false;
  private ratio = 1;
  private budget = 1_900_000;
  readonly batch: Batch;
  constructor(
    canvas: HTMLCanvasElement,
    image: AtlasImage,
    atlas: Atlas,
    private notify: (driver: Driver) => void,
    private makeCanvas = canvasPainter
  ) {
    this.painter = makeCanvas(canvas);
    this.batch = new Batch(atlas, image);
    canvas.dataset.driver = 'canvas';
  }
  get driver() {
    return this.painter.driver;
  }
  private surface() {
    const canvas = this.painter.canvas.cloneNode(false) as HTMLCanvasElement;
    delete canvas.dataset.driver;
    return canvas;
  }
  private draw(painter: Painter) {
    const {width, height} = this.batch;
    if (!width || !height) return;
    const [w, h] = fitPixels(width, height, this.ratio, this.budget);
    const c = painter.canvas;
    if (c.width !== w) c.width = w;
    if (c.height !== h) c.height = h;
    painter.paint(this.batch);
  }
  private use(next: Painter) {
    this.draw(next);
    const old = this.painter;
    next.canvas.dataset.driver = next.driver;
    old.canvas.replaceWith(next.canvas);
    this.painter = next;
    old.dispose();
    this.notify(next.driver);
  }
  private fallback(driver: Driver) {
    if (this.disposed || this.driver !== driver || driver === 'canvas') return;
    this.use(this.makeCanvas(this.surface()));
    if (driver === 'webgpu') void this.select('webgl2');
  }
  async select(preference: Preference) {
    const epoch = ++this.epoch;
    const fresh = () => this.epoch === epoch && !this.disposed;
    const drivers = backendOrder(preference, !!(window.isSecureContext && navigator.gpu));
    for (const driver of drivers) {
      if (!fresh() || this.driver === driver) return;
      const canvas = this.surface();
      let next: Painter | undefined;
      try {
        if (driver === 'canvas') next = this.makeCanvas(canvas);
        else {
          const gpu = await import('./acceleration');
          if (!fresh()) return;
          const lost = () => {
            if (this.painter === next) this.fallback(driver);
          };
          const revision = this.revision;
          const normals = normalRegions(this.batch);
          next =
            driver === 'webgpu'
              ? await gpu.webGPU(canvas, this.batch.image, normals, lost)
              : gpu.webGL(canvas, this.batch.image, normals, lost);
          // A user may scrub to another view while a pipeline compiles.
          if (fresh() && revision !== this.revision)
            next.upload?.(this.batch.image, ...this.batch.size, normalRegions(this.batch));
        }
        if (!fresh()) {
          next.dispose();
          return;
        }
        this.use(next);
        return;
      } catch {
        // Adapter rejection, policy blocks and unsupported shaders are local to this driver.
        next?.dispose();
      }
    }
  }
  // Only a change of angle updates texture pixels. Dragging the light
  // over a fixed view continues to use the resident texture.
  upload(width: number, height: number) {
    this.revision++;
    try {
      this.painter.upload?.(this.batch.image, width, height, normalRegions(this.batch));
    } catch {
      this.fallback(this.driver);
    }
  }
  present(ratio: number, budget: number) {
    this.ratio = ratio;
    this.budget = budget;
    try {
      this.draw(this.painter);
    } catch {
      this.fallback(this.driver);
    }
  }
  dispose() {
    this.disposed = true;
    this.epoch++;
    this.painter.dispose();
  }
}

/** Keep an absolute deadline. A slightly late callback must not skip the next refresh. */
export class FrameClock {
  private due = 0;
  private rate = 0;
  ready(now: number, rate: number, force = false) {
    const step = 1000 / rate;
    if (force || this.rate !== rate || now - this.due >= step) {
      this.rate = rate;
      this.due = now + step;
      return true;
    }
    if (now < this.due - 2.25) return false;
    this.due = Math.max(this.due + step, now + step * 0.42);
    return true;
  }
  delay(now: number) {
    return this.due - now;
  }
}

/** One outstanding wake-up. Slow decoration can skip intermediate vsyncs.
 * An interaction preempts the timer, a zero rate sleeps until invalidated. */
export class SceneFrames {
  private frame = 0;
  private timer = 0;
  private last = 0;
  private rate = 0;
  private clock = new FrameClock();
  constructor(private paint: (gap: number) => number) {}
  request() {
    clearTimeout(this.timer);
    this.timer = 0;
    this.rate = 0;
    this.queue();
  }
  private queue = () => {
    if (!this.frame && !document.hidden) this.frame = requestAnimationFrame(this.tick);
  };
  private tick = (now: number) => {
    this.frame = 0;
    if (document.hidden) return this.stop();
    const gap = this.last ? Math.max(0, now - this.last) : 0;
    if (!this.rate || this.clock.ready(now, this.rate)) {
      const rate = this.paint(gap);
      if (!rate) return this.stop();
      this.last = now;
      if (rate !== this.rate) this.clock.ready(now, rate, true);
      this.rate = rate;
    }
    const slack = this.clock.delay(performance.now());
    if (slack > 22) this.timer = window.setTimeout(this.queue, slack - 14);
    else this.queue();
  };
  stop() {
    cancelAnimationFrame(this.frame);
    clearTimeout(this.timer);
    this.frame = this.timer = this.last = this.rate = 0;
  }
}
