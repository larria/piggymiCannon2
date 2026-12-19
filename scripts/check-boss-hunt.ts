// Reproducible balance benchmark. Split run with COUNT, OFFSET, and STRIDE
// arguments. The actual match engine runs steel factory with the release rules.
import {Game,type Phase} from '../src/engine';
import {BOSS_TEAM,bossBalance,bossHuntSlots} from '../src/boss-hunt';
import {vehicleById} from '../src/vehicles';

const count=Number(process.argv[2]??20),offset=Number(process.argv[3]??0),stride=Number(process.argv[4]??1);
const difficulty=process.env.BOSS_BENCH_DIFFICULTY==='expert'?'expert':'hard';
const version=process.env.BOSS_BENCH_VERSION??'6.1.2',balance=bossBalance(version);
const trialCrater=Number(process.env.BOSS_BENCH_CRATER??balance.crater);
const trialHP=Number(process.env.BOSS_BENCH_HP??balance.health),trialDamage=Number(process.env.BOSS_BENCH_DAMAGE??balance.damage);
for(let n=0;n<count;n++){
 const index=offset+n*stride,seed=(4018219039+index*104729)>>>0;
 const slots=bossHuntSlots(seed).map(s=>({...s,controller:'ai' as const,difficulty:s.team===BOSS_TEAM?'expert' as const:difficulty}));
 const g=new Game({ruleset:'boss-hunt',slots,seed},version);
 const boss=g.tanks.find(t=>t.boss)!;
 if(trialHP!==balance.health)boss.hp=boss.maxHP=Math.round(vehicleById(boss.vehicleId!).hp*trialHP);
 if(trialDamage!==balance.damage)g.shotDamageMultiplier=t=>t?.boss?trialDamage:1;
 if(trialCrater!==balance.crater)g.shotCraterScale=t=>t?.boss?trialCrater:1;
 g.start();
 for(let i=0;i<54000&&(g.phase as Phase)!=='ended';i++){
  g.update(1/30);g.events.length=0;
 }
 console.log(JSON.stringify({index,seed,vehicle:boss.vehicleId,result:g.phase!=='ended'?'timeout':g.winner===null?'draw':g.winner===BOSS_TEAM?'boss':'hunters',turn:g.turn,bossHP:boss.hp,hunters:g.tanks.filter(t=>!t.boss).map(t=>({hp:t.hp,shots:t.shots,damage:t.damage}))}));
}
