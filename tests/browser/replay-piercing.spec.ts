import {test,expect} from '@playwright/test';import {writeFileSync,readFileSync} from 'node:fs';import {boot} from './qa-app';
const version=JSON.parse(readFileSync('package.json','utf8')).version;
for(const width of [1194,1210])test(`${width}: real UI saves a local clip, reloads its library and replays exact shots without changing stats`,async({page,browserName})=>{
 await page.setViewportSize({width,height:834});await boot(page,true,'factory','missile','bowl');
 await page.locator('.quick-items [data-item="double"]').click();await page.locator('#angle').evaluate((el:HTMLInputElement)=>{el.value='40';el.dispatchEvent(new Event('input',{bubbles:true}));});await page.locator('#power').evaluate((el:HTMLInputElement)=>{el.value='45';el.dispatchEvent(new Event('input',{bubbles:true}));});await page.evaluate(()=>(document.activeElement as HTMLElement)?.blur());await page.keyboard.down(' ');await page.waitForTimeout(450);await page.keyboard.up(' ');await page.waitForTimeout(1100);
 await page.locator('.battle-stage [data-dialog="settings"]').click();await page.locator('[data-action="save-replay"]').click();await expect(page.locator('#dialog .replay-save-status')).toContainText('已保存本局录像');
 const stored=await page.evaluate(()=>{const text=localStorage.getItem('piggy-replays-v1')!,clips=JSON.parse(text);return {clip:clips[0],bytes:new TextEncoder().encode(text).length,stats:localStorage.getItem('piggy-stats'),settings:localStorage.getItem('piggy-settings')};});
 expect(stored.clip.formatVersion).toBe(1);expect(stored.clip.initial.initial.config.map).toBe('factory');expect(stored.clip.commands.length).toBeGreaterThan(20);expect(stored.clip.commands.filter((c:any[])=>c[0]===-2).map((c:any[])=>c[1])).toEqual(['charge-wait','charge-start','charge-stop']);expect(stored.bytes).toBeLessThan(750000);
 const save=await page.locator('[data-action="save-replay"]').boundingBox(),close=await page.locator('.dialog-primary').boundingBox();expect(save!.y+save!.height).toBeLessThan(834);expect(close!.y+close!.height).toBeLessThan(834);
 await page.screenshot({path:`QA/v${version}-recording-settings-${width}-${browserName}.png`,scale:'css'});await page.locator('#close-dialog').click();await page.locator('#exit-match').click();await page.locator('[data-action="leave-match"]').click();
 await page.reload();await page.locator('[data-dialog="replays"]').click();await expect(page.locator('.replay-entry')).toHaveCount(1);await page.screenshot({path:`QA/v${version}-library-${width}-${browserName}.png`,scale:'css'});await expect(page.locator('.replay-entry strong')).toHaveText('钢铁工厂');const expectedSettings=await page.evaluate(()=>{const audio=(window as any).__qa.audio,start=audio.startCharge.bind(audio);(window as any).__replayChargeStarts=0;audio.startCharge=()=>{(window as any).__replayChargeStarts++;start();};return localStorage.getItem('piggy-settings');});await page.locator('[data-play-replay]').click();
 // Pause via the real control while the tour still holds the short recording;
 // ending the tour first can let it finish before WebKit dispatches the click.
 await page.locator('#replay-pause').click();await expect(page.locator('#replay-status')).toHaveText('录像已暂停');await page.keyboard.press('F5');await expect(page.locator('#fire-button')).toBeDisabled();await expect(page.locator('#game-overlay')).toBeHidden();const paused=await page.locator('#replay-time').textContent();await page.evaluate(()=>(document.activeElement as HTMLElement)?.blur());await page.keyboard.press(' ');await page.waitForTimeout(250);expect(await page.locator('#replay-time').textContent()).toBe(paused);
 const bar=await page.locator('#replay-controls').boundingBox(),dash=await page.locator('.dashboard').boundingBox();expect(bar!.y+bar!.height).toBeLessThanOrEqual(dash!.y+1);
 await page.screenshot({path:`QA/v${version}-replay-${width}-${browserName}.png`,scale:'css'});await page.locator('#replay-speed').click();await expect(page.locator('#replay-speed')).toHaveText('2×');await page.locator('#replay-pause').click();await expect(page.locator('#replay-status')).toHaveText('播放完毕 · 已校验',{timeout:15000});
 expect(await page.evaluate(()=>(window as any).__replayChargeStarts)).toBeGreaterThan(0);expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('piggy-replays-v1')!).length)).toBe(1);expect(await page.evaluate(()=>localStorage.getItem('piggy-stats'))).toBe(stored.stats);expect(await page.evaluate(()=>localStorage.getItem('piggy-settings'))).toBe(expectedSettings);
 await page.locator('#replay-restart').click();await page.keyboard.press('F5');await expect(page.locator('#replay-status')).toHaveText('播放完毕 · 已校验',{timeout:15000});await page.locator('#replay-exit').click();await expect(page.locator('#lobby-overlay')).toBeVisible();await page.locator('[data-dialog="replays"]').click();await page.locator('[data-delete-replay]').click();await expect(page.locator('.replay-entry')).toHaveCount(0);
 writeFileSync(`QA/v${version}-replay-${width}-${browserName}.json`,JSON.stringify({width,browserName,bytes:stored.bytes,seed:stored.clip.initial.initial.config.seed,actualMap:stored.clip.initial.initial.config.map,commands:stored.clip.commands.length,duration:stored.clip.duration,exactStateVerified:true,statsUnchanged:true,localReload:true,deleted:true},null,2));
});
test('descending Flyfire on a compact permanent mushroom produces four descending damage events and resolves normally',async({page,browserName})=>{
 await boot(page,true,'temple','missile','bowl');const report=await page.evaluate(()=>{
  const q=(window as any).__qa,g=q.game;g.fog=false;g.wind=0;const node=Math.round(g.worldWidth/2);let cap=0;while(cap<g.worldHeight&&!g.land.protectedMask[cap*g.land.stride+node])cap++;g.crater(node,cap-210,420,200);Object.assign(g.tanks[0],{x:143,y:g.support(143,0)-18,fallVelocity:0});Object.assign(g.tanks[1],{x:node,y:cap-18,fallVelocity:0});g.fire();Object.assign(g.projectiles[0],{x:node,y:cap-100,vx:0,vy:650,age:2});const update=g.update.bind(g);for(let i=0;i<100&&g.projectiles.length;i++)update(1/120);g.update=()=>{};q.renderer.focusAt(node,cap-120);q.renderer.draw(0);q.updateUI();const s=g.battleSnapshot();return {phase:g.phase,rounds:g.projectiles.length,impacts:s.events.filter((e:any)=>e.type==='impact').map((e:any)=>e.data),damage:s.events.filter((e:any)=>e.type==='damage'&&e.data.target===1).map((e:any)=>e.data),protectedRemaining:g.land.solid(node,cap)};
 });
 expect(report.phase).toBe('resolving');expect(report.rounds).toBe(0);expect(report.impacts.map(e=>e.section)).toEqual([1,2,3,4]);expect(report.damage).toHaveLength(4);for(let i=1;i<4;i++)expect(report.damage[i].requested).toBeLessThan(report.damage[i-1].requested);expect(report.protectedRemaining).toBe(true);await expect(page.locator('#game-overlay')).toBeHidden();await page.waitForTimeout(200);await page.screenshot({path:`QA/v${version}-pierce-temple-${browserName}.png`,scale:'css'});writeFileSync(`QA/v${version}-pierce-temple-${browserName}.json`,JSON.stringify(report,null,2));
});
test('unavailable local storage gives an explicit save failure',async({page})=>{
 await page.addInitScript(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='piggy-replays-v1')throw new DOMException('Quota exceeded','QuotaExceededError');return original.call(this,key,value);};});await boot(page);await page.locator('.battle-stage [data-dialog="settings"]').click();await page.locator('[data-action="save-replay"]').click();await expect(page.locator('#dialog .replay-save-status')).toContainText('录像保存失败');expect(await page.evaluate(()=>localStorage.getItem('piggy-replays-v1'))).toBe(null);
});
test('snapshot copied during playback belongs to the clip, not a different suspended match',async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(navigator.clipboard,'writeText',{value:async text=>(window as any).__replayCopy=text}));await boot(page,true,'factory','cannon','bowl');
 const first=await page.evaluate(()=>{const q=(window as any).__qa,g=q.game;return {seed:g.config.seed,map:g.config.map};});
 // Use a real item/aim action; save the clip through its UI.
 await page.locator('.quick-items [data-item="boost"]').click();await page.locator('.battle-stage [data-dialog="settings"]').click();await page.locator('[data-action="save-replay"]').click();await page.locator('#close-dialog').click();await page.locator('#exit-match').click();await page.locator('[data-action="leave-match"]').click();
 const second=await page.evaluate(()=>{const q=(window as any).__qa;q.newMatch({...q.game.config,map:'temple',mapChoice:'temple'},false);return (window as any).__qa.game.config.seed;});expect(second).not.toBe(first.seed);await page.locator('[data-dialog="replays"]').click();await page.locator('[data-play-replay]').click();await page.keyboard.press('F5');await page.waitForFunction(()=>(window as any).__qa.playback?.done);await expect(page.locator('#replay-status')).toHaveText('播放完毕 · 已校验');await page.locator('.battle-stage [data-dialog="settings"]').click();await page.locator('#copy-battle-snapshot').click();const text=await page.evaluate(()=>(window as any).__replayCopy),snapshot=JSON.parse(text.match(/```json\n([\s\S]*?)\n```/)[1]);
 expect(snapshot.initial.config.seed).toBe(first.seed);expect(snapshot.current.config.seed).toBe(first.seed);expect(snapshot.initial.config.map).toBe('factory');expect(snapshot.current.config.map).toBe('factory');expect(snapshot.current.tanks[0].boost).toBe(true);expect(snapshot.playbackInfo.recordingSeed).toBe(first.seed);expect(text).toContain('当前为录像回放');expect(snapshot.current.config.seed).not.toBe(second);await page.locator('#close-dialog').click();await page.locator('#replay-exit').click();expect(await page.evaluate(()=>(window as any).__qa.game.config.map)).toBe('temple');
});

