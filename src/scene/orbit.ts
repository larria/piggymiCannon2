import type {Level} from './quality';
import type {CrewId} from '../crew';

export const TURN_TILE = 672;
export const MATERIAL_TILE = 384;
export const FRONT = 31;
export const LAST = 2 * FRONT;
export const STEP_DEGREES = 1.25;
const GRID = 3;
const PER_SHEET = GRID * GRID;
export const clampFrame = (n: number) => Math.max(0, Math.min(LAST, Math.round(n)));

export function frameRect(n: number) {
  const index = clampFrame(n);
  const cell = index % PER_SHEET;
  return {
    sheet: Math.floor(index / PER_SHEET),
    x: (cell % GRID) * TURN_TILE,
    y: Math.floor(cell / GRID) * TURN_TILE
  };
}
export type TurnState = 'loading' | 'ready' | 'missing';
export type FrameImage = ImageBitmap | HTMLImageElement;
type View = {image: FrameImage; material?: FrameImage};
type Sheet = {controller: AbortController; state: TurnState; pixels: Partial<View>};

function releaseImage(image?: FrameImage) {
  if (!image) return;
  if ('close' in image) image.close();
  else image.removeAttribute('src');
}

/** A single worker belongs to one open turntable. If it cannot run or
 * transfer bitmaps, use the same response in a native image element. */
class SheetDecoder {
  private worker?: Worker;
  private count = 0;
  private jobs = new Map<number, (image?: ImageBitmap) => void>();
  constructor() {
    if (typeof Worker === 'undefined' || typeof createImageBitmap !== 'function') return;
    try {
      const worker = new Worker(new URL('./sheet-worker.ts', import.meta.url), {type: 'module'});
      this.worker = worker;
      worker.onmessage = ({data: {id, image}}) => {
        const done = this.jobs.get(id);
        if (!done) return image?.close();
        done(image);
      };
      worker.onerror = worker.onmessageerror = (e: Event) => {
        e.preventDefault();
        this.dispose();
      };
    } catch {
      this.dispose();
    }
  }
  private bitmap(worker: Worker, blob: Blob, signal: AbortSignal) {
    const id = ++this.count;
    return new Promise<ImageBitmap | undefined>(done => {
      const timeout = window.setTimeout(() => this.dispose(), 2400);
      const finish = (image?: ImageBitmap) => {
        clearTimeout(timeout);
        signal.removeEventListener('abort', cancel);
        this.jobs.delete(id);
        done(image);
      };
      const cancel = () => finish();
      this.jobs.set(id, finish);
      signal.addEventListener('abort', cancel, {once: true});
      try {
        worker.postMessage({id, blob});
      } catch {
        this.dispose();
      }
    });
  }
  async load(url: string, signal: AbortSignal, prefetch: boolean): Promise<FrameImage> {
    const r = await fetch(url, {signal, priority: prefetch ? 'low' : 'high'});
    if (!r.ok) throw new Error('View unavailable');
    const blob = await r.blob();
    if (signal.aborted) throw new Error('View released');
    const result = this.worker && (await this.bitmap(this.worker, blob, signal));
    if (result) return result;
    if (signal.aborted) throw new Error('View released');
    const image = new Image();
    image.decoding = 'async';
    const src = URL.createObjectURL(blob);
    try {
      image.src = src;
      try {
        await image.decode();
      } catch (error) {
        // Some app views allow only same-origin image URLs, including
        // when their worker could not run. Retry in that image context.
        if (signal.aborted) throw error;
        image.src = url;
        await image.decode();
      }
      return image;
    } finally {
      URL.revokeObjectURL(src);
    }
  }
  dispose() {
    this.worker?.terminate();
    this.worker = undefined;
    for (const done of this.jobs.values()) done();
    this.jobs.clear();
  }
}

/**
 * Scrub actual camera angles. Only this sheet and its two neighbours can
 * remain attached. Keep the last good frame while a new sheet is decoding.
 */
export class TurnSequence {
  private decoder = new SheetDecoder();
  private readonly sheets = new Map<number, Sheet>();
  private target = FRONT;
  private handle = 0;
  private disposed = false;

