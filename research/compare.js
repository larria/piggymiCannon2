// Local design review only. This page is outside the Vite production inputs and the PWA.
import {couplePortraits, mirror} from './linked-light.js';
import {revealPortrait} from './reveal.js';

const game = 'http://127.0.0.1:4175';
const fortune = 'http://127.0.0.1:4188';
const $ = selector => document.querySelector(selector);
const desk = $('#desk');
const labels = {
  webgpu: 'WebGPU',
  webgl2: 'WebGL 2',
  canvas: 'Canvas 2D',
  ranking: '榜单',
  poster: '基础插画',
  loading: '载入中',
  offline: '未连接',
  away: '已离开首页'
};
const choices = ['auto', 'webgpu', 'webgl2', 'canvas'];
const q = new URLSearchParams(location.search);
const valid = (key, keys, fallback) => (keys.includes(q.get(key)) ? q.get(key) : fallback);
let project = valid('project', ['pair', 'game', 'fortune'], 'pair');
let layout = valid('layout', ['fit', 'phone', 'wide'], 'fit');
let focus = valid('focus', ['a', 'b'], 'a');
let linked, reveal;
const panes = [];
const requested = valid('portrait', ['mimi', 'dad', 'fox', 'fish'], null);
let pendingPortrait =
  project === 'game' && requested
    ? {
        portrait: requested,
        light: valid('light', ['day', 'dusk', 'moon'], 'dusk'),
        frame: Math.max(0, Math.min(62, 31 + Math.round((Number(q.get('angle')) || 0) / 1.25))),
        split:
          q.has('split') && Number.isFinite(Number(q.get('split')))
            ? Math.max(0, Math.min(100, Math.round(Number(q.get('split')))))
            : undefined
      }
    : null;
const viewOf = p => p.frame.contentDocument;
function portraitState() {
  if (!linked || project !== 'game') return null;
  const album = viewOf(panes[0])?.querySelector('.crew-album[data-lit=true]');
  if (!album) return null;
  return {
    portrait: album.querySelector('.portrait-frame').dataset.pilot,
    frame: album.querySelector('.portrait-angle').valueAsNumber,
    light: album.querySelector('[data-light][aria-pressed=true]')?.dataset.light || 'dusk',
    split: reveal?.value
  };
}
function address() {
  const next = new URL(location.href);
  next.search = new URLSearchParams({
    project,
    layout,
    focus,
    a: panes[0].select.value,
    b: panes[1].select.value
  });
  const state = pendingPortrait || portraitState();
  const pilot =
    state?.portrait ||
    (panes[0].game && viewOf(panes[0])?.querySelector('[data-hero][aria-pressed=true]')?.dataset.hero);
  $('#artwork').href = './portraits.html' + (pilot ? '?portrait=' + pilot : '');
  if (project === 'game' && state) {
    next.searchParams.set('portrait', state.portrait);
    next.searchParams.set('light', state.light);
    if (state.frame !== 31) next.searchParams.set('angle', String((state.frame - 31) * 1.25));
    if (state.split !== undefined) next.searchParams.set('split', String(state.split));
  }
  if (next.href !== location.href) history.replaceState(null, '', next);
}
function openLinked(state) {
  if (project !== 'game' || linked || panes.some(p => p.busy)) return;
  const docs = panes.map(viewOf);
  if (state) for (const doc of docs) mirror(doc.querySelector('[data-hero="' + state.portrait + '"]'));
  let timer;
  const changes = new MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(address, 220);
  });
  linked = couplePortraits(docs[0], docs[1], () => {
    clearTimeout(timer);
    changes.disconnect();
    reveal?.dispose();
    reveal = undefined;
    linked = undefined;
    activate();
  });
  if (!linked) return;
  const album = docs[0].querySelector('.crew-album');
  changes.observe(album, {
    attributes: true,
    subtree: true,
    attributeFilter: ['data-pilot', 'aria-pressed', 'aria-valuetext']
  });
  if (state) {
    for (const doc of docs) {
      if (state.light !== 'dusk') mirror(doc.querySelector('[data-light="' + state.light + '"]'));
      const slider = doc.querySelector('.portrait-angle');
      if (slider && state.frame !== 31) {
        slider.value = String(state.frame);
        slider.dispatchEvent(new doc.defaultView.Event('input'));
      }
    }
    if (state.split !== undefined) reveal = revealPortrait(desk, panes, state.split, address);
  }
  activate();
}
if (location.origin !== game) {
  const url = new URL(location.pathname + location.search, game);
  location.replace(url);
}

