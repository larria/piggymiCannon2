import {test, expect, type Page, type Locator} from '@playwright/test';

// Model a browser with no service worker API, not one stuck mid-installation.
// The separate opening-reunion and PWA suites exercise the real installation.
test.beforeEach(async ({page}) => {
  await page.addInitScript(() => Reflect.deleteProperty(Navigator.prototype, 'serviceWorker'));
});
const menu = async (page: Page, query = '') => {
  await page.goto('./' + query);
  await expect(page.locator('#opening-loading')).toHaveCount(0);
  await expect(page.locator('#quick-start')).toBeVisible();
};
test('pilot preview supports tapping, keyboard, swiping and an album without changing the roster', async ({
  page
}) => {
  await menu(page, '?scene=canvas');
  const scene = page.locator('.home-illustration');
  const roster = page.locator('#home-crew-list');
  await expect(scene).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('#home-art')).toHaveAttribute('data-driver', 'canvas');
  const before = await roster.getAttribute('data-roster');
  await page.locator('[data-hero=dad]').click();
  await page.locator('[data-hero=dad]').press('ArrowRight');
  await expect(scene).toHaveAttribute('data-pilot', 'fox');
  await page.locator('.home-focus').click();
  await expect(page.locator('#portrait-name')).toHaveText('咪外婆');
  await page.getByRole('button', {name: '下一位炮手'}).click();
  await expect(page.locator('.portrait-frame img')).toHaveAttribute('alt', '小黄鱼');
  await page.keyboard.press('Escape');
  const hit = await page.locator('.home-greet').boundingBox();
  const x = hit!.x + hit!.width * 0.68,
    y = hit!.y + hit!.height * 0.55;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 82, y);
  await page.mouse.up();
  await expect(scene).toHaveAttribute('data-pilot', 'mimi');
  expect(await roster.getAttribute('data-roster')).toBe(before);
});
test('static setting persists and the active canvas rests between interactions', async ({page}) => {
  await page.addInitScript(() => {
    const clear = CanvasRenderingContext2D.prototype.clearRect;
    const scope = window as typeof window & {drawCount: number};
    scope.drawCount = 0;
    CanvasRenderingContext2D.prototype.clearRect = function (...args) {
      if (this.canvas.id === 'home-art') scope.drawCount++;
      return clear.apply(this, args);
    };
  });
  await menu(page);
  await page.locator('.header-tools [data-dialog=settings]').click();
  await page.locator('[data-motion-choice=still]').click();
  await page.locator('#close-dialog').click();
  await page.reload();
  await expect(page.locator('#opening-loading')).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
  const canvas = page.locator('#home-art');
  await expect(page.locator('.home-illustration')).toHaveAttribute('data-ready', 'true');
  await expect(canvas).toHaveAttribute('data-driver', 'canvas');
  await expect(page.locator('#lobby-overlay')).toHaveAttribute('data-motion', 'still');
  await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  const count = () => page.evaluate(() => (window as any).drawCount);
  const resting = await count();
  for (let i = 0; i < 24; i++) await page.evaluate(() => new Promise(requestAnimationFrame));
  expect(await count()).toBe(resting);
  await page.locator('.home-greet').click();
  await expect.poll(count).toBeGreaterThan(resting);
});
test('a missing scene switches to the built-in illustration, then recovers on reconnect', async ({page}) => {
  let online = false;
  await page.route(/\/valley\/(?:pocket|meadow)\.webp/, route => (online ? route.continue() : route.abort()));
  await menu(page);
  const art = page.locator('.home-illustration');
  await expect(art).toHaveAttribute('data-ready', 'fallback');
  expect(
    await page
      .locator('#home-art')
      .evaluate((c: HTMLCanvasElement) => c.getContext('2d')!.getImageData(512, 788, 1, 1).data[3])
  ).toBeGreaterThan(0);
  online = true;
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(art).toHaveAttribute('data-ready', 'true');
  await page.locator('#start-button').click();
  await expect(page.locator('#deploy-slots')).toBeEnabled();
});
test('guide search restores expansion, escapes markup and supports the keyboard', async ({page}) => {
  await menu(page);
  await page.locator('[data-dialog=guide]').first().click();
  const guide = page.getByRole('dialog', {name: '作战指南'});
  const search = guide.getByRole('searchbox');
  const rows = guide.locator('details');
  await expect(rows).toHaveCount(16);
  await rows.nth(1).locator('summary').click();
  const full = await rows.allTextContents();
  await search.fill('录像');
  await expect(guide.locator('details:visible')).toHaveCount(1);
  await expect(guide.locator('mark').first()).toHaveText('录像');
  await search.fill('空投');
  await expect(guide.locator('details:visible').first()).toHaveJSProperty('open', true);
  await search.fill('<img>');
  await expect(guide.locator('.guide-missing')).toBeVisible();
  await expect(guide.locator('.guide-book img')).toHaveCount(0);
  await search.press('Escape');
  await expect(rows.nth(1)).toHaveJSProperty('open', true);
  expect(await rows.allTextContents()).toEqual(full);
  await search.press('Escape');
  await expect(guide).toBeHidden();
});
test('the medal tabs follow focus, and closing a scrolled panel starts the next one at its top', async ({
  page
}) => {
  await menu(page);
  await page.locator('[data-dialog=stats]').first().click();
  const sheet = page.getByRole('dialog', {name: '炮手勋章'});
  await sheet.locator('[data-profile=mimi]').press('End');
  await expect(sheet.locator('[data-profile=fish]')).toBeFocused();
  await sheet.locator('[data-profile=fish]').press('ArrowRight');
  await expect(sheet.locator('[data-profile=mimi]')).toHaveAttribute('aria-selected', 'true');
  await sheet.evaluate(e => (e.scrollTop = e.scrollHeight));
  await page.locator('#close-dialog').click();
  await page.locator('[data-dialog=replays]').first().click();
  await expect(page.getByRole('dialog', {name: '对局录像'})).toHaveJSProperty('scrollTop', 0);
  await expect(page.locator('#import-replay')).toBeVisible();
});

