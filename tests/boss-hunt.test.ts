import test from 'node:test';
import assert from 'node:assert/strict';
import {BOSS_TEAM,BOSS_HP,BOSS_DAMAGE,BOSS_CRATER,bossHuntSetup,bossHuntSlots} from '../src/boss-hunt';
import {Game} from '../src/engine';
import {vehicleById} from '../src/vehicles';
import {TURN_ITEMS,type WeaponId} from '../src/catalog';
import {pointHitsTank} from '../src/tank-hitbox';
import {CrewAnimationClock} from '../src/crew-animation';
import {originalWeapon} from '../src/original-ballistics';
import {ReplayPlayer,ReplayRecorder,exportReplay,parseReplayFile} from '../src/replay';
import {edgeReactionSlots,type EdgeReaction} from '../src/edge-reactions';

const version='6.1.4';
const game=(seed=41,gameVersion=version)=>new Game({ruleset:'boss-hunt',slots:bossHuntSlots(seed),map:'sky',mapChoice:'random',seed},gameVersion);
const bossItems=['double','double','boost','boost'];
function liveHunt(humans:string[],gameVersion=version){
 const seed=41,slots=bossHuntSlots(seed).map(s=>({...s,vehicle:'cannon' as const,controller:humans.includes(s.team===BOSS_TEAM?'boss':s.crew)?'human' as const:'ai' as const}));
 const g=new Game({ruleset:'boss-hunt',slots,seed,fog:false,fireLine:false},gameVersion);
 g.land.mask.fill(0);g.land.protectedMask.fill(0);
 for(let x=0;x<=g.worldWidth;x++)g.land.column(x,700,g.worldHeight,true);
 g.land.rebuild();g.start();g.wind=0;
 g.tanks.forEach((t,i)=>Object.assign(t,{x:550+i*130,y:682,fallVelocity:0}));
 return g;
}

test('boss hunt always draws a 3v1 roster, with all four difficulties for partners and a five percent Mimi Dragon draw',()=>{
 const crews=new Set<string>(),levels=new Set<string>(),vehicles=new Set<string>();let dragons=0;
 for(let seed=1;seed<=10000;seed++){
  const slots=bossHuntSlots(seed),[mimi]=slots,[boss]=slots.filter(s=>s.team===BOSS_TEAM);
  assert.equal(slots.filter(s=>s.team!==BOSS_TEAM).length,3);
  assert.deepEqual(slots.filter(s=>s.controller==='human').map(s=>s.crew),['mimi']);
  assert.equal(boss.difficulty,'expert');assert.ok(slots.every(s=>s.enabled));
  assert.equal(slots.slice(1).some(s=>s.vehicle==='dragon'),false);
  crews.add(boss.crew);vehicles.add(boss.vehicle!);
  slots.filter(s=>s!==boss&&s!==mimi).forEach(s=>levels.add(s.difficulty));
  dragons+=Number(mimi.vehicle==='dragon');
 }
 assert.equal(crews.size,3);assert.equal(vehicles.size,12);assert.equal(levels.size,4);
 assert.ok(dragons>=430&&dragons<=570,`got ${dragons}/10000 Dragon draws`);
 assert.deepEqual(bossHuntSlots(55),bossHuntSlots(55));
});

