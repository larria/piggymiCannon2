import {expect,test} from '@playwright/test';
import {writeFileSync} from 'node:fs';
import {boot} from './qa-app';

test.use({viewport:{width:1194,height:834},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (iPad; CPU OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148'});

test('iPad standalone reserves the top status bar and uses the recovered bottom room for the battlefield',async({page,browserName})=>{
 await page.addInitScript(()=>Object.defineProperty(navigator,'standalone',{value:true,configurable:true}));
 await boot(page,false);
 await expect(page.locator('html')).toHaveClass(/ios-standalone/);
 await expect(page.locator('meta[name="apple-mobile-web-app-status-bar-style"]')).toHaveAttribute('content','default');
 // Compare with the historical 48px bottom gap. The new top clearance also
 // applies when the test browser reports a zero safe-area inset.
 await page.addStyleTag({content:'html.ipad-qa-before .combat-mode .main-shell{position:static;height:calc(100lvh - 48px);padding-bottom:0}html.ipad-qa-before .combat-mode .compact-dashboard{grid-template-columns:188px minmax(0,1fr) 156px}html.ipad-qa-before .combat-mode .angle-instrument{width:94px;height:94px}'});
 const top=await page.locator('.site-header').boundingBox();expect(top!.y).toBe(40);
 if(process.env.PIGGY_IPAD_CAPTURE)await page.screenshot({path:`QA/v5.1.5-ipad-home-${browserName}.png`,scale:'css'});
 await page.locator('#start-button').click();
 await page.locator('[data-choice="ion"]').click();await page.locator('input[name="map"][value="temple"]').locator('..').click();
 await page.getByRole('button',{name:'开始对局',exact:true}).click();
 const result=await page.evaluate(()=>{
  const q=(window as any).__qa,g=q.game,w=g.worldWidth;
  q.renderer.finishTour();g.update=()=>{};g.wind=0;
  const capX=Math.round(w/2),crown=g.ground(capX,g.worldHeight*.85);
  g.crater(capX,crown,90,28);Object.assign(g.active,{x:capX+28,y:g.support(capX+28,crown+9)-18,fallVelocity:0});
  q.renderer.focusAt(capX,g.worldHeight*.91);
  const box=(s:string)=>{const r=document.querySelector(s)!.getBoundingClientRect();return {top:r.top,bottom:r.bottom,width:r.width,height:r.height,left:r.left,right:r.right};};
  const dims=()=>({header:box('.scoreboard'),battle:box('#battlefield'),deck:box('.compact-dashboard'),dial:box('#aim-pad'),nudge:box('#angle-up'),fire:box('#fire-button')});
  document.documentElement.classList.add('ipad-qa-before');const before=dims();document.documentElement.classList.remove('ipad-qa-before');
  q.renderer.resize();q.renderer.focusAt(capX,g.worldHeight*.91);q.updateUI();q.renderer.draw(0);
  const pixels=(document.querySelector('#minimap') as HTMLCanvasElement).getContext('2d')!.getImageData(0,0,300,168).data;
  const capHints=[143,525,960,1395,1778].map(x=>{const cx=Math.round(x/1920*300);let gold=0;for(let y=143;y<157;y++)for(let u=cx-3;u<=cx+3;u++){const i=(y*300+u)*4;if(pixels[i]-pixels[i+1]>28&&pixels[i+1]-pixels[i+2]>30)gold++;}return gold;});
  return {before,after:dims(),height:innerHeight,capHints};
 });
 expect(result.after.header.top).toBe(40);expect(result.after.deck.bottom).toBe(result.height);
 expect(result.after.deck.height).toBe(result.before.deck.height);
 expect(result.after.battle.height-result.before.battle.height).toBe(48);
 expect(result.after.dial.width).toBe(114);expect(result.after.dial.right).toBeLessThanOrEqual(result.after.nudge.left);
 expect(result.after.fire.bottom).toBeLessThan(result.height);
 expect(result.capHints.every(n=>n>0)).toBe(true);
 await page.locator('#angle-up').tap();await expect(page.locator('#aim-pad')).toBeInViewport();
 if(process.env.PIGGY_IPAD_CAPTURE){
  await page.waitForFunction(()=>{const {renderer:r,game:g}=(window as any).__qa;return r.offsetY>=g.worldHeight-r.viewHeight-1;});
  await page.screenshot({path:`QA/v5.1.5-ipad-battle-${browserName}.png`,scale:'css'});writeFileSync(`QA/v5.1.5-ipad-geometry-${browserName}.json`,JSON.stringify(result,null,2)+'\n');}
});

test('an installed iPad reclaims the duplicate bottom inset without clipping the four-seat dashboard',async({page})=>{
 await page.addInitScript(()=>{
  Object.defineProperty(navigator,'standalone',{value:true});
  const viewport=window.visualViewport!;
  let height=innerHeight-32;
  Object.defineProperty(viewport,'height',{get:()=>height});
  Object.assign(window,{setVisibleHeight:(next:number,event:'resize'|'pageshow')=>{
   height=next;(event==='resize'?viewport:window).dispatchEvent(new Event(event));
  }});
 });
 await boot(page,false);
 // iPadOS 26.2 reports 802px for both the fixed layout and visual viewport,
 // with 834px for 100lvh. The 20px inset is already beyond the visible edge.
 await page.addStyleTag({content:'.ios-standalone{--tablet-safe-bottom:20px}.ios-standalone .combat-mode #app{height:var(--standalone-visible-bottom);transform:translateZ(0)}'});
 await page.evaluate(()=>{
  const q=(window as any).__qa,config=q.game.config;
  q.newMatch({...config,slots:config.slots.map((slot:any)=>({...slot,enabled:true}))},true);
 });
 const deck=page.locator('.compact-dashboard'),field=page.locator('#battlefield');
 const bottom=async()=>{const box=(await deck.boundingBox())!;return box.y+box.height;};
 await expect.poll(bottom).toBe(802);
 const deckHeight=(await deck.boundingBox())!.height,shortHeight=(await field.boundingBox())!.height;
 const renderHeight=()=>field.evaluate(canvas=>(canvas as HTMLCanvasElement).height);
 const shortRenderHeight=await renderHeight();
 const portraits=page.locator('.scoreboard .portrait-button');
 await expect(portraits).toHaveCount(4);
 for(const portrait of await portraits.all())expect((await portrait.boundingBox())!.y).toBeGreaterThanOrEqual(40);
 for(const control of ['#aim-pad','#skip-button','#exit-match','#fire-button']){
  const box=(await page.locator(control).boundingBox())!;
  expect(box.y+box.height).toBeLessThanOrEqual(802);
 }
 await expect(page.locator('#angle-up')).toBeEnabled();
 await page.locator('#angle-up').tap();

 await page.evaluate(()=>(window as any).setVisibleHeight(824,'resize'));
 await expect.poll(bottom).toBe(814); // The inset now limits the window.
 expect((await field.boundingBox())!.height).toBe(shortHeight+12);
 expect((await deck.boundingBox())!.height).toBe(deckHeight);
 await expect.poll(renderHeight).toBeGreaterThan(shortRenderHeight);

 await page.evaluate(()=>(window as any).setVisibleHeight(774,'pageshow'));
 await expect.poll(bottom).toBe(774); // Resumed from a different system window size.
 expect((await field.boundingBox())!.height).toBe(shortHeight-28);
 expect((await deck.boundingBox())!.height).toBe(deckHeight);
 await expect.poll(renderHeight).toBeLessThan(shortRenderHeight);
});

test('a short opposite movement press on a bare temple cap turns without stepping into the gap',async({page})=>{
 await boot(page,true,'temple');
 const before=await page.evaluate(()=>{const q=(window as any).__qa,g=q.game,x=g.worldWidth/2,crown=g.ground(x,g.worldHeight*.85);g.crater(x,crown,95,38);Object.assign(g.active,{x:x+30,y:g.support(x+30,crown+14)-18,direction:-1,fallVelocity:0});q.updateUI();return {x:g.active.x,fuel:g.active.fuel};});
 await page.locator('#move-right').tap();
 const stage=()=>page.evaluate(()=>{const {active:t}=(window as any).__qa.game;return {x:t.x,dir:t.direction,fuel:t.fuel,fall:t.fallVelocity};});
 expect(await stage()).toEqual({...before,dir:1,fall:0});
 await page.keyboard.press('ArrowLeft');await page.waitForTimeout(120);
 expect(await stage()).toEqual({...before,dir:-1,fall:0});
 await page.keyboard.down('ArrowRight');
 await expect.poll(async()=>(await stage()).x).toBeGreaterThan(before.x);
 await page.keyboard.up('ArrowRight');
});

test('the drawn orbital beam brightens and thickens only on an actual boosted strike',async({page})=>{
 await boot(page,true,'temple','ion');
 const strokes=await page.evaluate(()=>{
  const q=(window as any).__qa,g=q.game,r=q.renderer,c=r.ctx,x=g.active.x;
  g.update=()=>{};g.phase='flying';r.focusAt(x,150);
  const read=(boosted:boolean)=>{
   const rows:{color:string;width:number}[]=[];
   g.projectiles=[{...g.launch(g.active,'ion-special'),x,y:180,sub:true,fireBoosted:boosted,boost:boosted?1.5:1}];
   const original=c.strokeStyle,colors=new Map(['#bf312770','#c0bdf595','#e44834','#ffe3b9'].map(color=>{c.strokeStyle=color;return [c.strokeStyle,color];}));c.strokeStyle=original;
   const stroke=c.stroke;c.stroke=function(...args:any[]){const color=colors.get(c.strokeStyle);if(color)rows.push({color,width:c.lineWidth});return stroke.apply(c,args);};
   try{r.draw(0);}finally{c.stroke=stroke;}
   return rows;
  };
  return {normal:read(false),boosted:read(true)};
 });
 expect(strokes.normal).toHaveLength(1);expect(strokes.boosted.map(s=>s.color)).toContain('#e44834');
 expect(strokes.boosted.find(s=>s.color==='#e44834')!.width).toBeCloseTo(strokes.normal[0].width*2);
});
