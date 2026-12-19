// Run while the game (4175) and offline fortune demo (4188) are open.
import {chromium, webkit, expect} from '@playwright/test';
import assert from 'node:assert/strict';

const home = 'http://127.0.0.1:4175';
const allowed = [home, 'http://127.0.0.1:4188'];
const url = home + '/research/compare.html';
const browserName = process.argv[2] || 'chrome';
const browser = browserName === 'webkit' ? await webkit.launch() : await chromium.launch({channel: 'chrome'});
try {
  const errors = [];
  const page = await browser.newPage({
    viewport: {width: 1440, height: 900},
    locale: 'zh-CN',
    reducedMotion: 'no-preference'
  });
  page.setDefaultTimeout(14000);
  await page.route('**/*', r => {
    if (allowed.includes(new URL(r.request().url()).origin) && r.request().method() === 'GET')
      return r.continue();
    errors.push('Unexpected external request or method');
    return r.abort();
  });
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 160));
  });
  const frame = i => page.locator('iframe').nth(i).contentFrame();
  const badge = i => page.locator('output').nth(i);
  const hello = page.locator('#hello');
  const check = expect.configure({timeout: 14000});
  async function verify(project) {
    await check(hello).toBeEnabled();
    const actual = [];
    for (const i of [0, 1]) {
      const game = project === 'game' || (i === 0 && project === 'pair');
      const driver = await frame(i)
        .locator(game ? '#home-art' : 'canvas.hall')
        .getAttribute('data-driver');
      assert(['webgpu', 'webgl2', 'canvas'].includes(driver));
      await check(badge(i)).toHaveAttribute('data-driver', driver);
      actual.push(driver);
    }
    if (project !== 'pair') assert.equal(actual[1], 'canvas');
    console.log(browserName, project, actual.join(' / '));
  }
  await page.goto(url);
  await verify('pair');
  await hello.click();
  await page.locator('button[data-project=game]').click();
  await verify('game');
  await page.locator('#swap').click();
  for (const i of [0, 1])
    await check(frame(i).locator('.home-illustration')).toHaveAttribute('data-pilot', 'dad');
  await frame(0).locator('.home-focus').click();
  await check(hello).toBeDisabled();
  await frame(0).locator('#close-dialog').click();
  await check(hello).toBeEnabled();
  const linked = page.locator('#light');
  const lamp = i => frame(i).locator('.portrait-light');
  const portrait = i => frame(i).locator('.portrait-frame');
  await linked.click();
  await check(linked).toHaveAttribute('aria-pressed', 'true');
  for (const i of [0, 1]) {
    const driver = await frame(i).locator('#home-art').getAttribute('data-driver');
    await check(lamp(i).locator('canvas')).toHaveAttribute('data-driver', driver);
    await check(badge(i)).toHaveAttribute('data-driver', driver);
    await check(portrait(i)).toHaveAttribute('data-pilot', 'dad');
  }
  const tone = async id => {
    for (const i of [0, 1])
      await check(frame(i).locator('[data-light=' + id + ']')).toHaveAttribute('aria-pressed', 'true');
  };
  await page.locator('#tone').click();
  await tone('moon');
  await frame(1).locator('[data-light=day]').click();
  await tone('day');
  await page.waitForTimeout(550);
  const area = await portrait(0).boundingBox();
  const mouse = (x, y, steps = 1) =>
    page.mouse.move(area.x + area.width * x, area.y + area.height * y, {steps});
  await mouse(0.13, 0.16);
  await page.mouse.down();
  await mouse(0.76, 0.77, 10);
  await page.mouse.up();
  await tone('moon');
  const point = i =>
    lamp(i).evaluate(el => ['--light-x', '--light-y'].map(k => parseFloat(el.style.getPropertyValue(k))));
  await check
    .poll(async () => {
      const [one, two] = await Promise.all([point(0), point(1)]);
      return Math.max(...one.map((coord, i) => Math.abs(coord - two[i])));
    })
    .toBeLessThan(0.65);
  await frame(0).locator('.portrait-angle').press('End');
  for (const i of [0, 1]) await check(lamp(i)).toHaveAttribute('data-frame', '62');
  await page.locator('#swap').click();
  for (const i of [0, 1]) {
    await check(portrait(i)).toHaveAttribute('data-pilot', 'fox');
    await check(lamp(i)).toHaveAttribute('data-frame', '62');
  }
  await frame(1).locator('.portrait-angle').press('Home');
  for (const i of [0, 1]) await check(lamp(i)).toHaveAttribute('data-frame', '31');
  await frame(1).locator('.portrait-pager > button').first().click();
  for (const i of [0, 1]) await check(portrait(i)).toHaveAttribute('data-pilot', 'dad');
  await portrait(1).press('Home');
  await tone('dusk');
  await linked.click();
  await verify('game');
  await page.locator('button[data-layout=phone]').click();
  await check(page.locator('iframe').first()).toHaveAttribute('width', '390');
  await linked.click();
  await check(lamp(1).locator('canvas')).toBeVisible();
  await frame(1).locator('#close-dialog').click();
  await check(linked).toHaveAttribute('aria-pressed', 'false');
  await check(frame(0).locator('dialog[open]')).toHaveCount(0);
  await page.locator('select').first().selectOption('webgl2');
  await verify('game');
  await check(badge(0)).toHaveAttribute('data-driver', /^(webgl2|canvas)$/);
  await page.locator('button[data-project=fortune]').click();
  await verify('fortune');
  await frame(0).locator('.knock').click();
  await check(frame(0).locator('.merit')).toHaveAttribute('aria-label', /我的功德 1/);
  await frame(0).locator('.rank-jump').click();
  await check(badge(0)).toHaveAttribute('data-driver', 'ranking');
  await check(hello).toBeDisabled();
  await frame(0).locator('[aria-label=返回拜财神]').click();
  await verify('fortune');
  await check(frame(0).locator('.merit')).toHaveAttribute('aria-label', /我的功德 1/);
  await check(frame(1).locator('.merit')).toHaveAttribute('aria-label', /我的功德 0/);
  for (const round of [1, 2]) {
    await page.locator('#bow').click();
    for (const i of [0, 1]) await check(frame(i).locator('.bow-line')).toBeVisible();
    await check(hello).toBeDisabled();
    for (const i of [0, 1]) await check(frame(i).locator('.burn-clock')).toBeVisible();
    await check(hello).toBeEnabled();
    console.log('Ritual in both previews', round);
  }
  await page.emulateMedia({reducedMotion: 'reduce'});
  for (const i of [0, 1]) await check(badge(i)).toHaveText('Canvas 2D · 静态');
  await page.emulateMedia({reducedMotion: 'no-preference'});
  await page.locator('button[data-layout=fit]').click();
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [667, 375],
    [1024, 768]
  ]) {
    await page.setViewportSize({width, height});
    if (width < 760) {
      await page.locator('button[data-focus=b]').click();
      await check(page.locator('iframe:visible')).toHaveCount(1);
      await check(frame(1).locator('.burn-clock')).toBeVisible();
    } else await check(page.locator('iframe:visible')).toHaveCount(2);
    assert(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      'horizontal overflow'
    );
  }
  await page.locator('button[data-layout=wide]').click();
  await page.locator('#reload').click();
  await verify('fortune');
  await check(frame(1).locator('.burn-clock')).toBeVisible();
  await check(page.locator('iframe').last()).toHaveAttribute('width', '1440');
  // Link directly to a specific pose. Keep the two renderers independent
  // and verify the cut follows the canvas under scaling and rotation.
  await page.goto(url + '?project=game&portrait=fox&angle=-25&light=moon&split=54');
  const divider = page.getByRole('slider', {name: '左侧画面占比'});
  const split = page.locator('#reveal');
  await check(divider).toBeVisible();
  await check(split).toHaveAttribute('aria-pressed', 'true');
  await tone('moon');
  for (const i of [0, 1]) {
    await check(portrait(i)).toHaveAttribute('data-pilot', 'fox');
    await check(lamp(i)).toHaveAttribute('data-frame', '11');
  }
  async function align(value) {
    await check(divider).toHaveAttribute('aria-valuenow', String(value));
    await check
      .poll(() =>
        page.evaluate(percent => {
          const [a, b] = [...document.querySelectorAll('iframe')].map(el => {
            const frame = el.getBoundingClientRect();
            const canvas = el.contentDocument
              .querySelector('.portrait-light canvas')
              ?.getBoundingClientRect();
            if (!canvas?.width) return null;
            const ratio = frame.width / el.clientWidth;
            return {
              x: frame.x + (canvas.x + (canvas.width * percent) / 100) * ratio,
              y: frame.y + canvas.y * ratio,
              h: canvas.height * ratio
            };
          });
          if (!a || !b) return 999;
          const bar = document.querySelector('.divider').getBoundingClientRect();
          const rect = document.querySelectorAll('.surface')[1];
          const inset = rect.style.clipPath.match(/-?[0-9.]+(?=px)/g);
          if (!inset) return 999;
          // CSS serialises a symmetric inset in three, two or one values.
          const cut = rect.getBoundingClientRect().left + Number(inset[3] ?? inset[1] ?? inset[0]);
          return Math.max(
            Math.abs(a.x - b.x),
            Math.abs(a.y - b.y),
            Math.abs(a.h - b.h),
            Math.abs(a.x - bar.x - bar.width / 2),
            Math.abs(bar.y - a.y),
            Math.abs(bar.height - a.h),
            Math.abs(cut - a.x)
          );
        }, value)
      )
      .toBeLessThan(1.1);
  }
  await align(54);
  await divider.press('Shift+ArrowLeft');
  await align(44);
  await divider.press('Home');
  await align(0);
  await divider.press('End');
  await align(100);
  const handle = await divider.boundingBox();
  const pic = await lamp(0).locator('canvas').boundingBox();
  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height * 0.82);
  await page.mouse.down();
  await page.mouse.move(pic.x + pic.width * 0.5, handle.y + handle.height * 0.82, {steps: 14});
  await page.mouse.up();
  await align(50);
  await page.locator('#swap').click();
  await page.locator('#tone').click();
  await tone('day');
  for (const i of [0, 1]) {
    await check(portrait(i)).toHaveAttribute('data-pilot', 'fish');
    await check(lamp(i)).toHaveAttribute('data-frame', '11');
  }
  await check.poll(() => new URL(page.url()).searchParams.get('light')).toBe('day');
  await page.reload();
  await check(divider).toBeVisible();
  await tone('day');
  await align(50);
  for (const [width, height] of [
    [1440, 910],
    [390, 844],
    [320, 568],
    [568, 320],
    [844, 390],
    [1024, 768]
  ]) {
    await page.setViewportSize({width, height});
    await align(50);
    assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth + 1));
  }
  await page.locator('select').first().selectOption('webgl2');
  await check(badge(0)).toHaveAttribute('data-driver', /^(webgl2|canvas)$/);
  await check(portrait(0)).toHaveAttribute('data-pilot', 'fish');
  await align(50);
  await split.click();
  await check(divider).toHaveCount(0);
  await check(lamp(1)).toHaveAttribute('data-frame', '11');
  await split.click();
  await align(50);
  await linked.click();
  await check(divider).toHaveCount(0);
  await verify('game');
  await check(page.locator('#desk')).not.toHaveAttribute('data-reveal', 'true');
  assert(!new URL(page.url()).searchParams.has('portrait'));
  assert.deepEqual(errors, []);
  console.log(browser.version(), 'OK');
} finally {
  await browser.close();
}