test('boss health, 150% collision box and shell contact, and enlarged damage are applied in the live engine',()=>{
 const g=game(),boss=g.tanks.find(t=>t.boss)!,mimi=g.tanks[0];
 assert.equal(g.config.map,'factory');assert.equal(boss.maxHP,Math.round(vehicleById(boss.vehicleId!).hp*BOSS_HP));
 assert.equal(boss.bodyScale,1.5);assert.equal(mimi.bodyScale,undefined);
 const y=boss.y;
 assert.equal(pointHitsTank(boss,boss.x+45,y-58.5,0,version),true);
 assert.equal(pointHitsTank(boss,boss.x+46,y-58.5,0,version),false);
 assert.equal(pointHitsTank(boss,boss.x,y-59,0,version),false);
 mimi.maxHP=4000;mimi.hp=mimi.maxHP;
 g.land.mask.fill(0);g.land.protectedMask.fill(0);
 for(let x=0;x<g.worldWidth;x++)g.land.column(x,700,g.worldHeight);
 g.land.rebuild();
 Object.assign(boss,{x:900,y:682,hp:boss.maxHP});Object.assign(mimi,{x:500,y:682});
 g.tanks.filter(t=>t!==boss&&t!==mimi).forEach(t=>t.outOfBounds=true);
 const bp=g.launch(boss,'cannon-normal'),np=g.launch(mimi,'cannon-normal');
 const shellImpact=g.firstImpact({...bp,age:1},350,690,350,697);
 assert.equal(shellImpact?.y,700);
 assert.equal(g.firstImpact({...bp,age:1},350,690,350,696),null);
 assert.equal(g.firstImpact({...np,age:1},350,690,350,697),null);
 const normalHit=g.firstImpact({...np,age:1},800,boss.y-49,870,boss.y-49);
 assert.equal(normalHit?.tank?.id,boss.id);assert.equal(normalHit?.x,855);
 const hurt=(boosted:boolean)=>{
  const source=boosted?boss:g.tanks[1]===boss?g.tanks[2]:g.tanks[1];
  source.team=BOSS_TEAM;mimi.hp=mimi.maxHP;
  const p={...g.launch(source,'cannon-special'),x:mimi.x,y:mimi.y-33};
  (g as any).explode(p,mimi.id);return mimi.maxHP-mimi.hp;
 };
 const normal=hurt(false),large=hurt(true);assert.ok(normal>0);assert.equal(large,Math.round(normal*BOSS_DAMAGE));
 const impacts=g.battleSnapshot().events.filter(e=>e.type==='terrain');
 const round=originalWeapon('cannon-special')!.round;
 assert.deepEqual(impacts.slice(-2).map(e=>e.data.round),[round,Math.round(round*BOSS_CRATER)]);
});

test('a 6.1.3 BOSS keeps the original empty backpack and cannot use or collect items',()=>{
 const g=game(41,'6.1.3'),boss=g.tanks.find(t=>t.boss)!,mimi=g.tanks[0];
 assert.deepEqual(g.backpack(boss),[null,null,null,null]);
 assert.ok(Object.values(boss.items).every(n=>n===0));
 assert.deepEqual(g.backpack(mimi),[...TURN_ITEMS]);
 g.start();g.current=boss.id;
 g.crates=[{x:boss.x,y:boss.y,type:'boost',falling:false,vy:0}];
 (g as any).collectCrates();assert.equal(g.crates.length,1);
 assert.equal(g.itemUnavailable('boost',true),'BOSS 不使用道具');
 assert.equal(g.useItem('boost',true),false);assert.equal(boss.boost,false);
 g.current=mimi.id;g.crates[0].x=mimi.x;g.crates[0].y=mimi.y;
 mimi.items.boost=0;
 (g as any).collectCrates();assert.equal(g.crates.length,0);
 assert.equal(mimi.items.boost,1);
});

test('a human BOSS can fire its four initial items but cannot refill an empty slot or collect a homing round',()=>{
 const g=liveHunt(['boss']),boss=g.tanks.find(t=>t.boss)!;
 while(g.active!==boss)g.nextTurn();
 assert.deepEqual(g.backpack(boss),bossItems);
 assert.deepEqual([boss.items.double,boss.items.boost,boss.items.repair,boss.items.teleport],[2,2,0,0]);
 assert.equal(g.useItem('repair'),false);
 assert.ok(g.useItem('double',false,0));assert.equal(boss.items.double,2);
 assert.equal(g.useItem('boost',false,2),false);
 assert.ok(g.useItem('double',false,0));assert.equal(boss.doubleShot,false);
 assert.ok(g.useItem('double',false,1));assert.ok(g.fire());
 assert.equal(g.projectiles.length,2);
 assert.deepEqual(g.backpack(boss),['double',null,'boost','boost']);
 g.crates=[{x:boss.x,y:boss.y,type:'boost',falling:false,vy:0},{x:boss.x,y:boss.y,type:'homing',falling:false,vy:0}];
 (g as any).collectCrates();
 assert.equal(g.crates.length,2);assert.equal(boss.ammo.homing,0);assert.equal(boss.items.boost,2);
});

