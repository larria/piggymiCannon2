import {MAPS,DIFFICULTIES} from './catalog';
import {CREW,CREW_ORDER,crewAvatar,flagIcon} from './crew';
import {titleMarkup} from './achievement-titles';
import {aiRank,rankIndex,type Progression} from './progression';
import {medalSvg} from './medal-art';
import {paintCrewFigure} from './crew-art';
import type {Game,Config} from './engine';
import {icon} from './icons';
import {paintMapOverview} from './map-preview';
import {paintVehicle} from './vehicle-art';
import {vehicleById} from './vehicles';

export function homeMarkup(){
 const art=import.meta.env.BASE_URL+'valley/';
 const sticker=(id:string)=>`<img src="${art}${id}.webp" alt="" width="80" height="80" draggable="false">`;
 return `<section id="lobby-overlay" class="home" aria-labelledby="home-title">
  <div class="home-hero">
   <div class="home-copy">
    <h1 id="home-title"><img src="${art}rally.webp" alt="集结炮手，上战场！" fetchpriority="high"><i class="home-cannonball" aria-hidden="true"></i></h1>
    <p>单人练炮 · 好友同屏 · 局域网联机</p>
    <div class="home-actions">
     <button id="quick-start" class="button button-dark">快速开战 ${icon('arrow')}</button>
     <button id="boss-hunt" class="button button-outline" aria-label="围猎 BOSS" title="在钢铁工厂三对一挑战王牌 BOSS">${sticker('boss')} 围猎 BOSS</button>
     <button id="solo-brawl" class="button button-outline">${sticker('boxers')} 绝地乱斗</button>
     <button id="start-button" class="button button-outline">${sticker('tools')} 准备战斗</button>
     <button class="button button-outline" data-dialog="replays">${sticker('film')} 对局录像</button>
    </div>
   </div>
   <figure class="home-illustration">
    <canvas id="home-art" width="1440" height="880" aria-hidden="true"></canvas>
    <button type="button" class="home-greet" aria-label="和咪猪头打个招呼"></button>
    <figcaption class="home-cast" role="group" aria-label="欣赏炮手造型，不改变预选阵容">
     ${CREW_ORDER.map(id=>`<button type="button" data-hero="${id}" title="${CREW[id].name}" aria-label="展示${CREW[id].name}" aria-pressed="${id==='mimi'}">${crewAvatar(id,import.meta.env.BASE_URL)}</button>`).join('')}
     <button type="button" class="home-focus" data-dialog="album" aria-haspopup="dialog"><span aria-live="polite">咪猪头</span>${icon('orbit')}</button>
    </figcaption>
   </figure>
  </div>
  <div class="home-brief">
   <section class="home-map" aria-labelledby="home-map-title">
    <canvas id="home-map" width="420" height="210" aria-hidden="true"></canvas>
    <div><h2 id="home-map-title">预选战场 <span id="home-map-time"></span></h2><strong id="home-map-name"></strong><p id="home-map-note"></p></div>
   </section>
   <section class="home-crew" aria-labelledby="home-crew-title">
    <header><h2 id="home-crew-title">预选阵容</h2><span id="home-crew-count"></span></header>
    <ul id="home-crew-list"></ul>
   </section>
  </div>
 </section>`;
}

export function updateHome(root:HTMLElement,g:Game,config:Config,progression:Progression,base:string){
 const map=MAPS.find(m=>m.id===g.config.map)!;
 const preview=root.querySelector<HTMLCanvasElement>('#home-map')!;
 const random=config.mapChoice==='random';
 if(preview.dataset.map!==map.id){paintMapOverview(preview.getContext('2d')!,g,preview.width,preview.height);preview.dataset.map=map.id;}
 root.querySelector('#home-map-time')!.textContent=config.timer? `· ${config.timer} 秒`:'· 不限时';
 root.querySelector('#home-map-name')!.textContent=random?'随机战场':map.name;
 root.querySelector('#home-map-note')!.textContent=random?'开局时抽取地图 · 图为示例':map.sub;
 const slots=config.slots.filter(s=>s.enabled),list=root.querySelector('#home-crew-list')!;
 const key=JSON.stringify(slots.map(s=>s.controller==='ai'?s:[s,progression.profiles[s.crew].points,progression.profiles[s.crew].equippedAchievement]));
 if(list.getAttribute('data-roster')===key)return;
 list.setAttribute('data-roster',key);
 root.querySelector('#home-crew-count')!.textContent=`${slots.filter(s=>s.controller==='human').length} 人类 · ${slots.filter(s=>s.controller==='ai').length} AI`;
 list.innerHTML=slots.map(s=>{
  const profile=progression.profiles[s.crew],human=s.controller==='human';
  const role=human?'玩家':DIFFICULTIES.find(d=>d.id===s.difficulty)?.name+' AI';
  const tank=!s.vehicle||s.vehicle==='random'?'随机战车':vehicleById(s.vehicle).name;
  return `<li>
   <button type="button" class="home-avatar" data-dialog="album" data-album-pilot="${s.crew}" aria-label="查看${CREW[s.crew].name}的立体相册" title="查看${CREW[s.crew].name}的立体相册" aria-haspopup="dialog">${crewAvatar(s.crew,base)}${medalSvg(human?rankIndex(profile.points):aiRank(s.difficulty))}</button>
   <span class="home-pilot"><strong>${CREW[s.crew].name}${flagIcon(s.team)}</strong>${human&&profile.equippedAchievement?titleMarkup(profile.equippedAchievement):''}<small class="home-pilot-meta"><span>${role}</span><span class="home-pilot-tank">${tank}</span></small></span>
  </li>`;
 }).join('');
}

