import {test,expect} from '@playwright/test';import {boot} from './qa-app';
for(const width of [390,530,1194,1210,1440])test(`home layout has no text/character overlap at ${width}`,async({page,browserName})=>{
 await page.setViewportSize({width,height:834});await boot(page,false);await expect(page.locator('body')).toHaveClass(/lobby-mode/);
 await expect(page.locator('#battlefield')).toBeHidden();
 const data=await page.evaluate(()=>{const art=document.querySelector('#home-art')!.getBoundingClientRect(),map=document.querySelector('.home-map')!.getBoundingClientRect(),action=document.querySelector('#quick-start')!.getBoundingClientRect();return {artBottom:art.bottom,mapTop:map.top,action:{left:action.left,right:action.right,width:action.width},overflow:document.documentElement.scrollWidth>innerWidth+1};});
 expect(data.artBottom).toBeLessThan(data.mapTop);expect(data.action.width).toBeGreaterThanOrEqual(100);expect(data.action.left).toBeGreaterThanOrEqual(0);expect(data.action.right).toBeLessThanOrEqual(width);expect(data.overflow).toBe(false);
 await page.locator('#start-button').click();await expect(page.locator('#turn-timer')).toHaveValue('0');
});
test('opening tour freezes a chosen timer, shows all players and returns to the actor',async({page},testInfo)=>{
 await boot(page,false);await page.locator('#start-button').click();await page.locator('[data-enable="2"]').click();await page.locator('[data-enable="3"]').click();await page.locator('#turn-timer').selectOption('45');await page.getByRole('button',{name:'开始对局',exact:true}).click();
 const states=[];for(let i=0;i<42;i++){states.push(await page.evaluate(()=>{const q=(window as any).__qa;return {tour:q.renderer.touring,player:q.renderer.tourPlayer,clock:q.game.clock,elapsed:q.game.elapsed,shots:q.game.active.shots};}));await page.waitForTimeout(100);}
 expect(new Set(states.filter(s=>s.tour).map(s=>s.player)).size).toBe(4);expect(states.filter(s=>s.tour).every(s=>s.clock===45&&s.elapsed===0&&s.shots===0)).toBe(true);
 await expect.poll(()=>page.evaluate(()=>(window as any).__qa.renderer.touring)).toBe(false);await expect(page.locator('#fire-button')).toBeEnabled();
 const camera=await page.evaluate(()=>{const q=(window as any).__qa;return {zoom:q.renderer.zoom,width:q.renderer.viewWidth,x:q.renderer.offsetX,actor:q.game.active.x};});expect(camera.zoom).toBe(1);expect(camera.width).toBeCloseTo(1792);
 await testInfo.attach('opening-tour',{body:JSON.stringify({states,camera},null,2),contentType:'application/json'});
});
test('drag pans without aiming, minimap relocates, avatar taps focus and holds enlarge',async({page,browserName})=>{
 await boot(page);const initial=await page.evaluate(()=>{const q=(window as any).__qa;return {angle:q.game.active.angle,x:q.renderer.offsetX,y:q.renderer.offsetY};});const map=await page.locator('#battlefield').boundingBox();
 await page.mouse.move(map!.x+map!.width*.7,map!.y+map!.height*.75);await page.mouse.down();await page.mouse.move(map!.x+map!.width*.45,map!.y+map!.height*.5,{steps:12});await page.mouse.up();
 const dragged=await page.evaluate(()=>{const q=(window as any).__qa;return {angle:q.game.active.angle,x:q.renderer.offsetX,y:q.renderer.offsetY};});expect(dragged.angle).toBe(initial.angle);expect(Math.abs(dragged.x-initial.x)+Math.abs(dragged.y-initial.y)).toBeGreaterThan(20);
 // A random first portrait can already be clamped to the right edge.
 // Visit the opposite edge first, then verify the actual centred location.
 const {pilot,max,width}=await page.evaluate(()=>{
  const {game,renderer}=(window as any).__qa;
  return {pilot:game.tanks[0].x,max:game.worldWidth-renderer.viewWidth,width:renderer.viewWidth};
 });
 const target=Math.min(max,Math.max(0,pilot-width/2));
 const other=target<max/2?max:0;
 const offset=()=>page.evaluate(()=>(window as any).__qa.renderer.offsetX);
 const mini=await page.locator('#minimap').boundingBox();
 await page.mouse.click(mini!.x+mini!.width*(other===0 ? .2 : .8),mini!.y+mini!.height*.65);
 await expect.poll(offset).toBeCloseTo(other,2);
 await page.locator('[data-portrait="0"]').click();
 await expect.poll(offset).toBeCloseTo(target,2);
 await expect(page.locator('.portrait-view')).toHaveCount(0);
 const avatar=await page.locator('[data-portrait="1"]').boundingBox();await page.mouse.move(avatar!.x+avatar!.width/2,avatar!.y+avatar!.height/2);await page.mouse.down();await page.waitForTimeout(650);await page.mouse.up();await expect(page.locator('.portrait-view h2')).toContainText('大猪头');
 await page.screenshot({path:`QA/v3.1.0-portrait-hold-${browserName}.png`});
});
test('backpack icons center and scrollbar theme is shared by all scrolling surfaces',async({page})=>{
 await boot(page);const data=await page.locator('#inventory-toggle').evaluate(e=>{const r=e.getBoundingClientRect(),s=e.querySelector('svg')!.getBoundingClientRect();return {dx:(s.left+s.right-r.left-r.right)/2,dy:(s.top+s.bottom-r.top-r.bottom)/2,display:getComputedStyle(e).display};});expect(Math.abs(data.dx)).toBeLessThan(1);expect(Math.abs(data.dy)).toBeLessThan(1);expect(data.display).toBe('grid');
 await page.locator('.battle-stage [data-dialog="settings"]').click();const colors=await page.evaluate(()=>[document.documentElement,document.querySelector('#dialog')!,document.querySelector('.arsenal')!].map(e=>getComputedStyle(e).getPropertyValue('scrollbar-color')));expect(colors.every(c=>c===colors[0])).toBe(true);expect(colors[0]).not.toBe('auto');
});

