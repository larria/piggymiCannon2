import {test, expect} from '@playwright/test';

test('a cold install lets all four portraits turn through every real frame offline', async ({
  page,
  context
}) => {
  test.setTimeout(90000);
  await page.emulateMedia({reducedMotion: 'reduce'});
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('./');
  await expect(page.locator('#opening-loading')).toHaveCount(0, {timeout: 35000});
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await context.setOffline(true);
  await page.reload({waitUntil: 'domcontentloaded'});
  await expect(page.locator('#opening-loading')).toHaveCount(0, {timeout: 20000});
  await expect(page.locator('.home-illustration')).toHaveAttribute('data-ready', 'true');
  await page.locator('.home-focus').click();
  await page.locator('.portrait-mode').click();

  const hashes: number[] = [];
  for (const pilot of ['mimi', 'dad', 'fox', 'fish']) {
    if (hashes.length) await page.locator('.portrait-pager > button').last().click();
    await expect(page.locator('.portrait-frame')).toHaveAttribute('data-pilot', pilot);
    await expect(page.locator('.portrait-orbit')).toHaveAttribute('data-frame', '31');
    const result = await page.evaluate(async () => {
      const angle = document.querySelector<HTMLInputElement>('.portrait-angle')!;
      const canvas = document.querySelector<HTMLCanvasElement>('.portrait-orbit')!;
      const ctx = canvas.getContext('2d')!;
      const rows = [];
      for (let step = 0; step <= 62; step++) {
        angle.value = String(step);
        angle.dispatchEvent(new Event('input'));
        const start = performance.now();
        while (canvas.dataset.frame !== angle.value) {
          if (performance.now() - start > 3000) throw new Error('Missing offline frame ' + step);
          await new Promise(requestAnimationFrame);
        }
        // Hash strips from the face and the coat. Catch duplicates, empty cells
        // and stale frames without relying on OS-specific WebP encoding.
        let hash = 0,
          opaque = 0;
        for (const y of [190, 338, 536]) {
          const strip = ctx.getImageData(0, y, canvas.width, 1).data;
          for (let i = 0; i < strip.length; i += 4) {
            if (strip[i + 3] > 200) opaque++;
            hash = (Math.imul(31, hash) + strip[i] * 11 + strip[i + 1] * 5 + strip[i + 2] + strip[i + 3]) | 0;
          }
        }
        if (opaque < 250) throw new Error('Unexpectedly empty frame ' + step);
        rows.push(hash);
      }
      return rows;
    });
    hashes.push(...result);
    await expect(page.locator('.portrait-retry')).toBeHidden();
  }
  expect(new Set(hashes).size).toBe(252);
  // Request the light maps only after the network has gone away. Reduced
  // motion draws a single Canvas frame and does not need the material maps.
  await page.locator('.portrait-mode').click();
  await page.locator('#close-dialog').click();
  await page.emulateMedia({reducedMotion: 'no-preference'});
  await page.locator('[data-hero=mimi]').click();
  await page.locator('.home-focus').click();
  await page.locator('.portrait-lamp').click();
  for (const pilot of ['mimi', 'dad', 'fox', 'fish']) {
    if (pilot !== 'mimi') await page.locator('.portrait-pager > button').last().click();
    await expect(page.locator('.portrait-frame')).toHaveAttribute('data-pilot', pilot);
    await expect(page.locator('.portrait-light[data-ready] canvas')).toBeVisible();
    await expect(page.locator('.portrait-retry')).toBeHidden();
    const ready = await page.evaluate(async name => {
      const im = new Image();
      im.src = new URL('valley/' + name + '-surface.webp', document.baseURI).href;
      await im.decode();
      return [im.naturalWidth, im.naturalHeight];
    }, pilot);
    expect(ready).toEqual([768, 768]);
    // Cross all seven colour / material pairs. Leave the full-size front
    // portrait available after the smaller textures have been used.
    for (const index of [0, 9, 18, 27, 36, 45, 62, 31]) {
      await page.locator('.portrait-angle').evaluate((el: HTMLInputElement, index) => {
        el.value = String(index);
        el.dispatchEvent(new Event('input'));
      }, index);
      await expect(page.locator('.portrait-light')).toHaveAttribute('data-frame', String(index));
    }
    await expect(page.locator('.portrait-save')).toBeEnabled();
  }
  expect(errors).toEqual([]);
});
