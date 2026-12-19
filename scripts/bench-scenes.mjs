// A submission frequency probe, not a GPU timestamp query or a panel FPS counter.
// Only use the matching local preview server. No remote requests are needed.
import {chromium, webkit} from '@playwright/test';
import {mkdir, writeFile} from 'node:fs/promises';
import {resolve, join} from 'node:path';
import assert from 'node:assert/strict';

const config = {
  selector: '#home-art',
  ready: '.home-illustration[data-ready=true]',
  port: '4175',
  pattern: '/valley/'
};
const [engine = 'chrome', size = '1440x900@1', target = 'test-results/bench', port = config.port] =
  process.argv.slice(2);
const [width, height, deviceScaleFactor = 1] = size.split(/[x@]/).map(Number);
const folder = resolve(target);
const prefix = join(folder, engine + '-' + size);
const browser = engine === 'chrome' ? await chromium.launch({channel: 'chrome'}) : await webkit.launch();
const base = 'http://127.0.0.1:' + Number(port) + '/';
const problems = [];
const report = {engine: browser.version(), width, height, deviceScaleFactor, samples: [], problems};
try {
  await mkdir(folder, {recursive: true});
  for (const driver of ['webgpu', 'webgl2', 'canvas']) {
    const page = await browser.newPage({
      viewport: {width, height},
      deviceScaleFactor,
      isMobile: width < 800,
      hasTouch: width < 800,
      serviceWorkers: 'block',
      reducedMotion: 'no-preference',
      locale: 'zh-CN'
    });
    page.setDefaultTimeout(8500);
    page.on('pageerror', e => problems.push(e.stack));
    page.on('console', e => {
      if (e.type() === 'error') problems.push(e.text().slice(0, 300));
    });
    await page.route('**/*', r => (r.request().url().startsWith(base) ? r.continue() : r.abort()));
    await page.addInitScript(selector => {
      window.drawTimes = [];
      window.historyOfDrivers = [];
      const match = c => c?.matches(selector);
      const observe = new MutationObserver(() => {
        const el = document.querySelector(selector);
        const name = el?.dataset.driver;
        if (name && name !== historyOfDrivers.at(-1)) historyOfDrivers.push(name);
      });
      observe.observe(document, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['data-driver']
      });
      const instrument = (proto, method, callback) => {
        if (!proto?.[method]) return;
        const saved = proto[method];
        proto[method] = function (...args) {
          callback(this, ...args);
          return saved.apply(this, args);
        };
      };
      instrument(window.GPUCanvasContext?.prototype, 'configure', (ctx, options) => {
        if (!match(ctx.canvas)) return;
        window.displayDevice = options.device;
        options.device.addEventListener('uncapturederror', e => console.error(e.error.message));
      });
      instrument(window.GPUQueue?.prototype, 'submit', queue => {
        if (queue === window.displayDevice?.queue) drawTimes.push(performance.now());
      });
      for (const [proto, name] of [
        [window.WebGL2RenderingContext?.prototype, 'drawArraysInstanced'],
        [window.CanvasRenderingContext2D?.prototype, 'clearRect']
      ]) {
        instrument(proto, name, ctx => {
          if (match(ctx.canvas)) drawTimes.push(performance.now());
        });
      }
    }, config.selector);
    await page.goto(base + '?scene=' + driver);
    await page.waitForSelector(config.ready);
    const canvas = page.locator(config.selector);
    await page.waitForTimeout(1200);
    const actual = await canvas.getAttribute('data-driver');
    const details = await canvas.evaluate((el, pattern) => {
      const art = performance.getEntriesByType('resource').filter(e => e.name.includes(pattern));
      return {
        buffer: [el.width, el.height],
        atlasAndImages: art.reduce((sum, r) => sum + r.encodedBodySize, 0),
        resources: art.map(r => [r.name.split('/').at(-1), r.encodedBodySize]),
        adapter: el.dataset.driver === 'webgpu' ? window.displayDevice?.adapterInfo?.architecture : undefined
      };
    }, config.pattern);
    const sample = {driver, actual, ...details};
    sample.measurements = await page.evaluate(async () => {
      const sample = [];
      for (let group = 0; group < 3; group++) {
        window.drawTimes = [];
        const raf = [];
        await new Promise(done => {
          const first = performance.now();
          function frame(t) {
            raf.push(t);
            if (t - first >= 2600) done();
            else requestAnimationFrame(frame);
          }
          requestAnimationFrame(frame);
        });
        const stamps = window.drawTimes;
        function gaps(s) {
          const dt = s
            .slice(1)
            .map((t, i) => t - s[i])
            .sort((a, b) => a - b);
          return {
            count: s.length,
            rate: +((1000 * (s.length - 1)) / (s.at(-1) - s[0])).toFixed(1),
            p95: +(dt[Math.floor(dt.length * 0.95)] || 0).toFixed(1),
            over50: dt.filter(ms => ms > 50).length
          };
        }
        sample.push({submit: gaps(stamps), animation: gaps(raf)});
      }
      return sample;
    });
    await page.screenshot({path: prefix + '-' + driver + '.png'});
    const median = attribute => sample.measurements.map(m => m.submit[attribute]).sort((a, b) => a - b)[1];
    sample.rate = median('rate');
    sample.p95 = median('p95');
    assert(sample.rate > 0, 'Expected active render submissions');
    if (actual === 'webgpu') {
      await page.evaluate(() => window.displayDevice.destroy());
      await page.waitForFunction(
        s => document.querySelector(s)?.dataset.driver !== 'webgpu',
        config.selector
      );
      await page.waitForTimeout(620);
      sample.lost = await canvas.getAttribute('data-driver');
    }
    if ((await canvas.getAttribute('data-driver')) === 'webgl2') {
      const ext = await canvas.evaluate(el => {
        const extension = el.getContext('webgl2').getExtension('WEBGL_lose_context');
        extension?.loseContext();
        return !!extension;
      });
      if (ext) {
        await page.waitForFunction(
          s => document.querySelector(s)?.dataset.driver === 'canvas',
          config.selector
        );
        sample.glLost = await canvas.getAttribute('data-driver');
      }
    }
    if (driver === 'webgpu') {
      await page.emulateMedia({reducedMotion: 'reduce'});
      await page.waitForTimeout(400);
      await page.evaluate(() => (window.drawTimes = []));
      await page.waitForTimeout(1250);
      sample.staticDraws = await page.evaluate(() => drawTimes.length);
      await page.emulateMedia({reducedMotion: 'no-preference'});
      await page.waitForTimeout(1120);
      sample.resumed = await canvas.getAttribute('data-driver');
      await page.screenshot({path: prefix + '-resumed.png'});
    }
    sample.history = await page.evaluate(() => window.historyOfDrivers);
    report.samples.push(sample);
    console.log(engine, size, driver, actual, sample.rate, sample.p95, sample.history, sample.staticDraws);
    await page.close();
  }
} finally {
  await writeFile(prefix + '.json', JSON.stringify(report, null, 2) + '\n');
  await browser.close();
}
assert.deepEqual(problems, []);
