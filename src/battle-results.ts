import {titleMarkup} from './achievement-titles';
import type {Game} from './engine';
import {CREW,crewAvatar,crewDisplayName,nameMarkup,flagIcon,type CrewId} from './crew';
import {DIFFICULTIES} from './catalog';
import {vehicleById} from './vehicles';
import {ACHIEVEMENTS,RANKS,emptyCombat,type Settlement} from './progression';
import {medalSvg} from './medal-art';import {icon} from './icons';
const causes:Record<string,string>={direct:'直接击杀',graze:'爆炸波及',mine:'地雷',fall:'坠落',out:'掉出地图',poison:'毒伤',fire:'火烧',gas:'毒气',sudden:'决胜扣血',unknown:'战斗伤害'};
const duration=(seconds:number)=>`${Math.floor(seconds/60)}:${String(Math.floor(seconds)%60).padStart(2,'0')}`;
export function resultPlayers(g:Game,settlements:Settlement[]){return g.tanks.map(t=>{
 const result=settlements.find(r=>r.crew===t.crew&&t.controller==='human'),metrics=t.battleStats??g.progress?.competitors.find(c=>c.id===t.id)?.metrics??{...emptyCombat(),shots:t.shots,damage:t.damage};
 return {tank:t,result,metrics,tier:result?.newTier??g.medal(t),outcome:g.winner===null?'平局':t.team===g.winner?'胜方':'败方',condition:t.hp>0?`生命 ${t.hp}/${t.maxHP}`:causes[t.defeatCause??(t.outOfBounds?'out':'unknown')]??'战斗出局'};
});}
function resultAchievements(rows:ReturnType<typeof resultPlayers>){
 const newAchievements=rows.flatMap(({tank,result})=>(result?.unlocked??[]).flatMap(id=>{const a=ACHIEVEMENTS.find(a=>a.id===id);return a?[{tank,achievement:a}]:[];}));
 return `${newAchievements.length?`<section class="result-new-achievements" aria-label="本局新成就"><h3>${icon('star')}新成就 <small>${newAchievements.length}</small></h3><div class="new-achievement-groups">${rows.filter(r=>r.result?.unlocked.length).map(({tank:t,result:r})=>`<div class="new-achievement-person"><strong>${CREW[t.crew].name}</strong><span>${r!.unlocked.map(id=>{const a=ACHIEVEMENTS.find(a=>a.id===id);return a?`<span class="new-achievement-entry" data-new-achievement="${id}" data-achievement-crew="${t.crew}">${icon(a.icon)}${titleMarkup(id,'new-achievement-title')}</span>`:'';}).join('')}</span></div>`).join('')}</div></section>`:''}`;
}

