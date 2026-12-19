/** A local display preference. No game, account or activity state belongs here. */
export type Level = 'high' | 'medium' | 'low' | 'still';
type Device = {cores?: number; memory?: number; saveData?: boolean};
export const levels: Record<Level, string> = {high: '高档', medium: '中档', low: '低档', still: '静态'};
const valid = (value: string): value is Level => Object.prototype.hasOwnProperty.call(levels, value);

export function readLevel(raw: string | null, legacy: string | null, saveData = false) {
  if (raw && valid(raw)) return {level: raw, source: 'manual'};
  const detected = raw?.startsWith('auto:') ? raw.slice(5) : '';
  if (valid(detected)) return {level: detected, source: 'detected'};
  if (!raw && (legacy === 'still' || legacy === 'off')) return {level: 'still' as const, source: 'manual'};
  if (!raw && legacy === 'eco') return {level: 'low' as const, source: 'manual'};
  return {level: saveData ? ('low' as const) : ('high' as const), source: 'default'};
}

function hints(): Device {
  const n = navigator as Navigator & {deviceMemory?: number; connection?: {saveData?: boolean}};
  return {cores: n.hardwareConcurrency, memory: n.deviceMemory, saveData: n.connection?.saveData};
}
function percentile(values: number[], fraction: number) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor((sorted.length - 1) * fraction)];
}

/** Intervals include scheduling delays. Raster cost catches devices already
 * consuming most of their frame budget even at a stable refresh rate. */
export function recommend(gaps: number[], costs: number[], device: Device): Level {
  const busy = percentile(costs, 0.8);
  const typical = percentile(gaps, 0.5);
  const tail = percentile(gaps, 0.9);
  if (device.saveData || busy >= 11 || typical >= 35 || tail >= 50 ||
      (device.cores || 8) <= 2 || (device.memory || 8) <= 2) return 'low';
  if (busy >= 5.5 || typical >= 21 || tail >= 27 ||
      (device.cores || 8) <= 4 || (device.memory || 8) <= 4) return 'medium';
  return 'high';
}

// The same small, independent workload works from a menu, a paused scene,
// the leaderboard or a static page. Never read pixels from the user's scene.
function probe() {
  const surface = document.createElement('canvas');
  const tile = document.createElement('canvas');
  const pixels = innerWidth * innerHeight * Math.min(devicePixelRatio || 1, 2) ** 2;
  const size = Math.round(Math.sqrt(Math.max(150000, Math.min(480000, pixels * 0.36))));
  surface.width = surface.height = size;
  tile.width = tile.height = 128;
  const ctx = surface.getContext('2d', {willReadFrequently: true});
  const art = tile.getContext('2d');
  if (!ctx || !art) throw Error('No canvas');
  const wash = art.createRadialGradient(64, 64, 2, 64, 64, 64);
  wash.addColorStop(0, '#ffd685');
  wash.addColorStop(1, '#ff621000');
  art.fillStyle = wash;
  art.fillRect(0, 0, 128, 128);
  return {
    paint(t: number) {
      const start = performance.now();
      ctx.fillStyle = '#94412a';
      ctx.fillRect(0, 0, size, size);
      ctx.drawImage(tile, Math.sin(t) * 8, 0, size, size);
      ctx.drawImage(tile, 0, size * 0.3, size, size * 0.7);
      for (let i = 0; i < 32; i++) {
        const a = t * 0.08 + i;
        const c = Math.cos(a), s = Math.sin(a);
        ctx.setTransform(c, s, -s, c, size * (0.5 + c * 0.4), size * (0.5 + s * 0.4));
        ctx.drawImage(tile, -32, -32, 64, 64);
      }
      ctx.resetTransform();
      // Flush deferred rasterisation only on this private, read-optimised canvas.
      ctx.getImageData(size >> 1, size >> 1, 1, 1);
      return performance.now() - start;
    },
    dispose() { surface.width = tile.width = 1; }
  };
}

export class DisplayQuality {
  private selected = readLevel(null, null, !!hints().saveData);
  private media = matchMedia('(prefers-reduced-motion: reduce)');
  private listeners = new Set<() => void>();
  private stopProbe?: () => void;
  private slow = 0;
  private ephemeral = false;
  private message = '';
  private reduced = this.media.matches;
  progress = 0;

