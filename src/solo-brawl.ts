import type {ItemId} from './catalog';
import {defaultSlots,type Slot} from './crew';
import {RANKS,type RankIndex} from './progression';
import {makeRng} from './rng';

export const SOLO_BRAWL_ITEMS=['double','double','boost','boost'] as const satisfies readonly ItemId[];

// Enumerate distinct team partitions, with Mimi in the first group. A singleton
// in a 3-v-1 must be an AI, so omit the partition with Mimi alone against three.
const PARTITIONS=[
 [0,1,2,3],
 [0,0,1,2],[0,1,0,2],[0,1,2,0],[0,1,1,2],[0,1,2,1],[0,1,2,2],
 [0,0,1,1],[0,1,0,1],[0,1,1,0],
 [0,0,0,1],[0,0,1,0],[0,1,0,0],
] as const;

export function soloBrawlSlots(previous:Slot[],rank:RankIndex,seed:number):Slot[]{
 // Separate stream: snapshots already store the final roster, and constructing a
 // brawl doesn't advance the simulation's map, weather or weapon randomness.
 const rng=makeRng((seed^0x452821e6)>>>0);
 const groups=PARTITIONS[Math.floor(rng()*PARTITIONS.length)];
 const flags=[0,1,2,3];
 for(let i=flags.length-1;i>0;i--){
  const j=Math.floor(rng()*(i+1));[flags[i],flags[j]]=[flags[j],flags[i]];
 }
 const teams=groups.map(i=>flags[i]);
 const sizes=[0,0,0,0];teams.forEach(team=>sizes[team]++);
 // Compare whole teams so outnumbered AI gets more help than AI in a larger
 // group. The baseline keeps a novice relevant even beside a king-tier player.
 const strength=[4,6,8,10],preferred=Math.min(3,rank+1);
 const solo=sizes.includes(3)?teams.findIndex(team=>sizes[team]===1):-1;
 const target=strength[preferred]*Math.min(...sizes.filter(Boolean));
 let best=Infinity,choices:number[][]=[];
 for(let a=0;a<4;a++)for(let b=0;b<4;b++)for(let c=0;c<4;c++){
  const levels=[rank,a,b,c];
  if(solo!==-1&&levels[solo]!==3)continue;
  const totals=[0,0,0,0];teams.forEach((team,i)=>totals[team]+=strength[levels[i]]);
  const occupied=totals.filter(Boolean);
  const spread=Math.max(...occupied)-Math.min(...occupied);
  const score=spread*2*occupied.length+occupied.reduce((sum,total)=>sum+Math.abs(total-target),0);
  if(score<best){best=score;choices=[];}
  if(score===best)choices.push(levels);
 }
 const difficulties=choices[Math.floor(rng()*choices.length)];
 return defaultSlots().map((slot,i)=>({...slot,enabled:true,team:teams[i],controller:i===0?'human':'ai',
  difficulty:RANKS[difficulties[i]].difficulty,vehicle:previous.find(s=>s.crew===slot.crew)?.vehicle??'random'}));
}

export function supplyType(roll:number,soloBrawl:boolean){
 // Keep the relative weights of the three eligible rewards from the usual pool.
 return soloBrawl?(roll<20/55?'double':roll<35/55?'boost':'homing')
  :(roll<.3?'medical':roll<.5?'double':roll<.65?'transfer':roll<.8?'boost':'homing');
}