test('portrait detail supports panning, keyboard reset and compact landscape screens', async ({page}) => {
  await page.setViewportSize({width: 568, height: 320});
  await menu(page);
  await page.locator('[data-hero=fox]').click();
  await page.locator('.home-focus').click();
  const art = page.locator('.portrait-frame');
  const next = page.getByRole('button', {name: '下一位炮手'});
  await expect(next).toBeInViewport({ratio: 1});
  await art.click();
  await expect(art).toHaveAttribute('aria-pressed', 'true');
  const b = (await art.boundingBox())!;
  await page.mouse.move(b.x + b.width * 0.6, b.y + b.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width * 0.31, b.y + b.height * 0.42, {steps: 5});
  await page.mouse.up();
  await expect(art).toHaveAttribute('data-pilot', 'fox');
  await expect(art).toHaveAttribute('aria-pressed', 'true');
  const offset = () => art.locator('img').evaluate(i => parseFloat(i.style.getPropertyValue('--pan-x')));
  const moved = await offset();
  expect(moved).toBeLessThan(-10);
  await art.press('ArrowLeft');
  expect(await offset()).toBeGreaterThan(moved);
  await art.press('Escape');
  await expect(art).toHaveAttribute('aria-pressed', 'false');
  await art.press('Enter');
  await next.click();
  await expect(art).toHaveAttribute('data-pilot', 'fish');
  await expect(art).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('Escape');
  await expect(art).toBeHidden();
});

test('animated display follows system motion changes twice without losing the pilot or canvas', async ({
  page
}) => {
  await page.emulateMedia({reducedMotion: 'no-preference'});
  await menu(page, '?scene=webgl2');
  const hero = page.locator('.home-illustration'),
    layer = page.locator('#home-art');
  await expect(hero).toHaveAttribute('data-ready', 'true');
  await page.locator('[data-hero=dad]').click();
  const gl = await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'));
  if (gl) await expect(layer).toHaveAttribute('data-driver', 'webgl2');
  for (let round = 0; round < 2; round++) {
    await page.emulateMedia({reducedMotion: 'reduce'});
    await expect(page.locator('#lobby-overlay')).toHaveAttribute('data-motion', 'still');
    await expect(layer).toHaveAttribute('data-driver', 'canvas');
    await page.emulateMedia({reducedMotion: 'no-preference'});
    await expect(page.locator('#lobby-overlay')).toHaveAttribute('data-motion', 'auto');
    if (gl) await expect(layer).toHaveAttribute('data-driver', 'webgl2');
    await expect(hero).toHaveAttribute('data-pilot', 'dad');
    await expect(layer).toHaveCount(1);
  }
});

