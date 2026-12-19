import {DisplayQuality, levels, type Level} from './scene/quality';
import {icon} from './icons';

export const display = new DisplayQuality('piggy-display-v1', 'piggy-valley-mode-v1');

const descriptions: Record<Level, string> = {
  high: '完整光影、飘花和对局特效',
  medium: '减少光影和粒子，优先保持操作流畅',
  low: '大厅闲时静止，简化对局特效，更省电',
  still: '关闭装饰动画，保留对局动作和操作反馈'
};
export function mountDisplay(panel: HTMLElement, driver: string, lobby: boolean) {
  const target = panel.querySelector<HTMLElement>('[data-display-settings]')!;
  target.innerHTML = `<div class="display-heading">
    <h3 id="display-title">显示效果</h3><small>${lobby ? '大厅' : '对局'} <span${lobby ? ' id="valley-driver"' : ''}>${driver}</span></small>
    <button type="button" data-detect aria-label="自动检测并设置" title="试绘后自动选择并应用适合的档位">${icon('speedometer')}<span>自动检测并设置</span></button></div>
    <div class="motion-choices" role="group" aria-labelledby="display-title">${(Object.keys(levels) as Level[]).map(id =>
      `<button type="button" data-motion-choice="${id}" aria-description="${descriptions[id]}">${levels[id]}</button>`
    ).join('')}</div>
    <div class="display-caption"><span id="display-hint"></span><span role="status" data-display-status></span></div>`;
  const buttons = target.querySelectorAll<HTMLButtonElement>('[data-motion-choice]');
  const detect = target.querySelector<HTMLButtonElement>('[data-detect]')!;
  const text = detect.querySelector('span')!;
  const hint = target.querySelector<HTMLElement>('#display-hint')!;
  const status = target.querySelector<HTMLElement>('[data-display-status]')!;
  function refresh() {
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.motionChoice === display.level));
    detect.setAttribute('aria-busy', String(display.testing));
    detect.setAttribute('aria-disabled', String(display.testing));
    text.textContent = display.testing ? '检测中 ' + display.progress + '%' : '自动检测并设置';
    hint.textContent = descriptions[display.effective];
    status.textContent = display.testing ? '检测后自动应用' : display.status;
  }
  detect.onclick = () => display.detect();
  for (const button of buttons) button.onclick = () => display.choose(button.dataset.motionChoice as Level);
  refresh();
  const unsubscribe = display.subscribe(refresh);
  return () => {
    unsubscribe();
    display.cancel();
  };
}