function feedback(pane, driver, motion, busy = false) {
  if (!Object.hasOwn(labels, driver)) return;
  const badge = pane.badge;
  const tier = {high: '高档', medium: '中档', low: '低档', still: '静态', eco: '省电'}[motion];
  const note = tier ? ' · ' + tier : '';
  const active = choices.includes(driver);
  const fallback = active && pane.select.value !== 'auto' && pane.select.value !== driver;
  badge.textContent = labels[driver] + (active ? note : '');
  badge.dataset.kind =
    fallback || driver === 'poster' || driver === 'offline' ? 'fallback' : active ? 'ready' : 'idle';
  badge.title = (fallback ? '已回退到 ' : '当前场景 · ') + badge.textContent;
  badge.dataset.driver = driver;
  pane.busy = busy || !active;
  if (driver !== 'loading') clearTimeout(pane.timer);
  const offline = driver === 'offline';
  pane.problem.hidden = !offline;
  pane.frame.hidden = offline;
  pane.short.textContent =
    (pane.key === 'a' ? '左 · ' : '右 · ') + (project === 'pair' ? pane.name : labels[driver]);
  if (panes.length !== 2) return;
  availability();
}

function availability() {
  const blocked = panes.some(p => p.busy);
  if (!blocked && pendingPortrait && !linked && project === 'game') {
    const state = pendingPortrait;
    pendingPortrait = null;
    openLinked(state);
  }
  for (const button of document.querySelectorAll('.actions button'))
    button.disabled = linked ? button.id === 'hello' : blocked;
}

function watchGame(pane) {
  const doc = pane.frame.contentDocument;
  if (!doc || !doc.querySelector('#app')) return;
  // iframe.load can precede the game's asynchronous module and its dialogs.
  if (!doc.querySelector('#dialog')) {
    pane.observer = new MutationObserver(() => {
      if (doc.querySelector('#dialog')) {
        pane.observer.disconnect();
        watchGame(pane);
      }
    });
    pane.observer.observe(doc.querySelector('#app'), {childList: true});
    return;
  }
  const report = () => {
    const lobby = doc.querySelector('#lobby-overlay');
    const lamp = doc.querySelector('dialog[open] .crew-album[data-lit=true]');
    const canvas = lamp
      ? lamp.querySelector('.portrait-light canvas')
      : doc.querySelector('#home-art[data-driver]');
    const fallback = doc.querySelector('.home-illustration[data-ready=fallback]');
    const away = lobby?.classList.contains('hidden');
    const busy = !!doc.querySelector('dialog[open],#opening-loading,.portrait-viewer');
    const poster = lamp ? lamp.querySelector('.portrait-retry:not([hidden])') : fallback;
    const driver = away ? 'away' : canvas?.dataset.driver || (poster ? 'poster' : 'loading');
    const current = lobby?.dataset.display || lobby?.dataset.motion;
    if (pane.badge.dataset.driver !== driver || pane.motion !== current || pane.busy !== busy) {
      pane.motion = current;
      feedback(pane, driver, pane.motion, busy);
    }
  };
  report();
  pane.observer = new MutationObserver(mutations => {
    report();
    if (pane.key === 'a' && mutations.some(m => m.attributeName === 'data-pilot')) address();
  });
  pane.observer.observe(doc.body, {childList: true});
  const observe = (selector, options) => {
    const node = doc.querySelector(selector);
    if (node) pane.observer.observe(node, options);
  };
  observe('#lobby-overlay', {attributes: true, attributeFilter: ['class', 'data-motion', 'data-display']});
  observe('.home-illustration', {
    subtree: true,
    attributes: true,
    childList: true,
    attributeFilter: ['data-driver', 'data-ready', 'data-pilot']
  });
  observe('#dialog', {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['open', 'data-lit', 'data-driver', 'hidden']
  });
}