function portraitPixels(canvas: Locator) {
  return canvas.evaluate((c: HTMLCanvasElement) => {
    const ctx = c.getContext('2d')!;
    // Compare pixels within one browser run, independent of the browser's image encoder.
    return Array.from(ctx.getImageData(130, 320, 420, 1).data);
  });
}

test('the portrait viewer loads angles on demand, scrubs, resets and releases them on close', async ({
  page
}) => {
  const requests: string[] = [];
  page.on('request', r => {
    if (r.url().includes('/valley/turn/')) requests.push(r.url().split('/').at(-1)!);
  });
  await page.setViewportSize({width: 568, height: 320});
  await page.emulateMedia({reducedMotion: 'reduce'});
  await menu(page);
  const roster = page.locator('#home-crew-list');
  const before = await roster.getAttribute('data-roster');
  await page.locator('.home-focus').click();
  const frame = page.locator('.portrait-frame');
  const canvas = page.locator('.portrait-orbit');
  const slider = page.getByRole('slider', {name: '左右转动'});
  const toggle = page.locator('.portrait-mode');
  expect(requests).toHaveLength(0);
  await toggle.click();
  await expect(slider).toBeInViewport({ratio: 1});
  await expect(canvas).toHaveAttribute('data-frame', '31');
  await expect.poll(() => requests.length).toBe(3);
  expect(requests[0]).toBe('mimi-3.webp');
  expect(requests.sort()).toEqual(['mimi-2.webp', 'mimi-3.webp', 'mimi-4.webp']);
  const sample = () => portraitPixels(canvas);
  const centre = await sample();
  await slider.press('ArrowRight');
  await expect(slider).toHaveValue('32');
  await slider.press('Shift+ArrowRight');
  await expect(canvas).toHaveAttribute('data-frame', '38');
  expect(await sample()).not.toEqual(centre);
  await frame.press('Home');
  await expect(canvas).toHaveAttribute('data-frame', '31');
  expect(await sample()).toEqual(centre);
  const box = (await frame.boundingBox())!;
  const cx = box.x + box.width * 0.5,
    cy = box.y + box.height * 0.5;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(box.x + 9, cy + 3, {steps: 12});
  await page.mouse.up();
  await expect(canvas).toHaveAttribute('data-frame', '0');
  await expect(frame).toHaveAttribute('data-pilot', 'mimi');
  await frame.click();
  await expect(canvas).toHaveAttribute('data-frame', '31');
  await frame.press('End');
  await expect(canvas).toHaveAttribute('data-frame', '62');
  await page.getByRole('button', {name: '下一位炮手'}).click();
  await expect(frame).toHaveAttribute('data-pilot', 'dad');
  await expect(canvas).toHaveAttribute('data-frame', '31');
  await expect(slider).toHaveAttribute('aria-valuetext', '正面');
  await slider.press('Escape');
  await expect(canvas).toHaveJSProperty('width', 0);
  await expect(frame.locator('img')).toBeVisible();
  await toggle.click();
  await expect(canvas).toHaveAttribute('data-frame', '31');
  await page.locator('#close-dialog').click();
  await expect(canvas).toHaveJSProperty('width', 0);
  expect(await roster.getAttribute('data-roster')).toBe(before);
});

test('missing turn sheets retain the last good portrait and a retry restores the requested angle', async ({
  page
}) => {
  let online = false;
  await page.route(/\/valley\/turn\/fox-[36]\.webp/, r => (online ? r.continue() : r.abort()));
  await menu(page);
  await page.locator('[data-hero=fox]').click();
  await page.locator('.home-focus').click();
  await page.locator('.portrait-mode').click();
  const retry = page.locator('.portrait-retry');
  const orbit = page.locator('.portrait-orbit');
  await expect(retry).toBeVisible();
  await expect(page.locator('.portrait-frame img')).toBeVisible();
  online = true;
  await retry.click();
  await expect(orbit).toHaveAttribute('data-frame', '31');
  online = false;
  await page.locator('.portrait-angle').press('End');
  await expect(retry).toBeVisible();
  await expect(orbit).toHaveAttribute('data-frame', '31');
  online = true;
  await retry.click();
  await expect(orbit).toHaveAttribute('data-frame', '62');
  await expect(retry).toBeHidden();
  await page.locator('.portrait-frame').click();
  await expect(orbit).toHaveAttribute('data-frame', '31');
  await page.locator('.portrait-mode').click();
  await page.locator('.portrait-frame').click();
  await expect(page.locator('.portrait-frame')).toHaveAttribute('aria-pressed', 'true');
});

