// The slider clips one live iframe over the other. Neither driver's pixels
// are copied or read back, and both use the same CSS and render dimensions.
export function revealPortrait(desk, panes, initial, changed) {
  const [left, right] = panes;
  const bar = document.createElement('div');
  bar.className = 'divider';
  bar.hidden = true;
  bar.title = '左右拖动对比，双击居中';
  bar.setAttribute('role', 'slider');
  bar.setAttribute('aria-label', '左侧画面占比');
  bar.setAttribute('aria-valuemin', '0');
  bar.setAttribute('aria-valuemax', '100');
  bar.tabIndex = 0;
  bar.innerHTML =
    '<span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7 4 12l5 5m6-10 5 5-5 5"/></svg></span>';
  const styles = [];
  for (const {frame} of panes) {
    const doc = frame.contentDocument;
    const style = doc.createElement('style');
    style.textContent = `
     #dialog[data-view=album]::backdrop { background:#171a20; backdrop-filter:none; animation:none }
     #dialog[data-view=album] { animation:none; transition:none; box-shadow:none }
     @media(min-width:690px) and (min-height:576px){
       #dialog[data-view=album]{width:min(94vw,860px,calc(96svh - 80px))}
       #dialog[data-view=album] .crew-album[data-lit=true] .portrait-frame img {width:100%}
     }
     #dialog[data-view=album] :is(.portrait-save,.portrait-nudge,.portrait-lamp,.portrait-mode,.portrait-lens) { display:none }
    `;
    doc.head.append(style);
    styles.push(style);
  }
  // Gestures reach the first album, even when the second half covers
  // the point. The paired viewer forwards the input once to its peer.
  right.surface.inert = true;
  right.surface.style.clipPath = 'inset(0 0 0 100%)';
  desk.dataset.reveal = 'true';
  desk.append(bar);
  let value = initial;
  let pointer;
  let offset = 0;
  let x = 0;
  let width = 0;
  let pending = 0;
  let origin = 0;
  let base = 0;
  let clip = [0, 0, 0];
  function position(v) {
    value = Math.min(100, Math.max(0, Math.round(v)));
    const cut = x + (value / 100) * width;
    right.surface.style.clipPath = 'inset(' + [...clip, cut - base].join('px ') + 'px)';
    bar.style.left = cut - origin + 'px';
    bar.setAttribute('aria-valuenow', String(value));
    bar.setAttribute('aria-valuetext', '左侧 ' + value + '%，右侧 ' + (100 - value) + '%');
  }
  function measure() {
    pending = 0;
    const photo = left.frame.contentDocument?.querySelector('.portrait-light canvas');
    const peer = right.frame.contentDocument?.querySelector('.portrait-light canvas');
    if (!photo?.clientWidth || !peer?.clientWidth) {
      bar.hidden = true;
      right.surface.style.clipPath = 'inset(0 0 0 100%)';
      return;
    }
    bar.hidden = false;
    const box = left.frame.getBoundingClientRect();
    const frame = photo.getBoundingClientRect();
    const scale = box.width / left.frame.clientWidth;
    const parent = desk.getBoundingClientRect();
    origin = parent.left;
    const surface = right.surface.getBoundingClientRect();
    base = surface.left;
    x = box.left + frame.left * scale;
    width = frame.width * scale;
    const height = frame.height * scale;
    const top = box.top + frame.top * scale;
    // Only composite the second picture. Controls stay live on the first
    // side, including their focus, pressed and hover feedback.
    clip = [top - surface.top, surface.right - x - width, surface.bottom - top - height];
    bar.style.top = box.top - parent.top + frame.top * scale + 'px';
    bar.style.height = height + 'px';
    bar.classList.toggle('small', height < 290);
    position(value);
  }
  function refresh() {
    if (!pending) pending = requestAnimationFrame(measure);
  }
  const observer = new ResizeObserver(refresh);
  for (const item of [
    desk,
    left.surface,
    left.frame,
    left.frame.contentDocument.querySelector('.portrait-frame')
  ])
    if (item) observer.observe(item);
  const renders = new MutationObserver(refresh);
  for (const {frame} of panes)
    renders.observe(frame.contentDocument.querySelector('.portrait-light'), {
      childList: true,
      attributes: true,
      attributeFilter: ['data-ready']
    });
  refresh();
  bar.onpointerdown = e => {
    if (e.button !== 0 || !e.isPrimary) return;
    pointer = e.pointerId;
    bar.setPointerCapture(pointer);
    offset = e.clientX - (x + (width * value) / 100);
  };
  bar.onpointermove = e => {
    if (e.pointerId !== pointer || !width) return;
    position((100 * (e.clientX - x - offset)) / width);
  };
  bar.onlostpointercapture = () => {
    pointer = undefined;
    changed();
  };
  function set(v) {
    position(v);
    changed();
  }
  bar.ondblclick = () => set(50);
  bar.onkeydown = e => {
    const step = e.shiftKey ? 10 : 1;
    const delta = {
      ArrowLeft: -step,
      ArrowRight: step,
      ArrowUp: step,
      ArrowDown: -step,
      PageUp: 10,
      PageDown: -10
    }[e.key];
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? 100 : delta ? value + delta : null;
    if (next === null) return;
    e.preventDefault();
    set(next);
  };
  return {
    get value() {
      return value;
    },
    refresh,
    dispose() {
      cancelAnimationFrame(pending);
      renders.disconnect();
      observer.disconnect();
      for (const style of styles) {
        const prompt = style.ownerDocument.querySelector('.portrait-nudge');
        if (prompt) prompt.hidden = true;
        style.remove();
      }
      right.surface.inert = false;
      right.surface.style.removeProperty('clip-path');
      bar.remove();
      delete desk.dataset.reveal;
    }
  };
}