test('AI BOSS automatically uses a shot item, waits for its cue, and replays the same firing and consumption',()=>{
 const g=liveHunt([]),boss=g.tanks.find(t=>t.boss)!;
 while(g.active!==boss)g.nextTurn();
 const tape=new ReplayRecorder(g),dt=1/60;
 for(let i=0;i<360&&!boss.shots;i++)g.update(dt);
 const events=g.battleSnapshot().events;
 const armed=events.find(e=>e.type==='item-arm'&&e.data.armed),fired=events.find(e=>e.type==='fire-action'&&e.data.owner===boss.id);
 assert.ok(armed&&fired,'expected the BOSS to use its loadout and fire');
 assert.ok(fired.time-armed.time>=.6-1e-9);
 assert.equal(boss.items.double+boss.items.boost,3);
 assert.ok(events.some(e=>e.type==='item-use'&&e.data.item===armed.data.item));
 const player=new ReplayPlayer(parseReplayFile(exportReplay(tape.export()),version));
 player.advance(10);assert.equal(player.verified,true);
 assert.deepEqual(player.game.backpack(player.game.tanks[boss.id]),g.backpack(boss));
 tape.detach();
});

test('hunt supply requires a living human hunter and never schedules a drop for the BOSS',()=>{
 for(const humans of [[],['boss']]){
  const g=liveHunt(humans);
  for(let i=0;i<30;i++)g.nextTurn();
  assert.equal(g.pendingSupply,null);assert.equal(g.crates.length,0);
  assert.ok(!g.battleSnapshot().events.some(e=>e.type==='supply-queued'||e.type==='supply-selection'));
 }
 const g=liveHunt(['boss','dad','fish']),eligible=g.tanks.filter(t=>!t.boss&&t.controller==='human').map(t=>t.id);
 for(let i=0;i<12&&!g.crates.length;i++)g.nextTurn();
 assert.ok(eligible.length>0);assert.equal(g.crates.length,1);
 assert.ok(eligible.includes(g.crates[0].recipient!));assert.equal(g.crates[0].recipient,g.active.id);
 assert.deepEqual(g.battleSnapshot().events.find(e=>e.type==='supply-queued')?.data.candidates,eligible);

 const g2=liveHunt(['boss','mimi']);
 g2.pendingSupply={target:0,candidates:[0],queuedAction:2};g2.tanks[0].hp=0;
 for(let i=0;i<15;i++)g2.nextTurn();
 assert.equal(g2.pendingSupply,null);assert.equal(g2.crates.length,0);
 assert.ok(g2.battleSnapshot().events.some(e=>e.type==='supply-cancel'));

 const legacy=liveHunt(['boss'],'6.1.3');
 for(let i=0;i<12&&!legacy.crates.length;i++)legacy.nextTurn();
 assert.equal(legacy.tanks[0].controller,'ai');assert.equal(legacy.crates[0]?.recipient,0);
});