test('changing characters during a slow decode cannot replace the new portrait', async ({page}) => {
  let release!: () => void;
  const hold = new Promise<void>(done => (release = done));
  const urls: string[] = [];
  await page.route(/\/valley\/turn\/mimi-3\.webp/, async r => {
    urls.push(r.request().url());
    await hold;
    await r.continue().catch(() => {});
  });
  await menu(page);
  await page.locator('.home-focus').click();
  await page.locator('.portrait-mode').click();
  await expect.poll(() => urls.length).toBe(1);
  await page.getByRole('button', {name: '下一位炮手'}).click();
  const orbit = page.locator('.portrait-orbit');
  await expect(orbit).toHaveAttribute('data-frame', '31');
  const sample = () => portraitPixels(orbit);
  const snapshot = await sample();
  release();
  await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  await expect(page.locator('.portrait-frame')).toHaveAttribute('data-pilot', 'dad');
  expect(await sample()).toEqual(snapshot);
  await expect(page.locator('.portrait-wait')).toBeEmpty();
});

test('the home strip, roster and medals use the original art. Roster taps open the selected model', async ({
  page
}) => {
  await menu(page);
  for (const [id, size] of [
    ['mimi', 960],
    ['dad', 960],
    ['fox', 512],
    ['fish', 512]
  ] as const) {
    await expect(page.locator(`[data-hero="${id}"] img`)).toHaveJSProperty('naturalWidth', size);
  }
  const lineup = page.locator('#home-crew-list');
  const before = await lineup.getAttribute('data-roster');
  await expect(lineup.locator('[data-crew-portrait=dad]')).toHaveJSProperty('naturalWidth', 960);
  await lineup.locator('[data-album-pilot=dad]').click();
  await expect(page.locator('#portrait-name')).toHaveText('大猪头');
  await expect(page.locator('.portrait-frame img')).toHaveAttribute('src', /dad-portrait\.webp$/);
  await page.keyboard.press('Escape');
  await expect(lineup).toHaveAttribute('data-roster', before!);
  await page.locator('[data-dialog=stats]').first().click();
  await expect(page.locator('.profile-tabs [data-crew-portrait=fox]')).toHaveJSProperty('naturalWidth', 512);
  await expect(page.locator('.profile-tabs [data-crew-portrait=dad]')).toHaveJSProperty('naturalWidth', 960);
  await expect(page.locator('.profile-tab-avatar img')).toHaveCount(4);
});

test('the home title, controls and portrait strip stay disjoint across tablet and split-window sizes', async ({
  page
}) => {
  await menu(page, '?scene=canvas');
  await expect(page.locator('.home-illustration')).toHaveAttribute('data-ready', 'true');
  await page.evaluate(() => document.fonts.ready);
  for (const [width, height] of [
    [611, 596],
    [560, 525],
    [504, 500],
    [487, 600],
    [584, 400],
    [640, 620],
    [640, 621],
    [720, 700],
    [721, 700],
    [756, 956],
    [768, 1024],
    [1024, 768],
    [390, 844],
    [320, 568]
  ]) {
    await page.setViewportSize({width, height});
    await page.evaluate(
      () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    );
    const overlaps = await page.evaluate(() => {
      const issues: string[] = [];
      const items = ['#home-title', '.home-cast', '.home-actions'].map(selector => ({
        selector,
        box: document.querySelector(selector)!.getBoundingClientRect()
      }));
      const stage = document.querySelector('.home-hero')!.getBoundingClientRect();
      for (const [i, {selector, box}] of items.entries()) {
        if (
          box.left < -1 ||
          box.right > innerWidth + 1 ||
          box.y < stage.top - 1 ||
          box.bottom > stage.bottom + 1
        )
          issues.push(selector + ' clipped');
        for (const b of items.slice(i + 1)) {
          if (
            Math.min(box.right, b.box.right) > Math.max(box.left, b.box.left) + 1 &&
            Math.min(box.bottom, b.box.bottom) > Math.max(box.top, b.box.top) + 1
          )
            issues.push(selector + ' overlaps ' + b.selector);
        }
      }
      return issues;
    });
    expect(overlaps, width + '×' + height).toEqual([]);
  }
});

