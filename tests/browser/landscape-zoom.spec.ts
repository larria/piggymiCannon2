import {test, expect, type Page} from '@playwright/test';
import {boot} from './qa-app';

async function prepare(page: Page, software = false) {
  if (software)
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (
        this: HTMLCanvasElement,
        type: string,
        ...args: unknown[]
      ) {
        return type.startsWith('webgl') ? null : Reflect.apply(original, this, [type, ...args]);
      } as typeof original;
    });
  await boot(page, false);
  await selectMap(page, 'sky');
  await expect(page.locator('#battlefield')).toHaveAttribute(
    'data-render-backend',
    software ? 'canvas' : 'pixi'
  );
}

async function selectMap(page: Page, map: string) {
  await page.evaluate(async map => {
    const q = (window as any).__qa;
    q.newMatch({...q.game.config, map, mapChoice: map, timer: 0, seed: 393}, true);
    const {game, renderer, recorder} = (window as any).__qa;
    recorder?.detach();
    game.update = () => {};
    await renderer.ready;
    await renderer.retryScenery();
    // Finish the scheduled match layout and any pending image decode before
    // measuring uploads due exclusively to the subsequent gestures.
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    renderer.camera.center(game.worldWidth / 2, game.worldHeight / 2, false);
    renderer.draw(0);
  }, map);
}

// Read the actual composited layer before WebGL discards its drawing buffer.
// CSS, the overlaid figures and the opaque page background cannot mask a hole.
async function inspect(page: Page, corners = false) {
  return page.evaluate(corners => {
    const {game, renderer: r} = (window as any).__qa;
    const stage = r.stage;
    const source: HTMLCanvasElement = stage?.canvas ?? r.canvas;
    const scratch = document.createElement('canvas');
    scratch.width = source.width;
    scratch.height = source.height;
    const ctx = scratch.getContext('2d', {willReadFrequently: true})!;
    const views = corners
      ? [
          [0, -1],
          [1, -1],
          [1, 1],
          [0, 1]
        ]
      : [[0.5, 0.5]];
    const holes = [];
    const uploads = stage?.uploads;
    for (const [i, [x, y]] of views.entries()) {
      if (corners) {
        r.camera.center(game.worldWidth * x, game.worldHeight * y, false);
        game.shake = 10;
        r.time = i * 0.053;
      }
      const previous = stage?.frames;
      r.draw(0);
      if (stage && previous === stage.frames) stage.app.render();
      ctx.globalCompositeOperation = 'copy';
      ctx.drawImage(source, 0, 0);
      const pixels = ctx.getImageData(0, 0, source.width, source.height).data;
      let gap = 0;
      for (let p = 3; p < pixels.length; p += 4) if (pixels[p] !== 255) gap++;
      holes.push(gap);
    }
    game.shake = 0;
    return {
      holes,
      zoom: r.zoom,
      extraUploads: stage ? stage.uploads - uploads : 0,
      backend: r.backend,
      foreground: [r.canvas.width, r.canvas.height],
      backdrop: [source.width, source.height]
    };
  }, corners);
}

test.describe('wide desktop panorama', () => {
  test.use({viewport: {width: 1452, height: 834}, deviceScaleFactor: 2, hasTouch: false, isMobile: false});
  test('real wheel, scroll reversal and trackpad leave a fully painted sky and a reusable frame', async ({
    page
  }) => {
    await prepare(page);
    const field = page.locator('#battlefield');
    const b = (await field.boundingBox())!;
    const clientX = b.x + b.width * 0.54,
      clientY = b.y + b.height * 0.42;
    await page.mouse.move(clientX, clientY);
    const initial = await inspect(page);
    expect(initial.zoom).toBe(1);
    for (const delta of [180, 180, -180]) {
      const previous = await page.evaluate(() => (window as any).__qa.renderer.zoom);
      await page.mouse.wheel(0, delta);
      await page.waitForFunction(
        ({previous, delta}) => {
          const z = (window as any).__qa.renderer.zoom;
          return delta > 0 ? z < previous || z === 0.7 : z > previous;
        },
        {previous, delta}
      );
      const current = await inspect(page);
      expect(current.backdrop).toEqual(initial.foreground);
      expect(current.holes).toEqual([0]);
    }
    for (const deltaY of [-180, 180]) {
      await field.dispatchEvent('wheel', {clientX, clientY, ctrlKey: true, deltaY});
      const state = await inspect(page, true);
      expect(state.zoom).toBe(deltaY > 0 ? 0.7 : 1.8);
      expect(state.holes).toEqual([0, 0, 0, 0]);
      expect(state.extraUploads).toBe(0);
      expect(state.backdrop).toEqual(state.foreground);
    }
    const cached = await page.evaluate(() => {
      const r = (window as any).__qa.renderer;
      r.draw(0);
      const frames = r.stage.frames;
      r.draw(0);
      return r.stage.frames === frames;
    });
    expect(cached).toBe(true);
  });
});

for (const [name, width, height, dpr, touch, software] of [
  ['fractional desktop', 1437, 783, 1.25, false, false],
  ['phone landscape', 844, 390, 2, true, false],
  ['phone portrait', 390, 844, 3, true, false],
  ['wide Canvas', 1536, 690, 1, false, true]
] as const)
  test.describe(name, () => {
    test.use({viewport: {width, height}, deviceScaleFactor: dpr, hasTouch: touch, isMobile: touch});
    test('all maps stay opaque at each camera limit during zoom and shake', async ({page}) => {
      await prepare(page, software);
      for (const map of ['sky', 'coast', 'valley', 'factory', 'temple', 'moon', 'egypt']) {
        if (map !== 'sky') await selectMap(page, map);
        for (const zoom of [0.7, 1.8]) {
          await page.evaluate(zoom => {
            const r = (window as any).__qa.renderer;
            r.zoomBy(zoom / r.zoom, 0.2, 0.8);
          }, zoom);
          const current = await inspect(page, true);
          expect(current.backend).toBe(software ? 'canvas' : 'pixi');
          expect(current.holes, map + ' at ' + current.zoom).toEqual([0, 0, 0, 0]);
          expect(current.backdrop).toEqual(current.foreground);
          expect(current.extraUploads).toBe(0);
        }
      }
    });
  });
