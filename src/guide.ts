import {icon} from './icons';

function chapters(allowDragon:boolean){
  return [
    {name:'快速上手',topics:[
      {title:'移动与角度',body:`键盘或触屏按反方向会先转身，按住 100ms 才移动；同方向立即走，仰角保持不变。拖动角度盘或轻点战场瞄准；拖动战场移动镜头。60°以内的坡和小台阶可通行；极陡上坡、大立面仍阻挡。每次自己的回合恢复移动力，出生点随机选择安全可离开的平台。`},
      {title:'仪表与蓄力',body:`轻点开火键以最小1%近射；轻点力度条的任意位置放置记号，长按拖动可微调。记号按角色保留到本局结束，再次轻点可替换。新局横条从空开始。按住开火键或 SPACE，先让开火键用30ms完成准备填充，再由大横条蓄力，松手可提前发射；达到100%会立即自动发射，之后松手不会再射一次。白线记住本局上次力度，下一局清空。另一只手仍可调整角度盘；暂停、取消手势和切换窗口会取消蓄力。`},
      {title:'点按和长按图标',body:`武器按钮用 1 / 2 区分普通与特殊，短点直接切换，同局选择跨回合保留。PC鼠标静止悬浮100ms可看说明；触屏长按查看，松手不会误用。特殊武器只在纯人类对局增加行动等待；老土大铅弹挖地强，小红豆伤害集中；追踪遵循自伤与友伤开关。`},
      {title:'风向、地形与坠落',body:`落叶和飘雪显示风向，风会推动炮弹和空投，每1–2个完整轮次变化一次，单次变化最多为全风程60%。炮弹打中地形时比直接命中挖得更大；薄桥与浮岛可挖穿。坠落伤害默认关闭，彻底掉穿地图底边才出局。浓雾与火线偶尔随机出现、互斥持续1–2个完整轮次；火线贯穿战场上下，让穿过的炮弹威力 +50%，生效期间暂停空投。`},
      {title:'开局四件道具',body:`双发、转移弹、威力加强、恢复弹各一件。空槽可以拾取道具，满槽不覆盖。双发与威力加强须分不同回合装填：先用双发，跳过后下次行动再装威力加强，仍可一起发射；双发间隔约0.75秒追加一轮，威力加强伤害+50%，恢复弹在老土普通弹的作用范围内最多恢复目标最大生命的 60%，轻点原地治疗，也可投向队友，转移弹随实际弹道落点传送；双发转移的第二弹从新位置继续发射。`,featured:true},
    ]},
    {name:'组队与操作',topics:[
      {title:'队旗、席位与组队',body:`四个固定槽位分别设置上场、队旗和操作者。至少两位炮手、两面队旗；关闭的槽位不参战。同旗是队友，可自由编成两队、三队或四队混战。人类席位轮流操作，AI 分别选择难度；只剩一个存活队伍时取胜。自伤与友伤默认关闭；开启友伤时爆炸也能伤到自己，炮弹始终忽略自身碰撞体。${allowDragon?'暴龙可直接选；随机仍有 1/10 概率抽中。':'暴龙默认只从随机上阵获得（1/10）；设置可允许直接选择，不改变随机概率。'}`},
      {title:'AI 难度与行动顺序',body:`默认 AI 为新兵，难度在开局面板选择，王牌也会失手。组队局先轮换队伍，队内成员每轮各行动一次；纯人类组队按累计等待选择队内下一位。单人对抗热座保留等待排序，允许低等待一方连续行动，仪表盘换色并以箭头指向下一位，无需确认接手。双发装填在一次攻击内追加一轮炮火。`},
      {title:'键盘、触屏和镜头',body:`键盘：←→ / A D 移动，↑↓ / W S 调角度，空格蓄力、松开发射；F3 / F4 切换武器，长按 F5 一秒跳过回合，F9–F12 使用四个快捷道具，Tab 折叠小地图，Ctrl+C 恢复镜头跟随，Esc 暂停。iPad 可拖动战场、点按或拖动小地图定位；轻点玩家头像聚焦，长按头像查看大图，点「跟随」恢复镜头。开局巡游无遮罩展示所有人、冻结战斗操作与时钟，轮到谁就居中跟随谁，靠近战场边缘时限制视野。默认不限时，仍可在设置选择限时。挖土后真正掉穿底边才出局，坠落伤害默认关闭，可在设置开启；开启时落差超过48米时扣血。弹着后镜头留出观察时间，受击或下落时停留更久，落地后再切换行动者。`},
      {title:'车身角和水平角',body:`车身角为相对瞄准值，水平角随地面倾斜变化，角度盘同步旋转。可以主动开下任何平台的边缘，进入连续下落；离地后不能继续横向开车。永久底板与安全节点仍能托住坦克，向上的极陡坡仍阻挡。`},
      {title:'保存和回看录像',body:`想留住这一局，在设置、战斗记录或结算后选择「保存本局录像」，主界面「对局录像」可播放、暂停、倍速、重播和删除。保存截至点击时的片段，结算后保存就是完整一局；同一局再次保存会更新原条目。最多6局，仅存这台设备，清除浏览器数据也会清除录像。`},
    ]},
    {name:'地图与回合规则',topics:[
      {title:'桥面、底板和安全节点',body:`独木桥已加厚，老土单发普通弹不能从桥面直接打穿，连续挖掘仍能击落。钢铁工厂底板不会被挖穿；神圣殿堂金色节点永久安全。水鬼水水弹是一团水，紫冻水让受伤敌人下次行动无法移动。`},
      {title:'生命值与特殊状态',body:`30% 最大生命为红血与喘气状态。海怪不会喘气，低于 50% 改为发怒，伤害 +50%。叉叉毒箭命中未红血目标后生效，造成伤害的擦中也计入；目标每完成一次自己的行动，扣最大生命 20%，最多扣到 30% 临界线，毒伤不会致死。雾气只隐藏敌方位置，血条和数值照常显示。`},
      {title:'飞雪天气',body:`飞雪天气会让火焰和毒气消散、伏雷可见，并让水鬼伤害增加25%。军火库可打开炮弹图鉴，查看与战场一致的弹体。`},
      {title:'雾气与火线',body:`雾气与火线不同时出现；结束后至少5个完整轮次内不会再出现。火线升起和消退时先展示动画，再把镜头交回行动炮手。穿越火线和威力加强共用一次 +50%，不能重复叠加；海怪发怒可再乘1.5。现代系自带淡短普通尾迹，其他系没有普通尾迹；所有强化弹只显示星星尾迹，打完消失。老土仍为标准球弹；小红豆稍大以便辨认。追踪只锁定允许受伤的存活目标。`},
      {title:'系别相克',body:`系别相克：古代克未来，未来克现代，现代克近代，近代克古代。优势满额，其余普通系打八折；暴龙出击对普通系满额，受到炮弹八折。坠落、毒伤与火烧／毒气持续伤害不打系别折扣。`},
      {title:'空投与决胜阶段',body:`首次空投最早第3个完整轮次出现，之后每8次行动检查一次，随机兼顾存活的人类炮手，落地后靠近拾取，降落动画暂停计时。可补充空道具格或稀有追踪弹；追踪弹使用独立弹药格，最多一枚。老土两炮弹均为无拖尾球体；闪灵卫星打击正中也挖宽浅坑，流星和暴龙齐射落点略分散。第40次行动后进入决胜阶段，每次行动损失最大生命8%。`},
    ]},
  ];
}