function resize(pane) {
  const {clientWidth: w, clientHeight: h} = pane.surface;
  if (!w || !h || !pane.frame) return;
  let [width, height] = layout === 'phone' ? [390, 844] : layout === 'wide' ? [1440, 900] : [w, h];
  if (layout === 'fit') {
    width = Math.max(320, w);
    height = Math.max(320, h);
  }
  const scale = Math.min(w / width, h / height);
  pane.frame.width = String(width);
  pane.frame.height = String(height);
  pane.frame.style.transform = 'scale(' + scale + ') translate(-50%, -50%)';
  pane.size.textContent = width + ' × ' + height;
  pane.size.title = Math.round(scale * 100) + '%';
}

function openPreview(pane) {
  linked?.close();
  clearTimeout(pane.timer);
  pane.observer?.disconnect();
  pane.motion = undefined;
  pane.frame?.remove();
  const isGame = project === 'game' || (project === 'pair' && pane.key === 'a');
  pane.name = isGame ? '演习场' : '拜财神';
  pane.game = isGame;
  const link = new URL(isGame ? game : fortune);
  const preferred = pane.select.value;
  if (preferred !== 'auto') link.searchParams.set('scene', preferred);
  const side = pane.key === 'a' ? '左屏' : '右屏';
  pane.single.href = link.href;
  pane.single.setAttribute('aria-label', side + '单独打开' + pane.name);
  pane.select.setAttribute('aria-label', side + '首选渲染方式');
  const icon = new Image();
  icon.alt = '';
  icon.src = isGame ? '/portraits/opening-mimi.webp' : fortune + '/caishen/art/lord.webp';
  icon.onerror = () => (icon.hidden = true);
  pane.nameplate.replaceChildren(icon, pane.name);
  if (!isGame) link.searchParams.set('compare', pane.key);
  const frame = document.createElement('iframe');
  frame.title = side + ' · ' + pane.name;
  frame.src = link.href;
  pane.frame = frame;
  pane.problem.querySelector('p').textContent = isGame
    ? '请检查 4175 上的游戏开发服务。'
    : '请在拜财神目录运行 node studio/preview.mjs';
  feedback(pane, 'loading');
  frame.addEventListener('load', () => {
    if (pane.frame === frame && isGame) watchGame(pane);
  });
  pane.surface.append(frame);
  resize(pane);
  pane.timer = setTimeout(() => feedback(pane, 'offline'), 9500);
}

function activate() {
  for (const [key, value] of Object.entries({project, layout, focus})) {
    desk.dataset[key] = value;
    for (const b of document.querySelectorAll('button[data-' + key + ']')) {
      b.setAttribute('aria-pressed', String(b.dataset[key] === value));
    }
  }
  address();
  $('#reveal').hidden = !linked;
  $('#reveal').setAttribute('aria-pressed', String(!!reveal));
  $('#reveal').textContent = reveal ? '分开看' : '滑动对比';
  $('#swap').hidden = project !== 'game';
  $('#light').hidden = project !== 'game';
  $('#light').setAttribute('aria-pressed', String(!!linked));
  $('#light').textContent = linked ? '退出追光' : '同步追光';
  $('#tone').hidden = !linked;
  $('#hello').hidden = !!linked;
  availability();
  $('#bow').hidden = project !== 'fortune';
  $('#tip').textContent =
    project === 'pair'
      ? '选择单个项目，对照 WebGPU 和 Canvas 2D。圆点旁显示实际渲染方式。'
      : project === 'game'
        ? linked
          ? reveal
            ? '拖动分界线看材质差别，拖动画面移光。'
            : '在任一侧拖动光线，比较眼睛、绒毛和金属扣上的反光。'
          : '点击同步追光，比较同一角色在两种渲染方式下的光影。'
        : '圆点旁显示实际渲染方式。可重复演示三拜，两边的进度分别保留。';
  panes.forEach(resize);
  reveal?.refresh();
}