test('only a completely missed attack makes BOSS taunt; splash and body contacts cry',()=>{
 const g=game(),boss=g.tanks.find(t=>t.boss)!,mimi=g.tanks[0],clock=new CrewAnimationClock();
 g.land.protectedMask.set(g.land.mask);
 g.start();g.current=mimi.id;
 const start=()=>{g.phase='aiming';assert.ok(g.fire());};
 const finish=()=>{g.projectiles.length=0;g.update(.03);assert.equal(g.phase,'resolving');for(let i=0;i<19;i++)g.update(.03);};
 const impact=(dx:number,target?:number,weapon:WeaponId='cannon-normal')=>{
  const p={...g.launch(mimi,weapon),x:boss.x+dx,y:boss.y-52,vx:0,vy:400,age:1};
  (g as any).explode(p,target);
 };
 start();assert.equal(g.bossTauntAge(boss),null);impact(300);finish();
 assert.ok(g.bossTauntAge(boss)!>=0);
 g.elapsed+=1.26;assert.equal(g.bossTauntAge(boss),null);
 // A pellet missing after an earlier hit must not turn a mixed volley into a taunt.
 g.elapsed+=2;boss.reaction=null;start();const before=boss.hp;
 impact(44,boss.id);assert.ok(boss.hp<before);
 clock.update(boss,g.elapsed,false);assert.equal(clock.cryAge(boss.id,g.elapsed),0);
 impact(400);finish();assert.equal(g.bossTauntAge(boss),null);
 g.elapsed+=3;boss.reaction=null;start();const hp=boss.hp;
 impact(52);assert.ok(boss.hp<hp,'splash must take HP without body contact');
 assert.equal(boss.reaction?.bossHit,true);finish();assert.equal(g.bossTauntAge(boss),null);
 // Flying off-map still counts as a miss even without any explosion.
 g.elapsed+=3;boss.reaction=null;start();finish();assert.ok(g.bossTauntAge(boss)!>=0);
});

test('a small fall caused by enemy excavation cries while falling and for one second after landing',()=>{
 const g=game(),boss=g.tanks.find(t=>t.boss)!,mimi=g.tanks[0],clock=new CrewAnimationClock();
 g.land.mask.fill(0);g.land.protectedMask.fill(0);
 for(let x=0;x<g.worldWidth;x++){g.land.column(x,700,719);g.land.column(x,729,g.worldHeight,true);}
 g.land.rebuild();Object.assign(boss,{x:900,y:682});Object.assign(mimi,{x:500,y:682});
 g.start();g.current=mimi.id;assert.ok(g.fire());
 g.crater(boss.x,boss.y+28,30,26,{owner:mimi.id,weapon:'cannon-special'});
 const landing=()=>({footY:g.support(boss.x,boss.y+18),bottom:g.worldHeight,hitFall:g.bossWasShotOff(boss)});
 assert.equal(landing().footY,729);assert.equal(g.bossWasShotOff(boss),true);
 clock.update(boss,0,false,landing);assert.equal(clock.cryAge(boss.id,0),0);
 g.projectiles.length=0;
 for(let i=0;i<24;i++)g.update(.03);
 assert.equal(boss.y,711);assert.equal(g.bossWasShotOff(boss),false);
 assert.equal(g.bossTauntAge(boss),null);
 clock.update(boss,1,false,landing);
 assert.ok(clock.cryAge(boss.id,1.9)!>.8);
 assert.equal(clock.cryAge(boss.id,2.01),null);
});

for(const replayVersion of ['6.1.1','6.1.2','6.1.3',version])test(`a Boss hunt replay recorded on ${replayVersion} preserves the roster and its balance`,()=>{
 const g=game(22,replayVersion);g.start();
 const recorder=new ReplayRecorder(g);
 assert.ok(g.fire());for(let i=0;i<145;i++)g.update(1/60);
 const player=new ReplayPlayer(parseReplayFile(exportReplay(recorder.export()),version));
 for(let i=0;i<300&&!player.done;i++)player.advance(1/30);
 assert.equal(player.done,true);
 assert.equal(player.verified,true);assert.equal(player.game.config.ruleset,'boss-hunt');
 assert.deepEqual(player.game.tanks.map(t=>[t.crew,t.vehicleId,t.bodyScale,t.maxHP]),g.tanks.map(t=>[t.crew,t.vehicleId,t.bodyScale,t.maxHP]));
 const boss=player.game.tanks.find(t=>t.boss)!;
 assert.equal(boss.maxHP,vehicleById(boss.vehicleId!).hp*(replayVersion==='6.1.2'?3:4));
 assert.equal(player.game.shotDamageMultiplier(boss),replayVersion==='6.1.1'?1.95:BOSS_DAMAGE);
 assert.equal(player.game.shotCraterScale(boss),replayVersion==='6.1.1'?1.25:BOSS_CRATER);
 recorder.detach();
});

