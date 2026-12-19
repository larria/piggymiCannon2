// Review the original PNG and the shipped 3D card at their native aspect.
// Each pair of detail centres is picked separately. No face warp or resampling.
const book = {
  mimi: {
    name: '咪猪头',
    hint: '垂下的粉耳、抬起的小蹄和笑脸一起向右倾。',
    eyes: ['眼睛', [44, 43, 3.15], [35, 39, 3.15], '棕色虹膜深浅相间，眼球右上留一粒亮光。'],
    head: ['护目镜', [62, 17, 2.04], [53, 16, 1.97], '看蓝天、云影和镜框下方的棕色皮垫。'],
    pose: ['小蹄', [11, 56, 2.94], [14, 55, 3], '抬起的粉蹄在脸颊前方，袖口沿手腕卷起。'],
    trim: ['鼻尖', [52, 54, 2.5], [48, 51, 2.5], '椭圆鼻尖向下倾斜，圆润的双颊托起眼角。']
  },
  dad: {
    name: '大猪头',
    hint: '沿用场内的无帽造型，露出三缕额发和两只垂耳。',
    eyes: ['眼睛', [45, 33, 3.27], [43, 32, 3.27], '眼睛比咪猪头小，视线从圆鼻上方望过来。'],
    head: ['额发', [54, 17, 2.13], [54, 17, 2.13], '原画头顶是护目镜。立体版按场内造型露出三缕弧形额发。'],
    pose: ['微笑', [56, 46, 1.93], [57, 43, 1.93], '两颊饱满，嘴角沿着鼻尖下方轻轻上扬。'],
    trim: ['翻领', [48, 84, 1.96], [52, 82, 1.83], '宽翻领下有棕色背带，铜扣边缘带一点暖光。']
  },
  fox: {
    name: '咪外婆',
    hint: '沿用场内的无帽造型，蓬松卷毛从两只粉色尖耳间翘起。',
    eyes: ['笑眼', [49, 51, 1.82], [46, 48, 1.89], '每侧三根睫毛沿弯眼向外翘，深蓝鼻尖下露出小舌头。'],
    head: ['卷毛', [59, 17, 2.61], [53, 17, 2.61], '粉色卷毛在两耳之间收尖，立体版完整露出耳廓。'],
    pose: ['望远镜', [49, 90, 2.53], [52, 90, 2.53], '两只镜筒用金色圆环包边，前面有蓝色镜片。'],
    trim: ['尾尖', [88, 88, 2.42], [86, 81, 2.42], '粉色尾巴从右肩后探出，尾尖逐渐转成暖白色。']
  },
  fish: {
    name: '小黄鱼',
    hint: '抬鳍敬礼，脸颊由金黄过渡到奶白，远处还有大猪头。',
    eyes: ['睫毛', [66, 48, 2.76], [65, 47, 2.8], '眼线外侧的睫毛向上弯，深棕瞳仁下方有琥珀色。'],
    head: ['护目镜', [63, 18, 1.99], [52, 18, 1.99], '圆镜片嵌在金色镜框里，帽檐沿眼睛上方倾斜。'],
    pose: ['敬礼', [15, 47, 2.67], [15, 43, 2.67], '抬起的鱼鳍贴近眼角，纹理沿手腕向鳍尖延伸。'],
    trim: ['尾鳍', [89, 82, 2.22], [88, 80, 2.22], '金色尾鳍在右侧展开，末端透出浅黄色。']
  }
};

