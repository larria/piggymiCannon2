import {test,expect,type Page} from '@playwright/test';
import {boot} from './qa-app';

const gameState=(page:Page)=>page.evaluate(()=>{
 const q=(window as any).__qa;
 return {marks:q.game.tanks.map((t:any)=>t.powerMarker),shots:q.game.tanks.reduce((n:number,t:any)=>n+t.shots,0),charging:!!q.charge};
});
async function gesture(page:Page,browserName:string){
 // Real touch input where the browser exposes it; WebKit's Playwright
 // transport currently exposes taps only, so use its pointer event handlers.
 if(browserName==='chromium'){
  const session=await page.context().newCDPSession(page);
  return (type:'start'|'move'|'end'|'cancel',x=0,y=0)=>session.send('Input.dispatchTouchEvent',{
   type:type==='start'?'touchStart':type==='move'?'touchMove':type==='end'?'touchEnd':'touchCancel',
   touchPoints:type==='start'||type==='move'?[{x,y}]:[],
  });
 }
 return (type:'start'|'move'|'end'|'cancel',x=0,y=0)=>page.evaluate(({type,x,y})=>{
  const target=type==='start'?document.elementFromPoint(x,y):document;
  target?.dispatchEvent(new PointerEvent(type==='start'?'pointerdown':type==='move'?'pointermove':type==='end'?'pointerup':'pointercancel',{
   bubbles:true,cancelable:true,pointerId:915,pointerType:'touch',clientX:x,clientY:y,buttons:type==='start'||type==='move'?1:0,
  }));
 },{type,x,y});
}
async function ready(page:Page){
 await boot(page);
 await page.evaluate(()=>{
  const q=(window as any).__qa;
  q.game.update=()=>{};q.game.active.lastPower=63;q.game.active.fallVelocity=0;q.updateUI();
 });
 return (await page.locator('#power-meter').boundingBox())!;
}

for(const viewport of [{width:390,height:844},{width:844,height:390},{width:1194,height:834}]){
 test.describe(`power bookmarks at ${viewport.width} × ${viewport.height}`,()=>{
  test.use({viewport});
  test('outside-edge taps and long-press fine adjustments do not charge or shoot',async({page,browserName})=>{
   const r=await ready(page),touch=await gesture(page,browserName);
   const x=r.x+r.width*.42,y=r.y-1;
   await page.touchscreen.tap(x,y);
   await expect(page.locator('#power-marker')).toHaveAttribute('data-power','42');
   const start=x+12,end=start+r.width*.12,yInside=r.y+r.height*.75;
   await touch('start',start,yInside);
   await expect(page.locator('#power-marker')).toHaveClass(/adjusting/);
   await expect(page.locator('#power-marker')).toHaveAttribute('data-power','42');
   await touch('move',end,yInside+18);
   await expect(page.locator('#power-marker')).toHaveAttribute('data-power','48');
   await expect(page.locator('#previous-power')).toBeVisible();
   expect((await gameState(page)).marks[0]).toBe(42);
   await touch('end',end,yInside+18);
   await expect(page.locator('#power-marker')).not.toHaveClass(/adjusting/);
   expect(await gameState(page)).toMatchObject({marks:[48,null],shots:0,charging:false});
   expect(await page.locator('#previous-power').evaluate((e:HTMLElement)=>e.style.left)).toBe('63%');

   // The fire button still charges, using the same horizontal gauge.
   const fire=(await page.locator('#fire-button').boundingBox())!;
   const centerY=fire.y+fire.height/2,centerX=fire.x+fire.width/2;
   await touch('start',centerX,centerY);
   await expect(page.locator('#fire-button')).toHaveClass(/charging/);
   await page.waitForTimeout(260);
   await touch('end',centerX,centerY);
   expect(await gameState(page)).toMatchObject({shots:1,charging:false});
  });
 });
}

test('a new mark previews after a hold and does not survive cancel or human handoff',async({page,browserName})=>{
 const r=await ready(page),touch=await gesture(page,browserName);
 const x=r.x+r.width*.24,y=r.y-1;
 await touch('start',x,y);
 await expect(page.locator('#power-marker')).toHaveClass(/adjusting/);
 await touch('move',x+r.width*.3,y);
 await expect(page.locator('#power-marker')).toHaveAttribute('data-power','54');
 await touch('cancel',x+r.width*.3,y);
 await expect(page.locator('#power-marker')).toBeHidden();
 expect(await gameState(page)).toMatchObject({shots:0,charging:false,marks:[null,null]});

 await touch('start',x,y);
 await expect(page.locator('#power-marker')).toHaveClass(/adjusting/);
 await page.evaluate(()=>{const q=(window as any).__qa;q.game.nextTurn();q.updateUI();});
 await expect(page.locator('#power-marker')).toBeHidden();
 await touch('end',x,y);
 expect(await gameState(page)).toMatchObject({shots:0,charging:false,marks:[null,null]});
});

test('mouse presses on the lower part of the meter also place and drag marks',async({page})=>{
 const r=await ready(page),y=r.y+r.height*.84;
 await page.mouse.click(r.x+r.width*.35,y);
 await expect(page.locator('#power-marker')).toHaveAttribute('data-power','35');
 await page.mouse.move(r.x+r.width*.35,y);
 await page.mouse.down();
 await expect(page.locator('#power-marker')).toHaveClass(/adjusting/);
 await page.mouse.move(r.x+r.width*.55,y);
 await expect(page.locator('#power-marker')).toHaveAttribute('data-power','45');
 await page.mouse.up();
 expect(await gameState(page)).toMatchObject({shots:0,charging:false,marks:[45,null]});
});
