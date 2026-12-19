import {paintPlayerHead,paintJacket,paintPaw,tearOrigin} from './scene/players';
import {reactionSeconds} from './crew-animation';
import type {breathingPose} from './feedback';
import type {Tank} from './engine';
import {dadPose,mimiPose,paintDad,paintMimi,type CrewAction,type Expression} from './pig-art';
import {profileEyes,ink,oval,pantMouth,shockMouth,smile,steadyMouth,tauntMouth,stroke} from './crew-ink';
import type {CrewId} from './crew';
import {paintHatchClothes} from './crew-clothes';
import {grandmaEyes,grandmaPose,paintGrandma,paintGrandmaPaw} from './grandma-art';

interface FishDefeatPose {tailAngle:number}
function fishFace(c:CanvasRenderingContext2D,e:Expression,defeat?:FishDefeatPose){
 c.save();c.translate(0,-13);c.rotate(e.ear*.8);
 ink(c,'M-13 5Q-17-5-11-14Q-6-16-2-9Q1-17 5-16Q10-12 10-6Q17-11 20-6L17 6Z','#f8bf55','#a66d30');
 ink(c,'M-10-10l4 8M4-13l1 9M16-6l-3 5','none','#ffe093',1.45);c.restore();
 c.save();c.translate(defeat?-31:-17,defeat?11:1);c.rotate(defeat?.tailAngle??e.ear);
 if(defeat)c.scale(.78,.81);
 ink(c,'M1-5Q-17-15-20-6Q-21 0-16 3Q-21 8-14 12Q-8 14 1 7Z','#efaf50','#a66d30');
 ink(c,'M-15-6l11 5m-13 5 13-1m-9 6 9-4','none','#ffe093',1.1);c.restore();
 if(defeat){
  // The cheek and belly form one contour, tapering into the moving tail.
  ink(c,'M-32 6C-24 4-23-9-13-15C-4-20 19-18 25-4C31 8 22 18 6 18C-11 21-22 14-32 15Q-36 13-32 6Z','#ffce64','#9e6d32',1.65);
  ink(c,'M-33 12Q-22 11-16 1Q-8-5 2-2Q10-1 17-4Q28-5 27 5C24 17 14 19 3 18Q-10 19-21 15Q-29 13-33 14Z','#ffe5ad');
  ink(c,'M-29 13Q-16 11-7 15Q12 18 23 12Q18 19 3 18Q-16 18-29 13Z','#f4c47d');
  ink(c,'M-28 9q3-1 4-3m-1 6q3 0 6-3m-2 6q3 0 6-3','none','#dba24b',.93);
  c.save();c.translate(-13,10);c.rotate(.5+e.ear);
  ink(c,'M-5-3Q1-5 7-2L9 1 6 2 7 4Q2 5-5 1Z','#eeb353','#a36e33',1);
  ink(c,'M0-2l5 1M0 0l5 2','none','#ffe498',.8);c.restore();
 }else{
  ink(c,'M-20-3Q-18-18 3-17Q20-18 25-4Q31 8 19 16Q7 23-9 17Q-24 12-20-3Z','#ffce64','#9e6d32',1.65);
  ink(c,'M-20 4Q-17-5-7-2Q1 0 7-2Q19-6 25 2Q29 13 16 17Q5 23-9 16Q-21 14-20 4Z','#ffe5ad');
  ink(c,'M-17 11Q-6 17 9 17Q17 17 23 11Q15 22 1 20Q-13 18-17 11Z','#f4c47d');
 }
 ink(c,defeat?'M-10-9Q-5-13 2-13M-11-10l2-1':'M-15-7Q-8-14 1-13M-13-11l2-1','none','#ffe495',1.5);
 profileEyes(c,-4,-2,5.8*(e.startled?1.16:1),'#89532d',e.look,e.closed,e.serious,false,true,e.stunned);profileEyes(c,17,-2.5,4.8*(e.startled?1.16:1),'#89532d',e.look,e.closed||!!e.taunt,e.serious,true,true,e.stunned);
 if(e.rage)ink(c,'M-9-10L1-7M14-7L20-11','none','#795238',1.55);
 oval(c,-13,7,5,3.1,'#f3a08b');oval(c,20,6,4.4,2.9,'#f3a08b');
 if(e.taunt)tauntMouth(c,12,11);else if(e.startled)shockMouth(c,12,11);else if(e.pant!==null)pantMouth(c,12,11,e.pant);else if(e.serious)steadyMouth(c,12,10);else smile(c,12,10,e.open,e.upset);
 ink(c,'M4 5Q11 1 18 5Q14 9 8 8Z','#fff0c0');
}
const faces={mimi:paintMimi,dad:paintDad,fox:paintGrandma};
export function paintCrewFace(c:CanvasRenderingContext2D,id:CrewId,e:Expression,fishDefeat?:FishDefeatPose){
 if(paintPlayerHead(c,id,e,fishDefeat?.tailAngle))return;
 if(id==='fish')fishFace(c,e,fishDefeat);else faces[id](c,e);
}
const limits:Record<CrewId,number>={mimi:.815,dad:.80,fox:.77,fish:.815};
const rhythms:Record<CrewId,number>={mimi:1,dad:.68,fox:1.32,fish:1.15};
interface CrewMotion {breath?:ReturnType<typeof breathingPose>;stunned?:boolean;rage?:boolean;cryAge?:number|null;healAge?:number|null;cheerAge?:number|null;shockAge?:number|null;tauntAge?:number|null;recoil?:number;idleAge?:number|null;reduced?:boolean;poisoned?:boolean;frozen?:boolean;deck?:number}
function reactionMarks(c:CanvasRenderingContext2D,id:CrewId,t:number,action:CrewAction,m:CrewMotion,healAge:number|null,cheerAge:number|null,shockAge:number|null){
 const crying=action==='hurt'||m.cryAge!=null;
 if(crying){
  // The first bead is already at the eye. The streams begin on the hit frame.
  for(const [x,y,scale] of tearOrigin(id)??(id==='fox'?grandmaEyes.map(([x,y],i)=>[x,y+1.4,i?.72:1]):[[0,2,1],[17,0,.72]])){c.save();c.translate(x,y);c.scale(scale,scale);
   oval(c,0,0,2.56,1.67,'#c6eff6','#457b98',.46);
   for(let i=0;i<2;i++){const p=m.reduced?i*.45+.25:((m.cryAge??t)*2.3+i*.5)%1;
    c.save();c.translate(p*2.4,3+p*18);c.globalAlpha*=1-p*p*.79;
    ink(c,'M0-4Q4 0 2 3Q0 5-2 2Q-4 0 0-4Z','#9ed9eb','#4683aa',.5);
    oval(c,-1,-.5,.76,1.2,'#fffef7');c.restore();}
   c.restore();}
 }
 if(m.stunned){for(let i=0;i<3;i++){const angle=(m.reduced?0:t*4)+i*2.094;c.save();c.translate(Math.cos(angle)*23,-31+Math.sin(angle)*4);ink(c,'M0-4L1-1 4 0 1 1 0 4-1 1-4 0-1-1Z','#ffd676','#aa7947',.7);c.restore();}}
 if(healAge!==null&&!m.reduced)for(const [x,y,delay] of [[-26,-8,0],[27,-16,.15],[22,5,.32]]){
  const p=(healAge-delay)/.85;if(p<=0||p>=1)continue;
  c.save();c.translate(x,y-p*15);c.globalAlpha=Math.sin(p*Math.PI);
  ink(c,'M0-4Q.7-.7 4 0Q.7.7 0 4Q-.7.7-4 0Q-.7-.7 0-4Z','#e8f2ca','#648854',.7);c.restore();
 }
 if(cheerAge!==null&&!m.reduced&&cheerAge<.78){
  const p=cheerAge/.78;c.save();c.translate(26+p*7,-19-p*7);c.globalAlpha=Math.sin(p*Math.PI);
  stroke(c,'#a7764e',2.5,d=>{d.moveTo(0,-4);d.lineTo(4,-9);d.moveTo(4,1);d.lineTo(11,-1);d.moveTo(4,6);d.lineTo(9,8);});
  stroke(c,'#ffe4a3',1.4,d=>{d.moveTo(0,-4);d.lineTo(4,-9);d.moveTo(4,1);d.lineTo(11,-1);d.moveTo(4,6);d.lineTo(9,8);});c.restore();
 }
 if(shockAge!==null&&!m.reduced&&shockAge<.58){
  const p=shockAge/.58;c.save();c.translate(-24,-19-p*7);c.globalAlpha=Math.sin(p*Math.PI);
  stroke(c,'#786450',1.55,d=>{d.moveTo(-2,-4);d.quadraticCurveTo(-6,-5,-9,-9);d.moveTo(-5,1);d.lineTo(-13,-1);});c.restore();
 }
 if(m.breath?.active&&action==='idle'&&m.cryAge==null&&m.tauntAge==null&&healAge===null&&cheerAge===null&&shockAge===null){
  const pulse=m.reduced?.3:m.breath.puff;
  if(pulse<.64){const p=pulse/.64;
   c.save();c.translate(17+p*18,14-p*5);c.scale(.62+p*.66,.62+p*.66);c.globalAlpha=.87*(1-p);
   ink(c,'M-5 2Q-8-1-4-3Q-2-7 2-5Q8-6 8-1Q11 3 4 4Q0 6-5 2Z','#fff5da','#978265',1.1);
   oval(c,-7-p*2,2,1.15,1.1,'#fff6df','#978265',.64);c.restore();
  }
 }
 if(m.frozen){
  const glint=m.reduced?.72:.62+Math.sin(t*7)*.25;
  c.save();c.globalAlpha=glint;ink(c,'M-28 22l3-11 7 9M19 20l7-12 4 8M-23 13l4-2M25 12l-5-2','none','#a8d2e0',1.6);c.restore();
 }

}
// Above the hatch, only the celebratory gesture is visible.
function cheerGesture(c:CanvasRenderingContext2D,id:CrewId,side:number,raise:number){
 c.save();c.translate(side*(id==='dad'?27:id==='fish'?24:25),21-6*raise);c.scale(side,1);c.rotate(-.16-.26*raise);
 if(paintPaw(c,id,true)){c.restore();return;}
 if(id==='fish'){
  c.scale(.8,.85);
  ink(c,'M-4 4Q-4-1 2-5Q7-7 9-4L8-1Q11 0 8 3Q3 7-4 4Z','#f3bd52','#9b6630',1.2);
  ink(c,'M-1 3L6-2M1 4L7 1','none','#ffe29c',.9);
 }else if(id==='fox'){
  paintGrandmaPaw(c);
 }else{
  ink(c,'M-4 4Q-6 2-4-1Q-3-5 1-5Q6-5 6-1Q7 4 3 6H-1Z','#f7bda6','#884f42',1.15);
  ink(c,'M-2-2Q1-3 3-1M0 0Q3-1 4 1','none','#bd7866',.8);
  oval(c,-1,-2,1.8,.75,'#ffe0c7');
 }
 c.restore();
}