test('configurable hunt preserves the selected human and AI roles with fixed 3v1 teams and randomized tanks',()=>{
 const setup=bossHuntSetup({boss:'fox',timer:60,seats:{mimi:{controller:'ai',difficulty:'normal'},dad:{controller:'human',difficulty:'hard'},fox:{controller:'human',difficulty:'easy'},fish:{controller:'ai',difficulty:'hard'}}},22,0);
 const slots=bossHuntSlots(12,setup);
 assert.deepEqual(slots.map(s=>[s.crew,s.team,s.controller,s.difficulty]),[
  ['mimi',1,'ai','normal'],['dad',1,'human','hard'],['fox',BOSS_TEAM,'human','expert'],['fish',1,'ai','hard'],
 ]);
 assert.ok(slots.every(s=>s.enabled&&s.vehicle!=='dragon'));
 assert.ok(new Set(Array.from({length:30},(_,seed)=>bossHuntSlots(seed,setup).map(s=>s.vehicle).join(','))).size>25);
 const g=new Game({ruleset:'boss-hunt',slots,timer:setup.timer,seed:23},version);
 g.start();
 const boss=g.tanks.find(t=>t.boss)!;
 assert.equal(boss.controller,'human');assert.equal(g.clock,60);
 assert.deepEqual(g.backpack(boss),bossItems);
 assert.equal(g.progress?.competitors.find(c=>c.id===boss.id)?.controller,'human');
 while(g.active!==boss)g.nextTurn();
 assert.equal(g.humanTurn,true);
 assert.ok(g.fire(),'human BOSS must be able to fire');
});

test('the hunt decider starts after 50 actions and only charges hunters; other matches and old recordings keep the old rule',()=>{
 for(const gameVersion of ['6.1.2',version]){
  const g=new Game({ruleset:'boss-hunt',slots:bossHuntSlots(22),seed:22,fog:false,fireLine:false},gameVersion);
  g.start();g.turn=38;
  const recorder=new ReplayRecorder(g);
  const charged=new Set<number>();
  while(g.turn<57){
   const before=g.tanks.map(t=>t.hp);g.nextTurn();
   const applies=g.turn>=(gameVersion===version?50:40)&&(gameVersion!==version||!g.active.boss);
   for(const t of g.tanks)assert.equal(before[t.id]-t.hp,applies&&t===g.active?Math.ceil(t.maxHP*.08):0);
   if(applies)charged.add(g.active.id);
   assert.equal(g.isDecisiveTime,g.turn>=(gameVersion===version?50:40));
  }
  const boss=g.tanks.find(t=>t.boss)!;
  assert.equal(charged.has(boss.id),gameVersion==='6.1.2');
  assert.ok(g.tanks.filter(t=>!t.boss).every(t=>charged.has(t.id)));
  const replay=new ReplayPlayer(parseReplayFile(exportReplay(recorder.export()),version));replay.advance(0);
  assert.equal(replay.verified,true);
  recorder.detach();
 }
 const regular=new Game({seed:22,fog:false,fireLine:false},version);
 regular.start();regular.turn=39;regular.nextTurn();
 assert.equal(regular.isDecisiveTime,true);
 assert.equal(regular.active.maxHP-regular.active.hp,Math.ceil(regular.active.maxHP*.08));
});

test('edge reactions stay on the correct edge, reserve the minimap and do not cover another cue',()=>{
 const cue:EdgeReaction={crew:'mimi',x:-40,y:100,rx:10,ry:10,kind:'cheer',age:.25,color:'#a34c3c'};
 const slots=edgeReactionSlots([
  cue,{...cue,crew:'fox',y:100,age:.5},{...cue,crew:'dad',x:285,y:295},{...cue,crew:'fish',x:300,y:80},
 ],568,240);
 assert.equal(slots.length,3);
 const [left,bottom,second]=slots;
 assert.equal(left.side,'left');assert.equal(bottom.side,'bottom');assert.ok(bottom.x+bottom.w<190||bottom.x>378);
 assert.equal(second.side,'left');assert.ok(Math.abs(second.y-left.y)>=left.h);
});