test('legacy style preferences cannot replace originals in settings, setup, HUD or the default card', async ({
  page
}) => {
  const cards: string[] = [];
  page.on('request', r => {
    if (r.url().endsWith('-card.webp')) cards.push(r.url().split('/').at(-1)!);
  });
  await page.addInitScript(() => localStorage.setItem('piggy-portrait-style-v1', 'plush'));
  await menu(page, '?portraits=plush');
  await page.locator('.header-tools [data-dialog=settings]').click();
  await expect(page.locator('[data-portrait-picker]')).toHaveCount(0);
  const close = page.locator('#close-dialog');
  await close.click();
  await page.locator('#start-button').click();
  const identity = page.locator('[data-slot="1"] [data-crew-portrait=dad]');
  await expect(identity).toHaveAttribute('data-portrait-source', /^(network|cache)$/);
  await expect(identity).toHaveJSProperty('naturalWidth', 960);
  await close.click();
  await page.locator('#quick-start').click();
  const token = page.locator('[data-slot-id="1"] .portrait-button');
  await expect(token.locator('img')).toHaveAttribute('data-portrait-source', /^(network|cache)$/);
  const area = (await token.boundingBox())!;
  await page.mouse.move(area.x + area.width * 0.5, area.y + area.height * 0.5);
  await page.mouse.down();
  await page.waitForTimeout(680);
  await page.mouse.up();
  const card = page.locator('#portrait-art'),
    big = card.locator('img');
  await expect(big).toHaveAttribute('data-portrait-primary', /dad\.png$/);
  await expect(big).toHaveJSProperty('naturalWidth', 960);
  expect(cards).toEqual([]);
  const original = await big.getAttribute('src');
  await card.click();
  await expect(big).toHaveAttribute('src', /dad-card\.webp$/);
  await expect(big).toHaveJSProperty('naturalWidth', 960);
  expect(cards).toEqual(['dad-card.webp']);
  await expect(token.locator('img')).toHaveAttribute('src', original!);
  await card.press('Enter');
  await expect(big).toHaveAttribute('src', original!);
  await close.click();
  await expect(token.locator('img')).toHaveAttribute('src', original!);
});

test('a missing card leaves the original intact and retries on the next tap', async ({page}) => {
  const broken = '**/valley/dad-card.webp';
  await page.route(broken, r => r.abort());
  await menu(page);
  await page.locator('#quick-start').click();
  const token = page.locator('[data-slot-id="1"] .portrait-button');
  const area = (await token.boundingBox())!;
  await page.mouse.move(area.x + area.width * 0.5, area.y + area.height * 0.5);
  await page.mouse.down();
  await page.waitForTimeout(685);
  await page.mouse.up();
  const card = page.locator('#portrait-art');
  await card.click();
  await expect(card).toContainText('重试');
  await expect(card.locator('img')).toHaveAttribute('data-portrait-primary', /dad\.png$/);
  await page.unroute(broken);
  await card.click();
  await expect(card).toHaveAttribute('aria-pressed', 'true');
  await expect(card.locator('img')).toHaveAttribute('src', /dad-card\.webp$/);
});

