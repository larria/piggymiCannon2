import {BOSS_HUNT_DECIDER_ACTIONS,nextHuntBoss,type BossHuntSetup} from './boss-hunt';
import {DIFFICULTIES} from './catalog';
import {CREW,CREW_ORDER,crewAvatar} from './crew';
import {icon} from './icons';
import {medalSvg} from './medal-art';
import {aiRank,rankIndex,type Competition} from './progression';
import {installWebSelects} from './web-select';

export function mountBossHuntSetup(root:HTMLElement,setup:BossHuntSetup,competition:Competition,base:string,onStart:(setup:BossHuntSetup)=>void){
 root.innerHTML=`<header class="setup-header hunt-setup-header"><h2 id="hunt-setup-heading" tabindex="-1">围猎 BOSS</h2></header>
 <form id="hunt-setup-form" aria-labelledby="hunt-setup-heading">
  <div class="hunt-setup-layout">
   <section aria-label="对阵阵容">
    <div class="hunt-setup-labels" aria-hidden="true"><span>对阵阵容</span><span>操作者</span><span>AI 难度</span></div>
    <div class="hunt-setup-roster"></div>
   </section>
   <section class="hunt-setup-field" aria-label="战场规则">
    <canvas data-map-preview="factory" aria-hidden="true"></canvas>
    <div class="hunt-setup-field-name"><strong>钢铁工厂</strong><span>三对一 · 随机战车</span></div>
    <div class="hunt-setup-timer"><label for="hunt-timer">回合限时</label><select id="hunt-timer" name="timer">${[[0,'不限时'],[30,'30 秒'],[45,'45 秒'],[60,'60 秒']].map(([value,label])=>`<option value="${value}" ${value===setup.timer?'selected':''}>${label}</option>`).join('')}</select></div>
    <p>${BOSS_HUNT_DECIDER_ACTIONS} 次行动后进入决胜时刻，仅猎队在各自回合开始时扣血。</p>
    <p>BOSS 自带双发和威力加强各两件，不能拾取补给。只有人类猎手会收到空投。</p>
   </section>
  </div>
  <footer class="hunt-setup-footer"><button class="button button-outline" type="button" id="reroll-hunt-boss">${icon('refresh')} 换一位 BOSS</button><button class="button button-dark" id="deploy-hunt" type="submit">开始围猎 ${icon('arrow')}</button></footer>
 </form>`;
 const form=root.querySelector<HTMLFormElement>('#hunt-setup-form')!,roster=root.querySelector<HTMLElement>('.hunt-setup-roster')!;
 const refreshMedal=(row:HTMLElement,crew:typeof CREW_ORDER[number])=>{
  const seat=setup.seats[crew],tier=crew===setup.boss?'boss':seat.controller==='ai'?aiRank(seat.difficulty):rankIndex(competition.points[crew]??0);
  row.querySelector('.hunt-seat-medal')!.innerHTML=medalSvg(tier);
 };
 const render=()=>{
  roster.innerHTML=[...CREW_ORDER.filter(crew=>crew!==setup.boss),setup.boss].map(crew=>{
   const {controller,difficulty}=setup.seats[crew],name=CREW[crew].name,isBoss=crew===setup.boss;
   return `<div class="hunt-seat${isBoss?' hunt-seat-boss':''}" data-hunt-crew="${crew}">
    <span class="hunt-seat-identity"><span class="hunt-seat-avatar">${crewAvatar(crew,base)}<span class="hunt-seat-medal"></span></span><span><strong>${name}</strong><small>${isBoss?'BOSS':crew==='mimi'?'猎队队长':'猎队队友'}</small></span></span>
    <select name="controller" id="hunt-control-${crew}" aria-label="${name}的操作者"><option value="human" ${controller==='human'?'selected':''}>人类</option><option value="ai" ${controller==='ai'?'selected':''}>AI</option></select>
    ${isBoss?`<span class="hunt-seat-fixed" aria-label="${controller==='ai'?'BOSS 的 AI 难度固定为王牌':'人类操控，不适用 AI 难度'}">${controller==='ai'?'王牌':'—'}</span>`:`<select name="difficulty" id="hunt-difficulty-${crew}" aria-label="${name}的 AI 难度" ${controller==='human'?'disabled':''}>${DIFFICULTIES.map(d=>`<option value="${d.id}" ${difficulty===d.id?'selected':''}${controller==='human'?' data-short-label="—"':''}>${d.name}</option>`).join('')}</select>`}
   </div>`;
  }).join('');
  for(const row of roster.querySelectorAll<HTMLElement>('.hunt-seat'))refreshMedal(row,row.dataset.huntCrew as typeof CREW_ORDER[number]);
 };
 render();
 const selects=installWebSelects(root);selects.refresh();
 roster.addEventListener('change',event=>{
  const select=event.target as HTMLSelectElement,row=select.closest<HTMLElement>('.hunt-seat')!,crew=row.dataset.huntCrew as typeof CREW_ORDER[number],seat=setup.seats[crew];
  if(select.name==='controller'){
   seat.controller=select.value==='human'?'human':'ai';
   const difficulty=row.querySelector<HTMLSelectElement>('[name="difficulty"]');
   if(difficulty){
    difficulty.disabled=seat.controller==='human';
    for(const option of difficulty.options)if(difficulty.disabled)option.dataset.shortLabel='—';else delete option.dataset.shortLabel;
   }
   const fixed=row.querySelector('.hunt-seat-fixed');
   if(fixed){fixed.textContent=seat.controller==='ai'?'王牌':'—';fixed.setAttribute('aria-label',seat.controller==='ai'?'BOSS 的 AI 难度固定为王牌':'人类操控，不适用 AI 难度');}
  }else if(select.name==='difficulty')seat.difficulty=DIFFICULTIES.find(level=>level.id===select.value)?.id??seat.difficulty;
  refreshMedal(row,crew);selects.refresh();
 });
 root.querySelector('#reroll-hunt-boss')!.addEventListener('click',()=>{setup.boss=nextHuntBoss(Math.random,setup.boss);render();selects.refresh();});
 form.addEventListener('submit',event=>{event.preventDefault();setup.timer=Number(new FormData(form).get('timer'));onStart(setup);});
}
