import { effects } from './catalog.generated.js';
import { PixelFxBridge } from './bridge.js';
import { loadHeroPreview } from './hero-preview.js';
import './gallery.css';

export function openFxGallery(onClose = () => {}) {
  const controller = new AbortController();
  const { signal } = controller;
  const dialog = document.createElement('dialog');
  dialog.className = 'fx-gallery';
  dialog.setAttribute('aria-labelledby', 'fx-gallery-title');
  dialog.innerHTML = `
    <header><h2 id="fx-gallery-title">Thư viện hiệu ứng</h2>
      <form method="dialog"><button class="secondary" aria-label="Đóng thư viện" type="submit">Đóng</button></form>
    </header>
    <div class="fx-gallery-filters">
      <label>Tìm hiệu ứng<input type="search" placeholder="Tên hoặc mã"></label>
      <label>Nhóm<select id="fx-group"><option value="">Tất cả</option></select></label>
    </div>
    <label>Hiệu ứng<select id="fx-item"></select></label>
    <canvas width="480" height="320" aria-hidden="true"></canvas>
    <div class="fx-gallery-controls"><button id="fx-play" type="button">Xem animation</button>
      <button id="fx-stop" class="secondary" type="button" disabled>Dừng</button>
      <small role="status"></small>
    </div>`;
  document.body.append(dialog);
  const filter = dialog.querySelector('input');
  const group = dialog.querySelector('#fx-group');
  const select = dialog.querySelector('#fx-item');
  const play = dialog.querySelector('#fx-play');
  const stop = dialog.querySelector('#fx-stop');
  const status = dialog.querySelector('[role="status"]');
  const canvas = dialog.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  let bridge;
  let hero;
  let generation = 0;
  let frame = 0;

  for (const category of [...new Set(effects.map(effect => effect.category))].sort()) group.add(new Option(category, category));

  function clear() {
    generation++;
    cancelAnimationFrame(frame);
    bridge?.dispose();
    bridge = undefined;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    stop.disabled = true;
  }

  function list() {
    const previous = select.value;
    const text = filter.value.trim().toLowerCase();
    const matches = effects.filter(cue => (!group.value || cue.category === group.value) &&
      `${cue.name} ${cue.id}`.toLowerCase().includes(text));
    clear();
    select.replaceChildren(...matches.map(cue => new Option(`${cue.name} · ${cue.id}`, cue.id)));
    if (matches.some(cue => cue.id === previous)) select.value = previous;
    play.disabled = !matches.length;
    status.textContent = `${matches.length}/${effects.length} hiệu ứng`;
  }

  async function preview() {
    clear();
    const cue = effects.find(item => item.id === select.value);
    if (!cue) return;
    const request = generation;
    play.disabled = true;
    stop.disabled = false;
    status.textContent = 'Đang tải animation…';
    try {
      const [module, actor] = await Promise.all([cue.load(), cue.actor ? (hero ??= loadHeroPreview()) : undefined]);
      if (generation !== request || signal.aborted) return;
      const anchor = { x: Math.round((canvas.width - cue.size[0]) / 2 + cue.origin[0]),
        y: Math.round((canvas.height - cue.size[1]) / 2 + cue.origin[1]) };
      bridge = new PixelFxBridge({ width: canvas.width, height: canvas.height, quality: 'low' });
      if (!bridge.spawn('catalog', module, { anchor: () => anchor, actor: actor?.actor, flashReduction: true })) {
        throw new Error('Preview could not start');
      }
      ctx.imageSmoothingEnabled = false;
      status.textContent = cue.id;
      let last = performance.now();
      const render = now => {
        bridge.update((now - last) / 1000);
        last = now;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        bridge.draw(ctx, 'back');
        if (actor) {
          ctx.globalAlpha = bridge.actorOpacity('catalog');
          ctx.drawImage(actor.image, anchor.x - actor.foot.x, anchor.y - actor.foot.y);
          ctx.globalAlpha = 1;
        }
        bridge.draw(ctx, 'front');
        if (bridge.count) frame = requestAnimationFrame(render);
        else { bridge.dispose(); bridge = undefined; stop.disabled = true; }
      };
      frame = requestAnimationFrame(render);
    } catch {
      if (generation === request) status.textContent = 'Chưa tải được hiệu ứng. Có thể thử lại.';
    } finally {
      if (generation === request) play.disabled = false;
    }
  }

  filter.addEventListener('input', list, { signal });
  group.addEventListener('change', list, { signal });
  select.addEventListener('change', () => { clear(); play.disabled = false; status.textContent = select.value; }, { signal });
  play.addEventListener('click', () => void preview(), { signal });
  stop.addEventListener('click', () => { clear(); play.disabled = false; status.textContent = select.value; }, { signal });
  dialog.addEventListener('close', () => {
    controller.abort();
    clear();
    dialog.remove();
    onClose();
  }, { once: true });
  list();
  dialog.showModal();
}
