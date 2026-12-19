// Both frames are instances of the same local game. Only forward light
// gestures inside these two open portraits. No hooks in the published game.
// Mirrored actions are an existing pointer click, not a new keyboard tap.
// A nonzero detail keeps the game from playing a second copy of the SFX.
export function mirror(button) {
  if (!button || button.disabled) return;
  const win = button.ownerDocument.defaultView;
  button.dispatchEvent(new win.MouseEvent('click', {detail: 1, bubbles: true, cancelable: true}));
}

export function couplePortraits(left, right, done) {
  const on = new AbortController();
  const screens = [left, right];
  const active = 'dialog[open] .crew-album[data-lit=true]';
  const next = '.portrait-pager > button:last-child';
  const previous = '.portrait-pager > button:first-child';
  const pressed = '[data-hero][aria-pressed=true]';
  const original = left.querySelector(pressed)?.dataset.hero;
  if (original !== right.querySelector(pressed)?.dataset.hero)
    mirror(right.querySelector('[data-hero="' + original + '"]'));
  for (const doc of screens) {
    mirror(doc.querySelector('.home-focus'));
    mirror(doc.querySelector('.portrait-lamp'));
  }

  // Clicking a different mode in one album keeps that choice there.
  // The paired mode and the other album then close together.
  function unlink(except) {
    if (on.signal.aborted) return;
    on.abort();
    done();
    for (const doc of screens)
      if (doc !== except && doc.querySelector(active)) mirror(doc.querySelector('#close-dialog'));
  }

  for (const [n, doc] of screens.entries()) {
    const album = doc.querySelector(active);
    const peer = screens[1 - n];
    const frame = album?.querySelector('.portrait-frame');
    if (!frame) {
      unlink();
      return;
    }
    const options = {signal: on.signal};
    const changed = new MutationObserver(() => {
      if (!doc.querySelector(active)) unlink(doc);
    });
    changed.observe(album, {attributes: true, attributeFilter: ['data-lit']});
    changed.observe(album.closest('dialog'), {attributes: true, attributeFilter: ['open']});
    on.signal.addEventListener('abort', () => changed.disconnect());

    // Pass the same normalised point even when the two canvases have
    // different render resolutions. A click on the light is absolute.
    function point(event) {
      const target = peer.querySelector(active + ' .portrait-frame');
      if (!target) return;
      const a = frame.getBoundingClientRect();
      const b = target.getBoundingClientRect();
      if (!(a.width && a.height && b.width && b.height)) return;
      target.dispatchEvent(
        new peer.defaultView.MouseEvent('click', {
          clientX: b.x + ((event.clientX - a.x) / a.width) * b.width,
          clientY: b.y + ((event.clientY - a.y) / a.height) * b.height,
          detail: event.detail || (event.type === 'pointermove' ? 1 : 0)
        })
      );
    }
    let down;
    frame.addEventListener(
      'pointerdown',
      e => {
        if (e.isPrimary && !e.button) down = {x: e.clientX, y: e.clientY, id: e.pointerId, dragged: false};
      },
      options
    );
    frame.addEventListener(
      'pointermove',
      e => {
        if (down?.id !== e.pointerId || !e.buttons) return;
        if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 7) down.dragged = true;
        if (down.dragged) point(e);
      },
      options
    );
    // Only genuine input is forwarded. Programmatic presets and gestures
    // run on the receiving side once, without an echo to the sender.
    album.addEventListener(
      'click',
      e => {
        if (!e.isTrusted) return;
        const item = e.target.closest('button');
        if (!item) return;
        if (item === frame) {
          if (!down?.dragged || !e.detail) point(e);
        } else if (item.dataset.light) {
          mirror(peer.querySelector('[data-light="' + item.dataset.light + '"]'));
        } else if (item.matches(previous) || item.matches(next)) {
          mirror(peer.querySelector(item.matches(previous) ? previous : next));
        }
      },
      options
    );
    const copyAngle = value => {
      const other = peer.querySelector(active + ' .portrait-angle');
      if (!other || other.value === value) return;
      other.value = value;
      other.dispatchEvent(new peer.defaultView.Event('input', {bubbles: true}));
    };
    album.addEventListener(
      'input',
      e => {
        if (e.isTrusted && e.target.matches('.portrait-angle')) copyAngle(e.target.value);
      },
      options
    );
    album.addEventListener(
      'keydown',
      e => {
        if (e.target.matches('.portrait-angle')) {
          if (e.key === 'Home') copyAngle(e.target.value);
          return;
        }
        if (e.isTrusted && /^(Arrow(Left|Right|Up|Down)|Home)$/.test(e.key))
          peer
            .querySelector(active)
            ?.dispatchEvent(new peer.defaultView.KeyboardEvent('keydown', {key: e.key}));
      },
      options
    );
  }
  return {
    close: () => unlink(),
    advance: () => screens.forEach(doc => mirror(doc.querySelector(next))),
    cycle: () => {
      const preset = left.querySelector('[data-light][aria-pressed=true]')?.dataset.light;
      const id = {day: 'dusk', dusk: 'moon', moon: 'day'}[preset] || 'day';
      for (const doc of screens) mirror(doc.querySelector('[data-light="' + id + '"]'));
    }
  };
}