export function paintCrewFigure(c:CanvasRenderingContext2D,id:CrewId,time:number,action:Exclude<CrewAction,'lose'>,m:CrewMotion={}){
 const t=m.reduced?.35:time,phase=t+(['mimi','dad','fox','fish'] as const).indexOf(id)*.35;
 const p=Math.sin(phase*(action==='move'?12:action==='win'?7:action==='hurt'?19:4)*rhythms[id]);
 const pose=id==='mimi'?mimiPose(phase,action):id==='dad'?dadPose(phase,action):id==='fox'?grandmaPose(phase,action):{bob:action==='win'?-Math.abs(p)*6:action==='move'?p*1.5:p*.65,lean:action==='move'?.06:action==='hurt'?p*.085:action==='win'?p*.08:0,p};
 const recoil=action==='fire'?m.recoil??.7:0,fall=action==='fall',hurt=action==='hurt',win=action==='win';
 const crying=hurt||m.cryAge!=null,shockAge=!crying&&!win?m.shockAge??null:null;
 const startled=shockAge!==null,startle=startled&&!m.reduced?Math.sin(Math.PI*Math.min(1,shockAge/.55))**.65:0;
 const healAge=!crying&&!win&&!startled?m.healAge??null:null;
 const cheerAge=!crying&&!win&&!startled&&healAge===null?m.cheerAge??null:null;
 const happy=healAge!==null||cheerAge!==null,relief=healAge!==null&&!m.reduced&&action==='idle'?Math.sin(Math.PI*Math.min(1,healAge/.65)):0;
 const salute=cheerAge!==null&&!m.reduced&&action==='idle'?Math.sin(Math.PI*Math.min(1,cheerAge/.88))**.75:0;
 const tauntAge=!crying&&!win&&!fall&&!happy&&!startled?m.tauntAge??null:null,taunt=tauntAge!==null;
 const swagger=tauntAge===null?0:m.reduced?.45:.35+.65*Math.sin(Math.PI*Math.min(1,tauntAge/.65))**2;
 const u=action==='idle'&&!m.reduced&&!happy&&!startled&&!taunt?m.idleAge??-1:-1;
 const swell=(from:number,to:number)=>u>from&&u<to?Math.sin((u-from)/(to-from)*Math.PI):0;
 // Mimi checks her goggles twice, Dad nods, Grandma smooths her curl, and Fish fans her tail.
 const tap=id==='mimi'?swell(.10,.95)+swell(1.06,1.9):0;
 const nod=id==='dad'?swell(.12,2.4)**.8:0;
 const listen=id==='fox'?swell(.1,2.6):0;
 const curlTap=id==='fox'?swell(.32,1.14)+swell(1.24,1.84)*.72:0;
 const fin=id==='fish'?swell(.05,2.55)*(.62+.38*Math.sin(u*11)):0;
 const ambient=action==='idle';
 const pant=ambient&&!crying&&!happy&&!startled&&!taunt&&m.breath?.active?m.breath:null;
 const air=pant?(m.reduced?.59:(pant.mouth-3)/4.4):(ambient&&!crying&&!happy&&!startled&&!taunt&&m.poisoned?.34+.17*p:null);
 const blink=phase%4.8>4.62,serious=!crying&&!win&&!happy&&!startled&&!taunt;
 const expr={look:listen?.7-listen*2.1:action==='fire'||action==='move'?.95:.72+.14*p,closed:hurt||fall&&crying||win&&id==='dad'||relief>.7||!m.reduced&&action==='idle'&&!startled&&!taunt&&blink,upset:crying,open:fall&&crying?.82:win?1:happy?.48+relief*.17+(cheerAge===null?0:.24):.2,ear:p*(fall?.2:action==='move'?.14:.045)+(listen?Math.sin(u*12)*listen*.25:fin*.19)-recoil*.1,serious,cry:crying,pant:air,stunned:!!m.stunned,startled,taunt,rage:!!m.rage&&!crying&&!happy&&!startled&&!taunt};
 c.save();c.lineJoin='round';c.lineCap='round';
 const tremble=m.frozen&&!m.reduced&&ambient?Math.sin(phase*42)*.75:0;
 const breathBob=pant&&!m.reduced?pant.bob*.72:0,breathStretch=pant&&!m.reduced?pant.scale:1;
 const x=-16-recoil*2-startle*2+(m.poisoned?p:0)+tremble,deck=m.deck??-32,s=limits[id];
 const headY=(fall?-1:pose.bob)+recoil*2-nod*2-fin*2-breathBob-relief*4-salute*5+startle*2-swagger*2.2;
 const headLean=pose.lean-recoil*.17-salute*.095-startle*.15-swagger*.12+(fall?p*.1:0)-nod*.04+(pant&&!m.reduced?pant.lean*.65:0);
 // The collar follows part of the cheer so fabric stays connected to the hatch.
 const cheering=win||cheerAge!==null,collarBob=cheering?headY*.34:Math.min(1.4,(recoil*2-startle+breathBob)*.45);
 c.save();c.translate(x+startle,deck+collarBob);if(cheering)c.rotate(headLean*.32);c.scale(s,s);
 if(!paintJacket(c,id))paintHatchClothes(c,id);
 c.restore();
 c.translate(x,deck+headY);c.rotate(headLean);
 c.scale(s,s*breathStretch);
 if(win||cheerAge!==null){
  const lift=win?(m.reduced?.7:.63+.3*p):m.reduced?.72:salute;
  if(win||lift>.16){cheerGesture(c,id,-1,lift*.78);cheerGesture(c,id,1,lift);}
 }
 c.save();c.translate(-listen*1.8,id==='dad'?1:0);
 c.rotate(-listen*.19-tap*.085+nod*.105+(id==='fish'?.06-fin*.13:0));
 if(id==='fox'){
  if(!paintPlayerHead(c,id,expr))paintGrandma(c,expr,curlTap*.22+listen*Math.sin(u*10)*.13+recoil*.17+pose.p*(action==='move'?.11:fall?.18:.025));
 }else paintCrewFace(c,id,expr);
 if(curlTap>.08){
  c.save();c.translate(-25+11*curlTap,15-27*curlTap);
  c.rotate(-.33-curlTap*.45);c.scale(.78,.78);
  if(!paintPaw(c,'fox'))paintGrandmaPaw(c);
  c.restore();
 }
 reactionMarks(c,id,phase,action,m,healAge,cheerAge,shockAge);c.restore();
 c.restore();
}

export function paintCrew(c:CanvasRenderingContext2D,t:Tank,time:number,state:Exclude<CrewAction,'lose'>,breath?:ReturnType<typeof breathingPose>,recoil=0,reduced=false,idleAge:number|null=null,cryAge:number|null=null,rage=false,healAge:number|null=null,cheerAge:number|null=null,shockAge:number|null=null,tauntAge:number|null=null){
 const reactionAge=t.reaction?reactionSeconds(t.reaction.kind)-t.reaction.remaining:time;
 paintCrewFigure(c,t.crew,state==='hurt'?Math.max(0,reactionAge):time,state,{breath,cryAge,healAge,cheerAge,shockAge,tauntAge,recoil,reduced,idleAge,rage,stunned:state==='hurt'&&t.reaction?.kind==='fall',poisoned:!!t.poisoned,deck:t.vehicleId==='sea'?-38:t.vehicleId==='water'?-28:-32,frozen:!!(t.immobile||t.frozen)});
}
