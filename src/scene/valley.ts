import {CREW, CREW_ORDER, type CrewId} from '../crew';
import {mountAlbum} from './album';
import {display} from '../display';
import {SpriteStage, Finish, SceneFrames, type Driver, type Preference, type Atlas} from './sprites';
import meadow from './meadow.json';
import pocket from './pocket.json';
import anchors from './anchors.json';

const drivers: Record<Driver, string> = {webgpu: 'WebGPU', webgl2: 'WebGL 2', canvas: 'Canvas 2D'};
const base = import.meta.env.BASE_URL + 'valley/';
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sin = Math.sin;
const TAU = 2 * Math.PI;

function preferredDriver(): Preference {
  const url = new URLSearchParams(location.search);
  if (url.has('canvas')) return 'canvas';
  const value = url.get('scene');
  return value === 'webgpu' || value === 'webgl2' || value === 'canvas' ? value : 'auto';
}
async function loadArt(quick: boolean) {
  for (const [file, atlas] of (quick
    ? [
        ['pocket', pocket],
        ['meadow', meadow]
      ]
    : [
        ['meadow', meadow],
        ['pocket', pocket]
      ]) as [string, Atlas][]) {
    const image = new Image();
    image.decoding = 'async';
    image.fetchPriority = 'high';
    image.src = base + file + '.webp';
    try {
      await image.decode();
      if (
        Object.values(atlas).every(
          ([x, y, w, h]) => x + w <= image.naturalWidth && y + h <= image.naturalHeight
        )
      ) {
        return {image, atlas};
      }
    } catch {
      /* A missing variant should not hide the start buttons. */
    }
  }
  return null;
}

