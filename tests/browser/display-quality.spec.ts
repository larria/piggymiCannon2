import {test, expect, type Page} from '@playwright/test';
import {boot} from './qa-app';

test.beforeEach(async ({page}) => {
  await page.addInitScript(() => Reflect.deleteProperty(Navigator.prototype, 'serviceWorker'));
});
const menu = '.header-tools [data-dialog=settings]';
const battle = '.battle-stage [data-dialog=settings]';
const choice = (level: string) => '[data-motion-choice=' + level + ']';
async function load(page: Page, query = '?scene=canvas') {
  await page.goto('./' + query);
  await expect(page.locator('#opening-loading')).toHaveCount(0);
  await expect(page.locator('.home-illustration')).toHaveAttribute('data-ready','true');
}
async function pick(page: Page, level: string, from = menu) {
  await page.locator(from).click();
  await page.locator(choice(level)).click();
  await expect(page.locator(choice(level))).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('html')).toHaveAttribute('data-display',level);
  await page.keyboard.press('Escape');
}
async function pixels(page: Page, id = '#home-art') {
  return page.locator(id).evaluate((el: HTMLCanvasElement) => el.width * el.height);
}
test('legacy economy, four levels, stable idle and full-rate interaction survive reload', async ({page}) => {
  await page.addInitScript(() => {
    localStorage.setItem('piggy-valley-mode-v1','eco');
    const clear = CanvasRenderingContext2D.prototype.clearRect;
    (window as any).paints = 0;
    CanvasRenderingContext2D.prototype.clearRect = function(...args) {
      if (this.canvas.id === 'home-art') (window as any).paints++;
      return clear.apply(this,args);
    };
  });
  await load(page);
  await expect(page.locator('html')).toHaveAttribute('data-display','low');
  const count = () => page.evaluate(() => (window as any).paints);
  await page.waitForTimeout(350);
  const resting = await count(), low = await pixels(page);
  await page.waitForTimeout(350);
  expect(await count()).toEqual(resting);
  await page.locator('.home-greet').click();
  await expect.poll(count).toBeGreaterThan(resting + 3);
  await pick(page,'high');
  await expect.poll(()=>pixels(page)).toBeGreaterThan(low);
  const high = await pixels(page);
  await pick(page,'medium');
  await expect.poll(()=>pixels(page)).toBeLessThan(high);
  expect(await pixels(page)).toBeGreaterThan(low);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-display','medium');
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(page.locator('html')).toHaveAttribute('data-display','still');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await expect(page.locator('html')).toHaveAttribute('data-display','medium');
  await pick(page,'still');
  await expect(page.locator('#lobby-overlay')).toHaveAttribute('data-motion','still');
});

