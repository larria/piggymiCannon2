import {CREW, type CrewId} from '../crew';
import {icon} from '../icons';
import {photograph, downloadPhoto} from './photograph';
import {PortraitLight, type Preset} from './studio';
import type {Preference} from './sprites';
import type {DisplayQuality} from './quality';
import {PortraitOrbit, clampFrame, FRONT, LAST, STEP_DEGREES, type TurnState} from './orbit';

type Drag = {x: number; y: number; pointer: number; ox: number; oy: number; index: number; moved: boolean};
const base = import.meta.env.BASE_URL + 'valley/';
const bound = (n: number) => Math.min(0.43, Math.max(-0.43, n));

/** The album is a separate viewer. Selecting a character never changes a game slot. */
export function mountAlbum(
  panel: HTMLElement,
  select: (delta: number) => CrewId,
  display: DisplayQuality,
  driver: () => Preference
) {
  // The OS animation preference and the selected texture budget are independent.
  const still = () => display.effective === 'still' || display.effective === 'low';
  const level = () => display.level;
  panel.innerHTML = `<section class="crew-album">
    <button type="button" class="portrait-save" aria-label="保存头像" title="保存当前头像为 PNG" disabled>${icon('snapshot')}</button>
    <span class="portrait-notice" role="status"></span>
    <div class="portrait-stage">
      <button class="portrait-mode" type="button" aria-pressed="false">${icon('orbit')}转一转</button>
      <button class="portrait-frame" type="button" aria-pressed="false">
        <canvas class="portrait-orbit" width="0" height="0" aria-hidden="true"></canvas>
        <span class="portrait-light" aria-hidden="true"></span>
        <img draggable="false" alt="">
        <span class="portrait-lens" aria-hidden="true"></span>
        <span class="portrait-nudge" aria-hidden="true" hidden>拖动画面移光</span>
      </button>
      <button class="portrait-lamp" type="button" aria-pressed="false">${icon('sun')}追光</button>
      <span class="portrait-wait" role="status"></span>
      <button type="button" class="portrait-retry" hidden>这个角度没载入，点此重试</button>
    </div>
    <div class="portrait-pager">
      <button class="icon-button" aria-label="上一位炮手">${icon('arrow')}</button>
      <div class="portrait-center">
        <h2 id="portrait-name" aria-live="polite"></h2>
        <div class="portrait-presets" role="group" aria-label="光线" hidden>
          <button type="button" data-light="day">日光</button>
          <button type="button" data-light="dusk">夕照</button>
          <button type="button" data-light="moon">月色</button>
        </div>
        <label class="portrait-axis" hidden title="左右转动">
          ${icon('orbit')}
          <input class="portrait-angle" type="range" min="0" max="${LAST}" value="${FRONT}" step="1" aria-label="左右转动" hidden>
        </label>
      </div>
      <button class="icon-button" aria-label="下一位炮手">${icon('arrow')}</button>
    </div></section>`;
  const section = panel.querySelector<HTMLElement>('.crew-album')!;
  const find = <T extends HTMLElement>(s: string) => section.querySelector<T>(s)!;
  const frame = find<HTMLButtonElement>('.portrait-frame');
  const photo = find<HTMLButtonElement>('.portrait-save');
  const notice = find<HTMLElement>('.portrait-notice');
  let processing = false;
  let noticeTimer = 0;
  let exportable = false;
  function allowPhoto(yes: boolean) {
    if (yes === exportable) return;
    exportable = yes;
    photo.disabled = processing || !yes;
  }
  function feedback(message: string, ok: boolean) {
    clearTimeout(noticeTimer);
    photo.innerHTML = icon(ok ? 'check' : 'snapshot');
    notice.textContent = message;
    notice.dataset.ok = String(ok);
    noticeTimer = window.setTimeout(
      () => {
        photo.innerHTML = icon('snapshot');
        notice.textContent = '';
      },
      ok ? 1300 : 2400
    );
  }
  const img = find<HTMLImageElement>('.portrait-frame img');
  const lens = find<HTMLSpanElement>('.portrait-lens');
  const canvas = find<HTMLCanvasElement>('.portrait-orbit');
  const toggle = find<HTMLButtonElement>('.portrait-mode');
  const slider = find<HTMLInputElement>('.portrait-angle');
  const axis = find<HTMLElement>('.portrait-axis');
  const lamp = find<HTMLButtonElement>('.portrait-lamp');
  const light = find<HTMLElement>('.portrait-light');
  const presets = find<HTMLElement>('.portrait-presets');
  const tones = presets.querySelectorAll<HTMLButtonElement>('[data-light]');
  const nudge = find<HTMLElement>('.portrait-nudge');
  let prompted = false;
  const point = {x: 0.83, y: 0};
  let lighting: PortraitLight | undefined;
  let active = '';
  const retry = find<HTMLButtonElement>('.portrait-retry');
  const wait = find<HTMLSpanElement>('.portrait-wait');
  const [left, right] = section.querySelectorAll<HTMLButtonElement>('.portrait-pager > button');
  let zoom = false,
    x = 0,
    y = 0,
    suppress = false;
  let drag: Drag | null = null;
  let motion: Animation | undefined;
  let orbit: PortraitOrbit | undefined;
  let pilot: CrewId;
  let index = FRONT,
    animation = 0,
    loading = 0,
    demo = false;

  photo.onclick = async () => {
    if (processing || !exportable) return;
    processing = true;
    photo.disabled = true;
    const lightName = active === 'moon' ? '月色' : active === 'day' ? '日光' : '夕照';
    const pose = orbit || lighting ? slider.getAttribute('aria-valuetext') : zoom ? '特写' : '正面';
    const title = [img.alt, lighting ? lightName : '', pose].filter(Boolean).join('-');
    try {
      const blob = await photograph(img, orbit ? canvas : undefined, lighting, zoom, x, y);
      if (!section.isConnected || !dialog?.open) return;
      downloadPhoto(blob, title);
      feedback('头像已生成', true);
    } catch {
      feedback('暂时无法保存，请重试', false);
    } finally {
      processing = false;
      photo.disabled = !exportable;
    }
  };
  function translate(a: number, b: number) {
    x = bound(a);
    y = bound(b);
    img.style.setProperty('--pan-x', x * 100 + '%');
    img.style.setProperty('--pan-y', y * 100 + '%');
  }
  function magnify(active: boolean, px = 0, py = 0) {
    zoom = active;
    lamp.hidden = active;
    frame.setAttribute('aria-pressed', String(active));
    frame.setAttribute(
      'aria-label',
      active ? '缩小' + img.alt + '，方向键可移动画面' : '放大查看' + img.alt + '的细节'
    );
    lens.innerHTML = icon(active ? 'zoom-out' : 'zoom-in');
    translate(px, py);
  }
  function stop() {
    demo = false;
    cancelAnimationFrame(animation);
    animation = 0;
  }
  function angle(control: HTMLInputElement, value: number) {
    control.value = String(value);
    control.setAttribute(
      'aria-valuetext',
      value === FRONT
        ? '正面'
        : (value < FRONT ? '向左' : '向右') + Math.abs(value - FRONT) * STEP_DEGREES + '度'
    );
  }
  function resetLight() {
    seek(FRONT);
    lighting?.preset('dusk');
  }
  function seek(n: number) {
    index = clampFrame(n);
    angle(slider, index);
    orbit?.seek(index);
    lighting?.turn(index);
  }
  // A brief, interruptible hint. With reduced motion each input maps directly to a still.
  function returnToFront(hint = false) {
    stop();
    const start = index;
    if (still() || (!hint && start === FRONT)) {
      seek(FRONT);
      return;
    }
    const begin = performance.now();
    const step = (time: number) => {
      const t = Math.min(1, Math.max(0, (time - begin) / (hint ? 1000 : 300)));
      if (t >= 1 || still()) {
        seek(FRONT);
        animation = 0;
        return;
      }
      const delta = hint ? Math.sin(t * 2 * Math.PI) * 4 : (start - FRONT) * (1 - t) ** 3;
      const nextIndex = clampFrame(FRONT + delta);
      if (nextIndex !== index) seek(nextIndex);
      animation = requestAnimationFrame(step);
    };
    animation = requestAnimationFrame(step);
  }
  function onState(state: TurnState, current: number) {
    allowPhoto(state === 'ready');
    if (state !== 'ready') nudge.hidden = true;
    if (state === 'loading') {
      if (!loading)
        loading = window.setTimeout(
          () => (wait.textContent = presets.hidden ? '正在载入这个角度…' : '正在载入光影…'),
          420
        );
    } else {
      clearTimeout(loading);
      loading = 0;
      wait.textContent = '';
    }
    retry.hidden = state !== 'missing';
    if (state === 'ready' && demo && current === FRONT) returnToFront(true);
  }
  function showLight(status: TurnState, preset: string) {
    onState(status, -1);
    if (!prompted && status === 'ready' && !still()) {
      prompted = true;
      nudge.hidden = false;
    }
    if (active === preset) return;
    active = preset;
    for (const button of tones) button.setAttribute('aria-pressed', String(button.dataset.light === preset));
  }
  function mode(turn: boolean, hint = false, relight = false) {
    motion?.cancel();
    drag = null;
    delete frame.dataset.dragging;
    stop();
    const keepAngle = (!!lighting && (turn || relight)) || (!!orbit && relight);
    orbit?.dispose();
    orbit = undefined;
    lighting?.dispose();
    lighting = undefined;
    active = '';
    clearTimeout(loading);
    loading = 0;
    wait.textContent = '';
    retry.hidden = true;
    nudge.hidden = true;
    magnify(false);
    allowPhoto(!turn && !relight && img.complete && img.naturalWidth === 1440);
    section.dataset.turn = String(turn);
    toggle.setAttribute('aria-pressed', String(turn));
    toggle.innerHTML = turn ? icon('portrait') + '看大图' : icon('orbit') + '转一转';
    axis.hidden = slider.hidden = !(turn || relight);
    section.dataset.lit = String(relight);
    presets.hidden = !relight;
    lamp.setAttribute('aria-pressed', String(relight));
    lamp.innerHTML = relight ? icon('portrait') + '看大图' : icon('sun') + '追光';
    retry.textContent = relight ? '光影没载入，点此重试' : '这个角度没载入，点此重试';
    if (relight) {
      frame.removeAttribute('aria-pressed');
      frame.setAttribute('aria-label', img.alt + '，拖动或按方向键移动光源，按回车还原');
      lens.innerHTML = icon('refresh') + '还原';
      lighting = new PortraitLight(light, img, pilot, still() ? 'canvas' : driver(), point, still, showLight, level);
      seek(keepAngle ? index : FRONT);
      return;
    }
    if (!turn) return;
    frame.removeAttribute('aria-pressed');
    frame.setAttribute('aria-label', img.alt + '，左右拖动或按方向键转动，轻点回正');
    lens.innerHTML = icon('front') + '回正';
    demo = hint && !keepAngle && display.effective === 'high';
    seek(keepAngle ? index : FRONT);
    orbit = new PortraitOrbit(canvas, pilot, onState, index, level);
  }
  function next(delta: number) {
    pilot = select(delta);
    img.onerror = () => {
      img.onerror = null;
      img.src = base + pilot + '.webp';
    };
    img.alt = CREW[pilot].name;
    section.querySelector('h2')!.textContent = img.alt;
    section.dataset.motion = still() ? 'still' : 'auto';
    frame.dataset.pilot = pilot;
    img.onload = () => {
      if (!lighting && !orbit) allowPhoto(img.naturalWidth === 1440);
      if (!delta || orbit || lighting || still() || level() !== 'high' || !img.animate) return;
      motion = img.animate(
        [
          {translate: delta * 9 + '% 3%', opacity: 0.75},
          {translate: '0 0', opacity: 1}
        ],
        {duration: 260, easing: 'cubic-bezier(.2,.85,.28,1)'}
      );
    };
    img.src = base + pilot + '-portrait.webp';
    mode(!!orbit, false, !!lighting);
  }
  left.onclick = () => next(-1);
  right.onclick = () => next(1);
  toggle.onclick = () => mode(!orbit, true);
  lamp.onclick = () => mode(false, false, !lighting);
  nudge.onanimationend = () => (nudge.hidden = true);
  for (const button of tones) button.onclick = () => lighting?.preset(button.dataset.light as Preset);
  retry.onclick = () => {
    stop();
    frame.focus({preventScroll: true});
    orbit?.retry();
    lighting?.retry();
  };
  slider.onpointerdown = stop;
  slider.oninput = () => {
    stop();
    seek(slider.valueAsNumber);
  };
  // WebKit may leave focus outside the clicked button, so a native dialog
  // cancel must follow the same two-step Escape behaviour as a key on the frame.
  const dialog = panel.closest('dialog');
  function dismissMode(e: Event) {
    if (!section.isConnected || !(orbit || zoom || lighting)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (orbit || lighting) {
      const previous = orbit ? toggle : lamp;
      mode(false);
      previous.focus({preventScroll: true});
    } else {
      magnify(false);
      frame.focus({preventScroll: true});
    }
  }
  dialog?.addEventListener('cancel', dismissMode, true);
  section.addEventListener('keydown', e => {
    if (e.key === 'Escape') return dismissMode(e);
    const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft');
    const dy = Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp');
    if (lighting) {
      nudge.hidden = true;
      if (e.target === slider) {
        if (e.key === 'Home') {
          e.preventDefault();
          seek(FRONT);
        }
        return;
      }
      if (!dx && !dy && e.key !== 'Home') return;
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Home') resetLight();
      else lighting.move(point.x + 0.14 * dx, point.y - 0.14 * dy);
      return;
    }
    if (orbit) {
      if (!dx && !dy && e.key !== 'Home' && e.key !== 'End') return;
      e.preventDefault();
      e.stopPropagation();
      stop();
      if (e.key === 'Home') returnToFront();
      else if (e.key === 'End') seek(LAST);
      else seek(index + (dx - dy) * (e.shiftKey ? 6 : 1));
      return;
    }
    if (!dx && !(zoom && dy)) return;
    e.preventDefault();
    e.stopPropagation();
    if (zoom) translate(x - dx * 0.09, y - dy * 0.09);
    else next(dx);
  });
  function directLight(e: MouseEvent) {
    const box = frame.getBoundingClientRect();
    // Include points at both edges on short, wide screens as well.
    lighting?.move(((e.clientX - box.x) * 2) / box.width - 1, 1 - ((e.clientY - box.y) * 2) / box.height);
  }
  frame.onclick = e => {
    if (suppress && e.detail) {
      suppress = false;
      return;
    }
    if (lighting) {
      const rect = lens.getBoundingClientRect();
      if (
        !e.detail ||
        (e.clientX >= rect.left &&
          e.clientX <= rect.right &&
          e.clientY >= rect.top &&
          e.clientY <= rect.bottom)
      )
        resetLight();
      else directLight(e);
      return;
    }
    if (orbit) {
      returnToFront();
      return;
    }
    motion?.cancel();
    if (zoom || !e.detail) {
      magnify(!zoom);
      return;
    }
    const box = frame.getBoundingClientRect();
    const onLens = e.clientX > box.right - 58 && e.clientY > box.bottom - 58;
    magnify(
      true,
      onLens ? 0 : (0.5 - (e.clientX - box.x) / box.width) * 1.57,
      onLens ? 0 : (0.5 - (e.clientY - box.y) / box.height) * 1.57
    );
  };
  section.addEventListener('pointerdown', () => (nudge.hidden = true), {passive: true});
  frame.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return;
    stop();
    suppress = false;
    drag = {x: e.clientX, y: e.clientY, pointer: e.pointerId, ox: x, oy: y, index, moved: false};
    frame.setPointerCapture?.(e.pointerId);
  };
  frame.onpointermove = e => {
    if (!drag || drag.pointer !== e.pointerId) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > (orbit ? 3 : 7)) drag.moved = true;
    if (!drag.moved || (!zoom && !orbit && !lighting)) return;
    if (lighting) {
      directLight(e);
      return;
    }
    frame.dataset.dragging = 'true';
    if (orbit) seek(drag.index + (dx * LAST) / (img.clientWidth * 0.73));
    else translate(drag.ox + dx / img.clientWidth, drag.oy + dy / img.clientHeight);
  };
  frame.onlostpointercapture = frame.onpointercancel = () => {
    delete frame.dataset.dragging;
    drag = null;
  };
  frame.onpointerup = e => {
    if (!drag || drag.pointer !== e.pointerId) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    suppress = drag.moved || Math.hypot(dx, dy) > 7;
    drag = null;
    delete frame.dataset.dragging;
    if (!zoom && !orbit && !lighting && Math.abs(dx) > Math.max(33, Math.abs(dy) * 1.25))
      next(dx < 0 ? 1 : -1);
  };
  // Another tab or a live system motion change can affect an open album.
  // Keep the current photo, angle and light position when changing budgets.
  let previous = display.effective + display.level;
  const unsubscribe = display.subscribe(() => {
    const next = display.effective + display.level;
    if (previous === next || !section.isConnected) return;
    previous = next;
    section.dataset.motion = still() ? 'still' : 'auto';
    stop();
    motion?.cancel();
    nudge.hidden = true;
    if (lighting) mode(false, false, true);
    else orbit?.seek(index);
  });
  dialog?.addEventListener(
    'close',
    () => {
      unsubscribe();
      clearTimeout(noticeTimer);
      dialog.removeEventListener('cancel', dismissMode, true);
      stop();
      clearTimeout(loading);
      motion?.cancel();
      orbit?.dispose();
      orbit = undefined;
      lighting?.dispose();
      lighting = undefined;
      img.onload = img.onerror = null;
    },
    {once: true}
  );
  next(0);
}
