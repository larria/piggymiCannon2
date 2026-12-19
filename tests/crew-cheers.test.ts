import assert from 'node:assert/strict';
import test from 'node:test';
import {Game} from '../src/engine';
import {defaultSlots} from '../src/crew';

function match(){
 const g=new Game({map:'coast',seed:52,fog:false,fireLine:false,friendlyFire:true,slots:defaultSlots().map((s,i)=>({...s,enabled:true,team:i%2,controller:'human',vehicle:'cannon'}))},'5.1.2');
 g.start();return g;
}

test('only teammates other than the shooter cheer once an actual volley takes 25% of one enemy’s maximum HP',()=>{
 const g=match(),[shooter,enemy,ally,otherEnemy]=g.tanks,quarter=Math.ceil(enemy.maxHP*.25);
 const impact={cause:'direct' as const,weapon:'cannon-normal' as const};
 g.damage(ally,quarter,shooter.id,false,'direct',undefined,impact);assert.equal(g.crewCheerAge(ally.id),null);
 assert.deepEqual(g.tanks.map(t=>g.crewShockAge(t.id)),[0,null,null,null]);g.elapsed+=2;
 enemy.shield=quarter;
 g.damage(enemy,quarter,shooter.id,false,'direct',undefined,impact);assert.equal(g.crewCheerAge(ally.id),null);
 g.damage(enemy,quarter-1,shooter.id,false,'direct',undefined,impact);assert.equal(g.crewCheerAge(ally.id),null);
 g.damage(otherEnemy,10,shooter.id,false,'graze',undefined,impact);assert.equal(g.crewCheerAge(ally.id),null);
 g.damage(enemy,1,shooter.id,false,'graze',undefined,impact);
 assert.deepEqual(g.tanks.map(t=>g.crewCheerAge(t.id)),[null,null,0,null]);
 assert.deepEqual(g.tanks.map(t=>g.crewShockAge(t.id)),[null,null,null,0]);
 g.elapsed+=2;assert.equal(g.crewCheerAge(ally.id),null);
});

test('cheering for enemy falls needs newly destroyed support and a long drop or map exit',()=>{
 for(const [drop,cheer] of [[28,false],[62,true],[null,true]] as const){
  const g=match(),[attacker,enemy,ally]=g.tanks,source={owner:attacker.id,weapon:'cannon-normal' as const};
  g.land.mask.fill(0);g.land.protectedMask.fill(0);Object.assign(enemy,{x:700,y:382,fallVelocity:0});
  for(let x=640;x<=760;x++){g.land.column(x,400,404);if(drop!==null)g.land.column(x,400+drop,418+drop);}
  g.land.rebuild();g.crater(700,401,52,8,source);
  assert.ok(enemy.fallVelocity>0);assert.equal(g.crewCheerAge(ally.id)!==null,cheer);assert.equal(g.crewShockAge(g.tanks[3].id)!==null,cheer);assert.equal(g.crewShockAge(enemy.id),null);
 }
 const g=match(),[attacker,enemy,ally]=g.tanks;
 Object.assign(enemy,{x:700,y:100,fallVelocity:0});
 g.crater(enemy.x,g.ground(enemy.x),52,120,{owner:attacker.id,weapon:'cannon-normal'});
 assert.equal(g.crewCheerAge(ally.id),null);
});

test('even a finishing graze triggers both surviving teams; a blocked or nonlethal graze does not',()=>{
 const g=match(),[attacker,target,ally,opposingAlly]=g.tanks,impact={cause:'graze' as const,weapon:'cannon-normal' as const};
 target.hp=12;target.shield=10;
 g.damage(target,5,attacker.id,false,'graze',undefined,impact);
 assert.equal(target.hp,12);assert.equal(g.crewCheerAge(ally.id),null);assert.equal(g.crewShockAge(opposingAlly.id),null);
 g.damage(target,9,attacker.id,false,'graze',undefined,impact);
 assert.equal(target.hp,8);assert.equal(g.crewCheerAge(ally.id),null);assert.equal(g.crewShockAge(opposingAlly.id),null);
 g.damage(target,8,attacker.id,false,'graze',undefined,impact);
 assert.equal(target.hp,0);
 assert.deepEqual(g.tanks.map(t=>g.crewCheerAge(t.id)),[null,null,0,null]);
 assert.deepEqual(g.tanks.map(t=>g.crewShockAge(t.id)),[null,null,null,0]);
 g.damage(opposingAlly,opposingAlly.hp,attacker.id,false,'graze',undefined,impact);
 assert.equal(g.crewShockAge(opposingAlly.id),null);
});

test('fall defeat renews both reactions and credits the tank that removed the support',()=>{
 const g=match(),[attacker,target,ally,opposingAlly]=g.tanks;
 g.land.mask.fill(0);g.land.protectedMask.fill(0);
 for(const [t,x] of [[attacker,200],[target,650],[ally,1100],[opposingAlly,1500]] as const){
  Object.assign(t,{x,y:382,fallVelocity:0});
  for(let col=x-24;col<=x+24;col++)g.land.column(col,400,t===target?403:480,t!==target);
 }
 g.land.rebuild();g.crater(target.x,401,52,12,{owner:attacker.id,weapon:'cannon-normal'});
 assert.equal(g.crewCheerAge(ally.id),0);
 // At display time the match's last firing actor need not be the cause of this fall.
 (g as any).firedBy=opposingAlly.id;
 g.phase='resolving';g.resolveTime=3;
 for(let i=0;i<600&&target.hp>0;i++)g.update(.01);
 assert.equal(target.hp,0);assert.equal(g.crewCheerAge(ally.id),0);assert.equal(g.crewShockAge(opposingAlly.id),0);
});
