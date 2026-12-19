import {ink,oval,pantMouth,shockMouth,smile,steadyMouth,stroke,tauntMouth} from './crew-ink';
import type {CrewAction,Expression} from './pig-art';

// Peach pink fur, cream cheeks and the blue nose are shared across her poses.
const P={line:'#79414f',rose:'#e97d91',light:'#ffc1b5',shadow:'#c45c79',cream:'#ffe8ce',apricot:'#f3ac9f',nose:'#344557'} as const;
export const grandmaEyes=[[-7,-.8],[15,-1.3]] as const;
export function grandmaPose(time:number,action:CrewAction){
 const p=Math.sin(time*(action==='move'?14:action==='win'?8.4:action==='hurt'?16:action==='parachute'?3.7:4.5));
 const bob=action==='move'?-Math.abs(p)*1.7:action==='win'?-Math.abs(p)*6.5:action==='hurt'?p*1.2:p*.72;
 const lean=action==='move'?.058+p*.027:action==='hurt'?-p*.07:action==='win'?p*.068:action==='parachute'?p*.055:0;
 return {p,bob,lean};
}
export function paintGrandmaCollar(c:CanvasRenderingContext2D){
 ink(c,'M-19 25L-18 20Q-14 16-7 15L10 15Q17 16 21 21L22 27Q12 31-2 29L-21 27Z','#78815a','#4c5140',1.4);
 ink(c,'M-20 24Q-7 28 7 25L20 22 22 27Q13 31-2 29L-21 27Z','#56614a');
 ink(c,'M-11 16L-4 15 2 21-6 25-13 21ZM6 20l6-5 6 4-6 6Z','#edcba4','#5b5941',1.05);
 ink(c,'M0 22l5-2 5 2-4 4-3 .5Z','#aa684f','#654d3f',.8);
 oval(c,5,22.7,1.17,.95,'#e4b979');
}
export function paintGrandmaCoat(c:CanvasRenderingContext2D,bob:number){
 c.save();c.translate(0,bob*.58);
 ink(c,'M-26-12Q-23-19-15-18L-6-16Q-1-17 3-12L5-7Q3-1-5-1L-15-2Q-23-3-26-10Z','#7e8360','#4b4b3c',1.35);
 ink(c,'M-25-10Q-17-6-9-7Q0-7 4-9L5-7Q3-1-5-1L-15-2Q-23-3-25-10Z','#565c44');
 ink(c,'M-21-14l5 1.5 2 4-6-1ZM-9-15l4-.5 3.5 4-4 1.5Z','#b4a47e','#4b4b3c',.8);
 ink(c,'M-25-8Q-18-4-12-5M-12-8l-1 4m8-10 2 1','none','#4b4b3c',.8);
 oval(c,-9,-6,.88,.83,'#deb980','#74624a',.5);
 c.restore();
}
const ear='M-9 4C-14-5-16-17-13-24Q-12-27-8-26C2-24 13-17 17-7L10 5Z';
function paintEar(c:CanvasRenderingContext2D,x:number,y:number,far:boolean,tilt:number){
 c.save();c.translate(x,y);c.scale(far?-.83:1,far?.9:1);c.rotate(tilt);
 ink(c,ear,far?P.shadow:P.rose,P.line,1.55);
 ink(c,'M-8-21C-1-20 8-15 12-8L5-2Q-5-9-8-21Z',P.apricot);
 ink(c,'M-7-21Q0-19 6-14L1-13-2-10Q-6-15-7-21Z',P.cream);
 ink(c,'M-12-19Q-12-24-8-24Q1-22 6-17','none',P.light,1.4);
 c.restore();
}
function curl(c:CanvasRenderingContext2D,tilt:number){
 c.save();c.translate(-1,-22);c.rotate(tilt);
 ink(c,'M-5 3C-10-3-11-11-6-16C-2-21 7-23 11-17C16-12 13-5 8-4C3-3 0-7 2-10C3-13 7-13 8-10C10-14 6-16 2-14C-3-12-3-5 3-1L5 2Z',P.rose,P.line,1.5);
 ink(c,'M-6-4C-9-11-4-17 3-18Q8-19 10-16','none',P.light,1.45);
 c.restore();
}
function eyes(c:CanvasRenderingContext2D,e:Expression){
 const calm=e.serious&&!e.rage;
 for(let i=0;i<grandmaEyes.length;i++){
  const [x,y]=grandmaEyes[i],far=i===1;
  c.save();c.translate(x,y);c.scale(far?.72:1,1);
  if(e.stunned){
   ink(c,'M-3-3L3 2M3-3L-3 2','none',P.line,1.6);
  }else if(e.closed||e.upset||far&&e.taunt){
   ink(c,e.upset?'M-5-2Q-1 2 4-1':'M-5 1Q0-5 5 .5','none',P.line,1.95);
  }else{
   const tall=e.startled?1.25:calm?.96:e.serious?.87:1;
   c.save();c.scale(1,tall);
   ink(c,'M-5.5 0Q-5.3-5.2-.1-5Q4.6-4.9 5.3-.8Q5.4 4.3.3 4.7Q-4.6 4.7-5.5 0Z','#fff8e9','#976071',.85);
   const glance=e.look*(calm?1.35:1.58);
   oval(c,glance,.15,3,3.85,'#795356');oval(c,glance+.27,.45,1.75,2.75,'#432f3b');
   oval(c,glance-.95,-1.48,1.08,1.05,'#fffaef');
   ink(c,calm?'M-5.55-1.55Q-3.85-5.2.2-5Q3.65-5 5-2.15M-4.95-2.8Q-5.85-3.1-6.18-3.75':'M-6-1.5Q-3.9-5.5.2-5Q3.8-5 5.1-2.3M-5-2.7l-1.75-1.4','none',calm?'#76505c':'#644053',calm?1.06:1.28);
   c.restore();
  }
  if(e.cry)ink(c,'M-4-6Q-1-5.8 3-8','none',P.line,1.3);
  else if(e.startled)ink(c,'M-4-8Q0-10.3 4-8','none',P.line,1.25);
  else if(e.rage||e.taunt)ink(c,far?'M-3-7L4-9':'M-4-9L4-6.75','none',P.line,1.55);
  else if(calm&&!e.closed&&!e.stunned)ink(c,'M-3.6-7.15Q-.1-8.8 3.6-7.35','none','#a37173',1.05);
  c.restore();
 }
}
export function paintGrandma(c:CanvasRenderingContext2D,e:Expression,twirl=0){
 paintEar(c,17,-7,true,-.26-e.ear*.75);
 paintEar(c,-14,-7,false,.18+e.ear);
 ink(c,'M-24-3C-22-16-11-21 4-19C18-19 24-11 25-2L29 4 26 7 27 10C23 17 14 21 3 21C-10 21-20 18-25 11L-23 8-27 4Z',P.rose,P.line,1.65);
 ink(c,'M-24 7Q-17 12-6 17Q10 20 25 11Q19 21 3 21Q-16 21-24 13Z',P.shadow);
 ink(c,'M-23 6Q-22 2-19-.5C-18-6-13-9-8-8Q-.5-7 3-1Q7.4-9 14-9Q21-9 23-.5L28 5 25 10Q17 19 4 19Q-13 19-23 6Z',P.cream);
 ink(c,'M-25 5l4-1-2 4m46-7 4 3-3 .8','none',P.shadow,1.1);
 curl(c,e.ear*.72+twirl);
 eyes(c,e);
 oval(c,-16,7.3,4.1,2.45,'#f3aaa4');oval(c,21,6.1,3.35,2.05,'#f3aaa4');
 ink(c,'M-18 7l1 1.25m1.9-1.8 1 1.15m35-2 1 1','none','#ce7982',.8);
 ink(c,'M5.5 5.4C5.3 2.3 14.8 1.6 15.5 5.1Q15.4 7.9 11 8.4Q7.8 8.4 5.5 5.4Z',P.nose,'#3f3446',.95);
 oval(c,9.55,4.22,1.86,.8,'#b3c6ce');
 if(e.taunt)tauntMouth(c,10.2,12);
 else if(e.startled)shockMouth(c,10.2,12);
 else if(e.pant!==null)pantMouth(c,10.2,12.6,e.pant);
 else if(e.serious){
  if(e.rage)steadyMouth(c,10.2,12.5);
  else ink(c,'M5.55 12Q9.6 15.6 14.6 11.55','none','#89505b',1.3);
 }
 else if(e.upset)ink(c,'M5 13.5Q10 8 15 13.5Q14 16.5 10 15.2Q7 16.3 5 13.5Z','#94495c',P.line,1);
 else smile(c,10.2,11.6,e.open);
}
export function paintGrandmaPaw(c:CanvasRenderingContext2D){
 ink(c,'M-5 2Q-6-2-3-4Q-1-6 1-4.8Q3-5.8 4.6-3.7Q7-2.5 5.7 2.2Q5.2 5.7 1.9 6H-1.8Q-4.4 5.6-5 2Z',P.rose,P.line,1.15);
 ink(c,'M-3.5 3Q0 5 4.7 2.7Q4.5 5.7 1.9 6H-1.8Q-3.5 5.4-3.5 3Z',P.shadow);
 stroke(c,'#a45c71',.8,p=>{p.moveTo(.35,-3.1);p.quadraticCurveTo(.35,-2.1,.95,-1.6);p.moveTo(3.1,-2.8);p.quadraticCurveTo(3.1,-2,3.7,-1.55);});
 oval(c,-2.2,-1.45,1.55,.75,P.light);
}
export function paintGrandmaTail(c:CanvasRenderingContext2D,angle:number){
 c.save();c.translate(-14,-11);c.scale(.79,.85);c.rotate(angle);
 ink(c,'M4-1C-2 4-11 3-18-3Q-27-10-25-18Q-24-23-17-20C-12-19-10-15-7-11Q-3-6 5-6Z',P.rose,P.line,1.45);
 ink(c,'M-24.9-18Q-24-22-17-20Q-12-18.5-9-14.4L-14.3-15.1-12.7-11.2-17.5-12.5-16.5-8.2Q-22.7-10.9-24.9-18Z',P.cream);
 ink(c,'M-15-6Q-7 1 2-2','none',P.shadow,1.35);
 c.restore();
}
