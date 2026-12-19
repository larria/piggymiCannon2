import {test,expect} from '@playwright/test';
import {defaultSlots} from '../../src/crew';
import {freshProgression,PROGRESSION_KEY} from '../../src/progression';
import {boot} from './qa-app';

const views=[
 ['desktop',1512,982,false],['ipad',1194,834,true],
 ['portrait',390,844,true],['landscape',844,390,true],['compact',568,320,true],
] as const;

for(const [name,width,height,touch] of views)test.describe(name,()=>{
 test.use({viewport:{width,height},isMobile:touch,hasTouch:touch});
 test('solo brawl reuses the preset and keeps the result actions and scroll area usable',async({page,browserName})=>{
  const config={slots:defaultSlots().map((s,i)=>({...s,vehicle:i===0?'beetle':'water'})),map:'factory',mapChoice:'factory',timer:45};
  const progression=freshProgression();progression.profiles.mimi.points=6500;
  await page.addInitScript(({config,progression,key})=>{
   if(!localStorage.getItem('piggy-settings'))localStorage.setItem('piggy-settings',JSON.stringify({slotVersion:1,timerPreferenceVersion:1,config}));
   if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(progression));
  },{config,progression,key:PROGRESSION_KEY});
  await boot(page,false);
  await expect(page.locator('#home-crew-count')).toHaveText('1 人类 · 1 AI');
  const solo=page.getByRole('button',{name:'绝地乱斗',exact:true});
  await expect(solo).toBeInViewport();
  expect(await page.locator('.home-actions').evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
  if(process.env.BRAWL_CAPTURE)await page.screenshot({path:`${process.env.BRAWL_CAPTURE}/${browserName}-${name}-home.png`,scale:'css'});
  await solo.click();
  await expect(page.locator('[data-hud]')).toHaveCount(4);
  const battle=await page.evaluate(()=>{
   const q=(window as any).__qa,g=q.game;q.renderer.finishTour();
   return {ruleset:g.config.ruleset,map:g.config.map,timer:g.clock,humans:g.tanks.filter((t:any)=>t.controller==='human').map((t:any)=>[t.crew,t.difficulty,t.vehicleId]),backpacks:g.tanks.map((t:any)=>g.backpack(t)),seed:g.config.seed};
  });
  expect(battle).toMatchObject({ruleset:'solo-brawl',map:'factory',timer:45,humans:[['mimi','hard','beetle']],backpacks:Array(4).fill(['double','double','boost','boost'])});
  const finish=()=>page.evaluate(()=>{
   const q=(window as any).__qa;q.renderer.finishTour();const g=q.game;g.update=()=>{};g.phase='ended';g.resultAge=3.1;g.winner=g.tanks[0].team;q.updateUI();
  });
  await finish();
  const result=page.locator('.result-battle'),footer=result.locator('.result-footer'),body=result.locator('.result-body');
  await expect(footer.locator('.button')).toHaveText(['再来一局','返回主界面','保存录像']);
  const layout=await result.evaluate(el=>{
   const card=el.getBoundingClientRect(),foot=el.querySelector('.result-footer')!.getBoundingClientRect(),body=el.querySelector('.result-body')!.getBoundingClientRect();
   return {left:card.left,right:card.right,top:card.top,bottom:card.bottom,body:body.height,height:card.height,footer:foot.height,unused:card.bottom-foot.bottom,overflow:el.scrollWidth-el.clientWidth};
  });
  expect(layout.left).toBeGreaterThanOrEqual(0);expect(layout.right).toBeLessThanOrEqual(width);
  expect(layout.top).toBeGreaterThanOrEqual(0);expect(layout.bottom).toBeLessThanOrEqual(height);
  expect(layout.unused).toBeLessThanOrEqual(10);expect(layout.overflow).toBeLessThanOrEqual(1);
  expect(layout.body/layout.height).toBeGreaterThan(.63);
  if(name==='compact'){
   expect(layout.footer).toBeLessThanOrEqual(31);
   expect(layout.body/layout.height).toBeGreaterThan(.69);
  }
  if(process.env.BRAWL_CAPTURE)await page.screenshot({path:`${process.env.BRAWL_CAPTURE}/${browserName}-${name}-result.png`,scale:'css'});
  await body.evaluate(el=>el.scrollTop=el.scrollHeight);
  await expect(body.locator('.result-player').last()).toBeInViewport();
  await footer.getByRole('button',{name:'保存录像'}).click();
  await expect(result.getByRole('status')).toContainText('已保存本局录像');
  await footer.getByRole('button',{name:'再来一局'}).click();
  await expect(page.locator('[data-hud]')).toHaveCount(4);
  expect(await page.evaluate(()=>(window as any).__qa.game.config.seed)).not.toBe(battle.seed);
  await finish();
  await footer.getByRole('button',{name:'返回主界面'}).click();
  await expect(page.locator('#home-crew-count')).toHaveText('1 人类 · 1 AI');
  await page.locator('#quick-start').click();
  await expect(page.locator('[data-hud]')).toHaveCount(2);
  await page.locator('#exit-match').click();
  const exit=page.locator('#dialog');
  await expect(exit.getByRole('heading',{name:'返回主界面？'})).toBeVisible();
  await exit.getByRole('button',{name:'返回主界面'}).click();
  await expect(solo).toBeVisible();
 });
});