test('the portrait light is opt-in, tracks touch and releases its canvas when switching modes', async ({
  page
}) => {
  await page.setViewportSize({width: 390, height: 844});
  const surfaces: string[] = [];
  page.on('request', r => {
    if (r.url().endsWith('-surface.webp')) surfaces.push(r.url().split('/').at(-1)!);
  });
  await menu(page);
  const home = page.locator('#home-art');
  await expect(page.locator('.home-illustration')).toHaveAttribute('data-ready', 'true');
  await page.locator('[data-hero=fox]').click();
  await page.locator('.home-focus').click();
  const frame = page.locator('.portrait-frame');
  const light = page.locator('.portrait-light canvas');
  const preset = (id: string) => page.locator('.portrait-presets [data-light=' + id + ']');
  await expect(frame.locator('img')).toHaveJSProperty('naturalWidth', 1440);
  expect(surfaces).toEqual([]);
  const driver = await home.getAttribute('data-driver');
  await page.getByRole('button', {name: '追光'}).click();
  await expect(light).toHaveAttribute('data-driver', driver!);
  await expect(preset('dusk')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => light.evaluate((c: HTMLCanvasElement) => c.width)).toBeGreaterThan(300);
  const rect = (await frame.boundingBox())!;
  await page.touchscreen.tap(rect.x + rect.width * 0.33, rect.y + rect.height * 0.16);
  await expect(preset('day')).toHaveAttribute('aria-pressed', 'true');
  await page.touchscreen.tap(rect.x + rect.width * 0.74, rect.y + rect.height * 0.77);
  await expect(preset('moon')).toHaveAttribute('aria-pressed', 'true');
  if (driver !== 'canvas') expect(surfaces).toEqual(['fox-surface.webp']);
  await page.locator('.portrait-pager > button').last().click();
  await expect(frame).toHaveAttribute('data-pilot', 'fish');
  await expect(preset('moon')).toHaveAttribute('aria-pressed', 'true');
  await expect(light).toHaveAttribute('data-driver', driver!);
  await frame.press('Home');
  await expect(preset('dusk')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.portrait-mode').click();
  await expect(light).toHaveCount(0);
  await expect(page.locator('.portrait-orbit')).toHaveAttribute('data-frame', '31');
  await page.keyboard.press('Escape');
  await expect(page.locator('.portrait-lamp')).toHaveAttribute('aria-pressed', 'false');
});

test('reduced motion changes light directly without a material download or a recurring paint', async ({
  page
}) => {
  await page.emulateMedia({reducedMotion: 'reduce'});
  const surfaces: string[] = [];
  page.on('request', r => {
    if (r.url().endsWith('-surface.webp')) surfaces.push(r.url());
  });
  await menu(page);
  await page.locator('.home-focus').click();
  await page.locator('.portrait-lamp').click();
  const light = page.locator('.portrait-light canvas');
  await expect(light).toHaveAttribute('data-driver', 'canvas');
  const sample = () =>
    light.evaluate((el: HTMLCanvasElement) => {
      const c = el.getContext('2d')!;
      const px = c.getImageData(0, Math.floor(el.height / 2), el.width, 1).data;
      let sum = 0;
      for (let i = 0; i < px.length; i += 4) sum += px[i] + px[i + 1];
      return sum;
    });
  await page.getByRole('button', {name: '日光'}).click();
  await expect(page.locator('[data-light=day]')).toHaveAttribute('aria-pressed', 'true');
  const bright = await sample();
  await page.getByRole('button', {name: '月色'}).click();
  await expect(page.locator('[data-light=moon]')).toHaveAttribute('aria-pressed', 'true');
  const dim = await sample();
  expect(dim).toBeGreaterThan(0);
  expect(dim).toBeLessThan(bright * 0.8);
  const paints = await light.evaluate(async (el: HTMLCanvasElement) => {
    const c = el.getContext('2d')!;
    const original = c.clearRect;
    let calls = 0;
    c.clearRect = (...args) => {
      calls++;
      original.apply(c, args);
    };
    await new Promise(resolve => setTimeout(resolve, 245));
    c.clearRect = original;
    return calls;
  });
  expect(paints).toBe(0);
  expect(await sample()).toBe(dim);
  expect(surfaces).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(light).toHaveCount(0);
  await expect(page.locator('.portrait-lamp')).toBeFocused();
});

test('a broken light map keeps a usable portrait with retry and ignores stale decodes', async ({page}) => {
  await menu(page, '?scene=webgl2');
  const canDraw = await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'));
  test.skip(!canDraw, 'WebGL 2 unavailable in this browser');
  await expect(page.locator('#home-art')).toHaveAttribute('data-driver', 'webgl2');
  await page.locator('.home-focus').click();
  const path = '**/valley/mimi-surface.webp';
  await page.route(path, r => r.abort());
  await page.locator('.portrait-lamp').click();
  const retry = page.locator('.portrait-retry');
  await expect(retry).toBeVisible();
  await expect(page.locator('.portrait-frame img')).toBeVisible();
  await page.unroute(path);
  await retry.click();
  const light = page.locator('.portrait-light canvas');
  await expect(light).toHaveAttribute('data-driver', 'webgl2');
  const next = page.locator('.portrait-pager > button').last();
  let resume!: () => void;
  const delayed = new Promise<void>(resolve => (resume = resolve));
  await page.route('**/valley/dad-surface.webp', async r => {
    await delayed;
    await r.abort().catch(() => {});
  });
  await next.click();
  await next.click();
  resume();
  await expect(page.locator('.portrait-frame')).toHaveAttribute('data-pilot', 'fox');
  await expect(light).toHaveAttribute('data-driver', 'webgl2');
  await expect(retry).toBeHidden();
  await expect(page.locator('.portrait-wait')).toBeEmpty();
  await page.locator('#close-dialog').click();
});

test('turning in the light keeps the angle across presets and people without eagerly fetching material sheets', async ({
  page
}) => {
  const materials: string[] = [];
  const errors: string[] = [];
  page.on('request', r => {
    if (r.url().includes('/valley/lighting/')) materials.push(r.url().split('/').at(-1)!);
  });
  page.on('pageerror', e => errors.push(e.message));
  await page.setViewportSize({width: 568, height: 320});
  await menu(page);
  await expect(page.locator('.home-illustration')).toHaveAttribute('data-ready', 'true');
  await page.locator('[data-hero=dad]').click();
  await page.locator('.home-focus').click();
  const stage = page.locator('.portrait-light');
  const angle = page.locator('.portrait-angle');
  await page.locator('.portrait-mode').click();
  await angle.press('End');
  await expect(page.locator('.portrait-orbit')).toHaveAttribute('data-frame', '62');
  expect(materials).toEqual([]);
  await page.locator('.portrait-lamp').click();
  await expect(stage).toHaveAttribute('data-frame', '62');
  const driver = await page.locator('#home-art').getAttribute('data-driver');
  await expect(stage.locator('canvas')).toHaveAttribute('data-driver', driver!);
  if (driver !== 'canvas') await expect.poll(() => materials).toContain('dad-6.webp');
  await page.locator('[data-light=moon]').click();
  await expect(page.locator('[data-light=moon]')).toHaveAttribute('aria-pressed', 'true');
  await expect(stage).toHaveAttribute('data-frame', '62');
  await page.locator('.portrait-pager > button').last().click();
  await expect(page.locator('.portrait-frame')).toHaveAttribute('data-pilot', 'fox');
  await expect(stage).toHaveAttribute('data-frame', '62');
  await expect(page.locator('[data-light=moon]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.portrait-mode').click();
  await expect(page.locator('.portrait-orbit')).toHaveAttribute('data-frame', '62');
  await page.locator('.portrait-lamp').click();
  await expect(stage).toHaveAttribute('data-frame', '62');
  await angle.press('Home');
  await expect(stage).toHaveAttribute('data-frame', '31');
  await expect(page.locator('[data-light=moon]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.portrait-frame').press('Home');
  await expect(page.locator('[data-light=dusk]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.portrait-save')).toBeInViewport({ratio: 1});
  // WebKit intersects the rounded corners at integer pixels. Check all
  // four edges in CSS pixels so a fractional svh is measured correctly.
  const frameBox = await page.locator('.portrait-frame').boundingBox();
  expect(frameBox!.x).toBeGreaterThanOrEqual(0);
  expect(frameBox!.y).toBeGreaterThanOrEqual(0);
  expect(frameBox!.x + frameBox!.width).toBeLessThanOrEqual(568);
  expect(frameBox!.y + frameBox!.height).toBeLessThanOrEqual(320);
  expect(errors).toEqual([]);
});

test('a failed angle pair leaves the last valid lighting on screen and can recover', async ({page}) => {
  await menu(page, '?scene=canvas');
  let failed = true;
  const materials: string[] = [];
  page.on('request', r => {
    if (r.url().includes('/valley/lighting/')) materials.push(r.url());
  });
  await page.route('**/valley/turn/mimi-6.webp', r => (failed ? r.abort() : r.continue()));
  await page.locator('.home-focus').click();
  await page.locator('.portrait-lamp').click();
  const layer = page.locator('.portrait-light');
  await expect(layer).toHaveAttribute('data-frame', '31');
  await page.locator('.portrait-angle').press('End');
  await expect(page.locator('.portrait-retry')).toBeVisible();
  await expect(layer).toHaveAttribute('data-frame', '31');
  await expect(page.locator('.portrait-save')).toBeDisabled();
  await page.locator('[data-light=day]').click();
  await expect(page.locator('[data-light=day]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.portrait-retry')).toBeVisible();
  failed = false;
  await page.locator('.portrait-retry').click();
  await expect(layer).toHaveAttribute('data-frame', '62');
  await expect(page.locator('.portrait-save')).toBeEnabled();
  await expect(page.locator('.portrait-retry')).toBeHidden();
  expect(materials).toEqual([]);
});

test('a blocked worker can still draw a portrait from a native image', async ({page}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'Worker', {value: undefined, configurable: true});
  });
  await menu(page, '?scene=canvas');
  await page.locator('.home-focus').click();
  await page.locator('.portrait-lamp').click();
  await page.locator('.portrait-angle').press('End');
  await expect(page.locator('.portrait-light')).toHaveAttribute('data-frame', '62');
  await expect(page.locator('.portrait-save')).toBeEnabled();
});

