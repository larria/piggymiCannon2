import type {CrewId} from '../crew';

// Keep the original image and its recovery bindings intact. A card is local
// to one open dialog, including when a request finishes after it is closed.
export function installPortraitCard(button: HTMLElement, id: CrewId, name: string) {
  const original = button.querySelector('img')!;
  const hint = button.querySelector<HTMLElement>('.portrait-touch-hint')!;
  let model: HTMLImageElement | undefined;
  let revision = 0;

  function describe(showing: boolean, message = showing ? '点一下看原画' : '点一下看立体造型') {
    hint.textContent = message;
    button.setAttribute('aria-label', name + '，' + message);
    button.setAttribute('aria-pressed', String(showing));
  }
  describe(false);
  button.addEventListener('click', async () => {
    const current = ++revision;
    if (model?.isConnected) {
      model.replaceWith(original);
      describe(false);
      return;
    }
    if (button.hasAttribute('aria-busy')) {
      button.removeAttribute('aria-busy');
      describe(false);
      return;
    }
    if (!model) {
      const image = new Image();
      image.alt = name + '的立体造型';
      image.draggable = false;
      button.setAttribute('aria-busy', 'true');
      hint.textContent = '正在打开立体造型…';
      image.src = import.meta.env.BASE_URL + 'valley/' + id + '-card.webp';
      try {
        await image.decode();
      } catch {
        if (current === revision && button.isConnected) {
          button.removeAttribute('aria-busy');
          describe(false, '立体造型未载入，点此重试');
        }
        return;
      }
      if (current !== revision || !button.isConnected) return;
      button.removeAttribute('aria-busy');
      model = image;
    }
    original.replaceWith(model);
    describe(true);
  });
}