const $ = selector => document.querySelector(selector);
const list = selector => [...document.querySelectorAll(selector)];
const areas = list('.frame');
const names = list('nav button');
const crops = list('#crops button');
const source = list('figcaption a');
const section = $('#pictures');
const text = $('#note');
const retry = $('#retry');
const message = $('#message');
const query = new URLSearchParams(location.search);
const original = query.get('portrait');
let hero = Object.hasOwn(book, original) ? original : 'mimi';
let spot = crops.some(b => b.dataset.spot === query.get('detail')) ? query.get('detail') : 'all';
let generation = 0;
let drag, views;
let suppress = false;
const fit = (n, z) => Math.max(0.5 / z, Math.min(1 - 0.5 / z, n));
const point = ([x, y, z]) => ({x: fit(x / 100, z), y: fit(y / 100, z), z});
function transform(next, animate) {
  views = next;
  const zoom = views[0].z !== 1;
  section.toggleAttribute('data-zoom', zoom);
  section.classList.toggle('ease', animate);
  for (const [i, frame] of areas.entries()) {
    const {x, y, z} = views[i];
    const img = frame.firstElementChild;
    if (!img) continue;
    const dx = (0.5 - x * z) * 100,
      dy = (0.5 - y * z) * 100;
    img.style.transform = 'translate(' + dx + '%, ' + dy + '%) scale(' + z + ')';
    frame.setAttribute('aria-pressed', String(zoom));
    frame.setAttribute(
      'aria-label',
      (zoom ? '缩小' : '放大') + img.alt + (zoom ? '，可拖动或按方向键查看' : '')
    );
  }
}
function pan(base, dx, dy) {
  transform(
    base.map(({x, y, z}) => ({x: fit(x - dx / z, z), y: fit(y - dy / z, z), z})),
    false
  );
}
function show(name, animate = true, custom) {
  spot = name;
  drag = null;
  section.removeAttribute('data-moving');
  const person = book[hero];
  const target = person[name];
  const title = document.createElement('b');
  title.textContent = person.name + '　';
  text.replaceChildren(
    title,
    target ? target[3] : custom ? '拖动任一张图可同步移动，轻点还原。' : person.hint
  );
  for (const b of crops) {
    if (b.dataset.spot !== 'all') b.textContent = person[b.dataset.spot][0];
    b.setAttribute('aria-pressed', String(b.dataset.spot === name));
    b.setAttribute('aria-disabled', String(!message.hidden));
  }
  const params = new URLSearchParams({portrait: hero});
  if (target) params.set('detail', name);
  history.replaceState(null, '', '?' + params);
  transform(
    custom ?? (target ? [point(target[1]), point(target[2])] : [point([50, 50, 1]), point([50, 50, 1])]),
    animate
  );
}
async function select(id) {
  const turn = ++generation;
  const person = book[id];
  hero = id;
  document.title = person.name + ' · 原画细看';
  $('#studio').href = './compare.html?project=game&portrait=' + id + '&light=day&split=50';
  for (const b of names) b.setAttribute('aria-pressed', String(b.dataset.id === id));
  section.setAttribute('aria-busy', 'true');
  section.inert = true;
  for (const b of areas) b.disabled = true;
  retry.hidden = true;
  message.hidden = false;
  message.querySelector('p').textContent = '正在载入' + person.name + '…';
  if (!spot) spot = 'all';
  show(spot, false);
  const urls = ['/portraits/' + id + '.png', '/valley/' + id + '-card.webp'];
  try {
    const images = await Promise.all(
      urls.map(async (url, i) => {
        const img = new Image();
        img.draggable = false;
        img.alt = person.name + (i ? '立体名片' : '原头像');
        img.src = url;
        await img.decode();
        return img;
      })
    );
    if (turn !== generation) return;
    for (const [i, img] of images.entries()) {
      areas[i].replaceChildren(img);
      areas[i].disabled = false;
      const dims = (i ? 'WebP' : 'PNG') + ' · ' + img.naturalWidth + ' × ' + img.naturalHeight;
      source[i].href = urls[i];
      source[i].setAttribute('aria-label', source[i].title + '，' + dims);
      source[i].querySelector('span').textContent = img.naturalWidth + ' × ' + img.naturalHeight;
      source[i].dataset.format = i ? 'WebP' : 'PNG';
    }
    message.hidden = true;
    section.setAttribute('aria-busy', 'false');
    section.inert = false;
    show(spot, false);
  } catch {
    if (turn !== generation) return;
    message.querySelector('p').textContent = '图片未能载入，请稍后重试。';
    retry.hidden = false;
  }
}
for (const b of names)
  b.onclick = () => {
    if (hero !== b.dataset.id) select(b.dataset.id);
  };
for (const b of crops)
  b.onclick = () => {
    if (message.hidden) show(b.dataset.spot);
  };
retry.onclick = () => select(hero);

for (const frame of areas) {
  frame.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return;
    suppress = false;
    if (!section.hasAttribute('data-zoom')) return;
    frame.setPointerCapture(e.pointerId);
    drag = {id: e.pointerId, x: e.clientX, y: e.clientY, base: views};
  };
  frame.onpointermove = e => {
    if (drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (!suppress && Math.hypot(dx, dy) < 5) return;
    suppress = true;
    section.setAttribute('data-moving', '');
    pan(drag.base, dx / frame.clientWidth, dy / frame.clientHeight);
  };
  frame.onlostpointercapture = () => {
    drag = null;
    section.removeAttribute('data-moving');
  };
  frame.onclick = e => {
    if (suppress && e.detail) return;
    if (section.hasAttribute('data-zoom')) return show('all');
    const r = frame.getBoundingClientRect();
    const target = point(
      e.detail
        ? [(100 * (e.clientX - r.x)) / r.width, (100 * (e.clientY - r.y)) / r.height, 2.4]
        : [50, 50, 2.4]
    );
    show('', true, [target, target]);
  };
  frame.onkeydown = e => {
    if (!section.hasAttribute('data-zoom')) return;
    const dir = {ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1]}[e.key];
    if (!dir) return;
    e.preventDefault();
    const amount = e.shiftKey ? 0.25 : 0.09;
    pan(views, dir[0] * amount, dir[1] * amount);
  };
}
document.addEventListener('keydown', e => {
  if (e.altKey || e.metaKey || e.ctrlKey || e.defaultPrevented || !message.hidden) return;
  if (e.key === 'Escape') return show('all');
  const offset = {ArrowLeft: -1, ArrowRight: 1}[e.key];
  if (!offset) return;
  e.preventDefault();
  const pool = crops.includes(e.target) ? crops : names;
  const idx = pool.findIndex(b => b.getAttribute('aria-pressed') === 'true');
  const chosen = pool[(Math.max(0, idx) + offset + pool.length) % pool.length];
  if (pool.includes(e.target)) chosen.focus();
  chosen.click();
});
select(hero);