const count=(n:number)=>Math.round(n).toLocaleString('zh-CN');
function bossResultMarkup(g:Game,rows:ReturnType<typeof resultPlayers>,base:string,equipped?:Partial<Record<CrewId,string|null>>){
 const boss=rows.find(r=>r.tank.boss),captain=rows.find(r=>r.tank.crew==='mimi'&&!r.tank.boss);
 if(!boss||!captain)return null;
 const outcome=g.winner===null?'draw':g.winner===boss.tank.team?'boss':'hunters';
 const heading=outcome==='draw'?'猎队与 Boss 同归于尽':outcome==='boss'?'Boss 胜利':'咪猪头率队取得胜利';
 const number=(label:string,value:number)=>`<div><dt>${label}</dt><dd>${count(value)}</dd></div>`;
 const cards=[captain,boss].map(({tank:t,result:r,metrics:m,tier,condition})=>{
  const hp=Math.max(0,t.hp),remaining=hp/t.maxHP*100,vehicle=t.vehicleId?vehicleById(t.vehicleId).name:'炮术演习';
  const achievement=t.controller==='human'?(equipped&&t.crew in equipped?equipped[t.crew]:g.config.competition?.titles?.[t.crew]):null;
  return `<article class="hunt-dossier ${t.boss?'hunt-dossier-boss':'hunt-dossier-captain'}" data-result-player="${t.id}" data-hunt-role="${t.boss?'boss':'captain'}">
   <header><span class="result-avatar">${crewAvatar(t.crew,base)}${medalSvg(t.boss?'boss':tier)}</span><div class="hunt-dossier-name"><h3>${crewDisplayName(t)}</h3>${titleMarkup(achievement)}<span>${vehicle}</span></div><span class="hunt-role">${t.boss?'BOSS':'猎队队长'}</span></header>
   <dl class="hunt-numbers">${number('对敌伤害',m.damage)}${number('击倒',m.kills)}${t.boss?number('开火',m.shots):number('己方治疗',m.healed)}</dl>
   <div class="hunt-vitals"><span>${hp>0?'剩余生命':t.defeatCause==='direct'?'被炮弹击倒':condition}</span><b>${count(hp)} / ${count(t.maxHP)}</b></div><div class="hunt-health" aria-hidden="true"><span style="width:${remaining}%"></span></div>
   ${r?`<div class="hunt-score" data-settled-crew="${r.crew}"><span>段位积分</span><b>${r.delta>0?'+':''}${r.delta} 分</b><span>${RANKS[r.newTier].name} · ${count(r.after)}</span></div>`:''}
  </article>`;
 }).join('');
 const allies=rows.filter(r=>r!==captain&&r!==boss).map(({tank:t,metrics:m,result:r})=>`<tr data-result-player="${t.id}"><th scope="row"><span>${crewAvatar(t.crew,base)}${crewDisplayName(t)}</span>${r?`<small class="hunt-ally-score" data-settled-crew="${t.crew}">${RANKS[r.newTier].name} · ${r.delta>0?'+':''}${r.delta} 分</small>`:''}</th><td>${count(m.damage)}</td><td>${count(m.kills)}</td><td>${count(m.healed)}</td></tr>`).join('');
 return `<div class="overlay-card result result-battle hunt-result" aria-labelledby="hunt-result-heading" data-hunt-outcome="${outcome}">
  <header class="result-head hunt-result-head"><span class="result-seal">${icon(outcome==='hunters'?'trophy':outcome==='boss'?'boss-hunt':'flag')}</span><div><h2 id="hunt-result-heading">${heading}</h2><p>钢铁工厂<span>·</span>${g.round} 轮<span>·</span>${duration(Math.max(0,g.elapsed-g.resultAge))}</p></div></header>
  <div class="result-body" tabindex="0" role="region" aria-label="围猎战报详情"><section class="hunt-duel" aria-label="队长与 BOSS 战绩">${cards}</section>
   <section class="hunt-allies"><h3>队友战绩</h3><table aria-label="队友战绩"><thead><tr><th scope="col">炮手</th><th scope="col">对敌伤害</th><th scope="col">击倒</th><th scope="col">己方治疗</th></tr></thead><tbody>${allies}</tbody></table></section>${resultAchievements(rows)}</div>
  <div class="replay-save-status" role="status"></div><footer class="result-footer"><button class="button button-dark" data-action="rematch">${icon('refresh')}再来一局</button><button class="button button-outline" data-action="return-home">${icon('home')}返回主界面</button><button class="button button-outline" data-action="save-replay">${icon('play')}保存录像</button></footer>
 </div>`;
}

