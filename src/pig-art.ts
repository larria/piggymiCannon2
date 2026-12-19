import {profileEyes,goggles,ink,oval,pantMouth,shockMouth,smile,steadyMouth,tauntMouth,stroke} from './crew-ink';
export type CrewAction='idle'|'move'|'fire'|'hurt'|'win'|'lose'|'parachute'|'fall';
export function mimiPose(time:number,state:CrewAction){const p=Math.sin(time*(state==='win'?9:state==='move'?15:state==='hurt'?21:5));return {bob:state==='win'?-Math.abs(p)*9:state==='hurt'?p*1.4:state==='move'?p*1.7:p*.65,lean:state==='win'?p*.11:state==='hurt'?p*.095:state==='move'?.07:0,p};}
export function dadPose(time:number,state:CrewAction){const p=Math.sin(time*(state==='win'?5:state==='move'?10:state==='hurt'?14:3.3));return {bob:state==='win'?-Math.max(0,p)*5:state==='hurt'?p*.8:state==='move'?Math.abs(p)*1.15:p*.42,lean:state==='win'?p*.05:state==='hurt'?-p*.075:state==='move'?.04:0,p};}
export interface Expression {look:number;closed:boolean;upset:boolean;open:number;ear:number;serious:boolean;cry:boolean;pant:number|null;stunned:boolean;rage:boolean;startled:boolean;taunt?:boolean}
const outline='#794f40';
const mimiEyes=[-5,16] as const;
function mimiCap(c:CanvasRenderingContext2D){
 ink(c,'M-22 3Q-25-10-17-21Q-11-29 1-29Q19-29 23-16Q26-6 24 0L21-1 18-7Q3-16-17-7L-17 7Z','#6f744a','#534535');
 ink(c,'M-21-7Q-20-21-8-25Q4-30 16-24Q5-24-6-20Q-15-17-21-7Z','#a09b66');
 ink(c,'M-22 0Q-16-15 0-16Q17-17 23-7L22-3Q14-12 0-11Q-15-10-22 3Z','#8c8053','#514a36');
 ink(c,'M-19-3Q-9-13 4-13Q16-13 21-7','none','#c2a87c',1.15);
 ink(c,'M-21 0l4 1-1 11-4 2-2-2Z','#786049','#503f34',1);
 // The helmet's far strap turns around the cheek, beyond the far eye.
 ink(c,'M22.8-5.6Q25.8-2.8 26.5 1.8Q27.3 7.2 24.3 12L22.7 12Q25.5 7.2 24.9 2Q24.6-1.4 22.1-4Z','#786049','#503f34',.8);
 ink(c,'M-23 5l5-1-1 4-4 1Z','#cfaa6c','#836044',.65);
 // Keep the lenses level on the cap, centered above the two eyes.
 goggles(c,(mimiEyes[0]+mimiEyes[1])/2,-22,0,.91,true);
}
function pigFace(c:CanvasRenderingContext2D,e:Expression,dad:boolean){
 const peach='#f5b2a1',pale='#ffd0b6';
 // The far features tuck behind the head; the nose and gaze lead the turn.
 c.save();if(dad)c.scale(1.15,1.06);
 if(!dad){
  c.save();c.translate(20,-15);c.rotate(-e.ear*.65);
  ink(c,'M-2-3Q3-10 8-8Q12-7 10-2Q8 4 3 5Z',peach,outline,1.15);
  ink(c,'M2-3Q6-7 8-6Q9-3 5 1Z','#e88783');c.restore();
 }else{
  c.save();c.translate(16,-15);c.rotate(-e.ear*.65);
  ink(c,'M-5 1Q4-8 13-6Q18-4 17 1Q14 10 5 10Z',peach,outline);
  ink(c,'M2 0Q9-4 14-3Q12 4 8 6Z','#e88783');c.restore();
 }
 ink(c,dad?'M-23-3C-24-14-16-22-4-23C8-25 18-20 22-11Q29-4 25 10Q22 21 3 22Q-21 22-24 9Q-26 2-23-3Z':'M-20-3Q-20-17-2-17Q16-20 22-8Q31-1 26 10Q22 20 3 20Q-18 20-22 9Q-25 2-20-3Z',pale,outline,1.65);
 ink(c,dad?'M-24 4Q-19 15 0 17Q16 18 25 10Q22 22 1 22Q-22 22-24 4Z':'M-21 4Q-18 16 0 16Q18 16 26 8Q22 20 2 20Q-18 20-21 4Z','#efac9a');
 if(dad){
  ink(c,'M-15-15Q-8-22 5-20Q-4-17-9-15Q-13-14-15-15Z','#ffe4cc');
  ink(c,'M-3-22Q-1-26 3-27M2-22Q6-26 9-25','none','#885b46',1.5);
  c.save();c.translate(-16,-12);c.rotate(e.ear);
  ink(c,'M5-3Q-1-9-10-6Q-19-2-16 7Q-14 12-8 9Q-2 5 5-3Z',peach,outline);
  ink(c,'M0-3Q-8-6-12 0Q-15 5-11 6Q-6 3 0-3Z','#e88783');
  ink(c,'M-11-3Q-15 0-15 4','none','#ffc8af',1.25);c.restore();
 }else{
  mimiCap(c);
  c.save();c.translate(-21,-8);c.rotate(e.ear);
  ink(c,'M4 4Q-2 6-7 1Q-12-5-9-9Q-5-12 1-7Q5-3 4 4Z',peach,outline,1.25);
  ink(c,'M1 2Q-4 2-7-3Q-9-7-6-7Q-2-7 1 2Z','#e88783');
  ink(c,'M-7-8Q-9-7-8-4','none','#ffd0b6',.95);c.restore();
 }
 const iris=dad?'#4f392c':'#785138';
 profileEyes(c,mimiEyes[0],-2,(dad?3.95:5.5)*(e.startled?1.15:1),iris,e.look,e.closed,e.serious,false,false,e.stunned);
 profileEyes(c,mimiEyes[1],-3,(dad?3.55:4.75)*(e.startled?1.15:1),iris,e.look,e.closed||!!e.taunt,e.serious,true,false,e.stunned);
 if(!e.closed){c.save();stroke(c,dad?'#614534':'#714b3b',dad?1.55:1.2,p=>{if(e.startled)p.translate(0,-3);p.moveTo(-9,e.rage?-10:-8);p.quadraticCurveTo(-6,-9.6,-2,e.rage?-6.5:-8.1);p.moveTo(13,e.rage?-6.6:-8.7);p.quadraticCurveTo(16,-9.8,19,e.rage?-10:-8.5);});c.restore();}
 oval(c,-14,7,dad?6:5,3.1,dad?'#ec9c8d':'#ee958a');
 if(e.taunt)tauntMouth(c,10,13);else if(e.startled)shockMouth(c,10,13);else if(e.pant!==null)pantMouth(c,10,13,e.pant);else if(e.serious)steadyMouth(c,9,13);else smile(c,9,12,e.open,e.upset);
 oval(c,10,4,dad?9.3:8.6,5.7,'#ef9a8c','#ab6656',1.1);oval(c,8,2.5,5.45,2.05,'#f9b5a5');
 oval(c,7,4.9,1.4,1.9,'#944d43');oval(c,13.4,4.1,1.1,1.6,'#944d43');
 if(e.cry){oval(c,-3,.7,2.55,1.45,'#bde7ef');oval(c,15.6,-.6,1.65,1.2,'#bde7ef');}
 c.restore();
}
export const paintMimi=(c:CanvasRenderingContext2D,e:Expression)=>pigFace(c,e,false);
export const paintDad=(c:CanvasRenderingContext2D,e:Expression)=>pigFace(c,e,true);