window.addEventListener('message', event => {
  if (event.origin !== fortune || event.data?.type !== 'fortune-preview-driver') return;
  const pane = panes.find(p => !p.game && p.frame?.contentWindow === event.source);
  if (pane) feedback(pane, event.data.driver, event.data.display || event.data.motion, event.data.busy);
});
for (const key of ['a', 'b']) {
  const node = $('#pane').content.firstElementChild.cloneNode(true);
  desk.append(node);
  const find = sel => node.querySelector(sel);
  const pane = {
    key,
    surface: find('.surface'),
    select: find('select'),
    badge: find('output'),
    short: $('[data-focus=' + key + ']'),
    problem: find('.problem'),
    size: find('.resolution'),
    single: find('a'),
    nameplate: find('h2'),
    busy: true
  };
  pane.select.value = valid(key, choices, project === 'pair' ? 'auto' : key === 'a' ? 'webgpu' : 'canvas');
  pane.select.onchange = () => {
    pendingPortrait = portraitState();
    openPreview(pane);
    activate();
  };
  find('.problem button').onclick = () => openPreview(pane);
  new ResizeObserver(() => resize(pane)).observe(pane.surface);
  panes.push(pane);
}
function reload() {
  if (linked) pendingPortrait = portraitState();
  linked?.close();
  activate();
  panes.forEach(openPreview);
}
for (const button of document.querySelectorAll('button[data-project]')) {
  button.onclick = () => {
    if (project === button.dataset.project) return;
    pendingPortrait = null;
    project = button.dataset.project;
    for (const p of panes) p.select.value = project === 'pair' ? 'auto' : p.key === 'a' ? 'webgpu' : 'canvas';
    reload();
  };
}
for (const button of document.querySelectorAll('button[data-layout]')) {
  button.onclick = () => {
    layout = button.dataset.layout;
    activate();
  };
}
for (const button of document.querySelectorAll('button[data-focus]')) {
  button.onclick = () => {
    focus = button.dataset.focus;
    activate();
  };
}
$('#hello').onclick = () => {
  for (const p of panes) {
    if (p.game) p.frame.contentDocument?.querySelector('.home-greet')?.click();
    else p.frame.contentWindow.postMessage('preview-greet', fortune);
  }
};
$('#swap').onclick = () => {
  if (linked) return linked.advance();
  const buttons = [...panes[0].frame.contentDocument.querySelectorAll('[data-hero]')];
  const actor = (buttons.findIndex(b => b.getAttribute('aria-pressed') === 'true') + 1) % buttons.length;
  for (const p of panes) p.frame.contentDocument?.querySelectorAll('[data-hero]')[actor]?.click();
};
$('#tone').onclick = () => linked?.cycle();
$('#light').onclick = () => {
  if (linked) return linked.close();
  openLinked();
};
$('#reveal').onclick = () => {
  if (!linked) return;
  if (reveal) {
    reveal.dispose();
    reveal = undefined;
  } else reveal = revealPortrait(desk, panes, 50, address);
  activate();
};
$('#bow').onclick = () => {
  for (const p of panes) p.frame.contentWindow.postMessage('preview-ritual', fortune);
};
$('#reload').onclick = reload;
reload();