test('the portrait camera exports the actual view as a square PNG at native resolution', async ({page}) => {
  test.setTimeout(38000);
  await page.setViewportSize({width: 390, height: 844});
  await menu(page);
  await page.locator('[data-hero=fox]').click();
  await page.locator('.home-focus').click();
  const picture = async (title: string, size: number) => {
    const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('.portrait-save').click()]);
    expect(dl.suggestedFilename()).toBe(title + '.png');
    const data: Buffer[] = [];
    for await (const chunk of await dl.createReadStream()) data.push(chunk);
    const bytes = Buffer.concat(data);
    expect(bytes.toString('ascii', 1, 4)).toBe('PNG');
    expect(bytes.readUInt32BE(16)).toBe(size);
    expect(bytes.readUInt32BE(20)).toBe(size);
    // A sky without a character is still a perfectly valid PNG. Decode a
    // small crop through the browser and check the dark nose and pale cheeks.
    const sample = await page.evaluate(
      async url => {
        const img = new Image();
        img.src = url;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = c.height = 64;
        const ctx = c.getContext('2d')!;
        ctx.drawImage(img, 0, 0, 64, 64);
        const data = ctx.getImageData(11, 17, 42, 28).data;
        const mid: number[] = [];
        let opaque = true;
        for (let i = 0; i < data.length; i += 4) {
          mid.push(data[i] + data[i + 1] + data[i + 2]);
          if (data[i + 3] !== 255) opaque = false;
        }
        return [Math.max(...mid) - Math.min(...mid), opaque];
      },
      'data:image/png;base64,' + bytes.toString('base64')
    );
    expect(sample[0]).toBeGreaterThan(220);
    expect(sample[1]).toBe(true);
    return bytes;
  };
  await picture('咪外婆-正面', 1440);
  await page.locator('.portrait-lamp').click();
  await expect(page.locator('.portrait-light')).toHaveAttribute('data-ready', 'true');
  const driver = await page.locator('#home-art').getAttribute('data-driver');
  await expect(page.locator('.portrait-light canvas')).toHaveAttribute('data-driver', driver!);
  const size = () =>
    page.locator('.portrait-light canvas').evaluate((e: HTMLCanvasElement) => [e.width, e.height]);
  const initial = await size();
  const dusk = await picture('咪外婆-夕照-正面', 1280);
  await page.locator('[data-light=moon]').click();
  await page.locator('.portrait-angle').press('End');
  await expect(page.locator('.portrait-light')).toHaveAttribute('data-frame', '62');
  await expect(page.locator('[data-light=moon]')).toHaveAttribute('aria-pressed', 'true');
  await picture('咪外婆-月色-向右38.75度', 672);
  await page.locator('.portrait-frame').press('Home');
  await expect(page.locator('.portrait-light')).toHaveAttribute('data-frame', '31');
  await expect(page.locator('[data-light=dusk]')).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(570);
  const reset = await picture('咪外婆-夕照-正面', 1280);
  expect(reset.equals(dusk)).toBe(true);
  expect(await size()).toEqual(initial);
});
