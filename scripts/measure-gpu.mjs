// Standalone lab instrument for the two local demos. Uses the public timestamp
// APIs only in disposable Playwright pages. Neither production app requests
// extra GPU features or reads a timestamp on its normal path.
import {chromium} from '@playwright/test';
import {resolve, join} from 'node:path';
import {mkdir, writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

const [out = 'test-results/gpu', project = 'both', size = 'all', perGroup = '120', preset = ''] = process.argv.slice(2);
const scenes = {
  play: {selector: '#home-art', port: 4175},
  temple: {selector: 'canvas.hall', port: 4188}
};
const levels = preset === 'levels' ? ['high', 'medium', 'low'] : [''];
assert(!preset || preset === 'levels', 'Use levels to exercise all animated tiers');
const groups = 3;
const frames = Number(perGroup);
assert(Number.isInteger(frames) && frames >= 12 && frames <= 450, 'Expected 12 to 450 draws per sample');
const n = groups * frames;
const folder = resolve(out);
await mkdir(folder, {recursive: true});

// Keep unused stages and unrelated canvases out of the samples. No timer
// query is synchronously read in the render loop.
function instrument({driver, selector, n}) {
  const run = (window.passProbe = {count: 0, running: false, reason: '', instances: [], canvasSize: [], times: [], submits: 0});
  const collect = (canvas, count) => {
    run.instances.push(count);
    run.times.push(performance.now());
    if (!run.count) run.canvasSize = [canvas.width, canvas.height];
    if (++run.count === n) run.running = false;
  };
  if (driver === 'webgpu' && window.GPUAdapter) {
    const create = GPUAdapter.prototype.requestDevice;
    GPUAdapter.prototype.requestDevice = function (info = {}) {
      if (!this.features.has('timestamp-query')) {
        run.reason = 'timestamp-query unavailable';
        return create.call(this, info);
      }
      const features = new Set(info.requiredFeatures || []);
      features.add('timestamp-query');
      return create.call(this, {...info, requiredFeatures: [...features]});
    };
    const configure = GPUCanvasContext.prototype.configure;
    const begin = GPUCommandEncoder.prototype.beginRenderPass;
    const createEncoder = GPUDevice.prototype.createCommandEncoder;
    let instrumented, canvas, queries, adapter;
    const encoders = new WeakSet();
    GPUCanvasContext.prototype.configure = function (options) {
      const value = configure.call(this, options);
      if (this.canvas.matches(selector)) {
        canvas = this.canvas;
        instrumented = options.device;
        adapter = instrumented.adapterInfo?.architecture;
      }
      return value;
    };
    GPUDevice.prototype.createCommandEncoder = function (...args) {
      const encoder = createEncoder.apply(this, args);
      if (this === instrumented) {
        run.submits++;
        if (run.running) encoders.add(encoder);
      }
      return encoder;
    };
    GPUCommandEncoder.prototype.beginRenderPass = function (description) {
      if (!run.running || !encoders.has(this) || !queries || description.timestampWrites)
        return begin.call(this, description);
      const start = run.count * 2;
      const pass = begin.call(this, {
        ...description,
        timestampWrites: {querySet: queries, beginningOfPassWriteIndex: start, endOfPassWriteIndex: start + 1}
      });
      // Each of these scenes uses exactly one instanced draw per pass.
      const original = pass.draw;
      pass.draw = function (...args) {
        if (run.running) collect(canvas, args[1] ?? 1);
        return original.apply(this, args);
      };
      return pass;
    };
    run.start = () => {
      if (!instrumented?.features.has('timestamp-query'))
        return 'timestamp-query unavailable on selected device';
      queries = instrumented.createQuerySet({type: 'timestamp', count: n * 2});
      run.running = true;
    };
    run.finish = async () => {
      const bytes = n * 16;
      const records = instrumented.createBuffer({
        size: bytes,
        usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC
      });
      const read = instrumented.createBuffer({
        size: bytes,
        usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST
      });
      try {
        const writer = instrumented.createCommandEncoder();
        writer.resolveQuerySet(queries, 0, n * 2, records, 0);
        writer.copyBufferToBuffer(records, 0, read, 0, bytes);
        instrumented.queue.submit([writer.finish()]);
        await read.mapAsync(GPUMapMode.READ);
        const clock = new BigUint64Array(read.getMappedRange());
        const ns = Array.from({length: n}, (_, i) => Number(clock[i * 2 + 1] - clock[i * 2]));
        read.unmap();
        return {adapter, api: 'timestamp-query', ns};
      } finally {
        queries.destroy();
        records.destroy();
        read.destroy();
      }
    };
  } else if (driver === 'webgl2' && window.WebGL2RenderingContext) {
    let gl, ext;
    const draw = WebGL2RenderingContext.prototype.drawArraysInstanced;
    const results = [];
    WebGL2RenderingContext.prototype.drawArraysInstanced = function (...args) {
      if (this.canvas.matches(selector)) run.submits++;
      if (!run.running || this !== gl) return draw.apply(this, args);
      const query = gl.createQuery();
      gl.beginQuery(ext.TIME_ELAPSED_EXT, query);
      try {
        return draw.apply(this, args);
      } finally {
        gl.endQuery(ext.TIME_ELAPSED_EXT);
        results.push(query);
        collect(gl.canvas, args[3]);
      }
    };
    run.start = () => {
      gl = document.querySelector(selector)?.getContext('webgl2');
      ext = gl?.getExtension('EXT_disjoint_timer_query_webgl2');
      if (!ext) return 'EXT_disjoint_timer_query_webgl2 unavailable';
      gl.getParameter(ext.GPU_DISJOINT_EXT);
      run.running = true;
    };
    run.finish = async () => {
      const start = performance.now();
      try {
        while (!gl.getQueryParameter(results.at(-1), gl.QUERY_RESULT_AVAILABLE)) {
          await new Promise(requestAnimationFrame);
          if (performance.now() - start > 6000) throw Error('Timer query readback timed out');
        }
        if (gl.getParameter(ext.GPU_DISJOINT_EXT)) return {reason: 'disjoint timer, discarded'};
        const ns = results.map(q => gl.getQueryParameter(q, gl.QUERY_RESULT));
        if (gl.getError() !== gl.NO_ERROR) throw Error('GL query failed');
        return {api: 'EXT_disjoint_timer_query_webgl2', ns};
      } finally {
        for (const q of results) gl.deleteQuery(q);
      }
    };
  } else run.reason = 'API unavailable';
}

function stats(ns) {
  const sorted = ns.slice().sort((a, b) => a - b);
  const pct = p => sorted[Math.ceil(p * sorted.length) - 1] / 1e6;
  return {
    count: sorted.length,
    zero: sorted.filter(v => !v).length,
    p50ms: pct(0.5),
    p95ms: pct(0.95),
    p99ms: pct(0.99),
    meanMs: +(sorted.reduce((s, v) => s + v, 0) / 1e6 / sorted.length).toFixed(5)
  };
}
const browser = await chromium.launch({channel: 'chrome'});
try {
  for (const key of project === 'both' ? Object.keys(scenes) : [project]) {
    const scene = scenes[key];
    assert(scene, 'Expected play, temple or both');
    const origin = 'http://127.0.0.1:' + scene.port;
    for (const view of size === 'all' ? ['1440x900@1', '390x844@3'] : [size]) {
      const [width, height, deviceScaleFactor = 1] = view.split(/[x@]/).map(Number);
      const report = {
        engine: browser.version(),
        project: key,
        width,
        height,
        deviceScaleFactor,
        groups,
        frames,
        note: 'GPU timing scope differs. WebGPU times the render pass. WebGL only times drawArraysInstanced. Includes browser timestamp rounding and scheduling. Never treat this as input latency, full frame time or a cross-API speed ranking.',
        results: [],
        errors: []
      };
      for (const driver of ['webgpu', 'webgl2']) for (const level of levels) {
        const page = await browser.newPage({
          viewport: {width, height},
          deviceScaleFactor,
          isMobile: width < 800,
          hasTouch: width < 800,
          locale: 'zh-CN',
          serviceWorkers: 'block',
          reducedMotion: 'no-preference'
        });
        try {
          page.on('pageerror', e => report.errors.push(e.message));
          page.on('console', m => {
            if (m.type() === 'error') report.errors.push(m.text().slice(0, 160));
          });
          await page.route('**/*', r =>
            new URL(r.request().url()).origin === origin ? r.continue() : r.abort()
          );
          await page.addInitScript(instrument, {driver, selector: scene.selector, n});
          if (level) await page.addInitScript(({storage, level}) => localStorage.setItem(storage, level), {
            storage: key === 'play' ? 'piggy-display-v1' : 'bcs-design-display-v1', level
          });
          await page.goto(origin + '/?scene=' + driver);
          if (key === 'play') await page.locator('#opening-loading').waitFor({state: 'detached'});
          await page.waitForTimeout(2100);
          const actual = await page.locator(scene.selector).getAttribute('data-driver');
          let idle;
          if (level && actual === driver) {
            const session = await page.context().newCDPSession(page);
            await session.send('Performance.enable');
            const read = async () => {
              const {metrics} = await session.send('Performance.getMetrics');
              const data = Object.fromEntries(metrics.map(m => [m.name, m.value]));
              return {time: data.Timestamp, main: data.TaskDuration, paints: await page.evaluate(() => passProbe.submits)};
            };
            const a = await read();
            await page.waitForTimeout(3000);
            const b = await read();
            const duration = b.time - a.time;
            idle = {
              draws: b.paints - a.paints,
              duration: +duration.toFixed(3),
              drawsPerSecond: +((b.paints - a.paints) / duration).toFixed(2),
              mainThreadMsPerSecond: +((b.main - a.main) * 1000 / duration).toFixed(2)
            };
            await session.detach();
            assert.equal(await page.locator('html').getAttribute('data-display'), level);
            // Same greeting gesture at all three tiers. Low can sleep between interactions.
            await page.evaluate(selector => {
              const tap = () => document.querySelector(selector).click();
              tap();
              window.greeting = setInterval(tap, 715);
            }, key === 'play' ? '.home-greet' : '.call-on');
            await page.waitForTimeout(260);
          }
          const reason =
            actual !== driver
              ? 'Selected renderer unavailable'
              : await page.evaluate(() => passProbe.reason || passProbe.start());
          if (reason) {
            report.results.push({driver, actual, level, idle, reason});
            continue;
          }
          await page.waitForFunction(n => passProbe.count === n, n, {timeout: n * 70 + 8000});
          const result = await page.evaluate(async () => {
            clearInterval(window.greeting);
            const data = await passProbe.finish();
            const times = passProbe.times;
            const gaps = times.slice(1).map((t,i) => t-times[i]).sort((a,b) => a-b);
            return {
              ...data,
              submitsPerSecond: +((times.length - 1) * 1000 / (times.at(-1) - times[0])).toFixed(2),
              p95GapMs: +gaps[Math.floor(gaps.length * .95)].toFixed(2),
              canvasSize: passProbe.canvasSize,
              minInstances: Math.min(...passProbe.instances),
              maxInstances: Math.max(...passProbe.instances)
            };
          });
          if (result.ns) {
            assert.equal(result.ns.length, n);
            assert(
              result.ns.every(x => Number.isFinite(x) && x >= 0),
              'Invalid timing result'
            );
            result.stats = stats(result.ns);
            result.groups = Array.from({length: groups}, (_, i) =>
              stats(result.ns.slice(i * frames, (i + 1) * frames))
            );
          }
          console.log(key, view, driver, level, idle, JSON.stringify(result.stats || result.reason));
          report.results.push({driver, actual, level, idle, ...result});
        } finally {
          await page.close();
        }
      }
      await writeFile(join(folder, key + '-' + view + (preset ? '-' + preset : '') + '.json'), JSON.stringify(report, null, 2) + '\n');
      assert.deepEqual(report.errors, []);
    }
  }
} finally {
  await browser.close();
}
