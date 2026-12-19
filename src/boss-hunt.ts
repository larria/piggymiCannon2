import {DIFFICULTIES,type Difficulty,type ItemId} from './catalog';
import {CREW_ORDER,defaultSlots,type CrewId,type Slot} from './crew';
import {makeRng} from './rng';
import {resolveVehicle} from './vehicles';
import {compareVersions} from './version';

export const BOSS_TEAM=0;
export const BOSS_SCALE=1.5;
const originalBossBalance={health:4,damage:1.95,crater:1.25};
export const BOSS_HP=4;
export const BOSS_DAMAGE=1.20;
export const BOSS_CRATER=1.05;
export const modernBossHunt=(version:string)=>!/^v?\d+\.\d+\.\d+$/.test(version)||compareVersions(version,'6.1.2')>=0;
export const configurableBossHunt=(version:string)=>!/^v?\d+\.\d+\.\d+$/.test(version)||compareVersions(version,'6.1.3')>=0;
export const bossHuntLoadout=(version:string)=>!/^v?\d+\.\d+\.\d+$/.test(version)||compareVersions(version,'6.1.4')>=0;
export const BOSS_STARTING_ITEMS=['double','double','boost','boost'] as const satisfies readonly ItemId[];
export const BOSS_HUNT_DECIDER_ACTIONS=50;
export const bossBalance=(version:string)=>modernBossHunt(version)
 ?{health:configurableBossHunt(version)?BOSS_HP:3,damage:BOSS_DAMAGE,crater:BOSS_CRATER}:originalBossBalance;
export const BOSS_SHELL_REACH=BOSS_SCALE*2;
const diagonal=BOSS_SHELL_REACH*Math.SQRT1_2;
export const BOSS_SHELL_PERIMETER=[[BOSS_SHELL_REACH,0],[diagonal,diagonal],[0,BOSS_SHELL_REACH],[-diagonal,diagonal],[-BOSS_SHELL_REACH,0],[-diagonal,-diagonal],[0,-BOSS_SHELL_REACH],[diagonal,-diagonal]] as const;

type HuntSeat=Pick<Slot,'controller'|'difficulty'>;
export interface BossHuntSetup {boss:Exclude<CrewId,'mimi'>;seats:Record<CrewId,HuntSeat>;timer:number}
export const BOSS_HUNT_SETUP_KEY='piggy-boss-hunt-setup-v1';
const bossCandidates=['dad','fox','fish'] as const;
export function nextHuntBoss(rng:()=>number,previous?:BossHuntSetup['boss']){
 const choices=bossCandidates.filter(crew=>crew!==previous);
 return choices[Math.floor(rng()*choices.length)];
}
export function bossHuntSetup(input:unknown,seed:number,timer:number):BossHuntSetup {
 const saved=input as Partial<BossHuntSetup>|null;
 const rng=makeRng((seed^0x963da749)>>>0),boss=bossCandidates.includes(saved?.boss as BossHuntSetup['boss'])?saved!.boss!:nextHuntBoss(rng);
 const seats=Object.fromEntries(CREW_ORDER.map(crew=>{
  const seat=saved?.seats?.[crew],fallback=DIFFICULTIES[Math.floor(rng()*DIFFICULTIES.length)].id;
  return [crew,{
   controller:seat?.controller==='human'||seat?.controller==='ai'?seat.controller:crew==='mimi'?'human':'ai',
   difficulty:DIFFICULTIES.some(d=>d.id===seat?.difficulty)?seat!.difficulty:fallback,
  } satisfies {controller:Slot['controller'];difficulty:Difficulty}];
 })) as BossHuntSetup['seats'];
 return {boss,seats,timer:[0,30,45,60].includes(saved?.timer as number)?saved!.timer!:timer};
}

export function bossHuntSlots(seed:number,setup?:BossHuntSetup):Slot[]{
 const rng=makeRng((seed^0x963da749)>>>0);
 if(setup)return defaultSlots().map(slot=>{
  const boss=slot.crew===setup.boss,seat=setup.seats[slot.crew];
  return {...slot,...seat,enabled:true,team:boss?BOSS_TEAM:1,difficulty:boss?'expert':seat.difficulty,
   vehicle:slot.crew==='mimi'&&seat.controller==='human'&&rng()<1/20?'dragon':resolveVehicle('random',rng,false)};
 });
 const boss=1+Math.floor(rng()*3);
 return defaultSlots().map((slot,i)=>({...slot,enabled:true,team:i===boss?BOSS_TEAM:1,
  difficulty:i===boss?'expert':DIFFICULTIES[Math.floor(rng()*DIFFICULTIES.length)].id,
  vehicle:i===0&&rng()<1/20?'dragon':resolveVehicle('random',rng,false)}));
}