test('one press selects and saves a measured tier, background and manual choices cancel a pending run', async ({page}) => {
  await page.addInitScript(() => Object.defineProperty(navigator,'hardwareConcurrency',{value:2}));
  await load(page);
  await page.locator(menu).click();
  const run = page.getByRole('button',{name:'自动检测并设置'});
  await run.click();
  await expect(run).toHaveAttribute('aria-busy','true');
  await expect(page.locator('[data-display-status]')).toHaveText(/已自动设置为低档/);
  await expect(page.locator(choice('low'))).toHaveAttribute('aria-pressed','true');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-display','low');
  await page.locator(menu).click();
  await run.click();
  await page.locator(choice('medium')).click();
  await expect(run).toHaveAttribute('aria-busy','false');
  await run.click();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(1050);
  await expect(page.locator('html')).toHaveAttribute('data-display','medium');
  await page.locator(menu).click();
  await run.click();
  await page.evaluate(() => {
    Object.defineProperty(document,'hidden',{value:true,configurable:true});
    document.dispatchEvent(new Event('visibilitychange'));
    Reflect.deleteProperty(document,'hidden');
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(run).toHaveAttribute('aria-busy','false');
  await expect(page.locator(choice('medium'))).toHaveAttribute('aria-pressed','true');
});

test('a failed probe, private storage and system preferences are safe to override',async ({page})=>{
  await page.addInitScript(() => {
    const save = Storage.prototype.setItem;
    Storage.prototype.setItem = function(k,v){
      if(k==='piggy-display-v1') throw Error('Private mode');
      return save.apply(this,[k,v]);
    };
  });
  await load(page);
  await page.locator(menu).click();
  await page.locator(choice('medium')).click();
  await expect(page.locator('[data-display-status]')).toContainText('仅本次有效');
  await page.evaluate(()=>{CanvasRenderingContext2D.prototype.getImageData=()=>{throw Error('Unavailable')};});
  await page.locator('[data-detect]').click();
  await expect(page.locator('[data-display-status]')).toContainText('已保留原设置');
  await expect(page.locator(choice('medium'))).toHaveAttribute('aria-pressed','true');
});

test('mid-match changes preserve the logical view, timer, game and portrait hit targets',async ({page})=>{
  await boot(page);
  await page.evaluate(()=>{
    const {renderer:r}=(window as any).__qa;
    r.zoomBy(1.13);r.panBy(15,6);r.draw(0);
  });
  const state=()=>page.evaluate(()=>{
    const {renderer:r,game:g}=(window as any).__qa;
    return {rect:[r.viewWidth,r.viewHeight,r.offsetX,r.offsetY,r.zoom],field:g.land.revision,
      current:g.current,seed:g.config.seed,actors:g.tanks.map((x:any)=>[x.x,x.y,x.hp,x.crew])};
  });
  const before=await state(), size=await pixels(page,'#battlefield');
  for(const level of ['medium','low','still','high']){
    await pick(page,level,battle);
    await expect(page.locator('#battlefield')).toHaveAttribute('data-display',level);
    const result=await page.evaluate(()=>{
      const {game:g,renderer:r}=(window as any).__qa;
      r.draw(0);
      return {aligned:!r.stage||r.stage.canvas.width===r.canvas.width&&r.stage.canvas.height===r.canvas.height,
        hit:r.portraitHits.some((p:any)=>r.portraitAt(p.x,p.y)===p.id),paused:g.paused};
    });
    expect(result).toEqual({aligned:true,hit:true,paused:false});
    expect(await state()).toEqual(before);
    if(level==='high')expect(await pixels(page,'#battlefield')).toBe(size);
    else expect(await pixels(page,'#battlefield')).toBeLessThan(size);
  }
  await pick(page,'low',battle);
  const sample=()=>page.evaluate(()=>{const q=(window as any).__qa;return [q.game.elapsed,q.renderer.frames]});
  await page.waitForTimeout(300);
  const [t,draws] = await sample();
  await page.waitForTimeout(460);
  const [t2,draws2] = await sample();
  expect(t2).toBeGreaterThan(t);
  expect(draws2-draws).toBeLessThan(5);
  await page.locator('#battlefield').dispatchEvent('wheel',{deltaY:140,clientX:570,clientY:300});
  await expect.poll(async ()=>(await state()).rect[4]).not.toBe(before.rect[4]);
});

test('low album avoids speculative material loads but preserves turn, lighting and export size',async ({page})=>{
  const images: string[]=[];
  page.on('request',r=>{if(/-surface.webp|\/lighting\//.test(r.url()))images.push(r.url());});
  await load(page,'');
  await pick(page,'low');
  await page.locator('.home-focus').click();
  await page.locator('.portrait-lamp').click();
  await expect(page.locator('.portrait-light')).toHaveAttribute('data-ready','true');
  await page.locator('[data-light=moon]').click();
  await expect(page.locator('[data-light=moon]')).toHaveAttribute('aria-pressed','true');
  const save = page.waitForEvent('download');
  await page.locator('.portrait-save').click();
  const download = await save;
  const file = await download.createReadStream();
  const parts: Buffer[]=[];for await(const part of file)parts.push(part);
  const data=Buffer.concat(parts);
  expect(data.readUInt32BE(16)).toBe(1280);
  expect(data.readUInt32BE(20)).toBe(1280);
  await page.locator('.portrait-angle').press('ArrowRight');
  await expect(page.locator('.portrait-light')).toHaveAttribute('data-frame','32');
  expect(images).toEqual([]);
});

test('the low lobby sleeps before and after matches and never accumulates hidden render layers', async ({page}) => {
  const errors: string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    localStorage.setItem('piggy-display-v1','low');
    const frame=window.requestAnimationFrame;
    (window as any).callbacks=0;
    window.requestAnimationFrame=cb=>frame(t=>{(window as any).callbacks++;cb(t)});
  });
  await load(page);
  const layer=page.locator('.pixi-battle-layer');
  const idle=async()=>{
    await expect(page.locator('body')).toHaveClass(/lobby-mode/);
    await expect(layer).toHaveCount(0);
    await page.waitForTimeout(430);
    const reads=()=>page.evaluate(()=>(window as any).callbacks);
    const n=await reads();
    await page.waitForTimeout(350);
    expect(await reads()).toBe(n);
  };
  await idle();
  for(let i=0;i<3;i++){
    await page.locator('#quick-start').click();
    await expect(page.locator('#battlefield')).toHaveAttribute('data-render-backend','pixi');
    await expect(layer).toHaveCount(1);
    await expect(layer).toBeVisible();
    await page.locator('#exit-match').click();
    await page.locator('[data-action=leave-match]').click();
    await idle();
  }
  await page.locator('[data-hero=dad]').click();
  await expect(page.locator('.home-illustration')).toHaveAttribute('data-pilot','dad');
  expect(errors).toEqual([]);
});

test('a paused replay stays still, zooms on demand and finishes with the same result', async ({page})=>{
  await page.addInitScript(()=>localStorage.setItem('piggy-display-v1','low'));
  await boot(page);
  await page.waitForTimeout(1400);
  await page.locator(battle).click();
  await page.locator('[data-action=save-replay]').click();
  await expect(page.locator('#dialog .replay-save-status')).toContainText('已保存本局录像');
  await page.keyboard.press('Escape');
  await page.locator('#exit-match').click();
  await page.locator('[data-action=leave-match]').click();
  await page.locator('[data-dialog=replays]').click();
  await page.locator('[data-play-replay]').click();
  await page.evaluate(()=> (window as any).__qa.renderer.finishTour());
  await page.locator('#replay-pause').click();
  await expect(page.locator('#replay-status')).toHaveText('录像已暂停');
  const sample=()=>page.evaluate(()=>{
    const q=(window as any).__qa;
    return {time:q.playback.time,frames:q.renderer.frames,zoom:q.renderer.zoom};
  });
  await page.waitForTimeout(550);
  const a=await sample();
  await page.waitForTimeout(300);
  expect(await sample()).toEqual(a);
  await page.locator('#battlefield').dispatchEvent('wheel',{deltaY:160,clientX:540,clientY:320});
  await expect.poll(async()=>(await sample()).zoom).not.toBe(a.zoom);
  await pick(page,'medium',battle);
  expect((await sample()).time).toBe(a.time);
  await page.locator('#replay-pause').click();
  await expect(page.locator('#replay-status')).toHaveText('播放完毕 · 已校验');
  await page.locator('#replay-exit').click();
  await expect(page.locator('.pixi-battle-layer')).toHaveCount(0);
});