  constructor(private key: string, private legacyKey: string) {
    this.restore();
    if (this.media.addEventListener) this.media.addEventListener('change', this.system);
    else this.media.addListener(this.system);
    window.addEventListener('storage', this.sync);
    window.addEventListener('pageshow', this.restore);
    window.addEventListener('pagehide', this.cancel);
    document.addEventListener('visibilitychange', this.visibility);
  }
  get level() { return this.selected.level; }
  get effective(): Level { return this.reduced ? 'still' : this.level; }
  get testing() { return !!this.stopProbe; }
  get status() {
    if (this.testing) return '正在试绘 ' + this.progress + '%';
    if (this.message) return this.message;
    const notes = [];
    if (this.selected.source === 'detected') notes.push('已自动设置为' + levels[this.level]);
    else if (this.selected.source === 'adaptive') notes.push('已根据流畅度调整为' + levels[this.level]);
    if (this.reduced && this.level !== 'still') notes.push('系统已减少动态，当前静态');
    if (this.ephemeral) notes.push('仅本次有效');
    return notes.join(' · ');
  }
  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }
  private notify() {
    if (document.documentElement.dataset.display !== this.effective)
      document.documentElement.dataset.display = this.effective;
    for (const listener of this.listeners) listener();
  }
  private system = (event: MediaQueryListEvent) => {
    this.reduced = event.matches;
    this.slow = 0;
    this.notify();
  };
  private visibility = () => {
    if (document.hidden) this.cancel();
  };
  private restore = () => {
    this.slow = 0;
    this.message = '';
    this.reduced = this.media.matches;
    if (!this.ephemeral) {
      try {
        const raw = localStorage.getItem(this.key);
        if (raw || this.selected.source !== 'adaptive')
          this.selected = readLevel(raw, localStorage.getItem(this.legacyKey), !!hints().saveData);
      } catch { /* Private storage may be disabled. */ }
    }
    this.notify();
  };
  private sync = (e: StorageEvent) => {
    if (e.key && e.key !== this.key && e.key !== this.legacyKey) return;
    this.cancel();
    this.ephemeral = false;
    this.selected = readLevel(null, null);
    this.restore();
  };
  private apply(level: Level, detected: boolean) {
    this.message = '';
    this.slow = 0;
    this.selected = {level, source: detected ? 'detected' : 'manual'};
    try {
      localStorage.setItem(this.key, (detected ? 'auto:' : '') + level);
      this.ephemeral = false;
    } catch { this.ephemeral = true; }
    this.notify();
  }
  choose(level: Level) {
    if (!valid(level)) return;
    this.cancel();
    this.apply(level, false);
  }
  // Automatic protection applies to the out-of-box default. A deliberate
  // manual selection or one-shot benchmark stays put until the next choice.
  observe(gap: number, rate: number) {
    if (this.testing || this.effective === 'still' || this.effective === 'low' ||
        (this.selected.source !== 'default' && this.selected.source !== 'adaptive')) return;
    if (gap > 250) { this.slow = 0; return; }
    // A 24 Hz background on a 60 Hz display alternates 33 and 50 ms.
    // Only count frames substantially later than the intended schedule.
    const late = gap > Math.max(39, 1450 / rate);
    this.slow = Math.max(0, this.slow + (late ? 2 : -1));
    if (this.slow < 46) return;
    this.slow = 0;
    this.selected = {level: this.level === 'high' ? 'medium' : 'low', source: 'adaptive'};
    this.notify();
  }
  cancel = () => {
    if (!this.stopProbe && !this.message) return;
    this.stopProbe?.();
    this.message = '';
    this.notify();
  };
  detect() {
    if (this.testing || document.hidden) return;
    const gaps: number[] = [], costs: number[] = [];
    let frame = 0, previous = 0, started = 0, warm = 4;
    let workload: ReturnType<typeof probe> | undefined;
    const fail = () => {
      this.stopProbe?.();
      this.message = '检测未完成，已保留原设置';
      this.notify();
    };
    const timeout = window.setTimeout(fail, 3500);
    this.stopProbe = () => {
      clearTimeout(timeout);
      cancelAnimationFrame(frame);
      workload?.dispose();
      this.stopProbe = undefined;
      this.progress = 0;
    };
    const sample = (now: number) => {
      if (document.hidden) return this.cancel();
      try {
        workload ??= probe();
        const cost = workload.paint(now * 0.001);
        if (warm > 0) { warm--; started = now; }
        else {
          if (now > previous) { gaps.push(now - previous); costs.push(cost); }
          const fraction = Math.min((now - started) / 820, gaps.length / 9);
          if (fraction >= 1) {
            const level = recommend(gaps, costs, hints());
            this.stopProbe?.();
            this.apply(level, true);
            return;
          }
          const progress = Math.floor(fraction * 20) * 5;
          if (progress !== this.progress) { this.progress = progress; this.notify(); }
        }
        previous = now;
        frame = requestAnimationFrame(sample);
      } catch { fail(); }
    };
    this.message = '';
    this.notify();
    frame = requestAnimationFrame(sample);
  }
  dispose() {
    this.listeners.clear();
    this.cancel();
    if (this.media.removeEventListener) this.media.removeEventListener('change', this.system);
    else this.media.removeListener(this.system);
    window.removeEventListener('storage', this.sync);
    window.removeEventListener('pageshow', this.restore);
    window.removeEventListener('pagehide', this.cancel);
    document.removeEventListener('visibilitychange', this.visibility);
  }
}
