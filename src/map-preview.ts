import {templeCanopy,templeNodes,waveTemple} from './classic-maps';
import {thickIceEdges} from './sky-map';
import type {Game} from './engine';
import {MAPS} from './catalog';

import {rim} from './scene/material';

let preview:HTMLImageElement|undefined;
const requested=new WeakMap<HTMLCanvasElement,Game>();
const inks={valley:'#713f32',moon:'#426095',sky:'#697caa',factory:'#4c3f59',coast:'#944c2f',temple:'#9b4931',egypt:'#904327'};

export function retryMapPreviews(){
  if(!preview?.complete||preview.naturalWidth)return;
  preview=undefined;
  for(const canvas of document.querySelectorAll<HTMLCanvasElement>('#home-map,canvas[data-map-preview]')){
    const game=requested.get(canvas);
    if(game)paintMapOverview(canvas.getContext('2d')!,game,canvas.width,canvas.height);
  }
}

export function paintMapOverview(c:CanvasRenderingContext2D,g:Game,width:number,height:number){
  c.clearRect(0,0,width,height);c.fillStyle=['moon','sky'].includes(g.config.map)?'#dcecf1':g.config.map==='egypt'?'#f3e6ce':'#e8eee0';c.fillRect(0,0,width,height);
  const id=g.config.map;
  // Keep the tiny tactical minimap high contrast and free of landmarks.
  const illustrated=c.canvas.id==='home-map'||c.canvas.hasAttribute('data-map-preview');
  if(illustrated){
    requested.set(c.canvas,g);
    if(!preview){
      preview=new Image();
      preview.src=import.meta.env.BASE_URL+'valley/places.webp';
    }
    if(preview.complete&&preview.naturalWidth){
      const i=MAPS.findIndex(m=>m.id===id);
      c.drawImage(preview,i%3*512,Math.floor(i/3)*320,512,256,0,0,width,height);
    }else if(!preview.complete){
      preview.addEventListener('load',()=>{
        if(c.canvas.isConnected&&requested.get(c.canvas)===g)paintMapOverview(c,g,width,height);
      },{once:true});
    }
  }
  const branchStart=thickIceEdges(g.gameVersion)?g.worldHeight*.63:720*g.layoutScale;
  const color=illustrated?inks[id]:MAPS.find(m=>m.id===g.config.map)!.color;
  for(let x=0;x<=g.worldWidth;x+=8){
    let start=0,kind=0;
    for(let y=0;y<=g.worldHeight;y++){
      const at=y*g.land.stride+x,next=y<g.worldHeight&&g.land.mask[at]?(g.land.protectedMask[at]?2:g.config.map==='moon'&&y>branchStart?3:1):0;
      if(next===kind)continue;
      if(kind){const left=Math.round(x/g.worldWidth*width),right=Math.round((x+8)/g.worldWidth*width);c.fillStyle=kind===2?'#d7bf73':kind===3?'#999879':color;c.fillRect(left,start/g.worldHeight*height,right-left,Math.max(1.8,(y-start)/g.worldHeight*height));
        if(illustrated&&kind===1){
          c.fillStyle='rgb('+rim[id][1].join(',')+')';
          c.fillRect(left,start/g.worldHeight*height,right-left,Math.min(4,Math.max(1.25,(y-start)/g.worldHeight*height*.2)));
        }
      }
      kind=next;start=y;
    }
  }
  if(g.config.map==='temple'&&waveTemple(g.gameVersion)){
    // This drawn profile still shows up when a whole canopy is only a few map pixels wide.
    c.save();c.scale(width/g.worldWidth,height/g.worldHeight);c.fillStyle='#ad773e';
    for(const node of templeNodes(g.layoutScale)){
      const {radius,crown,hem,top}=templeCanopy(node,g.layoutScale);
      c.beginPath();c.moveTo(node-radius,top(node-radius));c.quadraticCurveTo(node,2*crown-top(node-radius),node+radius,top(node+radius));c.lineTo(node+radius,hem);c.lineTo(node-radius,hem);c.closePath();c.fill();
    }
    c.restore();
  }
}
