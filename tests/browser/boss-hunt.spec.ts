import {test,expect} from '@playwright/test';
import {boot,startBossHunt} from './qa-app';
import {defaultSlots} from '../../src/crew';
import {THEMES} from '../../src/daily-theme';

const screens=[['desktop',1512,982,false],['ipad',1194,834,true],['portrait',390,844,true],['landscape',844,390,true],['compact',568,320,true]] as const;
for(const [name,width,height,touch] of screens)test.describe(name,()=>{
 test.use({viewport:{width,height},isMobile:touch,hasTouch:touch});
 test('the boss hunt entry, battle roster and original preset work together',async({page,browserName})=>{
  const original={map:'coast',mapChoice:'coast',timer:45,slots:defaultSlots().map((s,i)=>({...s,vehicle:i===0?'cannon':'water'}))};
  await page.addInitScript(config=>localStorage.setItem('piggy-settings',JSON.stringify({slotVersion:1,timerPreferenceVersion:1,config})),original);
  await boot(page,false);
  const buttons=page.locator('.home-actions .button');
  await expect(buttons).toHaveCount(5);
  for(const button of await buttons.all())await expect(button).toBeInViewport();
  expect(await page.locator('.home-actions').evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
  if(process.env.BOSS_CAPTURE)await page.screenshot({path:`${process.env.BOSS_CAPTURE}/${browserName}-${name}-home.png`,scale:'css'});
  await page.getByRole('button',{name:'围猎 BOSS',exact:true}).click();
  const setup=page.locator('dialog.hunt-setup-dialog');
  await expect(setup.getByRole('heading',{name:'围猎 BOSS'})).toBeVisible();
  await expect(setup.locator('.hunt-seat')).toHaveCount(4);
  await expect(setup.getByText('钢铁工厂',{exact:true})).toBeVisible();
  await expect(setup.getByRole('button',{name:'开始围猎'})).toBeInViewport({ratio:1});
  expect(await setup.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
  if(process.env.BOSS_SETUP_CAPTURE){
   await setup.locator('[data-crew-portrait]').evaluateAll(images=>Promise.all(images.map(img=>(img as HTMLImageElement).decode().catch(()=>{}))));
   await page.screenshot({path:`${process.env.BOSS_SETUP_CAPTURE}/${browserName}-${name}-setup.png`,scale:'css'});
  }
  await page.locator('#deploy-hunt').click();
  await expect(page.locator('.boss-hud')).toHaveCount(1);
  const roster=await page.locator('.scoreboard .portrait-button').evaluateAll(els=>els.map(e=>({size:e.getBoundingClientRect().width,boss:!!e.closest('.boss-hud')})));
  expect(roster.find(r=>r.boss)!.size).toBeGreaterThan(roster.find(r=>!r.boss)!.size);
  await expect(page.locator('.boss-hud .player-role')).toHaveText(/BOSS/);
  await expect(page.getByRole('img',{name:'BOSS 专属勋章'})).toBeVisible();
  await expect(page.locator('#map-label')).toHaveText(/^钢铁工厂(?: ·|$)/);
  const state=await page.evaluate(()=>{
   const q=(window as any).__qa,g=q.game,boss=g.tanks.find((t:any)=>t.boss);q.renderer.finishTour();g.update=()=>{};
   return {seed:g.config.seed,mode:g.config.ruleset,humans:g.tanks.filter((t:any)=>t.controller==='human').map((t:any)=>t.crew),boss:[boss.difficulty,boss.bodyScale],bossItems:g.backpack(boss),footDelta:boss.y+18-g.support(boss.x,boss.y+18),timer:g.clock};
  });
  expect(state).toMatchObject({mode:'boss-hunt',humans:['mimi'],boss:['expert',1.5],bossItems:['double','double','boost','boost'],footDelta:0});
  await expect(page.locator('[data-hud]')).toHaveCount(4);
  if(name==='landscape'||name==='compact'){
   const scoreboard=page.locator('.scoreboard');
   expect((await scoreboard.boundingBox())!.height).toBe(38);
   for(const card of await scoreboard.locator('.player-hud').all()){
    for(const selector of ['.flag-icon','.rank-medal','.player-name-text','.player-role','.health-line','.hp-value','.status-line'])
     await expect(card.locator(selector)).toBeVisible();
    const status=await card.locator('.status-line').evaluate(el=>({text:el.textContent,width:el.getBoundingClientRect().width,clip:getComputedStyle(el).clip}));
    expect(status.text).not.toBe('');
    expect(status.width).toBeGreaterThan(40);
    expect(status.clip).toBe('auto');
    if(name==='landscape')await expect(card.locator('.hud-vehicle')).toBeVisible();
    expect(await card.evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThanOrEqual(1);
   }
   const widths=await scoreboard.locator('.player-hud').evaluateAll(els=>els.map(el=>el.getBoundingClientRect().width));
   expect(widths.reduce((n,w)=>n+w,0)).toBeGreaterThan(width-36);
  }
  if(name==='compact'){
   const themes=await page.locator('.boss-hud').evaluate((card,keys)=>{
    const root=document.documentElement,original=root.dataset.dailyTheme;
    const c=document.createElement('canvas').getContext('2d')!;
    const luma=(color:string)=>{
     c.fillStyle=color;c.fillRect(0,0,1,1);
     const channels=[...c.getImageData(0,0,1,1).data].slice(0,3).map(n=>n/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4);
     return .2126*channels[0]+.7152*channels[1]+.0722*channels[2];
    };
    const contrast=(a:string,b:string)=>{const x=luma(a),y=luma(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
    const name=card.querySelector('.crew-name')!,badge=card.querySelector('.player-role')!,health=card.querySelector('.hp-value')!,status=card.querySelector('.status-line')!;
    try{return keys.map(key=>{
     root.dataset.dailyTheme=key;
     const background=getComputedStyle(card).backgroundImage,colors=background.match(/(?:color|rgba?)\([^)]+\)|#[0-9a-f]{6}/gi)??[];
     const bg=colors.reduce((a,b)=>luma(a)>luma(b)?a:b,colors[0]??'#fff');
     return {background,ratios:[contrast(getComputedStyle(name).color,bg),contrast(getComputedStyle(health).color,bg),contrast(getComputedStyle(status).color,bg),contrast(getComputedStyle(badge).color,getComputedStyle(badge).backgroundColor)]};
    });}finally{root.dataset.dailyTheme=original;}
   },[...THEMES]);
   expect(new Set(themes.map(t=>t.background)).size).toBe(THEMES.length);
   for(const theme of themes)expect(Math.min(...theme.ratios)).toBeGreaterThanOrEqual(4.5);
  }
  if(process.env.BOSS_CAPTURE){
   await page.evaluate(()=>{const q=(window as any).__qa,t=q.game.tanks.find((t:any)=>t.boss);q.renderer.focusAt(t.x,t.y-90);for(let i=0;i<40;i++)q.renderer.draw(.04);});
   await page.screenshot({path:`${process.env.BOSS_CAPTURE}/${browserName}-${name}-battle.png`,scale:'css'});
  }
  await page.locator('#exit-match').click();
  await page.getByRole('button',{name:'返回主界面',exact:true}).click();
  await expect(page.locator('#home-map-name')).toHaveText('独木桥');
  await page.locator('#quick-start').click();
  await expect(page.locator('#map-label')).toHaveText(/^独木桥(?: ·|$)/);
  await expect(page.locator('.boss-hud')).toHaveCount(0);
 });
});

test('the hunt setup saves independent choices and lets a hotseat BOSS arm and fire an item',async({page})=>{
 await boot(page,false);
 await page.locator('#boss-hunt').click();
 const setup=page.locator('dialog.hunt-setup-dialog'),boss=setup.locator('.hunt-seat-boss');
 const before=await boss.getAttribute('data-hunt-crew');
 await setup.getByRole('button',{name:'换一位 BOSS'}).click();
 const crew=await boss.getAttribute('data-hunt-crew');
 expect(crew).not.toBe(before);
 const bossControl=boss.getByRole('combobox');
 await bossControl.click();
 await page.getByRole('option',{name:'人类',exact:true}).click();
 await expect(bossControl).toBeFocused();
 await expect(bossControl).toHaveText('人类');
 await expect(boss.locator('.hunt-seat-fixed')).toHaveText('—');
 for(const name of ['大猪头','咪外婆','小黄鱼']){
  const difficulty=setup.getByRole('combobox',{name:`${name}的 AI 难度`,exact:true});
  if(await difficulty.count()){
   await difficulty.click();
   await page.getByRole('option',{name:'精英',exact:true}).click();
   await expect(difficulty).toHaveText('精英');
  }
 }
 await setup.getByRole('combobox',{name:'回合限时'}).click();
 await page.getByRole('option',{name:'60 秒',exact:true}).click();
 await page.locator('#deploy-hunt').click();
 const state=await page.evaluate(()=>{
  const {game,renderer,updateUI}=(window as any).__qa;
  renderer.finishTour();game.update=()=>{};
  const boss=game.tanks.find((t:any)=>t.boss);
  while(game.active!==boss)game.nextTurn();
  game.phase='aiming';game.turn=49;updateUI();
  return {crew:boss.crew,humans:game.tanks.filter((t:any)=>t.controller==='human').map((t:any)=>t.crew),difficulties:game.tanks.filter((t:any)=>t.controller==='ai').map((t:any)=>t.difficulty),timer:game.config.timer};
 });
 expect(state).toEqual({crew,humans:['mimi',crew],difficulties:['hard','hard'],timer:60});
 await expect(page.locator('#round-text')).not.toHaveText('决胜时刻');
 await page.evaluate(()=>{const {game,updateUI}=(window as any).__qa;game.turn=50;updateUI();});
 await expect(page.locator('#round-text')).toHaveText('决胜时刻');
 await expect(page.locator('.boss-hud .player-role')).toHaveText(/人类 BOSS/);
 const boost=page.locator('#quick-items [data-item="boost"]').first();
 await expect(page.locator('#quick-items [data-item="boost"]')).toHaveCount(2);
 await boost.click();await expect(boost).toHaveClass(/pending-shot-item/);
 await expect(page.locator('#fire-button')).toBeEnabled();
 await page.locator('#fire-button').press('Enter');
 await expect.poll(()=>page.evaluate(()=>{const {game}=(window as any).__qa;return game.projectiles.some((p:any)=>game.tanks[p.owner].boss&&p.fireBoosted);})).toBe(true);
 await page.locator('#exit-match').click();await page.getByRole('button',{name:'返回主界面',exact:true}).click();
 await page.locator('#boss-hunt').click();
 await expect(setup.locator('.hunt-seat-boss')).toHaveAttribute('data-hunt-crew',crew!);
 await expect(setup.locator('.hunt-seat-boss').getByRole('combobox')).toHaveText('人类');
 await expect(setup.getByRole('combobox',{name:'回合限时'})).toHaveText('60 秒');
});

test('a whole miss shows a BOSS taunt and an off-centre hit replaces it with tears',async({page,browserName})=>{
 await boot(page,false);await startBossHunt(page);
 const result=await page.evaluate(()=>{
  const {game:g,renderer:r}=(window as any).__qa,boss=g.tanks.find((t:any)=>t.boss);
  r.finishTour();const update=g.update.bind(g);g.update=()=>{};g.fog=false;g.land.protectedMask.set(g.land.mask);
  r.focusAt(boss.x,boss.y-90);for(let i=0;i<40;i++)r.draw(.04);
  const point=(dx:number)=>({...g.launch(g.active,'cannon-special'),x:boss.x+dx,y:boss.y-58.5,vx:0,vy:400,age:1});
  g.fire();g.explode(point(270));g.projectiles.length=0;
  for(let i=0;i<20;i++)update(.04);
  g.blasts.length=0;g.particles.length=0;g.texts.length=0;g.shake=0;r.draw(0);
  const before={taunt:g.bossTauntAge(boss),cry:r.crewAnimation.cryAge(boss.id,g.elapsed)};
  (window as any).__bossGraze=()=>{
   const hp=boss.hp;g.explode(point(44),boss.id);r.draw(0);
   return {taunt:g.bossTauntAge(boss),cry:r.crewAnimation.cryAge(boss.id,g.elapsed),lostHealth:boss.hp<hp};
  };
  return before;
 });
 expect(result.taunt).toBeGreaterThan(0);
 expect(result.cry).toBeNull();
 if(process.env.BOSS_CAPTURE_EXPRESSIONS)await page.screenshot({path:`${process.env.BOSS_CAPTURE_EXPRESSIONS}/${browserName}-boss-taunt.png`,scale:'css'});
 const graze=await page.evaluate(()=>(window as any).__bossGraze());
 expect(graze).toEqual({taunt:null,cry:0,lostHealth:true});
});

test('off-screen expressions paint once per reacting crew and disappear on screen or in hostile fog',async({page,browserName})=>{
 await boot(page,false);await startBossHunt(page);
 const readings=await page.evaluate(()=>{
  const q=(window as any).__qa,g=q.game,r=q.renderer,c=r.ctx;
  r.finishTour();g.update=()=>{};g.shake=0;g.fog=false;
  r.focusAt(0,g.active.y);for(let i=0;i<30;i++)r.draw(.04);
  const [a,b]=g.tanks.filter((t:any)=>t.team===g.active.team&&t.id!==g.active.id),boss=g.tanks.find((t:any)=>t.boss);
  const original=[a,b,boss].map(t=>({t,x:t.x,y:t.y,team:t.team}));
  const elapsed=g.elapsed,right=r.offsetX+r.viewWidth;
  a.x=right+170;a.y=r.offsetY+r.viewHeight*.35;b.x=right+260;b.y=r.offsetY+r.viewHeight*.56;
  boss.x=r.offsetX+r.viewWidth*.55;boss.y=r.offsetY+r.viewHeight*.55;
  g.reactToCrewDanger(g.active,boss,true);
  let names:string[]=[];
  const fonts=new Set<string>();
  const draw=c.fillText;c.fillText=function(label:string,...rest:any[]){
   fonts.add(c.font);
   if(/\b9px\b/.test(c.font)&&[a.name,b.name].includes(label))names.push(label);
   return draw.call(this,label,...rest);
  };
  const read=()=>{names=[];r.draw(0);return names;};
  try{
   const both=read();
   if(both.length!==2)throw Error(JSON.stringify({both,fonts:[...fonts],phase:g.phase,locked:g.introLocked,sizes:[r.canvas.clientWidth,r.canvas.clientHeight,r.viewWidth,r.viewHeight],ages:[g.crewShockAge(a.id),g.crewShockAge(b.id)]}));
   a.x=r.offsetX+r.viewWidth*.42;a.y=r.offsetY+r.viewHeight*.5;
   const one=read();
   for(const t of [a,b]){t.team=boss.team;t.x=right+220;g.crewShocks.set(t.id,g.elapsed);}
   g.fog=true;const fog=read();
   g.fog=false;g.elapsed+=3;const expired=read();
   return {both,one,fog,expired,remaining:b.name};
  }finally{
   c.fillText=draw;
   for(const {t,x,y,team} of original)Object.assign(t,{x,y,team});
   g.elapsed=elapsed;g.crewShocks.clear();g.crewCheers.clear();
  }
 });
 expect(readings.both).toHaveLength(2);expect(readings.one).toEqual([readings.remaining]);
 expect(readings.fog).toEqual([]);expect(readings.expired).toEqual([]);
 if(process.env.BOSS_CAPTURE){
  const footDelta=await page.evaluate(()=>{const {game:g,renderer:r}=(window as any).__qa;const boss=g.tanks.find((t:any)=>t.boss);r.focusAt(boss.x,boss.y-90);for(let i=0;i<30;i++)r.draw(.04);
   const reacting=g.tanks.filter((t:any)=>!t.boss&&t.id!==g.active.id);
   for(const [i,t] of reacting.entries()){t.team=g.active.team;t.x=r.offsetX+r.viewWidth+170;t.y=r.offsetY+r.viewHeight*(.35+i*.29);g.crewCheers.set(t.id,g.elapsed-.3);}
   r.draw(0);return boss.y+18-g.support(boss.x,boss.y+18);
  });
  expect(footDelta).toBe(0);
  await page.screenshot({path:`${process.env.BOSS_CAPTURE}/${browserName}-edge-reactions.png`,scale:'css'});
 }
});
