// A pressure test for the Canvas fallback, independent of GPU timestamps.
// Use the local preview in a disposable browser. Never touch real user data.
import {chromium} from '@playwright/test';
import {mkdir, writeFile} from 'node:fs/promises';
import {dirname, resolve} from 'node:path';
import assert from 'node:assert/strict';

const [output = 'test-results/display.json', target = 'play', cpu = '4', runs = '3'] = process.argv.slice(2);
const scenes = {
  play: {port: 4175, canvas: '#home-art', button: '.home-greet', menu: '.header-tools [data-dialog=settings]'},
  temple: {port: 4188, canvas: 'canvas.hall', button: '.call-on', menu: '.display-trigger'},
  battle: {port: 4175, canvas: '#battlefield', menu: '.battle-stage [data-dialog=settings]'}
};
assert(Object.hasOwn(scenes, target), 'Choose play, temple or battle');
assert(Number.isInteger(+runs) && +runs >= 1 && +runs <= 10);
assert(+cpu >= 1 && +cpu <= 12);
const {port, canvas, button, menu} = scenes[target];
const origin = 'http://127.0.0.1:' + port;
const browser = await chromium.launch({channel: 'chrome', args: ['--disable-accelerated-2d-canvas']});
const viewport = {width: 1440, height: 900}, deviceScaleFactor = 2;
const data = {target, browser: browser.version(), viewport, deviceScaleFactor, cpu: +cpu, results: []};
try {
  const page = await browser.newPage({viewport, deviceScaleFactor, serviceWorkers: 'block', reducedMotion: 'no-preference'});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', r => new URL(r.request().url()).origin === origin ? r.continue() : r.abort());
  await page.addInitScript(selector => {
    Reflect.deleteProperty(Navigator.prototype, 'serviceWorker');
    window.paints = [];
    const clear = CanvasRenderingContext2D.prototype.clearRect;
    CanvasRenderingContext2D.prototype.clearRect = function (...args) {
      if (this.canvas.matches?.(selector)) window.paints.push(performance.now());
      return clear.apply(this, args);
    };
  }, canvas);
  await page.goto(origin + '/?scene=canvas' + (target === 'battle' ? '&canvas' : ''));
  if (port === 4175) await page.locator('#opening-loading').waitFor({state: 'detached'});
  if (target === 'battle') {
    await page.locator('#start-button').click();
    await page.locator('[data-choice=cannon]').click();
    await page.locator('[data-owner="1"]').click();
    await page.locator('[data-choice=sea]').click();
    await page.locator('[data-controller="1"]').selectOption('human');
    await page.locator('input[name=map][value=factory]').locator('..').click();
    await page.locator('#turn-timer').selectOption('0');
    await page.getByRole('button', {name: '开始对局', exact: true}).click();
    await page.locator('#battlefield[data-render-backend=canvas]').waitFor();
    await page.locator('#skip-button[aria-label="长按 1 秒跳过回合"]').waitFor();
  } else await page.locator(canvas + '[data-driver=canvas]').waitFor();
  const session = await page.context().newCDPSession(page);
  const levels = ['high', 'medium', 'low'];
  for (let round = 0; round < +runs; round++) {
    for (const level of levels) {
      await page.locator(menu).click();
      await page.locator('[data-motion-choice=' + level + ']').click();
      await page.keyboard.press('Escape');
      await page.waitForTimeout(650);
      assert.equal(await page.locator('html').getAttribute('data-display'), level);
      await session.send('Emulation.setCPUThrottlingRate', {rate: +cpu});
      const sample = await page.locator(canvas).evaluate(async (el, button) => {
        const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
        const stats = times => {
          const gaps = times.slice(1).map((n, i) => n - times[i]).sort((a, b) => a - b);
          const hz = gaps.length ? gaps.length * 1000 / (times.at(-1) - times[0]) : 0;
          return {draws: times.length, hz: +hz.toFixed(2), p95ms: +(gaps[Math.floor(gaps.length * 0.95)] || 0).toFixed(2)};
        };
        window.paints.length = 0;
        await delay(1250);
        const idle = stats(window.paints);
        let frame = 0, timer = 0;
        let restoreView;
        if (button) {
          const tap = () => document.querySelector(button).click();
          tap();
          timer = setInterval(tap, 715);
        } else {
          const r = el.getBoundingClientRect();
          const start = performance.now();
          // Same scale curve over real time regardless of frame rate.
          let offset = 0;
          const move = next => {
            el.dispatchEvent(new WheelEvent('wheel', {
              deltaY: offset - next, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, cancelable: true
            }));
            offset = next;
          };
          restoreView = () => move(0);
          const zoom = now => {
            move(85 * Math.sin((now - start) * Math.PI / 500));
            frame = requestAnimationFrame(zoom);
          };
          frame = requestAnimationFrame(zoom);
        }
        await delay(350);
        window.paints.length = 0;
        await delay(3450);
        clearInterval(timer);
        cancelAnimationFrame(frame);
        restoreView?.();
        return {buffer: [el.width, el.height], idle, active: stats(window.paints)};
      }, button);
      await session.send('Emulation.setCPUThrottlingRate', {rate: 1});
      assert(sample.active.draws > 1, 'No interactive scene paints');
      assert.deepEqual(errors, []);
      data.results.push({round: round + 1, level, ...sample});
      console.log(target, round + 1, level, JSON.stringify(sample));
    }
    levels.push(levels.shift());
  }
  const path = resolve(output);
  await mkdir(dirname(path), {recursive: true});
  await writeFile(path, JSON.stringify(data, null, 2) + '\n');
} finally {
  await browser.close();
}
