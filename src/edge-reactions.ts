import type {CrewId} from './crew';
import {CREW} from './crew';
import {paintCrewFigure} from './crew-art';

export interface EdgeReaction {crew:CrewId;color:string;kind:'cheer'|'shock'|'heal'|'hurt'|'taunt';age:number;x:number;y:number;rx:number;ry:number}
type Side='left'|'right'|'top'|'bottom';
const bounded=(n:number,lo:number,hi:number)=>Math.min(Math.max(n,lo),Math.max(lo,hi));

export function edgeReactionSlots(cues:EdgeReaction[],width:number,height:number){
 const compact=width<620||height<290,boxW=compact?64:76,boxH=compact?55:65,gap=7,inset=9;
 if(width<boxW*2+30||height<boxH+58)return [];
 const minY=43,maxY=height-boxH-inset,placed:{x:number;y:number;side:Side;cue:EdgeReaction;w:number;h:number}[]=[];
 for(const cue of [...cues].sort((a,b)=>a.age-b.age)){
  if(cue.x+cue.rx>=0&&cue.x-cue.rx<=width&&cue.y+cue.ry>=0&&cue.y-cue.ry<=height)continue;
  const sides=[['left',-cue.x/width],['right',(cue.x-width)/width],['top',-cue.y/height],['bottom',(cue.y-height)/height]] as const;
  const side=[...sides].sort((a,b)=>b[1]-a[1])[0][0];
  const left=side==='left',right=side==='right',vertical=left||right;
  const x=left?inset:right?width-boxW-inset:bounded(cue.x-boxW/2,inset,width-boxW-inset);
  const y=side==='top'?minY:side==='bottom'?maxY:bounded(cue.y-boxH/2,minY,maxY);
  // Pick the nearest free position on this edge, including the gaps next to other cues.
  const lo=vertical?minY:inset,hi=vertical?maxY:width-boxW-inset,preferred=vertical?y:x;
  const positions=[preferred,lo,hi];
  for(const p of placed)positions.push(vertical?p.y-boxH-gap:p.x-boxW-gap,vertical?p.y+p.h+gap:p.x+p.w+gap);
  if(side==='bottom')positions.push(width/2-94-boxW-gap,width/2+94+gap);
  const candidates=positions.sort((a,b)=>Math.abs(a-preferred)-Math.abs(b-preferred)).map(n=>vertical?{x,y:n}:{x:n,y});
  const free=(r:{x:number;y:number})=>r.x>=inset&&r.x+boxW<=width-inset&&r.y>=minY&&r.y<=maxY&&
    (side!=='bottom'||r.x+boxW<width/2-94||r.x>width/2+94)&&placed.every(p=>r.x+boxW+gap<=p.x||r.x>=p.x+p.w+gap||r.y+boxH+gap<=p.y||r.y>=p.y+p.h+gap);
  const at=candidates.find(free);if(at)placed.push({...at,side,cue,w:boxW,h:boxH});
 }
 return placed;
}

export function paintEdgeReactions(c:CanvasRenderingContext2D,cues:EdgeReaction[],width:number,height:number,time:number,reduced:boolean){
 for(const {x,y,w,h,side,cue} of edgeReactionSlots(cues,width,height)){
  c.save();c.translate(x,y);
  c.globalAlpha=reduced?1:Math.min(1,.46+cue.age*7);
  const vertical=side==='left'||side==='right',edge=side==='left'||side==='top'?0:vertical?w:h;
  const middle=vertical?h*.43:w/2,tip=edge+(side==='left'||side==='top'?-6:6);
  c.beginPath();c.roundRect(0,0,w,h,11);c.fillStyle='#fffbef';c.strokeStyle=cue.color;c.lineWidth=1.4;c.fill();c.stroke();
  c.beginPath();
  if(vertical){c.moveTo(edge+(edge===0?.6:-.6),middle-5);c.lineTo(tip,middle+2);c.lineTo(edge+(edge===0?.6:-.6),middle+6);}
  else{c.moveTo(middle-5,edge+(edge===0?.6:-.6));c.lineTo(middle-1,tip);c.lineTo(middle+6,edge+(edge===0?.6:-.6));}
  c.fill();c.lineCap='round';c.lineJoin='round';c.stroke();
  const taller=cue.crew==='fox',faceScale=(h-15)/(taller?66:54);
  c.save();c.beginPath();c.rect(2,2,w-4,h-15);c.clip();c.translate(w/2+(side==='left'?11:-11)*faceScale,(taller?40:26)*faceScale);
  c.scale((side==='left'?1:-1)*faceScale,faceScale);
  paintCrewFigure(c,cue.crew,time,'idle',{deck:0,reduced,cheerAge:cue.kind==='cheer'?cue.age:null,shockAge:cue.kind==='shock'?cue.age:null,
    healAge:cue.kind==='heal'?cue.age:null,cryAge:cue.kind==='hurt'?cue.age:null,tauntAge:cue.kind==='taunt'?cue.age:null});
  c.restore();
  c.fillStyle=cue.color;c.textAlign='center';c.font='700 9px "PingFang SC",sans-serif';
  c.fillText(CREW[cue.crew].name,w/2,h-5);
  c.restore();
 }
}