/** No game or replay state is held here. Visiting a character never changes a slot. */
export function mountValley(root: HTMLElement, fallback: (canvas: HTMLCanvasElement) => void) {
  const find = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const canvas = find<HTMLCanvasElement>('#home-art');
  const figure = find('.home-illustration'),
    hit = find<HTMLButtonElement>('.home-greet');
  const roster = find('.home-cast'),
    name = find<HTMLButtonElement>('.home-focus');
  const controls = Array.from(roster.querySelectorAll<HTMLButtonElement>('[data-hero]'));
  const compact = matchMedia(
    '(max-width: 720px) and (min-height: 621px), (max-width: 720px) and (orientation: portrait), (max-width: 480px), (min-height: 940px) and (max-aspect-ratio: 4/5)'
  );
  let mode = display.effective;
  const still = () => mode === 'still';
  const light = () => mode === 'low' || still();
  const preference = preferredDriver();
  const quick =
    innerWidth < 840 ||
    !!(navigator as Navigator & {connection?: {saveData: boolean}}).connection?.saveData;
  let stage: SpriteStage | undefined;
  let pilot: CrewId = 'mimi',
    was: CrewId = pilot,
    displayed: CrewId = pilot;
  let w = 0,
    h = 0,
    cx = 0,
    ground = 0,
    side = 0,
    ratio = 0;
  let elapsed = 0,
    greeting = -5,
    swap = -5,
    staticSmile = false;
  let tx = 0,
    ty = 0,
    x = 0,
    y = 0,
    active = false,
    visible = true;
  const frames = new SceneFrames(tick);
  function invalidate() {
    if (stage && visible && active) frames.request();
  }
  function setActive(value: boolean) {
    if (active === value) return;
    active = value;
    if (value) invalidate();
    else frames.stop();
  }
  let down: {x: number; y: number; pointer: number} | null = null;
  let suppress = false;
  const label = () => (stage ? drivers[stage.driver] : '基础画面');
  function updateMode() {
    root.dataset.motion = still() ? 'still' : mode === 'high' ? 'auto' : 'eco';
    root.dataset.display = mode;
    const badge = document.getElementById('valley-driver');
    if (badge) badge.textContent = label();
    invalidate();
  }
  function size() {
    const box = figure.getBoundingClientRect(),
      anchor = hit.getBoundingClientRect();
    if (!box.width || !anchor.width) return;
    const center = anchor.x - box.x + anchor.width * 0.5;
    const baseline = anchor.bottom - box.top;
    const extent = Math.min(anchor.width * 1.187, anchor.height * 1.028);
    if (
      w === box.width &&
      h === box.height &&
      cx === center &&
      ground === baseline &&
      side === extent &&
      ratio === devicePixelRatio
    )
      return;
    w = box.width;
    h = box.height;
    cx = center;
    ground = baseline;
    side = extent;
    ratio = devicePixelRatio;
    invalidate();
  }
  function announce() {
    for (const b of controls) b.setAttribute('aria-pressed', String(b.dataset.hero === pilot));
    const text = CREW[pilot].name;
    name.querySelector('span')!.textContent = text;
    name.setAttribute('aria-label', '查看' + text + '的立体相册');
    name.title = '查看' + text + '的立体相册，可放大和转动';
    hit.setAttribute('aria-label', '和' + text + '打个招呼');
    figure.dataset.pilot = pilot;
  }
  function greet() {
    greeting = elapsed;
    staticSmile = !staticSmile;
    invalidate();
  }
  function choose(next: CrewId) {
    if (next === pilot) {
      greet();
      return;
    }
    was = displayed;
    pilot = next;
    swap = elapsed;
    greeting = -5;
    staticSmile = false;
    invalidate();
    announce();
  }
  // Set the album's subject before the shared dialog click handler runs.
  find('#home-crew-list').addEventListener('click', event => {
    const id = (event.target as Element).closest<HTMLElement>('[data-album-pilot]')?.dataset.albumPilot;
    if (id && id !== pilot && CREW_ORDER.includes(id as CrewId)) choose(id as CrewId);
  });
  const move = (delta: number) => choose(CREW_ORDER[(CREW_ORDER.indexOf(pilot) + delta + 4) % 4]);
  for (const button of controls) {
    button.addEventListener('click', () => choose(button.dataset.hero as CrewId));
    button.addEventListener('keydown', e => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      e.stopPropagation();
      move(e.key === 'ArrowLeft' ? -1 : 1);
      controls[CREW_ORDER.indexOf(pilot)].focus({preventScroll: true});
    });
  }
  hit.addEventListener('pointerdown', e => {
    suppress = false;
    if (!e.isPrimary || e.button !== 0) return;
    down = {x: e.clientX, y: e.clientY, pointer: e.pointerId};
    hit.setPointerCapture?.(e.pointerId);
  });
  hit.addEventListener('pointerup', e => {
    if (!down || down.pointer !== e.pointerId) return;
    const dx = e.clientX - down.x,
      dy = e.clientY - down.y;
    down = null;
    suppress = Math.hypot(dx, dy) > 14;
    if (Math.abs(dx) > Math.max(33, Math.abs(dy) * 1.25)) move(dx < 0 ? 1 : -1);
  });
  hit.addEventListener('pointercancel', () => {
    down = null;
  });
  hit.addEventListener('click', e => {
    if (!suppress || !e.detail) greet();
    suppress = false;
  });
  root.addEventListener(
    'pointermove',
    e => {
      if (light() || e.pointerType === 'touch') return;
      tx = clamp((e.clientX / innerWidth) * 2 - 1, -1, 1);
      ty = clamp((e.clientY / innerHeight) * 2 - 1, -1, 1);
    },
    {passive: true}
  );
  root.addEventListener('pointerleave', () => {
    tx = ty = 0;
  });
  const watch = new ResizeObserver(size);
  watch.observe(figure);
  watch.observe(hit);
  const seen = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) invalidate();
    else frames.stop();
  });
  seen.observe(figure);
  const unsubscribe = display.subscribe(() => {
    if (mode === display.effective) return;
    mode = display.effective;
    staticSmile = false;
    greeting = swap = -5;
    tx = ty = x = y = 0;
    updateMode();
    if (active && visible && stage) draw();
    void stage?.select(still() ? 'canvas' : preference);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) frames.stop();
    else invalidate();
  });
  window.addEventListener('resize', size, {passive: true});
  updateMode();
  announce();

  function draw() {
    if (!stage || !w || !h) return;
    const b = stage.batch;
    const sprite = b.sprite.bind(b);
    b.begin(w, h);
    const flat = still(),
      narrow = compact.matches;
    const full = mode === 'high';
    const t = light() ? 0 : elapsed;
    const dx = flat ? 0 : x,
      dy = flat ? 0 : y;
    const forestW = Math.max(w * 1.028, h * (narrow ? 1.46 : 1.98));
    const forestX = clamp(w * 0.897 - forestW * 0.882, w - forestW + 7, -7) - dx * 5;
    const skyX = forestX + dx * 2.9;
    sprite('sky', skyX, -6 + dy * 2, forestW, h + 14, 1, 0, 0.5, 0.5, full ? Finish.Sunlight : Finish.Plain, t, flat ? 0.33 : 0.87);
    const bw = Math.min(w * (narrow ? 0.089 : 0.045), h * 0.103);
    const bx = (narrow ? 0.149 : 0.469) * w + sin(t * 0.172) * bw * 0.52;
    sprite(
      'balloon',
      bx,
      h * (narrow ? 0.24 : 0.115) + sin(t * 0.853) * bw * 0.122,
      bw,
      bw * 1.5625,
      0.97,
      0.092 * sin(t * 0.599)
    );
    sprite(
      'field',
      forestX,
      h * 0.3,
      forestW,
      h * 0.701,
      1,
      0,
      0.5,
      0.5,
      full ? Finish.Grass : Finish.Plain,
      t * 1.71,
      flat ? 0 : 0.83
    );
    const rotor = Math.min(forestW * 0.141, h * 0.32);
    sprite(
      'rotor',
      forestX + forestW * 0.882 - rotor * 0.5,
      h * 0.504 - rotor * 0.5,
      rotor,
      rotor,
      1,
      t * 0.287 + 0.564
    );
    // The contact shadow stays fixed to the grass while the suspension settles.
    const u = side / 1664;
    const actorX = cx - 866 * u - dx * 4;
    const actorY = ground - 1538 * u;
    sprite('shade', cx - side * 0.574, ground - side * 0.193, side * 1.14, side * 0.273, 0.61);
    sprite('shade', cx - side * 0.519, ground - side * 0.13, side * 0.697, side * 0.159, 0.87, -0.066);
    sprite('shade', cx - side * 0.149, ground - side * 0.105, side * 0.624, side * 0.145, 0.98, -0.144);
    const age = elapsed - greeting;
    const hello = flat ? 0 : clamp(age / 0.99);
    const arc = sin(Math.PI * hello);
    const bounce = flat ? 0 : arc * sin(hello * Math.PI * 3);
    const sway = sin(t * 2.37);
    const bodyY = actorY + u * (sway * 1.4 - 8 * bounce);
    let scale = 1;
    function piece(
      key: string,
      px: number,
      py: number,
      theta: number,
      alpha: number,
      ox: number,
      oy: number,
      fx = Finish.Plain,
      phase = 0,
      power = 0
    ) {
      const [ax, ay, sw, sh] = (anchors as Atlas)[key];
      const left = 865 + (ax - 865) * scale,
        top = 814 + (ay - 814) * scale;
      sprite(
        key,
        actorX + (px + left) * u,
        bodyY + (py + top) * u,
        sw * u * scale,
        sh * u * scale,
        alpha,
        theta,
        (ox - ax) / sw,
        (oy - ay) / sh,
        full || (mode === 'medium' && fx === Finish.Portrait) ? fx : Finish.Plain,
        phase,
        power
      );
    }
    piece('body', 0, 0, 0, 1, 0, 0, Finish.Shine, hello * 2 - 0.38, arc * 0.36);
    const progress = flat ? 1 : clamp((elapsed - swap) / 0.405);
    function rider(id: CrewId, fade: number, lift: number) {
      if (fade <= 0) return;
      const idle = flat ? 0 : sin(t * 0.99 + 1) * 0.019 + sin(t * 2.086) * 0.007;
      const offsetX = dx * 17 + 7 * sin(t * 0.92);
      const offsetY = lift - dy * 8 + 5 * sway - 24 * arc;
      const lean = idle + dx * 0.047 - 0.11 * arc + 0.027 * bounce;
      const skip = flat
        ? 0
        : sin(t * 1.27) * 0.022 + arc * (id === 'dad' ? 0.085 : 0.242) * sin(hello * TAU * 2.151 - 0.831);
      const smile = flat ? staticSmile : (age < 0.779 && age > 0.083) || (t + 1.34) % 4.85 < 0.146;
      piece(id, 0, lift * 0.59, 0, fade, 867, 818);
      // Follow the viewer with a soft window light. Its arc crosses the
      // lenses during a wave, including on touch screens with no cursor.
      const sunX = -0.17 + 0.54 * dx + 0.11 * sin(t * 0.89) + 0.64 * arc - lean;
      const sunY = 0.31 - 0.32 * dy + 0.055 * sway + 0.16 * bounce;
      piece(id + 'Head', offsetX, offsetY, lean, fade, 856, 669, Finish.Portrait, sunX, sunY);
      if (smile) piece(id + 'Blink', offsetX, offsetY, lean, fade, 856, 669, Finish.Portrait, sunX, sunY);
      piece(id + 'Hand', offsetX * 0.52, offsetY * 0.76, skip, fade, 678, 741);
    }
    // One silhouette at a time. The change happens at the bottom of the dip.
    const outgoing = progress < 0.31;
    const enter = clamp((progress - 0.31) / 0.69);
    const dip = outgoing ? (progress / 0.31) ** 2 : (1 - enter) ** 4;
    const rebound = sin(enter * Math.PI) * Math.exp(-2 * enter);
    displayed = outgoing ? was : pilot;
    scale = 1 - 0.31 * dip + 0.104 * rebound;
    if (progress < 1) {
      const r = side * 0.88;
      sprite('glow', cx - r * 0.5, ground - side * 0.99, r, r, 0.92 * dip);
    }
    rider(displayed, 1, 39 * dip - 26 * rebound);
    if (progress < 1 && !light()) {
      for (let i = 0; i < 8; i += full ? 1 : 2) {
        const angle = (TAU * i) / 8 + 0.27,
          travel = 0.202 + 0.126 * enter;
        const sz = side * (i % 2 ? 0.046 : 0.024) * sin(Math.PI * progress ** 0.72);
        sprite(
          'star',
          cx + side * travel * Math.cos(angle) - sz * 0.5,
          ground + side * (travel * 0.8 * sin(angle) - 0.63) - sz * 0.5,
          sz,
          sz,
          0.94,
          angle + enter
        );
      }
    }
    if (!light()) {
      for (let i = 0; i < (full ? 23 : 8); i++) {
        const f = (i * 0.5687 + t * (0.031 + (i % 5) * 0.004)) % 1;
        const q = (i * 0.417 + t * 0.043) % 1;
        const r = (0.004 + (i % 4) * 0.0031) * h * (0.9 + 0.22 * sin(t * 1.3 + i));
        const a = 0.207 + 0.487 * (0.5 + 0.5 * sin(t * 1.538 + 36 * i));
        sprite('speck', w * f, h * (1 - 0.682 * q - 0.062 * sin(f * 13 + i)), r, r, a);
      }
      for (let i = 0; i < (full ? 9 : 3); i++) {
        const f = (t * (0.058 + i * 0.0031) + i * 0.276) % 1;
        const r = h * (0.018 + (i % 3) * 0.003);
        sprite(
          'petal' + (i % 3),
          w * (1.04 - f * 1.08),
          h * (0.54 + i * 0.047 + sin(f * 9 + i) * 0.104),
          r,
          r * (0.2 + 0.73 * Math.abs(sin(t * 2 + i))),
          0.75,
          t * 1.45 + i
        );
      }
      if (age < 1.2) {
        for (let i = 0; i < 15; i += full ? 1 : 2) {
          const q = clamp((age - (i % 4) * 0.049) / 0.86),
            a = (TAU * i) / 15;
          const r = (0.179 + 0.24 * q) * side;
          const sz = side * (0.026 + 0.009 * (i % 4)) * sin(q * Math.PI);
          sprite(
            i % 2 ? 'star' : 'petal1',
            cx + Math.cos(a) * r - sz * 0.5,
            ground - side * 0.652 + sin(a) * r * 0.744 - q * side * 0.096,
            sz,
            sz,
            1 - q * q,
            a + q * 2
          );
        }
      }
      const sparkle = clamp(1 - Math.abs(((t + 1.71) % 5.51) - 2.14) / 0.54);
      if (progress === 1 && (pilot === 'mimi' || pilot === 'fish')) {
        const sz = side * 0.087 * sparkle;
        sprite('star', actorX + 1046 * u - sz / 2, bodyY + 170 * u - sz / 2, sz, sz, sparkle, t * 0.68);
      }
    }
    sprite(
      'bloom',
      forestX - 14 - dx * 8,
      h * 0.883,
      forestW + 32,
      h * 0.118,
      1,
      0,
      0.5,
      0.5,
      full ? Finish.Grass : Finish.Plain,
      t * 2.4,
      flat ? 0 : 1.62
    );
    // Also scale at 1x DPR, where a pixel ceiling alone would do nothing.
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const ratio = full || flat ? dpr : mode === 'medium' ? Math.min(1.5, dpr * 0.84) : Math.min(1.1, dpr * 0.7);
    const budget = full || flat ? (quick ? 1_350_000 : 2_650_000) : mode === 'medium' ? 1_100_000 : 560_000;
    stage.present(ratio, budget);
  }
  function tick(ms: number) {
    if (!stage || !visible || !active || !w || !h) return 0;
    const dt = clamp(ms * 0.001, 0, 0.08);
    if (!still()) elapsed += dt;
    const spring = 1 - Math.exp(-7 * dt);
    x += (tx - x) * spring;
    y += (ty - y) * spring;
    draw();
    if (still()) return 0;
    const interacting = elapsed - greeting < (light() ? 1 : 1.2) || elapsed - swap < 0.424;
    // The full-rate burst is independent of the quiet background schedule.
    if (interacting) return 60;
    if (light()) return 0;
    const rate = mode === 'medium' ? 24 : stage.driver === 'canvas' ? 30 : 60;
    if (ms) display.observe(ms, rate);
    return rate;
  }
  let pending: Promise<void> | undefined;
  async function prepare() {
    const art = await loadArt(quick);
    if (!art) {
      fallback(canvas);
      figure.dataset.ready = 'fallback';
      return;
    }
    stage = new SpriteStage(canvas, art.image, art.atlas, updateMode);
    size();
    updateMode();
    draw();
    figure.dataset.ready = 'true';
    if (!still()) void stage.select(preference);
  }
  function retry() {
    if (stage) return Promise.resolve();
    pending ??= prepare().finally(() => {
      pending = undefined;
    });
    return pending;
  }
  // The very first Canvas frame can arrive during font and portrait loading.
  // A slow or missing atlas must never hold the menu hostage.
  const ready = Promise.race([retry(), new Promise<void>(resolve => setTimeout(resolve, 1400))]);
  window.addEventListener('online', retry);
  window.addEventListener('pagehide', e => {
    frames.stop();
    if (!e.persisted) {
      unsubscribe();
      stage?.dispose();
      watch.disconnect();
      seen.disconnect();
    }
  });
  window.addEventListener('pageshow', e => {
    if (!e.persisted) return;
    updateMode();
    void stage?.select(still() ? 'canvas' : preference);
  });

  function album(panel: HTMLElement) {
    mountAlbum(
      panel,
      delta => {
        if (delta) move(delta);
        swap = -5;
        return pilot;
      },
      display,
      () => stage?.driver ?? preference
    );
  }
  return {setActive, label, album, retry, ready};
}
