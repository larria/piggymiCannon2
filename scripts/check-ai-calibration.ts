// Run corpus for the same seeded maps and tank choices at each rank, or flat
// for controlled distance and calibration pairs. A hit is a direct contact or
// at least 5% enemy HP/shield loss (minimum 30); skips count as misses.
// npx tsx scripts/check-ai-calibration.ts corpus 6.0.3 expert
import {aiScenario,aiSampleCases,measureAIShot} from '../tests/ai-scenarios';
import {Terrain} from '../src/terrain';
import type {Difficulty} from '../src/catalog';
const version=process.argv[3]??'6.0.3',mode=process.argv[2],difficulty=(process.argv[4]??'expert') as Difficulty;
if(mode==='corpus'){
 const cases=aiSampleCases(),rows={hits:0,total:cases.length,skip:0,close:[0,0],opening:[0,0]};
 for(let i=0;i<cases.length;i++){
  const {seed,map,distance,vehicle}=cases[i],g=aiScenario(difficulty,seed,map,distance,vehicle,version);
  if(distance!==undefined){g.land=new Terrain(g.worldWidth,g.worldHeight);g.terrain=g.land.surface;for(let x=0;x<=g.worldWidth;x++)g.land.column(x,450,640,true);g.land.rebuild();}
  if(i%4!==0)g.active.aiCalibration={stableShots:i%4,disturbed:false};
  const s=measureAIShot(g);rows.hits+=+s.effective;rows.skip+=+(g.tanks[0].shots===0);if(i%4===0){rows.opening[0]+=+s.effective;rows.opening[1]++;}if(distance!==undefined&&i%4!==0){rows.close[0]+=+s.effective;rows.close[1]++;}
 }
 console.log(version,difficulty,JSON.stringify(rows));
}else{
 for(const state of ['opening','second','stable','disturbed'])for(const distance of [200,600,890,1150]){
  let hits=0,skips=0,miss=0;
  for(let n=0;n<40;n++){
   const g=aiScenario(difficulty,52+n*104729,'valley',distance,'cannon',version);
   g.land=new Terrain(g.worldWidth,g.worldHeight);g.terrain=g.land.surface;for(let x=0;x<=g.worldWidth;x++)g.land.column(x,450,640,true);g.land.rebuild();
   for(const t of g.tanks.slice(2)){t.hp=0;t.outOfBounds=true;t.y=1500;} g.wind=0;
   if(state!=='opening')g.active.aiCalibration={stableShots:state==='stable'?3:state==='second'?1:0,disturbed:state==='disturbed'};
   const s=measureAIShot(g);hits+=+s.effective;skips+=+(g.tanks[0].shots===0);miss+=+(s.decision?.intentionalMiss??false);
  }
  console.log(version,difficulty,state,distance,{hits,n:40,skips,miss});
 }
}
