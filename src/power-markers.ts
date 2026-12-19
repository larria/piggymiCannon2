import {markerPercent} from './match-polish';

const HOLD_MS=200;
const TAP_SLOP=12;
interface MarkerHooks {
 allowed:()=>boolean;
 mark:(power:number,owner:number)=>void;
 owner:()=>number;
 value:()=>number|null;
 paint:()=>void;
}
interface Press {
 event:PointerEvent;owner:number;grabbed:number|null;preview:number|null;
}

/** Tap anywhere to place a mark. Hold to preview a drag and commit on release. */
export function installPowerMarkers(bar:HTMLElement,hooks:MarkerHooks){
 let state:Press|null=null,timer=0;
 const isCurrent=(press:Press)=>hooks.allowed()&&press.owner===hooks.owner();
 const reset=()=>{
  const previous=state;
  window.clearTimeout(timer);state=null;
  if(previous&&bar.hasPointerCapture(previous.event.pointerId))bar.releasePointerCapture(previous.event.pointerId);
  if(previous?.preview!=null)hooks.paint();
 };
 const sync=()=>{if(state&&!isCurrent(state))reset();};
 const powerAt=(x:number)=>{const r=bar.getBoundingClientRect();return markerPercent(x,r.left,r.width);};
 const dragPower=(press:Press,x:number)=>{
  if(press.grabbed===null)return powerAt(x);
  const {width}=bar.getBoundingClientRect();
  // Grabbing near a mark retains its position, and moves it at half speed.
  return markerPercent(width*press.grabbed/100+(x-press.event.clientX)*.5,0,width);
 };
 const preview=(press:Press,x:number)=>{
  const power=dragPower(press,x);
  if(power===press.preview)return;
  press.preview=power;hooks.paint();
 };
 bar.addEventListener('pointerdown',e=>{
  if(e.button!==0||state||!hooks.allowed())return;
  const r=bar.getBoundingClientRect(),value=hooks.value();
  const slop=e.pointerType==='mouse'?12:20;
  const grabbed=value!==null&&Math.abs(e.clientX-(r.left+r.width*value/100))<=slop?value:null;
  e.preventDefault();
  const press:Press={event:e,owner:hooks.owner(),grabbed,preview:null};state=press;
  try{bar.setPointerCapture(e.pointerId);}catch{/* The document listeners also handle uncaptured input. */}
  timer=window.setTimeout(()=>{sync();if(state===press&&press.preview===null)preview(press,e.clientX);},HOLD_MS);
 });
 document.addEventListener('pointermove',e=>{
  const press=state;if(!press||press.event.pointerId!==e.pointerId)return;
  if(!isCurrent(press)){reset();return;}
  if(press.preview!==null||e.timeStamp-press.event.timeStamp>=HOLD_MS){preview(press,e.clientX);return;}
  if(Math.hypot(e.clientX-press.event.clientX,e.clientY-press.event.clientY)>TAP_SLOP)reset();
 },true);
 document.addEventListener('pointerup',e=>{
  const press=state;if(!press||press.event.pointerId!==e.pointerId)return;
  e.preventDefault();
  const edited=press.preview!==null||e.timeStamp-press.event.timeStamp>=HOLD_MS;
  const moved=Math.hypot(e.clientX-press.event.clientX,e.clientY-press.event.clientY)>TAP_SLOP;
  const power=edited?dragPower(press,e.clientX):powerAt(e.clientX);
  reset();
  if((edited||!moved)&&isCurrent(press)&&power!==hooks.value())hooks.mark(power,press.owner);
 },true);
 document.addEventListener('pointercancel',e=>{if(state?.event.pointerId===e.pointerId)reset();},true);
 return {reset,sync,get preview(){return state?.preview??null;}};
}
