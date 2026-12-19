import type {DisplayQuality, Level} from './scene/quality';
import {loadPlayers} from './scene/players';
import {landscape,landscapeFrame} from './scene/landscape';
import {material,rim,tileMask,tileStride} from './scene/material';
import {paintGroundFlame,paintGasCloud,paintPoisonStatus} from './hazard-art';
import {thickIceEdges} from './sky-map';
import {sourceRangeModel} from './source-range';
import {enlargedBattleProjectiles,vectorProjectiles} from './weapon-presentation';
import {isWaterShell,paintWaterFlight,paintWaterSplash,waterFlightSize,waterFootprint} from './water-flight';
import {battleViewWidth} from './world-layout';
import {portraitViewWidth} from './portrait-viewport';
import {precisionPolish} from './match-polish';
import {tankArtScale,tankBadgeLift} from './reference-calibration';
import {placeTankPortrait,type PortraitRect} from './portrait-layout';
import {paintMedal,type BattleMedal} from './medal-art';
import {fireLineVisual,weatherCameraPoint,modernWeather} from './weather';
import type {TerrainChange} from './terrain';
import {paintSkipRing,paintTurnMarker,SKIP_RING_Y,TURN_MARKER_Y} from './turn-marker';
import {loadBattleSprites,paintBattleSprite,battleSpriteRevision} from './battle-sprites';
import type {PixiStage} from './pixi-stage';
import {BattleCamera,BATTLE_ZOOM,BATTLE_VIEW_WIDTH,lowestProjectile,type ShotFocus} from './camera';
import {supplyCameraTarget} from './supply-camera';
import {boundedBattleZoom} from './battle-zoom';
import { Game, FLIGHT_SPEED, WORLD_W, WORLD_H, clamp, makeRng, type Tank,type Crate } from './engine';
import { weaponById,weaponHasTrail,MODERN_TRAIL_ALPHA,MODERN_TRAIL_WIDTH } from './catalog';
import {projectileBattleScale,projectileRearExtent} from './projectile-art';
import {warmProjectileVectors,paintBoostStar,paintBoostStars} from './projectile-vector';
import { breathingPose } from './feedback';
import {isRaging} from './health';
import {defeatedPig,victoryConfetti} from './result-art';
import {VEHICLES,vehicleById} from './vehicles';
import {projectileArt,paintVehicle} from './vehicle-art';
import {paintCrew} from './crew-art';
import {paintEdgeReactions,type EdgeReaction} from './edge-reactions';
import {CrewAnimationClock,isCrewFalling} from './crew-animation';
import {paintRage} from './rage-art';
import {teamFlag} from './crew';
import {crewPortrait,crewPortraitRevision} from './crew-portraits';
import {itemCueSeconds,paintItemCue,placeItemCue,type CueBounds} from './item-feedback';
import {paintTransferParachute} from './transfer-parachute';
import {classicBackdrop,classicDetails} from './classic-map-art';
import {waveTemple} from './classic-maps';

interface Palette {sky:string;horizon:string;sun:string;mountains:string[];soil:string;soilLight:string;grass:string;grassLight:string;water:string;ink:string}
const PALETTES:Record<string,Palette>={
  valley:{sky:'#e8eee3',horizon:'#f3edd9',sun:'#f5ce82',mountains:['#d1decd','#b5cbb5','#95b29a'],soil:'#586b4c',soilLight:'#70805a',grass:'#759160',grassLight:'#b8c78b',water:'#a7bbb0',ink:'#3d5543'},
  coast:{sky:'#f0dfd0',horizon:'#f8eacb',sun:'#e6a976',mountains:['#e0c9b4','#c7b4a3','#a0aba0'],soil:'#827262',soilLight:'#a18a70',grass:'#9a9b6c',grassLight:'#d2c28a',water:'#8eafb2',ink:'#626b57'},
  moon:{sky:'#e2eef2',horizon:'#f4f8f2',sun:'#f1dfa7',mountains:['#d0e1e7','#c0d5df','#afc9d3'],soil:'#a3becb',soilLight:'#d0e0e5',grass:'#e0eeeb',grassLight:'#f7faf1',water:'#acc3cf',ink:'#718d9b'},
  sky:{sky:'#e2eef2',horizon:'#f4f8f2',sun:'#f1dfa7',mountains:['#d0e1e7','#c0d5df','#afc9d3'],soil:'#b7ced7',soilLight:'#edf4ee',grass:'#f1f6ed',grassLight:'#fcfaf1',water:'#acc3cf',ink:'#718d9b'},
  factory:{sky:'#e4e8e5',horizon:'#efece2',sun:'#dfc89c',mountains:['#c5d2cd','#b1c2bc','#9fafaa'],soil:'#607275',soilLight:'#8da1a2',grass:'#a6baba',grassLight:'#c5d5cf',water:'#9daeb0',ink:'#45595c'},
  temple:{sky:'#eeeadf',horizon:'#f7efd9',sun:'#edd198',mountains:['#dfd6c0','#cec3ac','#bdae92'],soil:'#a38b65',soilLight:'#c4b18e',grass:'#ccbb96',grassLight:'#f0deb6',water:'#b6c5bd',ink:'#756746'},
  egypt:{sky:'#f1e6d0',horizon:'#faedcd',sun:'#ecc079',mountains:['#e5ceaa','#d2b990','#bea575'],soil:'#b39260',soilLight:'#d3b481',grass:'#d6bd86',grassLight:'#f1d69c',water:'#9eaca7',ink:'#806641'},
};
const rr=(ctx:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,r:number) => {ctx.beginPath();ctx.roundRect(x,y,w,h,r);};
const lowestVehicleHP=Math.min(...VEHICLES.map(v=>v.hp));
// Keep midrange tanks distinguishable while compressing the high-HP end.
const healthBarWeight=(hp:number)=>Math.log1p(Math.max(0,hp-lowestVehicleHP)/100);
const cannonHealthWeight=healthBarWeight(vehicleById('cannon').hp);
const dragonHealthSpan=healthBarWeight(vehicleById('dragon').hp)-cannonHealthWeight;
const healthBarWidth=(hp:number)=>46*(1+.2*Math.min(1,(healthBarWeight(hp)-cannonHealthWeight)/dragonHealthSpan));

export class Renderer {
  private flightFloor:{x:number;y:number}|null=null;private flightActive=false;

