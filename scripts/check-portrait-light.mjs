// Compare actual PNG downloads from all supported backends in one browser.
// Use with the game's loopback development server, independently of Playwright Test.
import {chromium, webkit, expect} from '@playwright/test';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {resolve, join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

const [engine = 'chrome', target = 'test-results/portrait-light', port = '4175'] = process.argv.slice(2);
const root = resolve(target, engine);
const base = 'http://127.0.0.1:' + Number(port) + '/';
const browser = engine === 'webkit' ? await webkit.launch() : await chromium.launch({channel: 'chrome'});
const samples = [
  {light: 'dusk', frame: 31, angle: 0, side: 1280, point: [0.83, 0]},
  {light: 'day', frame: 11, angle: -25, side: 672, point: [-0.55, 0.85]},
  {light: 'moon', frame: 62, angle: 38.75, side: 672, point: [-0.73, -0.88]}
];
const roles = ['mimi', 'dad', 'fox', 'fish'];
const notes = {
  difference:
    'Per RGB channel absolute difference, 0 to 255. Whole exported portrait including sky. changed12Percent counts pixels with any RGB difference greater than 12.',
  method:
    'Same running browser, real photo button, preset at rest, lossless exported PNG. Hash is SHA-256 of each PNG.',
  engine: browser.version(),
  viewport: [1440, 900],
  deviceScaleFactor: 1,
  samples,
  paths: [],
  results: [],
  problems: []
};
const visited = new Set();
const output = (driver, role, light) => join(root, [driver, role, light].join('-') + '.png');
try {
  await mkdir(root, {recursive: true});
  for (const choice of ['webgpu', 'webgl2', 'canvas']) {
    const page = await browser.newPage({
      viewport: {width: 1440, height: 900},
      deviceScaleFactor: 1,
      locale: 'zh-CN',
      serviceWorkers: 'block',
      acceptDownloads: true,
      reducedMotion: 'no-preference'
    });
    try {
      page.setDefaultTimeout(16000);
      const pick = s => page.locator(s);
      page.on('pageerror', e => notes.problems.push(e.message));
      page.on('console', m => {
        if (m.type() === 'error') notes.problems.push(m.text().slice(0, 180));
      });
      await page.route('**/*', r =>
        new URL(r.request().url()).origin === new URL(base).origin ? r.continue() : r.abort()
      );
      await page.goto(base + '?scene=' + choice);
      await pick('#opening-loading').waitFor({state: 'detached'});
      const host = pick('.portrait-light');
      const canvas = host.locator('canvas');
      const button = pick('.portrait-save');
      const axis = pick('.portrait-angle');
      const check = expect.configure({timeout: 14000});
      if (choice === 'webgpu')
        await page
          .waitForFunction(() => document.querySelector('#home-art')?.dataset.driver !== 'canvas', null, {
            timeout: 3500
          })
          .catch(() => {});
      const actual = await pick('#home-art').getAttribute('data-driver');
      assert(['webgpu', 'webgl2', 'canvas'].includes(actual));
      notes.paths.push({choice, actual});
      if (visited.has(actual)) continue;
      visited.add(actual);
      for (const role of roles) {
        await pick('[data-hero=' + role + ']').click();
        await pick('.home-focus').click();
        await pick('.portrait-lamp').click();
        await check(canvas).toHaveAttribute('data-driver', actual);
        for (const sample of samples) {
          const {light, frame, point} = sample;
          if (light !== 'dusk') await pick('[data-light=' + light + ']').click();
          await axis.evaluate((el, index) => {
            el.value = String(index);
            el.dispatchEvent(new Event('input', {bubbles: true}));
          }, frame);
          await check(host).toHaveAttribute('data-frame', String(frame));
          await check(pick('[data-light=' + light + ']')).toHaveAttribute('aria-pressed', 'true');
          await host.evaluate(async (el, [x, y]) => {
            const start = performance.now();
            const distance = () =>
              Math.abs(parseFloat(el.style.getPropertyValue('--light-x')) - (50 + x * 46)) +
              Math.abs(parseFloat(el.style.getPropertyValue('--light-y')) - (62 - Math.abs(y) * 48));
            while (!(distance() < 0.00001)) {
              await new Promise(requestAnimationFrame);
              if (performance.now() - start > 5500) throw new Error('Light transition not settled');
            }
            await new Promise(requestAnimationFrame);
          }, point);
          await check(button).toBeEnabled();
          await check(canvas).toHaveAttribute('data-driver', actual);
          const result = page.waitForEvent('download');
          await button.click();
          const photo = await result;
          await photo.saveAs(output(actual, role, light));
          await photo.delete();
        }
        await pick('#close-dialog').click();
      }
      console.log(engine, choice, actual, roles.length * samples.length + ' photos');
    } finally {
      await page.close();
    }
  }
  const decode = await browser.newPage();
  for (const role of roles)
    for (const sample of samples) {
      const name = sample.light;
      const list = Array.from(visited);
      const bytes = await Promise.all(list.map(driver => readFile(output(driver, role, name))));
      const pairs = await decode.evaluate(
        async ({images, size, labels}) => {
          const data = [];
          const canvas = document.createElement('canvas');
          canvas.width = canvas.height = size;
          const ctx = canvas.getContext('2d', {willReadFrequently: true});
          for (const src of images) {
            const png = new Image();
            png.src = src;
            await png.decode();
            if (png.naturalWidth !== size || png.naturalHeight !== size)
              throw Error('Unexpected exported dimensions');
            ctx.clearRect(0, 0, size, size);
            ctx.drawImage(png, 0, 0);
            const pixels = ctx.getImageData(0, 0, size, size).data;
            for (let i = 3; i < pixels.length; i += 4) if (pixels[i] !== 255) throw Error('Sky missing');
            data.push(pixels);
          }
          const total = size * size;
          const pairs = [];
          for (let a = 0; a < data.length; a++)
            for (let b = a + 1; b < data.length; b++) {
              const bins = new Uint32Array(256);
              let sum = 0,
                large = 0;
              for (let i = 0; i < data[a].length; i += 4) {
                let max = 0;
                for (let j = 0; j < 3; j++) {
                  const diff = Math.abs(data[a][i + j] - data[b][i + j]);
                  bins[diff]++;
                  sum += diff;
                  max = Math.max(diff, max);
                }
                if (max > 12) large++;
              }
              function percentile(p) {
                let n = 0;
                return bins.findIndex(count => (n += count) >= total * 3 * p);
              }
              pairs.push({
                a: labels[a],
                b: labels[b],
                mean: +(sum / (3 * total)).toFixed(4),
                p95: percentile(0.95),
                p99: percentile(0.99),
                changed12Percent: +((100 * large) / total).toFixed(4)
              });
            }
          return pairs;
        },
        {
          images: bytes.map(v => 'data:image/png;base64,' + v.toString('base64')),
          size: sample.side,
          labels: list
        }
      );
      const hashes = Object.fromEntries(
        list.map((driver, i) => [driver, createHash('sha256').update(bytes[i]).digest('hex')])
      );
      notes.results.push({role, light: name, hashes, pairs});
      console.log(role, name, pairs.map(p => p.a + '/' + p.b + ' ' + p.mean).join('  '));
    }
} finally {
  await writeFile(join(root, 'measurements.json'), JSON.stringify(notes, null, 2) + '\n');
  await browser.close();
}
assert.deepEqual(notes.problems, []);
assert(visited.size >= 2, 'Need two distinct renderers for this comparison.');
