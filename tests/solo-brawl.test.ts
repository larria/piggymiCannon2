import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultSlots} from '../src/crew';
import {Game} from '../src/engine';
import {RANKS} from '../src/progression';
import {soloBrawlSlots} from '../src/solo-brawl';
import {ReplayPlayer,ReplayRecorder,exportReplay,parseReplayFile} from '../src/replay';

test('brawl randomizes every legal pairing and team flag while preserving tank choices and ranking Mimi by medal',()=>{
 const preset=defaultSlots().map((s,i)=>({...s,vehicle:i===0?'cannon' as const:'water' as const}));
 const pairings=new Set<string>(),flags=new Set<number>();
 for(let seed=1;seed<=256;seed++){
  const rank=seed%4 as 0|1|2|3,slots=soloBrawlSlots(preset,rank,seed);
  assert.equal(slots.length,4);assert.ok(slots.every(s=>s.enabled));
  assert.deepEqual(slots.map(s=>s.vehicle),preset.map(s=>s.vehicle));
  assert.deepEqual(slots.filter(s=>s.controller==='human').map(s=>s.crew),['mimi']);
  assert.equal(slots[0].difficulty,RANKS[rank].difficulty);
  const teams=[...new Set(slots.map(s=>s.team))].map(team=>slots.filter(s=>s.team===team));
  pairings.add(teams.map(team=>team.map(s=>s.crew).join(',')).join('|'));
  flags.add(slots[0].team);
  if(teams.some(team=>team.length===3)){
   const [solo]=teams.find(team=>team.length===1)!;
   assert.equal(solo.controller,'ai');assert.equal(solo.difficulty,'expert');
  }
 }
 assert.equal(pairings.size,13);assert.equal(flags.size,4);
 assert.equal(preset.filter(s=>s.enabled).length,2);
});

test('every tank starts with four brawl items; an air drop and saved replay keep the restricted pool',()=>{
 const found=new Set<string>(),version='6.0.8';
 for(let seed=1;seed<=12&&found.size<3;seed++){
  const slots=soloBrawlSlots(defaultSlots(),0,seed);
  const g=new Game({ruleset:'solo-brawl',slots,map:'factory',seed},version);
  for(const tank of g.tanks){
   assert.deepEqual(g.backpack(tank),['double','double','boost','boost']);
   assert.equal(tank.items.double,2);assert.equal(tank.items.boost,2);
   assert.equal(tank.items.repair,0);assert.equal(tank.items.teleport,0);
  }
  g.start();g.land.mask.fill(0);g.land.protectedMask.fill(0);
  for(let x=0;x<g.land.width;x++)g.land.column(x,450,g.land.height,true);
  g.land.rebuild();g.tanks.forEach((t,i)=>Object.assign(t,{x:240+i*420,y:432,fallVelocity:0}));g.wind=0;
  if(seed===1){
   const recorder=new ReplayRecorder(g);
   const replay=new ReplayPlayer(parseReplayFile(exportReplay(recorder.export()),version));
   assert.equal(replay.game.config.ruleset,'solo-brawl');assert.deepEqual(replay.game.backpack(),g.backpack());
   recorder.detach();
  }
  for(let turn=0;turn<16&&!g.crates.length;turn++)g.nextTurn();
  assert.equal(g.crates.length,1);assert.equal(g.crates[0].recipient,0);
  found.add(g.crates[0].type);
 }
 assert.deepEqual([...found].sort(),['boost','double','homing']);
});
