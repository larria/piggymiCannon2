import {test,expect} from '@playwright/test';
import {boot} from './qa-app';

test('a high arc stays visible through descent and shows the blast on its first frame in Pixi',async({page})=>{
 await boot(page,true,'factory','bowl');
 await expect(page.locator('#battlefield')).toHaveAttribute('data-render-backend','pixi');
 const result=await page.evaluate(()=>{
  const {game:g,renderer:r}=(window as any).__qa;
  g.land.mask.fill(0);g.land.protectedMask.fill(0);
  for(let x=0;x<g.worldWidth;x++)g.land.column(x,410,g.worldHeight,true);
  g.land.rebuild();g.wind=0;g.fog=false;g.fireLine={x:830,top:0,bottom:g.worldHeight};
  const [actor,enemy]=g.tanks;
  Object.assign(actor,{x:500,y:392,direction:1,fallVelocity:0});
  Object.assign(enemy,{x:2460,y:392,fallVelocity:0});
  r.zoomBy(1.8);r.camera.center(actor.x,actor.y,false);r.follow(false);
  g.setAim(80,100);
  if(!g.fire())throw Error('shot did not fire');
  const visible=(p:{x:number;y:number})=>p.x>=r.offsetX&&p.x<=r.offsetX+r.viewWidth&&p.y>=r.offsetY&&p.y<=r.offsetY+r.viewHeight;
  let apex=Infinity,airborneFrames=0,offscreenFrames=0,boosted=false,visibleStars=0;
  for(let i=0;i<300&&g.phase==='flying';i++){
   g.update(1/30);
   // Simulate an earlier observation still taking priority over the actual
   // late landing; the first blast should win before that observation resumes.
   g.observation={kind:'hit',target:actor.id,point:{x:actor.x,y:actor.y}};
   r.draw(1/30);
   const p=g.projectiles[0];if(!p)break;
   apex=Math.min(apex,p.y);airborneFrames++;
   if(!visible(p))offscreenFrames++;
   if(p.fireBoosted&&!boosted){
    boosted=true;
    const cx=Math.round((p.x-r.offsetX)*r.ratio),cy=Math.round((p.y-r.offsetY)*r.ratio),size=70;
    const ctx=(document.querySelector('#battlefield') as HTMLCanvasElement).getContext('2d')!;
    const data=ctx.getImageData(cx-size,cy-size,size*2,size*2).data;
    for(let j=0;j<data.length;j+=4)if(data[j]===255&&data[j+1]===223&&data[j+2]===113&&data[j+3]===255)visibleStars++;
   }
  }
  const blast=g.blasts.at(-1),impactVisible=!!blast&&visible(blast);
  return {apex,worldHeight:g.worldHeight,airborneFrames,offscreenFrames,boosted,visibleStars,impactVisible,firstFrame:blast?.life===blast?.maxLife,backend:r.backend};
 });
 expect(result).toMatchObject({offscreenFrames:0,boosted:true,impactVisible:true,firstFrame:true,backend:'pixi'});
 expect(result.apex).toBeLessThan(-result.worldHeight);
 expect(result.airborneFrames).toBeGreaterThan(60);
 expect(result.visibleStars).toBeGreaterThan(15);
});
