import {test,expect} from '@playwright/test';
import {boot,startBossHunt} from './qa-app';

const displays=[
 ['desktop',1512,982,false,'hunters','咪猪头率队取得胜利','moss'],
 ['ipad',1194,834,true,'boss','Boss 胜利','tide'],
 ['portrait',320,568,true,'draw','猎队与 Boss 同归于尽','iris'],
 ['landscape',844,390,true,'draw','猎队与 Boss 同归于尽','sand'],
 ['compact',568,320,true,'hunters','咪猪头率队取得胜利','rose'],
] as const;
for(const [name,width,height,touch,outcome,title,theme] of displays)test.describe(name,()=>{
 test.use({viewport:{width,height},isMobile:touch,hasTouch:touch});
 test('the hunt result highlights both opponents and keeps all actions within reach',async({page,browserName})=>{
  await boot(page,false);await startBossHunt(page);
  await page.evaluate(({outcome,theme})=>{
   const {game:g,renderer:r,updateUI}=(window as any).__qa,boss=g.tanks.find((t:any)=>t.boss),mimi=g.tanks[0];
   document.documentElement.dataset.dailyTheme=theme;r.finishTour();g.update=()=>{};
   g.elapsed=192;g.roundNumber=5;g.phase='ended';g.resultAge=4;
   g.winner=outcome==='hunters'?mimi.team:outcome==='boss'?boss.team:null;
   for(const t of g.tanks)if(t.team!==g.winner){t.hp=0;t.defeatCause='direct';}
   for(const [t,damage,healed,kills,shots] of [[mimi,1488,362,Number(outcome==='hunters'),7],[boss,2801,0,outcome==='boss'?3:1,5]])Object.assign(t.battleStats,{damage,healed,kills,shots});
   updateUI();
  },{outcome,theme});
  const report=page.locator('.hunt-result'),body=report.getByRole('region',{name:'围猎战报详情'}),footer=report.locator('.result-footer');
  await expect(report.getByRole('heading',{name:title,exact:true})).toBeVisible();
  await expect(report.locator('[data-hunt-role=captain]')).toContainText('1,488');
  await expect(report.locator('[data-hunt-role=boss]')).toContainText('2,801');
  await expect(report.getByRole('img',{name:'BOSS 专属勋章'})).toBeVisible();
  await expect(report.locator('[data-settled-crew=mimi]')).toContainText('段位积分');
  await expect(body.getByRole('table',{name:'队友战绩'}).locator('tbody tr')).toHaveCount(2);
  expect(await report.locator('[data-result-player]').count()).toBe(4);
  for(const button of await footer.getByRole('button').all())await expect(button).toBeInViewport({ratio:1});
  const layout=await report.evaluate(e=>{
   const body=e.querySelector('.result-body')!,footer=e.querySelector('.result-footer')!,duel=e.querySelector('.hunt-duel')!;
   return {height:e.clientHeight,body:body.clientHeight,duel:duel.clientHeight,footer:footer.clientHeight,overflow:body.scrollWidth-body.clientWidth,scrollHeight:body.scrollHeight};
  });
  expect(layout.overflow).toBeLessThanOrEqual(1);
  expect(layout.body).toBeGreaterThanOrEqual(layout.duel);
  if(name==='compact'){
   expect(layout.footer).toBeLessThanOrEqual(34);
   expect(layout.body/layout.height).toBeGreaterThan(.7);
   if(layout.scrollHeight>layout.body){
    if(browserName==='chromium'){
     const cdp=await page.context().newCDPSession(page),box=(await body.boundingBox())!;
     const x=Math.round(box.x+box.width/2),y=Math.round(box.y+box.height*.8);
     await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
     for(let i=1;i<=8;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-i*12}]});
     await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
     await cdp.detach();
    }else{
     await body.focus();await page.keyboard.press('PageDown');
     expect(await body.evaluate(e=>getComputedStyle(e).outlineStyle)).toBe('none');
     expect(await report.evaluate(e=>getComputedStyle(e).outlineStyle)).toBe('solid');
    }
    await expect.poll(()=>body.evaluate(e=>e.scrollTop)).toBeGreaterThan(0);
    await body.evaluate(e=>{e.scrollTop=0;(e as HTMLElement).blur();});
   }
  }
  if(process.env.BOSS_RESULT_CAPTURE)await page.screenshot({path:`${process.env.BOSS_RESULT_CAPTURE}/${browserName}-${name}-result.png`,scale:'css'});
  await footer.getByRole('button',{name:'保存录像'}).click();
  await expect(report.getByRole('status')).toHaveText('已保存本局录像，可在主界面播放。');
  if(name==='compact'){
   await footer.getByRole('button',{name:'再来一局'}).click();
   await expect(report).toHaveCount(0);await expect(page.locator('.boss-hud')).toHaveCount(1);
  }else{
   await footer.getByRole('button',{name:'返回主界面'}).click();
   await expect(page.locator('#boss-hunt')).toBeVisible();
  }
 });
});