test('a full local replay library explains why the save failed in the open settings dialog',async({page})=>{
 await boot(page);
 await page.evaluate(()=>{
  const original=(window as any).__qa.recorder.export();
  localStorage.setItem('piggy-replays-v1',JSON.stringify(Array.from({length:6},(_,i)=>({...original,id:`${original.id}-${i}`}))));
 });
 await page.locator('.battle-stage [data-dialog="settings"]').click();
 await page.locator('[data-action="save-replay"]').click();
 const status=page.locator('#dialog .replay-save-status');
 await expect(status).toHaveText('最多保存6局录像，请先删除一局。');
 await expect(status).toBeInViewport();
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('piggy-replays-v1')!).length)).toBe(6);
});

test('a full replay library also reports failure on the result card',async({page})=>{
 await boot(page);
 await page.evaluate(()=>{
  const q=(window as any).__qa;const original=q.recorder.export();
  localStorage.setItem('piggy-replays-v1',JSON.stringify(Array.from({length:6},(_,i)=>({...original,id:`${original.id}-${i}`}))));
  q.game.phase='ended';q.game.winner=q.game.active.team;q.game.resultAge=3.5;q.updateUI();
 });
 await page.locator('.result-footer [data-action="save-replay"]').click();
 await expect(page.locator('.result-battle .replay-save-status')).toHaveText('最多保存6局录像，请先删除一局。');
 await expect(page.locator('.result-battle .replay-save-status')).toBeInViewport();
});