  skipProgress:number|null=null;
  private cueAnchors:{tank:Tank;x:number;y:number;scale:number;markerY:number|null;ringY:number|null}[]=[];
  medalFor:((tank:Tank)=>BattleMedal)|null=null;
  canvas:HTMLCanvasElement; ctx:CanvasRenderingContext2D; background:HTMLCanvasElement;terrainCanvas=document.createElement('canvas');terrainRevision=-1;
  game:Game; palette:Palette; ratio=1;time=0;viewHeight=WORLD_H;viewWidth=WORLD_W;
  zoom=BATTLE_ZOOM;
  private baseViewWidth=BATTLE_VIEW_WIDTH;private baseViewHeight=WORLD_H;private terrainRatio=1;
  get worldWidth(){return this.game.worldWidth;}
  get worldHeight(){return this.game.worldHeight;}
  private camera=new BattleCamera();
  private supplyCrates:Crate[]=[];private supplyPhase=false;private supplyStarted=0;
  private supplyView(){
    const g=this.game;
    if(g.phase!=='supply'){if(this.supplyPhase){this.supplyCrates=[];this.supplyPhase=false;}return null;}
    if(!this.supplyPhase){this.supplyStarted=g.elapsed;this.supplyPhase=true;this.supplyCrates=g.crates.filter(c=>c.falling);}
    if(g.supplyObservation)this.supplyCrates=g.supplyObservation.crates.map(i=>g.crates[i]).filter((c):c is Crate=>!!c);
    // A legacy snapshot saved during settling has no presentation indices.
    if(!this.supplyCrates.length)this.supplyCrates=[...g.crates];
    return supplyCameraTarget(this.supplyCrates,g.active,this.viewWidth,this.viewHeight,g.elapsed-this.supplyStarted,g.motionScale);
  }
  private quality:Level;
  private readonly unsubscribe:()=>void;
  private get reducedMotion(){return this.quality==='still';}
  private get sparse(){return this.reducedMotion||this.quality==='low';}
  private quietStamp='';
  private paintedAt=0;
  resting=false;
  private get windCount(){return this.sparse?(this.game.snow?10:0):this.quality==='medium'?14:40;}
  get offsetX(){return this.camera.x;}set offsetX(v:number){this.camera.x=v;}
  get offsetY(){return this.camera.y;}set offsetY(v:number){this.camera.y=v;}
  private windMotes:{x:number;y:number;vx:number;fall:number;alpha:number;size:number;phase:number}[]=[];
  private get manualFocus(){return this.camera.manual?.y??null;}
  private set manualFocus(v:number|null){this.camera.manual=v===null?null:{x:this.offsetX,y:v};}
  private labelRects:PortraitRect[]=[];
  private portraitHits:{x:number;y:number;id:number;scale:number}[]=[];
  private staticTerrain=document.createElement('canvas');private staticRevision=-1;private staticRatio=0;
  private terrainChange:TerrainChange|null=null;private terrainDirtyRegion:TerrainChange|null=null;
  rasterPixelsLastUpdate=0;staticPixelsLastUpdate=0;
  private stage:PixiStage|null=null;private backgroundDirty=true;private terrainDirty=true;
  private readonly crewAnimation=new CrewAnimationClock();
  private readonly crewLanding=(tank:Tank)=>({footY:this.game.support(tank.x,tank.y+18),bottom:this.game.worldHeight,hitFall:this.game.bossWasShotOff(tank)});
  private invalidated=true;private pausedStamp='';private destroyed=false;
  ready=Promise.resolve();
  private stageEpoch=0;
  private inBattle=false;
  backend:'canvas'|'pixi'='canvas';frames=0;
  invalidate(){this.invalidated=true;}
  focusAt(x:number,y?:number){this.camera.center(y===undefined?this.offsetX+this.viewWidth/2:x,y??x);this.invalidate();}
  panBy(dx:number,dy:number){this.camera.pan(dx,dy);this.invalidate();}
  private tankCameraY(t:Tank){return t.y-Math.min(72,this.viewHeight*.14)*((t.bodyScale??1)-1);}
  follow(recenter=true){
    this.camera.follow();
    if(recenter&&this.game.phase!=='flying'&&this.game.phase!=='resolving'){
      const g=this.game,supply=this.supplyView(),weather=g.weatherObservation?weatherCameraPoint(g.weatherObservation,g.active):null;
      const point=weather??(supply?{x:supply.x+this.viewWidth/2,y:supply.y+this.viewHeight/2}:g.visible(g.active)?{x:g.active.x,y:this.tankCameraY(g.active)}:null);
      if(point){this.camera.center(point.x,point.y,true);this.camera.manual=null;}
    }
    this.invalidate();
  }
  get touring(){return this.camera.touring;}
  get tourPlayer(){return this.camera.tourPlayer;}
  startTour(done:()=>void){const points=this.game.tanks.map(t=>({x:t.x,y:this.tankCameraY(t),id:t.id}));points.push({...points[this.game.current]});this.camera.startTour(points,done,this.reducedMotion);this.invalidate();}
  finishTour(recenter=true){if(!this.touring)return;this.camera.finishTour();if(recenter){this.camera.center(this.game.active.x,this.tankCameraY(this.game.active),false);this.camera.follow();}this.invalidate();}
  portraitAt(x:number,y:number){for(let i=this.portraitHits.length-1;i>=0;i--){const p=this.portraitHits[i];if(Math.hypot(x-p.x,y-p.y)<=Math.max(23*p.scale,22*this.viewWidth/Math.max(1,this.canvas.clientWidth)))return p.id;}return null;}
  constructor(canvas:HTMLCanvasElement,game:Game,display:DisplayQuality) {
    this.quality=display.effective;
    this.unsubscribe=display.subscribe(()=>{
      if(this.destroyed||this.quality===display.effective)return;
      this.quality=display.effective;
      if(this.inBattle)this.resize();
      this.invalidate();
    });
    this.canvas=canvas;this.ctx=canvas.getContext('2d')!;this.background=document.createElement('canvas');
    this.game=game;this.background.width=this.worldWidth;this.background.height=this.worldHeight;this.palette=PALETTES[game.config.map];
    warmProjectileVectors();this.resize();void loadBattleSprites();
    void loadPlayers().then(()=>{if(!this.destroyed)this.invalidate();});
    void document.fonts.ready.then(()=>{this.staticRevision=-1;this.invalidate();});
  }
  // The hidden terrain renderer owns a Pixi scheduler even when app.stop()
  // has disabled rendering. Release it in the lobby, leaving the shared
  // ticker and other potential Pixi users untouched.
  setBattleVisible(visible:boolean){
    if(this.destroyed||this.inBattle===visible)return;
    this.inBattle=visible;
    const epoch=++this.stageEpoch;
    if(!visible){
      this.stage?.destroy();
      this.stage=null;
      this.backend='canvas';
      this.ready=Promise.resolve();
    }else if(!new URLSearchParams(location.search).has('canvas')){
      this.ready=this.initializePixi(epoch);
    }
  }
  private async initializePixi(epoch:number){
    const layer=document.createElement('canvas');layer.className='pixi-battle-layer';layer.hidden=true;layer.setAttribute('aria-hidden','true');this.canvas.before(layer);
    let stage:PixiStage|undefined;
    try{
      const {PixiStage}=await import('./pixi-stage');if(this.destroyed||epoch!==this.stageEpoch){layer.remove();return;}
      this.rebuildStaticTerrain();stage=new PixiStage(layer,()=>{this.invalidate();if(this.stage&&!this.stage.available)this.draw(0);});
      await stage.init(this.background,this.staticTerrain,this.terrainRatio,this.viewHeight,this.viewWidth,this.ratio);
      if(this.destroyed||epoch!==this.stageEpoch){stage.destroy();return;}this.stage=stage;this.backgroundDirty=true;this.terrainDirty=true;this.invalidate();
    }catch{
      stage?.destroy();layer.remove();
      if(epoch===this.stageEpoch){this.backend='canvas';this.invalidate();}
    }
  }
  destroy(){
    if(this.destroyed)return;
    this.destroyed=true;
    this.stageEpoch++;
    this.unsubscribe();
    this.stage?.destroy();this.stage=null;
  }
  setGame(game:Game) {this.crewAnimation.reset();this.flightFloor=null;this.flightActive=false;this.camera.reset();this.zoom=BATTLE_ZOOM;this.supplyCrates=[];this.supplyPhase=false;this.game=game;this.palette=PALETTES[game.config.map];this.terrainRevision=-1;this.staticRevision=-1;this.windMotes=[];this.resize();this.invalidate();}
  zoomBy(factor:number,u=.5,v=.5){
    if(!Number.isFinite(factor)||factor<=0)return;
    const zoom=boundedBattleZoom(this.zoom*factor,this.baseViewWidth,this.worldWidth);
    if(Math.abs(zoom-this.zoom)<1e-8)return;
    this.zoom=zoom;this.applyViewport(u,v);
    // Like dragging, the chosen point remains framed until Follow/next turn.
    if(!this.touring)this.camera.pan(0,0);
    this.invalidate();
  }
  private applyViewport(u=.5,v=.5){
    this.viewWidth=this.baseViewWidth/this.zoom;this.viewHeight=this.baseViewHeight/this.zoom;
    this.ratio=this.terrainRatio*this.zoom;
    this.camera.reframe(this.viewWidth,this.viewHeight,u,v);
    // Backing pixels and retained terrain stay constant throughout a pinch.
    const width=Math.floor(this.baseViewWidth*this.terrainRatio+1e-7),height=Math.floor(this.baseViewHeight*this.terrainRatio+1e-7);
    if(this.canvas.width!==width)this.canvas.width=width;if(this.canvas.height!==height)this.canvas.height=height;
    this.ctx.setTransform(this.ratio,0,0,this.ratio,0,0);
  }
  resize() {
    if(!this.canvas.clientWidth||!this.canvas.clientHeight)return;
    this.viewWidth=battleViewWidth(this.worldWidth);
    const phone=window.matchMedia('(any-pointer: coarse) and (max-width: 700px), (any-pointer: coarse) and (max-width: 950px) and (max-height: 500px)').matches;
    if(phone&&window.matchMedia('(orientation: landscape)').matches){
      // Frame about 630 logical pixels vertically: typical tank art occupies
      // roughly one seventh. All entities share this scale and keep their physics.
      this.viewWidth=Math.min(this.worldWidth,630*this.canvas.clientWidth/Math.max(1,this.canvas.clientHeight));
    }else if(phone){
      this.viewWidth=Math.min(this.worldWidth,portraitViewWidth(this.game.gameVersion));
    }
    // Preserve shared tank/projectile geometry; raster size follows device
    // pixels independently of how much logical terrain the camera displays.
    const device=Math.min(window.devicePixelRatio||1,2);
    const density=this.sparse?Math.min(1.2,device*.8):this.quality==='medium'?Math.min(1.55,device*.9):device;
    this.terrainRatio=density*(phone?this.canvas.clientWidth:BATTLE_VIEW_WIDTH)/this.viewWidth;
    this.canvas.dataset.display=this.quality;
    const aspectHeight=this.canvas.clientHeight/Math.max(1,this.canvas.clientWidth)*this.viewWidth;
    this.baseViewWidth=this.viewWidth;this.baseViewHeight=phone?Math.max(1,aspectHeight):Math.max(370,aspectHeight);
    this.zoom=boundedBattleZoom(this.zoom,this.baseViewWidth,this.worldWidth);
    this.camera.configure(this.camera.width,this.camera.height,this.worldWidth,this.worldHeight);this.applyViewport();
    this.paintBackground();
    this.invalidate();
  }
  private mountain(ctx:CanvasRenderingContext2D,base:number,color:string,seed:number,height:number) {
    const rng=makeRng(seed);ctx.beginPath();ctx.moveTo(-60,this.worldHeight);ctx.lineTo(-60,base);
    let x=-60,y=base;
    while(x<this.worldWidth+120) {
      const nextX=x+110+rng()*170,nextY=base-rng()*height;
      ctx.bezierCurveTo(x+45,y-25,nextX-70,nextY,nextX,nextY);x=nextX;y=nextY;
    }
    ctx.lineTo(this.worldWidth+120,this.worldHeight);ctx.closePath();ctx.fillStyle=color;ctx.fill();
  }
  private pine(ctx:CanvasRenderingContext2D,x:number,y:number,size:number,color:string) {
    ctx.fillStyle=color;
    ctx.fillRect(x-size*0.045,y-size*0.3,size*0.09,size*0.36);
    for(let i=0;i<3;i++) {
      const width=size*(0.27+i*0.06),top=y-size*(1-i*0.2),bottom=top+size*0.51;
      ctx.beginPath();ctx.moveTo(x,top);ctx.quadraticCurveTo(x-width*0.25,top+size*0.25,x-width,bottom);
      ctx.quadraticCurveTo(x,bottom-size*0.07,x+width,bottom);ctx.quadraticCurveTo(x+width*0.25,top+size*0.25,x,top);ctx.fill();
    }
  }
  private cloud(ctx:CanvasRenderingContext2D,x:number,y:number,size:number,alpha=0.5) {
    ctx.save();ctx.translate(x,y);ctx.scale(size,size);ctx.fillStyle=`rgba(255,252,239,${alpha})`;
    ctx.beginPath();ctx.moveTo(-58,10);ctx.bezierCurveTo(-90,10,-87,-11,-57,-10);ctx.bezierCurveTo(-55,-37,-21,-40,-9,-23);
    ctx.bezierCurveTo(7,-54,46,-42,47,-14);ctx.bezierCurveTo(85,-21,95,11,61,12);ctx.closePath();ctx.fill();ctx.restore();
  }
  async retryScenery(){
    const scene=landscape(this.game.config.map,true);
    await Promise.all([loadPlayers(),scene.decode().catch(()=>{})]);
    if(this.destroyed)return;
    this.paintBackground();this.invalidate();
  }
  private panorama?:HTMLImageElement;
  private paintBackground() {
    this.backgroundDirty=true;
    if(this.background.width!==this.worldWidth||this.background.height!==this.worldHeight){this.background.width=this.worldWidth;this.background.height=this.worldHeight;}
    const ctx=this.background.getContext('2d')!,p=this.palette;
    const scene=landscape(this.game.config.map);
    if(scene.complete&&scene.naturalWidth){
      ctx.drawImage(scene,0,0,this.worldWidth,this.worldHeight);
      return;
    }
    if(!scene.complete&&this.panorama!==scene){
      this.panorama=scene;
      const map=this.game.config.map;
      void scene.decode().then(()=>{
        if(this.destroyed||this.game.config.map!==map)return;
        this.paintBackground();
        this.invalidate();
      }).catch(()=>{/* Keep the built-in vector backdrop while offline. */});
    }
    const gradient=ctx.createLinearGradient(0,0,0,this.worldHeight);gradient.addColorStop(0,p.sky);gradient.addColorStop(0.72,p.horizon);
    ctx.fillStyle=gradient;ctx.fillRect(0,0,this.worldWidth,this.worldHeight);
    ctx.save();ctx.scale(this.game.layoutScale,this.game.layoutScale);
    if(this.game.config.map==='moon') {
      const rng=makeRng(82);for(let i=0;i<90;i++) {ctx.fillStyle=`rgba(249,239,210,${0.2+rng()*0.6})`;ctx.beginPath();ctx.arc(rng()*1920,rng()*340,rng()*1.4+0.4,0,Math.PI*2);ctx.fill();}
    }
    const sx=1005,sy=130,sunRatio=960/this.viewHeight*this.viewWidth/1920;
    ctx.fillStyle=this.game.config.map==='moon'?'#cbc3b41a':'#f6d49435';ctx.beginPath();ctx.ellipse(sx,sy,81,81*sunRatio,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=this.game.config.map==='moon'?'#e5decc17':'#f6d49440';ctx.beginPath();ctx.ellipse(sx,sy,64,64*sunRatio,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=p.sun;ctx.beginPath();ctx.ellipse(sx,sy,44,44*sunRatio,0,0,Math.PI*2);ctx.fill();
    this.cloud(ctx,227,115,0.92,0.55);this.cloud(ctx,639,80,0.7,0.4);this.cloud(ctx,1170,219,0.64,0.5);
    this.mountain(ctx,376,p.mountains[0],26,162);
    this.mountain(ctx,422,p.mountains[1],75,123);
    const rng=makeRng(192);
    if(['valley','coast','moon'].includes(this.game.config.map))for(let x=0;x<1920;x+=17+rng()*12) {
      const y=393+Math.sin(x/91)*16;
      this.pine(ctx,x,y,28+rng()*48,p.mountains[1]);
    }
    this.mountain(ctx,472,p.mountains[2],9,100);
    if(['valley','coast','moon'].includes(this.game.config.map))for(let x=-20;x<1920+40;x+=23+rng()*24) {
      const y=441+Math.sin(x/157+0.8)*18;
      this.pine(ctx,x,y,25+rng()*62,p.mountains[2]);
    }
    classicBackdrop(ctx,this.game.config.map,p.mountains[2]);
    // Quiet ink details make the valley feel like a little illustrated world.
    if(this.game.config.map!=='moon') {
      ctx.strokeStyle=p.ink+'70';ctx.lineWidth=1.7;ctx.lineCap='round';
      for(const [x,y,s] of [[403,160,8],[433,147,6],[453,165,5]]) {
        ctx.beginPath();ctx.moveTo(x-s,y+2);ctx.quadraticCurveTo(x-s/2,y-4,x,y);ctx.quadraticCurveTo(x+s/2,y-4,x+s,y+2);ctx.stroke();
      }
    }
    if(this.game.config.map==='valley') {
      ctx.save();ctx.translate(777,203);ctx.rotate(0.06);
      ctx.strokeStyle='#879783';ctx.lineWidth=1;
      ctx.beginPath();ctx.moveTo(-10,8);ctx.lineTo(-5,33);ctx.moveTo(10,8);ctx.lineTo(5,33);ctx.stroke();
      ctx.fillStyle='#b4a582';rr(ctx,-7,31,14,11,2);ctx.fill();
      ctx.fillStyle='#d7a081';ctx.beginPath();ctx.ellipse(0,-7,22,28,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#edc7a5';ctx.beginPath();ctx.ellipse(0,-7,9,28,0,0,Math.PI*2);ctx.fill();ctx.restore();
    }
    ctx.restore();
    // Deterministic paper grain; drawn once, never animated.
    const noise=makeRng(13);
    for(let i=0;i<7200;i++) {ctx.fillStyle=noise()>0.5?'#ffffff08':'#35432e06';ctx.fillRect(noise()*this.worldWidth,noise()*this.worldHeight,1,1);}
  }
  private rebuildTerrain() {
    const g=this.game,c=this.terrainCanvas;
    const full=this.terrainRevision<0||c.width!==this.worldWidth+1||c.height!==this.worldHeight;
    if(full){c.width=this.worldWidth+1;c.height=this.worldHeight;}
    const changed=full?{from:0,to:this.worldWidth,top:0,bottom:this.worldHeight-1}:g.land.changedSince(this.terrainRevision)!;
    const region={from:Math.max(0,changed.from-3),to:Math.min(this.worldWidth,changed.to+3),top:Math.max(0,changed.top-4),bottom:Math.min(this.worldHeight-1,changed.bottom+21)};
    const width=region.to-region.from+1,height=region.bottom-region.top+1;
    const ctx=c.getContext('2d')!,data=ctx.createImageData(width,height);
    const map=g.config.map,texture=material(map),rimColors=rim[map];
    const stride=g.land.stride,mask=g.land.mask;
    const ice=map==='moon',branchStart=ice&&thickIceEdges(g.gameVersion)?g.worldHeight*.63:720;
    const branchTop=[192,201,167],branchBody=[130,141,111],deck=[214,163,73];
    const grass=map==='valley',metal=map==='factory',snow=ice||map==='sky';
    // Slow, world-space undulation breaks up the tiled clay. Never base this on
    // the update bounds: previously rendered soil must survive a local redraw.
    const clay=grass?new Int16Array(width):undefined;
    if(clay)for(let i=0;i<width;i++){
      const x=region.from+i;
      clay[i]=Math.round(23*Math.sin(x*.0051)+18*Math.cos(x*.0097));
    }
    const rgba=data.data;
    // All edge taps are inside the expanded dirty rectangle above, including
    // the underside of a freshly exposed overhang. The original mask is authoritative.
    for(let y=region.top;y<=region.bottom;y++){
      const depth=1-.23*Math.max(0,Math.min(1,(y/this.worldHeight-.32)*1.51));
      const row=(y&tileMask)<<tileStride;
      let offset=(y-region.top)*width*4;
      for(let x=region.from;x<=region.to;x++,offset+=4) {
        const index=y*stride+x;
        if(!mask[index])continue;
        const top=!mask[index-stride],bottom=!mask[index+stride];
        const cut=x===0||x===this.worldWidth||!mask[index-1]||!mask[index+1];
        const underside=!mask[index+4*stride];
        const layer=clay?((y+clay[x-region.from])&tileMask)<<tileStride:row;
        const sample=((x&tileMask)+layer)*4;
        const grain=texture[sample+1]&7;
        const deep=!mask[index-(grass?15+grain%7:12)*stride];
        const accent=top?rimColors[0]:!mask[index-3*stride]?rimColors[1]:
          !mask[index-8*stride]?rimColors[2]:deep?rimColors[3]:null;
        const fixed=g.land.protectedMask[index];
        const color=ice&&y>branchStart?(top?branchTop:branchBody):
          fixed&&metal&&(!mask[index-8*stride]||underside)?deck:accent;
        const light=top?1:bottom||cut?.57:underside?.75:!mask[index-3]?.82:1;
        if(color){
          const k=ice&&y>branchStart?1:light*(.98+grain*.006);
          rgba[offset]=color[0]*k;rgba[offset+1]=color[1]*k;rgba[offset+2]=color[2]*k;
        }else{
          const k=light*(snow?.98:depth)*(fixed?.84:1);
          rgba[offset]=texture[sample]*k;rgba[offset+1]=texture[sample+1]*k;rgba[offset+2]=texture[sample+2]*k;
        }
        rgba[offset+3]=255;
      }
    }
    ctx.putImageData(data,region.from,region.top);
    this.terrainRevision=g.land.revision;this.terrainChange=region;this.rasterPixelsLastUpdate=width*height;
  }
  private rebuildStaticTerrain(){
    if(this.staticRevision===this.game.land.revision&&this.staticRatio===this.terrainRatio)return;
    if(this.terrainRevision!==this.game.land.revision)this.rebuildTerrain();
    const full=this.staticRevision<0||this.staticRatio!==this.terrainRatio;
    const dirty=this.terrainChange??{from:0,to:this.worldWidth,top:0,bottom:this.worldHeight-1};
    const region=full?{from:-32,to:this.worldWidth+31,top:0,bottom:this.worldHeight-1}:{from:Math.max(-32,dirty.from-32),to:Math.min(this.worldWidth+31,dirty.to+32),top:Math.max(0,dirty.top-22),bottom:Math.min(this.worldHeight-1,dirty.bottom+22)};
    // These decorations depend on one distant occupancy test.
    const layout=this.game.layoutScale;
    if(this.game.config.map==='egypt'&&dirty.from<=960*layout&&dirty.to>=960*layout&&dirty.top<=518*layout&&dirty.bottom>=518*layout)region.bottom=Math.max(region.bottom,620*layout);
    const altar=layout>1?this.worldHeight*.46:555,altarSwell=waveTemple(this.game.gameVersion)?22:0;
    if(this.game.config.map==='temple'&&dirty.from<=960*layout&&dirty.to>=960*layout&&dirty.top<=altar+altarSwell&&dirty.bottom>=altar-altarSwell){region.from=Math.min(region.from,layout>1?this.worldWidth*.47:825);region.to=Math.max(region.to,layout>1?this.worldWidth*.53:1095);region.top=Math.min(region.top,altar-altarSwell);region.bottom=Math.max(region.bottom,altar+altarSwell+36);}
    const old=this.ctx,c=this.staticTerrain,r=this.terrainRatio;if(full){c.width=(this.worldWidth+64)*r;c.height=this.worldHeight*r;}
    this.ctx=c.getContext('2d')!;this.ctx.setTransform(1,0,0,1,0,0);this.ctx.save();const left=Math.floor((region.from+32)*r),top=Math.floor(region.top*r),right=Math.ceil((region.to+33)*r),bottom=Math.ceil((region.bottom+1)*r);this.ctx.beginPath();this.ctx.rect(left,top,right-left,bottom-top);this.ctx.clip();this.ctx.clearRect(left,top,right-left,bottom-top);this.ctx.setTransform(r,0,0,r,32*r,0);
    try{this.paintTerrainDecoration(region);classicDetails(this.ctx,this.game);}finally{this.ctx.restore();this.ctx=old;}
    this.staticRevision=this.game.land.revision;this.staticRatio=this.terrainRatio;this.terrainDirty=true;
    const previous=this.terrainDirtyRegion;this.terrainDirtyRegion=previous?{from:Math.min(previous.from,region.from),to:Math.max(previous.to,region.to),top:Math.min(previous.top,region.top),bottom:Math.max(previous.bottom,region.bottom)}:region;
    this.terrainChange=null;this.staticPixelsLastUpdate=(region.to-region.from+1)*(region.bottom-region.top+1);
  }
  private paintTerrainDecoration(region?:TerrainChange) {
    const ctx=this.ctx,g=this.game,p=this.palette;
    if(this.terrainRevision!==g.land.revision) this.rebuildTerrain();
    ctx.drawImage(this.terrainCanvas,0,0);
    ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='rgb('+rim[g.config.map][0].join(',')+')';ctx.lineWidth=2.25;
    ctx.beginPath();let previous=-1000;
    for(let x=0;x<=this.worldWidth;x+=2) {
      const y=g.terrain[x];
      if(y>=this.worldHeight) {previous=-1000;continue;}
      if(Math.abs(y-previous)>12) ctx.moveTo(x,y);else ctx.lineTo(x,y);
      previous=y;
    }
    ctx.stroke();
    // Grass tufts and little flowers follow the destructible surface.
    const flora=makeRng(20);
    if(g.config.map==='valley')for(let x=18;x<this.worldWidth;x+=12+flora()*17) {
      const size=4+flora()*8,shade=flora(),flower=flora();
      const y=g.ground(x);if(y>this.worldHeight-10) continue;
      ctx.strokeStyle=shade>.55?'#609832':'#99c940';ctx.lineWidth=2.25;
      ctx.beginPath();ctx.moveTo(x-4,y);ctx.quadraticCurveTo(x-5,y-size*0.7,x-8,y-size);ctx.moveTo(x,y);ctx.quadraticCurveTo(x,y-size*0.8,x+2,y-size*1.1);ctx.moveTo(x+2,y);ctx.lineTo(x+8,y-size*0.5);ctx.stroke();
      if(flower>.68){
        ctx.fillStyle=flower>.885?'#fffcea':'#ffca54';
        for(let k=0;k<5;k++){
          const a=k*Math.PI*.4;
          ctx.beginPath();ctx.ellipse(x+2+Math.cos(a)*2.8,y-size*1.1+Math.sin(a)*2.8,2.4,1.64,a,0,Math.PI*2);ctx.fill();
        }
        ctx.fillStyle='#ec8a25';ctx.beginPath();ctx.arc(x+2,y-size*1.1,1.91,0,Math.PI*2);ctx.fill();
      }
    }
    // Foreground shrubs at the perimeter frame the battlefield.
    if(g.config.map==='valley')for(const x of [14,52,this.worldWidth-52,this.worldWidth-14]) {
      const y=g.ground(x);if(y>this.worldHeight-5) continue;
      ctx.fillStyle=p.ink;ctx.beginPath();ctx.ellipse(x,y,19,10,-0.2,Math.PI,Math.PI*2);ctx.fill();
      ctx.fillStyle=p.grass;ctx.beginPath();ctx.ellipse(x+3,y-7,12,9,0,Math.PI,Math.PI*2);ctx.fill();
    }
  }

  private atmosphere() {
    const ctx=this.ctx,g=this.game;
    for(let i=0;i<this.windCount;i++) {
      const mote=this.windMotes[i];
      ctx.save();ctx.translate(mote.x,mote.y);ctx.scale(g.motionScale,g.motionScale);ctx.globalAlpha=mote.alpha;
      if(g.snow||!modernWeather(g.gameVersion)&&g.config.map==='moon') {ctx.fillStyle='#fffcf0';ctx.strokeStyle='#8aa6a34d';ctx.lineWidth=.7;ctx.beginPath();ctx.arc(0,0,mote.size,0,Math.PI*2);ctx.fill();ctx.stroke();}
      else {ctx.rotate(Math.sin(this.time+mote.phase)*0.9+Math.sign(g.wind)*0.5);ctx.fillStyle=i%3===0?'#bd915e':'#8da46c';ctx.beginPath();ctx.ellipse(0,0,4.6,2.0,0,0,Math.PI*2);ctx.fill();}
      ctx.restore();
    }
    if(g.fireLine||g.weatherObservation) {
      const f=g.weatherObservation?.line??g.fireLine!,visual=fireLineVisual(g.weatherObservation);
      const full=g.fullHeightFireLine,front=f.bottom-(f.bottom-f.top)*visual.reveal;
      const begin=full?Math.max(this.offsetY-14,visual.reveal===1?-Infinity:front):front;
      const end=full?Math.min(this.offsetY+this.viewHeight+14,visual.reveal===1?Infinity:f.bottom):f.bottom;
      if(begin>=end||visual.alpha<=0)return;
      ctx.save();ctx.globalAlpha=visual.alpha;ctx.strokeStyle='#ee955383';ctx.lineWidth=7;
      ctx.beginPath();for(let y=begin;y<=end+7;y+=7){const x=f.x+Math.sin(y/22+this.time*5)*4;if(y===begin)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.stroke();
      ctx.strokeStyle='#ffe4a0c0';ctx.lineWidth=2;ctx.stroke();
      const spacing=full?48:29,first=full?Math.floor(begin/spacing):0,last=full?Math.ceil(end/spacing):18;
      for(let i=first;i<last;i++){const y=full?i*spacing+((this.time*42)%spacing):begin+((i*spacing+this.time*42)%Math.max(1,end-begin));if(y<begin||y>end)continue;ctx.fillStyle='#ffc87990';ctx.beginPath();ctx.arc(f.x+Math.sin(i+this.time)*12,y,1.8,0,Math.PI*2);ctx.fill();}
      ctx.restore();
    }
  }
  private drawFog() {
    const ctx=this.ctx,g=this.game,viewer=g.tanks[g.viewer],y=viewer.y-25;
    const mist=ctx.createRadialGradient(viewer.x,y,80,viewer.x,y,460);
    mist.addColorStop(0,'#e5eae438');mist.addColorStop(.5,'#e5eae4a6');mist.addColorStop(1,'#e5eae4d6');
    const pad=g.shake+1;ctx.fillStyle=mist;
    ctx.fillRect(this.offsetX-pad,this.offsetY-pad,this.viewWidth+pad*2,this.viewHeight+pad*2);
  }
  private drawTanks() {
    const g=this.game;
    this.labelRects=[];this.portraitHits=[];this.cueAnchors.length=0;
    const tanks=g.tanks.filter(t=>g.visible(t)),portraitTop=g.introLocked?this.tourPlayer:g.current;
    if(sourceRangeModel(g.gameVersion))tanks.sort((a,b)=>Number(a.id===portraitTop)-Number(b.id===portraitTop));
    tanks.forEach(t=>this.tank(t));
  }
  private visibleAt(x:number) {return this.game.introLocked||!this.game.fog||Math.abs(x-this.game.tanks[this.game.viewer].x)<230;}
  private tankLabelScale(t:Tank){return this.game.layoutScale*(t.boss?1.28:1);}
  private tankLabelLift(t:Tank){
    const scale=t.bodyScale??1;
    // Keep the taller curl clear of the health bar, including small jumps while cheering.
    const curlClearance=t.crew==='fox'?((t.vehicleId==='sea'?16:10)*scale):0;
    return tankBadgeLift(this.game.gameVersion)+((scale-1)*92+curlClearance)*tankArtScale(this.game.gameVersion);
  }
  private tank(t:Tank) {
    const ctx=this.ctx,g=this.game,artScale=tankArtScale(g.gameVersion)*(t.bodyScale??1),badgeLift=this.tankLabelLift(t),labelScale=this.tankLabelScale(t);
    if(t.hp<=0) {
      defeatedPig(ctx,t,this.time,undefined,artScale,this.reducedMotion);
      return;
    }
    const vehicle=t.vehicleId?vehicleById(t.vehicleId):null;
    const slope=g.tankSlope(t);
    if(t.parachute){ctx.save();ctx.translate(t.x,t.y+18);ctx.scale(g.motionScale,g.motionScale);ctx.translate(-t.x,-t.y-18);paintTransferParachute(ctx,t.x,t.y,this.time,teamFlag(t.team).color);ctx.restore();}
    ctx.save();ctx.translate(t.x,t.y);ctx.rotate(slope);ctx.scale(t.direction,1);
    if(artScale!==1){ctx.translate(0,18);ctx.scale(artScale,artScale);ctx.translate(0,-18);}
    ctx.fillStyle='#34413028';ctx.beginPath();ctx.ellipse(0,17,33,7,0,0,Math.PI*2);ctx.fill();
    if(t.shield>0) {ctx.fillStyle='#b4e4e515';ctx.strokeStyle='#c5eef0a0';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(0,-9,40,42,0,0,Math.PI*2);ctx.fill();ctx.stroke();}
    if(t.poisoned)paintPoisonStatus(ctx,this.time,this.reducedMotion);
    const falling=isCrewFalling(t),cryAge=this.crewAnimation.cryAge(t.id,g.elapsed);
    const celebrating=g.phase==='ended'&&g.winner===t.team&&!falling&&cryAge===null;
    const moving=g.movingUntil[t.id]>g.elapsed;
    let firing=0;for(const p of g.projectiles)if(p.owner===t.id&&p.delay<=0)firing=Math.max(firing,1-p.age/g.motionScale*2);
    const fired=firing>0;
    const enraged=isRaging(t),rage=enraged&&!celebrating;
    if(rage)paintRage(ctx,this.time,this.reducedMotion,false);
    if(vehicle)paintVehicle(ctx,vehicle,t.angle,this.time,firing,moving,rage,this.sparse);
    if(rage)paintRage(ctx,this.time,this.reducedMotion,true);
    const breathing=breathingPose(t.hp,this.time+t.id*.5,t.maxHP,t.vehicleId);
    const action=falling?'fall':t.reaction&&(!t.boss||t.reaction.bullseye||t.reaction.bossHit)?'hurt':t.parachute?'parachute':celebrating?'win':fired?'fire':moving?'move':'idle';
    const idle=g.phase!=='lobby'&&g.phase!=='ended'&&!g.introLocked?this.crewAnimation.idleAge(t.id,g.elapsed):null;
    paintCrew(ctx,t,this.time,action,breathing,firing,this.sparse,idle,cryAge,rage,this.crewAnimation.healAge(t.id,g.elapsed),g.crewCheerAge(t.id),g.crewShockAge(t.id),g.bossTauntAge(t));
    ctx.restore();
    if(celebrating&&this.quality==='high')victoryConfetti(ctx,t,this.time);
    // The portrait stays upright; its frame carries the team colour.
    const celebrateOffset=(celebrating?-26:0)-badgeLift;
    const barWidth=healthBarWidth(t.maxHP),barLeft=-barWidth/2;
    const label=placeTankPortrait(t.id,t.x,t.y-97+celebrateOffset,labelScale,!!t.poisoned,this.labelRects,{left:this.offsetX+6,right:this.offsetX+this.viewWidth-6},g.gameVersion,barWidth);
    const labelShift=label.x-t.x;this.labelRects.push(label.rect);
    this.portraitHits.push({x:label.x,y:label.y,id:t.id,scale:labelScale});
    ctx.save();ctx.translate(t.x,t.y);
    if(Math.abs(labelShift)>8*labelScale){ctx.strokeStyle=teamFlag(t.team).color+'70';ctx.lineWidth=labelScale;ctx.beginPath();ctx.moveTo(0,-48*artScale);ctx.lineTo(labelShift,label.y-t.y+31*labelScale);ctx.stroke();}
    ctx.save();ctx.translate(labelShift,celebrateOffset-12);ctx.translate(0,-85);ctx.scale(labelScale,labelScale);ctx.translate(0,85);
    const active=(g.introLocked?this.tourPlayer===t.id:g.current===t.id)&&!['lobby','ended','resolving'].includes(g.phase);
    const overlayY=(y:number)=>label.y+(y+85)*labelScale;
    const skipRing=active?this.skipProgress:null;
    const showMarker=active&&skipRing===null&&!g.itemCues.some(cue=>cue.tank===t.id);
    if(g.itemCues.length)this.cueAnchors.push({tank:t,x:label.x,y:label.y,scale:labelScale,markerY:showMarker?overlayY(TURN_MARKER_Y):null,ringY:skipRing!==null?overlayY(SKIP_RING_Y):null});
    if(skipRing!==null)paintSkipRing(ctx,0,SKIP_RING_Y,teamFlag(t.team).color,skipRing);
    else if(showMarker)paintTurnMarker(ctx,0,TURN_MARKER_Y,teamFlag(t.team).color,this.time,this.reducedMotion);
    ctx.fillStyle='#fff8e8';ctx.beginPath();ctx.arc(0,-85,21,0,Math.PI*2);ctx.fill();
    const portrait=crewPortrait(t.crew);
    ctx.save();ctx.beginPath();ctx.arc(0,-85,19,0,Math.PI*2);ctx.clip();if(portrait)ctx.drawImage(portrait,-20,-105,40,40);ctx.restore();
    ctx.strokeStyle=teamFlag(t.team).color;ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,-85,20,0,Math.PI*2);ctx.stroke();
    paintMedal(ctx,this.medalFor?.(t)??(t.boss?'boss':g.medal(t)),14,-92,t.boss?27:24);
    const healthY=t.crew==='fox'?-63:-60;
    ctx.fillStyle='#fff';rr(ctx,barLeft,healthY,barWidth,5,1.4);ctx.fill();
    const hpWidth=barWidth*clamp(t.hp/t.maxHP,0,1);
    ctx.fillStyle=breathing.active||enraged?'#db4f49':'#66aa53';
    if(hpWidth>0){rr(ctx,barLeft,healthY,hpWidth,5,Math.min(1.1,hpWidth/2));ctx.fill();}
    ctx.strokeStyle='#fff';ctx.lineWidth=1.4;rr(ctx,barLeft,healthY,barWidth,5,1.4);ctx.stroke();
    if(t.poisoned){ctx.fillStyle='#e6eddb';rr(ctx,44,-95,35,17,8);ctx.fill();ctx.fillStyle='#6c8d4c';ctx.font='600 10px sans-serif';ctx.textAlign='center';ctx.fillText('中毒',61,-83);}
    ctx.restore();
    if(t.frozen>0) {ctx.strokeStyle='#acd9e2';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-30,-5);ctx.lineTo(-26,-25);ctx.lineTo(-17,-13);ctx.moveTo(26,5);ctx.lineTo(31,-20);ctx.lineTo(20,-8);ctx.stroke();}
    if(t.boost) {ctx.fillStyle='#f5cc83';ctx.font='bold 17px sans-serif';ctx.fillText('↑',34,-29);}
    ctx.restore();
  }
  private drawItemCues(){
    const g=this.game;if(!g.itemCues.length)return;
    const ctx=this.ctx,scale=g.motionScale;
    const view={left:this.offsetX+4,right:this.offsetX+this.viewWidth-4,top:this.offsetY+4,bottom:this.offsetY+this.viewHeight-4};
    const occupied:CueBounds[]=this.cueAnchors.map(({x,y,markerY,scale:labelScale})=>({left:x-23*labelScale,right:x+38*labelScale,top:(markerY??y)-23*labelScale,bottom:y+24*labelScale}));
    for(const {x,ringY,scale:labelScale} of this.cueAnchors)if(ringY!==null)occupied.push({left:x-16*labelScale,right:x+16*labelScale,top:ringY-16*labelScale,bottom:ringY+16*labelScale});
    const duration=itemCueSeconds(g.gameVersion),shown=new Set<string>();
    // The most recent cue gets the closest free slot. Keep simultaneous items readable.
    for(let i=g.itemCues.length-1;i>=0;i--){
      const cue=g.itemCues[i],a=this.cueAnchors.find(a=>a.tank.id===cue.tank);
      if(!a)continue;
      const labelScale=a.scale;
      if(a.x<view.left-4||a.x>view.right+4||a.y<view.top-80*labelScale||a.y>view.bottom+40*labelScale)continue;
      const key=cue.tank+':'+cue.item;if(shown.has(key))continue;
      const top=(a.markerY??a.y)-23*labelScale;
      const ticketView=a.ringY===null?view:{...view,top:Math.max(view.top,a.ringY+16*labelScale)};
      const point=placeItemCue(a.x,top-20*scale,scale,ticketView,occupied);if(!point)continue;
      ctx.save();ctx.translate(point.x,point.y);ctx.scale(scale,scale);
      paintItemCue(ctx,cue,0,0,teamFlag(a.tank.team).color,this.reducedMotion,duration);ctx.restore();shown.add(key);
    }
  }
  ensureSkipIndicatorVisible(){
    const t=this.game.active,s=this.tankLabelScale(t),x=t.x,y=t.y-this.tankLabelLift(t)-97+(SKIP_RING_Y+85)*s;
    if(x<this.offsetX+20*s||x>this.offsetX+this.viewWidth-20*s||y<this.offsetY+20*s||y>this.offsetY+this.viewHeight-20*s)this.focusAt(x,(y+t.y)/2);
  }
  private targetAid() {
    const g=this.game,ctx=this.ctx;
    // Transfer shells use the angle/charge controls without a predicted path.
  }
  draw(dt:number,freezeReplay=false) {
    const ctx=this.ctx,g=this.game;
    const frozen=g.paused||freezeReplay;
    this.resting=false;
    const fog=g.fog&&!g.introLocked;
    const stamp=[g.land.revision,g.current,fog,crewPortraitRevision(),battleSpriteRevision()].join(':');
    const cameraMoving=this.camera.animating&&(!frozen||(!freezeReplay&&this.touring)||!!this.camera.manual);
    // draw(0) remains the explicit still-frame API used by snapshots/review.
    if((dt!==0||freezeReplay)&&frozen&&!cameraMoving&&!this.invalidated&&this.pausedStamp===stamp)return;
    if(!freezeReplay&&(!g.paused||this.touring)&&!this.reducedMotion)this.time+=dt;
    if(this.windCount&&!this.windMotes.length) {const rng=makeRng(609);this.windMotes=Array.from({length:40},()=>({x:rng()*this.worldWidth,y:rng()*this.worldHeight,vx:g.wind*13,fall:8+rng()*11,alpha:0.52+rng()*0.24,size:1.4+rng()*1.6,phase:rng()*10}));}
    if(!frozen&&!this.sparse) for(let i=0;i<this.windCount;i++) {const mote=this.windMotes[i];mote.vx+=(g.wind*13-mote.vx)*Math.min(1,dt*2);mote.x=((mote.x+mote.vx*dt*g.motionScale)%this.worldWidth+this.worldWidth)%this.worldWidth;mote.y=(mote.y+mote.fall*dt*g.motionScale)%this.worldHeight;}
    const actor=g.active,actorVisible=g.visible(actor);
    let camera=actorVisible?this.tankCameraY(actor)-this.viewHeight*.5:this.offsetY,targetX=actorVisible?actor.x-this.viewWidth*.5:this.offsetX;
    const enteringSupply=g.phase==='supply'&&!this.supplyPhase,supply=this.supplyView();
    if(enteringSupply&&!this.camera.manual&&!this.touring)this.follow();
    const inFlight=g.phase==='flying';
    if(!inFlight||!this.flightActive)this.flightFloor=null;
    this.flightActive=inFlight;
    const observed=g.observation?.target!=null?g.tanks[g.observation.target]:null;
    // An observation can contain a tank's exact position, even if its art is hidden.
    const publicPoint=observed&&!g.visible(observed)?null:g.observation?.point;
    const landed=inFlight?publicPoint:null;
    if(landed&&(!this.flightFloor||landed.y>this.flightFloor.y))this.flightFloor={...landed};
    const lowest=inFlight?lowestProjectile(g.projectiles):null;
    const lastBlast=g.blasts.at(-1),freshBlast=lastBlast&&lastBlast.maxLife-lastBlast.life<.18?lastBlast:null;
    let shot:ShotFocus|undefined;
    const track=(point:ShotFocus['point'],velocity?:ShotFocus['velocity'])=>{
      shot={point,velocity};targetX=point.x-this.viewWidth*.5;camera=point.y-this.viewHeight*.5;
    };
    if(lowest){
      const speed=FLIGHT_SPEED*g.motionScale;
      track(lowest,this.reducedMotion?undefined:{x:lowest.vx*speed,y:lowest.vy*speed});
    }else if(inFlight){
      const point=freshBlast??this.flightFloor;if(point)track(point);
    }
    if(supply){camera=supply.y;targetX=supply.x;}
    if(g.phase==='resolving'&&g.observation){
      const falling=g.tanks.find(t=>t.hp>0&&t.fallVelocity>0&&g.visible(t)),t=falling??(observed&&g.visible(observed)?observed:null),point=t?(t.defeat??{x:t.x,y:this.tankCameraY(t)}):publicPoint;
      if(point){targetX=point.x-this.viewWidth*.5;camera=point.y-this.viewHeight*.5;}
      else {targetX=this.offsetX;camera=this.offsetY;}
    }
    // An older hit/fall may still have priority in g.observation. Show the new
    // blast immediately, then return to the existing hit or fall observation.
    if(g.phase==='resolving'&&freshBlast)track(freshBlast);
    if(actorVisible&&actor.parachute&&(g.phase==='flying'||g.phase==='resolving')){shot=undefined;targetX=actor.x-this.viewWidth*.5;camera=actor.y-70*g.motionScale-this.viewHeight*.5;}
    if(g.weatherObservation){shot=undefined;const point=weatherCameraPoint(g.weatherObservation,actor);targetX=point.x-this.viewWidth*.5;camera=point.y-this.viewHeight*.5;}
    this.camera.update(frozen&&!cameraMoving?0:dt,{x:targetX,y:camera},shot);
    // Camera, simulation and HUD stay at input cadence. Only reuse a frame
    // while waiting for input, after the last animated cue has disappeared.
    if(this.quality!=='high'&&!cameraMoving&&!frozen&&!g.introLocked&&
       (g.phase==='aiming'||g.phase==='handoff'||(g.phase==='ended'&&g.resultAge>=3))&&
       !g.projectiles.length&&!g.blasts.length&&!g.texts.length&&!g.itemCues.length&&!g.weatherObservation&&
       (!g.particles.length||this.reducedMotion)&&!g.shake&&this.skipProgress===null&&
       !g.crates.some(c=>c.falling)&&!g.tanks.some(t=>t.fallVelocity||t.reaction||g.movingUntil[t.id]>g.elapsed)){
      // Include the start and end of short-lived reactions, including edge
      // badges. A cached frame must never leave one behind after it expires.
      const key=[stamp,g.phase,g.viewer,g.snow,g.fireLine?.x,g.crates.length,g.fires.length,g.gases.length,g.mines.length,
        Math.round(this.offsetX*4),Math.round(this.offsetY*4),
        ...g.tanks.flatMap(t=>[t.x,t.y,t.angle,t.direction,t.hp,t.shield,t.poisoned,t.frozen,t.boost,t.outOfBounds,
          g.crewShockAge(t.id)!==null,g.crewCheerAge(t.id)!==null,g.bossTauntAge(t)!==null,
          this.crewAnimation.cryAge(t.id,g.elapsed)!==null,this.crewAnimation.healAge(t.id,g.elapsed)!==null])].join('|');
      this.resting=dt!==0&&!this.invalidated&&key===this.quietStamp;
      if(this.resting&&(this.sparse||this.time-this.paintedAt<.045))return;
      this.quietStamp=key;
    }else this.quietStamp='';
    this.invalidated=false;this.pausedStamp=frozen?stamp:'';this.frames++;this.paintedAt=this.time;
    ctx.save();ctx.clearRect(0,0,this.viewWidth,this.viewHeight);
    const shake=this.sparse?0:this.quality==='medium'?g.shake*.45:g.shake;
    const shakeX=shake>0?Math.sin(this.time*88)*shake:0,shakeY=shake>0?Math.cos(this.time*69)*shake*.5:0;
    ctx.translate(shakeX,shakeY);this.rebuildStaticTerrain();
    let gpu=false;
    try{if(this.stage?.available){this.stage.sync(this.backgroundDirty,this.terrainDirty,this.terrainRatio,this.viewHeight,this.viewWidth,this.terrainDirtyRegion,this.ratio);gpu=this.stage.draw(this.offsetX,this.offsetY,shakeX,shakeY,this.viewWidth,this.viewHeight);this.backgroundDirty=false;this.terrainDirty=false;this.terrainDirtyRegion=null;}}
    catch{this.stage?.destroy();this.stage=null;}
    this.backend=gpu?'pixi':'canvas';this.canvas.dataset.renderBackend=this.backend;
    if(!gpu){
      const sky=landscapeFrame(this.viewWidth,this.viewHeight,this.offsetX,this.offsetY,this.worldWidth,this.worldHeight);
      ctx.drawImage(this.background,sky.left,sky.top,sky.width,sky.height);
    }
    ctx.translate(-this.offsetX,-this.offsetY);
    if(!gpu)ctx.drawImage(this.staticTerrain,-32,0,this.worldWidth+64,this.worldHeight);
    ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle=this.palette.grassLight;ctx.lineWidth=3;
    this.atmosphere();this.targetAid();
    for(const f of g.fires) {
      if(f.x+f.radius<this.offsetX||f.x-f.radius>this.offsetX+this.viewWidth)continue;
      for(let i=-Math.floor(f.radius/11);i<=Math.floor(f.radius/11);i++) {
        const x=f.x+i*11,y=g.ground(x,(f.y??0)-20)-1;if(y>=this.worldHeight-5)continue;
        paintGroundFlame(ctx,x,y,this.time,i+f.x,this.sparse);
      }
    }
    for(const gas of g.gases) if(this.visibleAt(gas.x)&&gas.x+gas.radius>=this.offsetX&&gas.x-gas.radius<=this.offsetX+this.viewWidth)
      paintGasCloud(ctx,gas.x,gas.y,gas.radius,this.time,this.sparse);
    const baseShotArtScale=tankArtScale(g.gameVersion);
    for(const mine of g.mines) if((precisionPolish(g.gameVersion)?g.tanks[mine.owner]?.team===g.tanks[g.viewer].team:mine.owner===g.viewer||g.snow)&&this.visibleAt(mine.x)) {const shotArtScale=baseShotArtScale*(g.tanks[mine.owner]?.bodyScale??1);ctx.fillStyle=weaponById(mine.weapon).color;ctx.beginPath();ctx.ellipse(mine.x,mine.y,9*shotArtScale,4*shotArtScale,0,0,7);ctx.fill();ctx.fillStyle='#eeb58a';ctx.fillRect(mine.x-2*shotArtScale,mine.y-5*shotArtScale,4*shotArtScale,2*shotArtScale);}
    if(!g.introLocked&&g.phase!=='lobby')for(const t of g.tanks)
      this.crewAnimation.update(t,g.elapsed,g.movingUntil[t.id]>g.elapsed||g.phase==='flying'&&g.current===t.id||g.itemCues.some(cue=>cue.tank===t.id)||g.crewCheerAge(t.id)!==null||g.crewShockAge(t.id)!==null,
        this.crewLanding);
    if(!fog)this.drawTanks();
    // Visible pickups sit in front of the chassis, including drops at a player’s feet.
    for(const crate of g.crates) {
      if(!this.visibleAt(crate.x)&&!crate.falling&&!(g.phase==='supply'&&this.supplyCrates.includes(crate))) continue;
      ctx.save();ctx.translate(crate.x,crate.y+14);ctx.scale(g.motionScale,g.motionScale);ctx.translate(-crate.x,-crate.y-14);
      if(crate.falling) {ctx.strokeStyle='#f6f1dfaa';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(crate.x-14,crate.y-10);ctx.lineTo(crate.x-27,crate.y-48);ctx.moveTo(crate.x+14,crate.y-10);ctx.lineTo(crate.x+27,crate.y-48);ctx.stroke();ctx.fillStyle='#ead9b8cc';ctx.beginPath();ctx.ellipse(crate.x,crate.y-48,36,20,0,Math.PI,Math.PI*2);ctx.fill();}
      ctx.fillStyle='#b29469';rr(ctx,crate.x-14,crate.y-10,28,25,3);ctx.fill();ctx.strokeStyle='#ead7aa';ctx.lineWidth=2;ctx.stroke();
      ctx.fillStyle='#e9d9b5';ctx.fillRect(crate.x-2,crate.y-10,4,25);
      if(['double','homing','transfer','boost'].includes(crate.type)) {ctx.fillStyle=crate.type==='double'?'#e7c081':'#acc4d0';ctx.font='bold 13px sans-serif';ctx.textAlign='center';ctx.fillText(crate.type==='double'?'×2':crate.type==='transfer'?'⇄':crate.type==='boost'?'↑':'◎',crate.x,crate.y+9);}
      if(crate.type==='medical') {ctx.fillStyle='#a47158';ctx.fillRect(crate.x-7,crate.y-2,14,4);ctx.fillRect(crate.x-2,crate.y-7,4,14);}
      ctx.restore();
    }
    const largerProjectiles=enlargedBattleProjectiles(g.gameVersion);
    for(const p of g.projectiles) {
      if(p.delay>0) continue;
      const sizeMultiplier=g.tanks[p.owner]?.bodyScale??1,shotArtScale=baseShotArtScale*sizeMultiplier;
      if(!vectorProjectiles(g.gameVersion)&&!p.fireBoosted&&!p.transfer&&weaponHasTrail(p.weapon,g.gameVersion)&&p.trail.length>1){ctx.save();const first=p.trail[0],last=p.trail[p.trail.length-1],weapon=weaponById(p.weapon),color=weapon.color,rear=projectileRearExtent(weapon.shape??p.weapon,4-p.penetrations)*shotArtScale,angle=Math.atan2(p.vy,p.vx);ctx.translate(-Math.cos(angle)*rear,-Math.sin(angle)*rear);const fade=ctx.createLinearGradient(first.x,first.y,last.x,last.y);fade.addColorStop(0,color+'00');fade.addColorStop(1,color);ctx.strokeStyle=fade;ctx.globalAlpha=MODERN_TRAIL_ALPHA;ctx.lineWidth=MODERN_TRAIL_WIDTH*shotArtScale;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();p.trail.forEach((q,i)=>i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y));ctx.stroke();ctx.restore();}
      if(p.fireBoosted){ctx.save();let previous:{x:number;y:number}=p;for(let i=p.trail.length-1;i>=0;i-=6){
        const q=p.trail[i],weight=(i+1)/p.trail.length;
        if(Math.hypot(q.x-previous.x,q.y-previous.y)<16*shotArtScale)continue;
        ctx.globalAlpha=.27+weight*.58;paintBoostStar(ctx,q.x,q.y,shotArtScale*(.87+weight*.78),i/6|0);previous=q;
      }ctx.restore();}
      ctx.save();ctx.translate(p.x,p.y);
      if(largerProjectiles&&isWaterShell(p.weapon)&&!p.healing&&!p.transfer){
        const {halfWidth,height}=waterFlightSize(p.weapon,g.gameVersion,p.digBoost);
        paintWaterFlight(ctx,p.weapon,halfWidth*sizeMultiplier,height*sizeMultiplier,this.reducedMotion?0:this.time+p.phase,p.fireBoosted,p.vx);
        ctx.restore();continue;
      }
      ctx.rotate(Math.atan2(p.vy,p.vx));
      const weapon=weaponById(p.weapon),shape=p.healing?'medical':p.transfer?'transfer':weapon.shape??p.weapon;ctx.save();const size=projectileBattleScale(p.healing?'cannon-normal':shape,g.gameVersion)*sizeMultiplier;ctx.scale(size,size);projectileArt(ctx,shape,p.healing?'#8bb977':p.transfer?'#63adbd':weapon.color,this.time+p.phase,4-p.penetrations);if(p.fireBoosted)paintBoostStars(ctx,shape,(this.reducedMotion?0:this.time)+p.phase,4-p.penetrations);ctx.restore();
      if(p.healing){const cross=shotArtScale*(largerProjectiles?1.24:1);ctx.save();ctx.scale(cross,cross);ctx.fillStyle='#fff8e8';ctx.fillRect(-1.5,-5,3,10);ctx.fillRect(-5,-1.5,10,3);ctx.restore();}
      if(p.homing) {ctx.strokeStyle='#bddce3';ctx.lineWidth=2*shotArtScale;ctx.beginPath();ctx.arc(0,0,11*shotArtScale,0,Math.PI*2);ctx.stroke();}ctx.restore();
      if(p.homing&&(!fog||p.lockTarget!==null&&g.tanks[p.lockTarget]&&g.visible(g.tanks[p.lockTarget]))&&this.visibleAt(p.lockX)) {ctx.save();ctx.strokeStyle='#d6efdfb0';ctx.lineWidth=1.5;ctx.setLineDash([4,6]);ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.lockX,p.lockY);ctx.stroke();ctx.setLineDash([]);ctx.beginPath();ctx.arc(p.lockX,p.lockY,15+Math.sin(p.lockAge*12)*4,0,7);ctx.stroke();ctx.beginPath();ctx.moveTo(p.lockX-23,p.lockY);ctx.lineTo(p.lockX-13,p.lockY);ctx.moveTo(p.lockX+13,p.lockY);ctx.lineTo(p.lockX+23,p.lockY);ctx.stroke();ctx.restore();}
      if(weapon.effect==='orbital'&&p.sub) {
        const heated=g.fullHeightFireLine&&p.fireBoosted;
        ctx.save();ctx.beginPath();ctx.moveTo(p.x,g.fullHeightFireLine?Math.min(-50,this.offsetY-12):-40);ctx.lineTo(p.x,p.y);
        ctx.strokeStyle=heated?'#bf312770':'#c0bdf595';ctx.lineWidth=(heated?18:5)*shotArtScale;ctx.stroke();
        if(heated){ctx.strokeStyle='#e44834';ctx.lineWidth=10*shotArtScale;ctx.stroke();ctx.strokeStyle='#ffe3b9';ctx.lineWidth=3*shotArtScale;ctx.stroke();}
        ctx.restore();
      }
    }
    for(const b of g.blasts) {
      if(!this.visibleAt(b.x)) continue;
      const progress=1-b.life/b.maxLife;
      if(largerProjectiles&&isWaterShell(b.weapon)){
        const {halfWidth,height}=waterFootprint(b.weapon,g.gameVersion);
        if(!paintBattleSprite(ctx,'water',progress,b.x-halfWidth,b.y-height,halfWidth*2,height*1.2,.83*(1-progress*.7)))paintWaterSplash(ctx,b.weapon,b.x,b.y,halfWidth,height,progress);
        continue;
      }
      const effect=b.weapon?weaponById(b.weapon).effect:undefined;
      const sprite=effect==='freeze'||b.weapon?.startsWith('water-')?'water':['beam','helix','orbital'].includes(effect??'')?'energy':'blast';
      if(!b.healing&&!this.sparse)paintBattleSprite(ctx,sprite,progress,b.x-b.radius*1.15,b.y-b.radius*1.15,b.radius*2.3,b.radius*2.3,.6*(1-progress*.7));
      ctx.globalAlpha=(1-progress)*0.7;ctx.fillStyle=b.color;
      ctx.beginPath();ctx.arc(b.x,b.y,b.radius*(0.4+progress*0.8),0,Math.PI*2);ctx.fill();
      ctx.globalAlpha=(1-progress)*0.9;ctx.strokeStyle='#fff0c9';ctx.lineWidth=3;ctx.beginPath();ctx.arc(b.x,b.y,b.radius*(0.2+progress*1.25),0,Math.PI*2);ctx.stroke();if(b.healing){ctx.fillStyle='#5b9150';ctx.globalAlpha=1-progress;ctx.fillRect(b.x-2,b.y-9,4,18);ctx.fillRect(b.x-9,b.y-2,18,4);}ctx.globalAlpha=1;
    }
    const stride=this.reducedMotion?0:this.sparse?6:this.quality==='medium'?2:1;
    for(let i=0;stride&&i<g.particles.length;i+=stride) {const p=g.particles[i];if(!this.visibleAt(p.x)) continue;ctx.globalAlpha=p.life/p.maxLife;ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,p.size*g.motionScale*(0.4+p.life/p.maxLife*0.6),0,Math.PI*2);ctx.fill();}ctx.globalAlpha=1;
    // Blend the terrain and flying projectiles under the same mist. Friendly portraits stay clear.
    if(fog){this.drawFog();this.drawTanks();}
    this.drawItemCues();
    for(const t of g.texts) {if(!this.visibleAt(t.x)||fog&&t.tankId!==undefined&&g.tanks[t.tankId]&&!g.visible(g.tanks[t.tankId])) continue;ctx.globalAlpha=clamp(t.life,0,1);ctx.font=`bold ${18*g.layoutScale}px "PingFang SC",sans-serif`;ctx.textAlign='center';ctx.strokeStyle='#fff8e8';ctx.lineWidth=3*g.layoutScale;ctx.strokeText(t.text,t.x,t.y);ctx.fillStyle=t.color;ctx.fillText(t.text,t.x,t.y);}ctx.globalAlpha=1;
    ctx.restore();
    this.drawEdgeReactions();
  }
  private drawEdgeReactions(){
    const g=this.game,c=this.ctx,w=this.canvas.clientWidth,h=this.canvas.clientHeight;
    if(g.introLocked||g.phase==='lobby'||g.phase==='ended'||!w||!h)return;
    const cues:EdgeReaction[]=[];
    for(const t of g.tanks){
      if(!g.visible(t)||t.hp<=0||t.outOfBounds)continue;
      const shock=g.crewShockAge(t.id),cheer=g.crewCheerAge(t.id),heal=this.crewAnimation.healAge(t.id,g.elapsed);
      const tears=this.crewAnimation.cryAge(t.id,g.elapsed),cry=tears!==null&&tears<1.9?tears:null;
      const taunt=tears===null?g.bossTauntAge(t):null;
      const kind=cry!==null?'hurt':shock!==null?'shock':heal!==null?'heal':cheer!==null?'cheer':taunt!==null?'taunt':null;
      if(kind===null)continue;
      const scale=tankArtScale(g.gameVersion)*(t.bodyScale??1),sx=w/this.viewWidth,sy=h/this.viewHeight;
      cues.push({crew:t.crew,color:teamFlag(t.team).color,kind,age:cry??shock??heal??cheer??taunt??0,
        x:(t.x-this.offsetX-10*t.direction*scale)*sx,y:(t.y+18-71*scale-this.offsetY)*sy,
        rx:17*scale*sx,ry:16*scale*sy});
    }
    if(!cues.length)return;
    c.save();c.setTransform(this.canvas.width/w,0,0,this.canvas.height/h,0,0);
    paintEdgeReactions(c,cues,w,h,this.time,this.reducedMotion);c.restore();
  }
}