  constructor(
    private pilot: CrewId,
    private materials: boolean,
    private report: (status: TurnState, index: number) => void,
    private paintFrame: (index: number, sheet: View) => boolean,
    private level: () => Level = () => 'high'
  ) {}

  private release(id: number) {
    const entry = this.sheets.get(id);
    if (!entry) return;
    this.sheets.delete(id);
    entry.controller.abort();
    releaseImage(entry.pixels.image);
    releaseImage(entry.pixels.material);
  }

  private fetch(id: number, prefetch = false) {
    const existing = this.sheets.get(id);
    if (existing) return existing;
    const controller = new AbortController();
    const {signal} = controller;
    const entry: Sheet = {controller, state: 'loading', pixels: {}};
    this.sheets.set(id, entry);
    const request = async (folder: string, tile: number, key: keyof View) => {
      const url = import.meta.env.BASE_URL + 'valley/' + folder + '/' + this.pilot + '-' + id + '.webp';
      const image = await this.decoder.load(url, signal, prefetch);
      const w = 'naturalWidth' in image ? image.naturalWidth : image.width;
      const h = 'naturalHeight' in image ? image.naturalHeight : image.height;
      if (signal.aborted || w !== tile * GRID || h !== tile * GRID) {
        releaseImage(image);
        throw new Error('Invalid or discarded view');
      }
      entry.pixels[key] = image;
    };
    const finish = (state: TurnState) => {
      if (signal.aborted) return;
      entry.state = state;
      if (state === 'missing') {
        controller.abort();
        releaseImage(entry.pixels.image);
        releaseImage(entry.pixels.material);
        entry.pixels = {};
      }
      if (this.target >= 0 && frameRect(this.target).sheet === id) this.seek(this.target);
    };
    Promise.all([
      request('turn', TURN_TILE, 'image'),
      this.materials && request('lighting', MATERIAL_TILE, 'material')
    ]).then(
      () => finish('ready'),
      () => finish('missing')
    );
    return entry;
  }

  seek(n: number) {
    if (this.disposed) return;
    this.target = clampFrame(n);
    if (!this.handle) this.handle = requestAnimationFrame(() => this.paint());
  }

  pause() {
    this.target = -1;
    cancelAnimationFrame(this.handle);
    this.handle = 0;
  }
  private paint() {
    this.handle = 0;
    const index = this.target;
    const {sheet} = frameRect(index);
    for (const id of this.sheets.keys()) {
      if (Math.abs(id - sheet) > (this.level() === 'high' ? 1 : 0)) this.release(id);
    }
    const item = this.fetch(sheet);
    if (item.state !== 'ready') return this.report(item.state, index);
    const {image, material} = item.pixels;
    if (!image || !this.paintFrame(index, {image, material})) return this.report('missing', index);
    this.report('ready', index);
    // Prioritise the requested view over speculative downloads.
    if (this.level() !== 'high') return;
    if (sheet > 0) this.fetch(sheet - 1, true);
    if (sheet < Math.floor(LAST / PER_SHEET)) this.fetch(sheet + 1, true);
  }

  retry() {
    if (this.target < 0) return;
    this.release(frameRect(this.target).sheet);
    this.seek(this.target);
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.handle);
    for (const id of this.sheets.keys()) this.release(id);
    this.decoder.dispose();
  }
}

export class PortraitOrbit extends TurnSequence {
  constructor(
    private canvas: HTMLCanvasElement,
    pilot: CrewId,
    report: (status: TurnState, index: number) => void,
    initial = FRONT,
    level: () => Level = () => 'high'
  ) {
    const dim = TURN_TILE;
    canvas.width = canvas.height = dim;
    const ctx = canvas.getContext('2d');
    super(pilot, false, report, (index, item) => {
      const {x, y} = frameRect(index);
      if (!ctx) return false;
      ctx.clearRect(0, 0, dim, dim);
      ctx.drawImage(item.image, x, y, dim, dim, 0, 0, dim, dim);
      canvas.dataset.frame = String(index);
      return true;
    }, level);
    this.seek(initial);
  }
  override dispose() {
    super.dispose();
    delete this.canvas.dataset.frame;
    this.canvas.width = this.canvas.height = 0;
  }
}