test('F5 can skip the opening tour while the engine clock is paused',async({page})=>{
 await boot(page,false);await page.locator('#start-button').click();await page.getByRole('button',{name:'开始对局',exact:true}).click();expect(await page.evaluate(()=>(window as any).__qa.renderer.touring)).toBe(true);await page.keyboard.press('F5');await expect.poll(()=>page.evaluate(()=>(window as any).__qa.renderer.touring)).toBe(false);await expect(page.locator('#fire-button')).toBeEnabled();
});

test('quick start reuses the last local match after reloading and bypasses setup',async({page})=>{
 await boot(page,false);
 const quick=page.getByRole('button',{name:'快速开战',exact:true}),prepare=page.getByRole('button',{name:'准备战斗',exact:true});
 await expect(quick.locator('svg')).toHaveCount(1);await expect(prepare.locator('svg')).toHaveCount(0);
 await prepare.click();await page.locator('[data-controller="1"]').selectOption('human');
 await page.locator('[data-owner="0"]').click();
 await page.locator('[data-choice="beetle"]').click();
 await page.locator('#turn-timer').selectOption('45');
 await page.locator('input[name="map"][value="factory"]').locator('..').click();
 await page.getByRole('button',{name:'开始对局',exact:true}).click();
 const settings=()=>page.evaluate(()=>{
  const {config}=JSON.parse(localStorage.getItem('piggy-settings')!);return {map:config.mapChoice,timer:config.timer,slots:config.slots,seed:config.seed};
 });
 const last=await settings();expect(last).toMatchObject({map:'factory',timer:45});expect(last.slots[0].vehicle).toBe('beetle');expect(last.slots[1].controller).toBe('human');
 await page.reload();
 await expect(page.locator('#home-map-name')).toHaveText('钢铁工厂');
 await expect(page.locator('#home-map-time')).toContainText('45 秒');
 await expect(page.locator('#home-crew-count')).toHaveText('2 人类 · 0 AI');
 await expect(page.locator('#home-crew-list')).toContainText('甲壳虫');
 await quick.click();await expect(page.locator('#dialog')).not.toBeVisible();
 await expect(page.locator('body')).toHaveClass(/combat-mode/);
 const next=await settings();expect(next).toMatchObject({map:last.map,timer:last.timer,slots:last.slots});expect(next.seed).not.toBe(last.seed);
 expect(await page.evaluate(()=>{const {game,renderer}=(window as any).__qa;return [game.config.map,game.clock,game.tanks[0].vehicleId,renderer.touring];})).toEqual(['factory',45,'beetle',true]);
});

test('all four roster entries and the primary actions fit on narrow phones, tablets and desktop',async({page})=>{
 await page.addInitScript(()=>{
  localStorage.setItem('piggy-settings',JSON.stringify({slotVersion:1,config:{
   map:'factory',mapChoice:'factory',timer:45,allowDragon:true,
   slots:['beetle','missile','dragon','water'].map((vehicle,i)=>({
    enabled:true,team:i,controller:i===0||i===2?'human':'ai',difficulty:i===1?'hard':'expert',vehicle
   })),
  }}));
 });
 await boot(page,false);
 await expect(page.locator('#home-crew-count')).toHaveText('2 人类 · 2 AI');
 await expect(page.locator('#home-crew-list li')).toHaveCount(4);
 for(const [width,height] of [[320,680],[390,844],[568,320],[667,375],[844,390],[1024,768],[1131,834],[1194,834],[1512,982]]){
  await page.setViewportSize({width,height});
  const layout=await page.evaluate(()=>{
   const rect=(e:Element)=>{const {left,right,top,bottom,height}=e.getBoundingClientRect();return {left,right,top,bottom,height};};
   const hero=rect(document.querySelector('.home-hero')!),fuse=rect(document.querySelector('.home-cannonball')!);
   const crew=rect(document.querySelector('#home-crew-list')!);
   const rows=[...document.querySelectorAll('#home-crew-list li')].map(row=>({
    card:rect(row),text:[...row.querySelectorAll('.home-pilot strong,.home-pilot-meta span')].map(rect),
   }));
   return {viewport:innerWidth,scroll:document.documentElement.scrollWidth,hero,fuse,crew,rows,actions:[...document.querySelectorAll('.home-actions button')].map(rect)};
  });
  expect(layout.scroll,`${width} page scroll width`).toBe(layout.viewport);
  expect(layout.fuse.right,`${width} title and fuse`).toBeLessThanOrEqual(layout.hero.right);
  for(const b of layout.actions){
   expect(b.right,`${width} action width`).toBeLessThanOrEqual(layout.hero.right);
   expect(b.height,`${width} action height`).toBeGreaterThanOrEqual(height<=500?40:44);
  }
  for(const row of layout.rows){
   expect(row.card.right).toBeLessThanOrEqual(layout.crew.right+.5);
   for(const b of row.text)expect(b.right,`${width} roster text clipping`).toBeLessThanOrEqual(row.card.right+.5);
  }
 }
});