// A still composition from the game's own characters and vehicle artwork.
export function paintHomeArt(canvas:HTMLCanvasElement){
 const c=canvas.getContext('2d')!;
 c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,720,440);
 const fill=(path:string,color:string)=>{c.fillStyle=color;c.fill(new Path2D(path));};
 const stroke=(path:string,color:string,width:number)=>{c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.stroke(new Path2D(path));};
 fill('M0 253C106 240 139 148 230 161S355 213 435 180 589 94 720 147V440H0Z','#c2cda3');
 fill('M0 321C105 289 173 200 310 233S421 292 530 253 643 202 720 232V440H0Z','#aab98e');
 fill('M0 405C98 343 150 344 226 343S332 299 424 310C473 316 508 359 563 359S649 321 720 332V440H0Z','#6f8869');
 fill('M0 425C92 368 167 357 235 358S338 316 427 327C492 335 500 379 564 376S670 333 720 350V440H0Z','#d1ba89');
 stroke('M0 405C98 343 150 344 226 343S332 299 424 310C473 316 508 359 563 359S649 321 720 332','#536c52',2);
 stroke('M21 433C97 390 158 382 234 382S344 343 432 352C479 357 502 404 569 399S651 360 713 371','#b19569',1.4);
 stroke('M259 415C330 401 355 383 419 388 471 391 480 422 526 429','#b19569',1.4);
 const disc=(x:number,y:number,r:number,color:string)=>{c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=color;c.fill();};
 disc(500,108,61,'#f2d192');disc(500,108,49,'#f7daa3');
 stroke('M57 130h88m-61 11h73m440-52h73m-86 12h54','#a0aa8c',1.3);
 stroke('M153 105q13-10 25 1 13-10 24 0m-24-19q9-7 17 0 9-7 17 0','#74866e',1.4);
 // The first tangent leaves the painted muzzle on the bore axis.
 const cannonAngle=36,bore=cannonAngle*Math.PI/180;
 const muzzleX=271+34*2.12*Math.cos(bore),muzzleY=319-2.12*(13+34*Math.sin(bore));
 c.setLineDash([4,8]);
 stroke(`M${muzzleX} ${muzzleY}C${muzzleX+123*Math.cos(bore)} ${muzzleY-123*Math.sin(bore)} 491 79 627 162`,'#805d43',2.2);
 c.setLineDash([]);
 disc(627,162,4.2,'#97533f');
 const tuft=(x:number,y:number)=>stroke(`M${x-6} ${y-4}l6 4-1-7m1 7 6-4`,'#627b55',1.5);
 [[47,380],[97,357],[265,329],[529,352],[672,327],[700,331]].forEach(([x,y])=>tuft(x,y));
 const crew=(id:keyof typeof CREW,tank:Parameters<typeof vehicleById>[0],x:number,y:number,s:number,dir:number,angle:number)=>{
  c.save();c.translate(x,y);c.scale(s*dir,s);
  c.beginPath();c.ellipse(0,14,37,6,0,0,Math.PI*2);c.fillStyle='#33453036';c.fill();
  paintVehicle(c,vehicleById(tank),angle,0,0,false,false,true);
  paintCrewFigure(c,id,0,'idle',{deck:tank==='water'?-28:-32,reduced:true});
  c.restore();
 };
 crew('dad','beetle',91,336,1.4,1,16);
 crew('fish','water',625,330,1.46,-1,20);
 crew('fox','laser',460,319,1.63,-1,36);
 crew('mimi','cannon',271,319,2.12,1,cannonAngle);
}