export function guideMarkup(allowDragon=false){
  return `
    <h2>作战指南</h2>
    <p class="dialog-intro">摧毁敌人，或让它失去支撑掉出地图。每种坦克的生命、角度、移动力和武器都不同。</p>
    <section class="guide-book" aria-label="炮手口袋手册">
      <div class="guide-find">
        <label>${icon('search')}<input type="search" id="guide-search" autocapitalize="off" autocomplete="off" placeholder="搜索规则，如「录像」「空投」" aria-label="搜索规则"></label>
        <small role="status"></small>
      </div>
      ${chapters(allowDragon).map(section=>`<section class="guide-chapter">
        <h3>${section.name}</h3>
        ${section.topics.map((topic,index)=>{
          const featured='featured' in topic&&topic.featured;
          const entry=`<details>
            <summary>${featured?'':`<span class="guide-number">0${index+1}</span>`}<strong>${topic.title}</strong>${icon('chevron')}</summary>
            <p>${topic.body}</p>
          </details>`;
          return featured?`<div class="guide-callout">${icon('triple')}${entry}</div>`:entry;
        }).join('')}
      </section>`).join('')}
      <p class="guide-missing" hidden>没找到对应的规则。换个关键词，或清空搜索查看目录。</p>
    </section>
    <button class="button button-dark dialog-primary" data-action="close">明白了，去练练 ${icon('arrow')}</button>`;
}

export function mountGuide(content:HTMLElement,allowDragon=false) {
  content.innerHTML=guideMarkup(allowDragon);
  const book=content.querySelector<HTMLElement>('.guide-book')!;
  const input=book.querySelector('input')!;
  const missing=book.querySelector<HTMLElement>('.guide-missing')!;
  const status=book.querySelector('small')!;
  const sections=Array.from(book.querySelectorAll<HTMLElement>('.guide-chapter'),section=>({
    section,
    entries:Array.from(section.querySelectorAll('details'),node=>({
      node,row:node.closest<HTMLElement>('.guide-callout')??node,
      body:node.querySelector('p')!,text:node.querySelector('p')!.textContent??'',
      all:(node.textContent??'').toLowerCase(),expanded:node.open,
    })),
  }));
  let searching=false,scrollBeforeSearch=0;
  const dialog=content.closest('dialog');
  function filter(){
    const term=input.value.trim().toLowerCase();
    if(!searching)scrollBeforeSearch=dialog?.scrollTop??0;
    let count=0;
    for(const {section,entries} of sections){
      let any=false;
      for(const entry of entries){
        const {node,row,body,text,all}=entry;
        if(!searching)entry.expanded=node.open;
        row.hidden=!!term&&!all.includes(term);
        node.open=term?!row.hidden:entry.expanded;
        body.textContent='';
        let position=0;
        if(term){
          const lower=text.toLowerCase();
          for(let i=lower.indexOf(term);i>=0;i=lower.indexOf(term,position)){
            const match=document.createElement('mark');
            match.textContent=text.slice(i,i+term.length);
            body.append(text.slice(position,i),match);
            position=i+term.length;
          }
        }
        body.append(text.slice(position));
        if(!row.hidden){count++;any=true;}
      }
      section.hidden=!any;
    }
    missing.hidden=count>0;
    status.textContent=term?`${count} 条`:'';
    searching=!!term;
    if(dialog)dialog.scrollTop=searching?0:scrollBeforeSearch;
  }
  input.addEventListener('input',filter);
  input.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&input.value&&!event.isComposing){
      event.preventDefault();event.stopPropagation();input.value='';filter();
    }
  });
}