export function battleResultMarkup(g:Game,settlements:Settlement[],base:string,equipped?:Partial<Record<CrewId,string|null>>,lan?:'host'|'guest'){
 const rows=resultPlayers(g,settlements);
 if(!lan&&g.config.ruleset==='boss-hunt'){
  const report=bossResultMarkup(g,rows,base,equipped);
  if(report)return report;
 }
 const draw=g.winner===null,winners=g.tanks.filter(t=>t.team===g.winner),title=draw?'握手言和':winners.map(t=>nameMarkup(crewDisplayName(t),t.team)).join('与')+'获胜';
 const primary=lan==='guest'
  ?`<button class="button button-dark" data-action="return-home">${icon('home')}返回主界面</button>`
  :`<button class="button button-dark" data-action="${lan?'lan-return':'rematch'}">${lan?'返回房间':'再来一局'} ${icon(lan?'arrow':'refresh')}</button><button class="button button-outline" data-action="return-home">${icon('home')}返回主界面</button>`;
 const secondary=lan?'':`<div class="result-secondary"><button class="text-button" data-dialog="setup">调整槽位与战场</button><button class="text-button" data-dialog="stats">查看勋章与成就</button></div>`;
 return `<div class="overlay-card result result-battle" data-outcome="${draw?'draw':'victory'}" aria-label="本局战报"><header class="result-head"><span class="result-seal">${icon(draw?'flag':'trophy')}</span><div><span class="result-kicker">对局结算 · ${draw?'四旗言和':'胜旗升起'}</span><h2>${title}</h2></div>${!draw?flagIcon(g.winner!):''}</header><div class="result-body" tabindex="0" role="region" aria-label="战报详情"><div class="result-overview"><span><b>${g.round}</b>交战轮数</span><span><b>${duration(Math.max(0,g.elapsed-g.resultAge))}</b>战斗时长</span><span><b>${g.tanks.reduce((n,t)=>n+t.shots,0)}</b>发射次数</span></div>${resultAchievements(rows)}<section class="result-roster" aria-label="各炮手战绩">${rows.map(({tank:t,result:r,metrics:m,tier,outcome,condition})=>`<article class="result-player ${t.team===g.winner?'winner':''}" data-result-player="${t.id}"><div class="result-player-top"><span class="result-avatar">${crewAvatar(t.crew,base)}${medalSvg(tier)}</span><div class="result-identity"><strong>${nameMarkup(crewDisplayName(t),t.team)}<small>${outcome}</small></strong>${t.controller==='human'?titleMarkup(equipped&&t.crew in equipped?equipped[t.crew]:g.config.competition?.titles?.[t.crew]):''}<span>${t.vehicleId?vehicleById(t.vehicleId).name:'炮术演习'} · ${t.controller==='human'?'人类':DIFFICULTIES.find(d=>d.id===t.difficulty)?.name+' AI'}</span></div><div class="result-rating" ${r?`data-settled-crew="${r.crew}"`:''}>${r?`<b class="${r.outcome==='loss'?'loss':r.delta>0?'gain':'neutral'}">${r.delta>0?'+':''}${r.delta}<small>分</small></b><span>${r.before} → ${r.after}${r.oldTier!==r.newTier?` · ${r.newTier>r.oldTier?'晋级':'降级'}${RANKS[r.newTier].name}`:` · ${RANKS[tier].name}`}</span>`:`<span>${RANKS[tier].name}</span><small>${t.controller==='ai'?'难度勋章 · 不计积分':lan?'局域网 · 不计段位':'人类积分未结算'}</small>`}</div></div><div class="result-player-metrics"><span><b>${Math.round(m.damage).toLocaleString('zh-CN')}</b>敌方伤害</span><span><b>${m.shots}</b>开火</span><span><b>${m.kills}</b>击倒</span><span><b>${Math.round(m.healed).toLocaleString('zh-CN')}</b>己方治疗</span></div><details class="result-tactics"><summary>${condition} <span>战术明细 ${icon('chevron')}</span></summary><p>护盾 ${t.shield} · 使用道具 ${m.items} 件 · 拾取补给 ${m.pickups} 件${t.poisoned?' · 中毒':''}${t.frozen||t.immobile?' · 冰冻':''}</p></details></article>`).join('')}</section></div><div class="replay-save-status" role="status"></div><footer class="result-footer">${primary}<button class="button button-outline" data-action="save-replay">${icon('play')}保存录像</button>${secondary}</footer></div>`;
}
