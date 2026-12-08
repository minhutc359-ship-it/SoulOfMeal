import kitchen from '../../../client/assets/original/scenes/village_kitchen.webp';
import garden from '../../../client/assets/original/scenes/orchard.webp';
import harbor from '../../../client/assets/original/scenes/harbor.webp';
import village from '../../../client/assets/original/scenes/village.webp';
import type { Save, SaveStore } from '../core/save.ts';
import { animateOverlay, fxOverlay } from '../fx/scene.js';
import { getSave } from '../adventure/progress.ts';
import { node, button, seconds } from './dom.ts';
import type { Run } from './dom.ts';
import { farmView } from './farm-view.ts';
import { bagView } from './bag-view.ts';
import { restaurantView } from './restaurant-view.ts';
import { cookingView, fishingView } from './play-view.ts';
import type { Crop } from './content.ts';
import { VillageService } from './service.ts';
import '../adventure/play.css';
import './village.css';

const tabs = {
  garden: { name: 'Vườn làng', cover: garden },
  kitchen: { name: 'Bếp làng', cover: kitchen },
  fishing: { name: 'Bến cá', cover: harbor },
  restaurant: { name: 'Quán Vạn Vị', cover: kitchen },
  bag: { name: 'Túi đồ', cover: village },
};
export type VillageTab = keyof typeof tabs;

export function mountVillage(root: HTMLElement, saves: SaveStore, onExit: (save: Save) => void,
  initialTab: VillageTab = 'garden') {
  const service = new VillageService(saves);
  const controller = new AbortController();
  let view: AbortController | undefined;
  let selected: VillageTab = initialTab;
  let working = false;
  const farmPreference = { crop: 'scallion' as Crop };
  const cookAssist = { value: false };
  const fishAssist = { value: false };
  const { rollback, capped } = service.snapshot();
  const section = node(root, 'section', '', 'adventure village-life');
  const hero = node(section, 'header', '', 'village-cover');
  const top = node(hero, 'div', '', 'village-cover-actions');
  node(top, 'span', 'Sinh hoạt · Làng Khởi Vị', 'edition');
  button(top, 'Quay lại', () => { if (!working) onExit(getSave(saves)); }, false, true);
  const cues = { plant: 'nature/healing-bloom', water: 'water/splash',
    harvest: 'pickups/collect-burst', service: 'ui/coin-collect' };
  const fxCanvas = fxOverlay(hero, 360, 120);
  const fx = animateOverlay(fxCanvas, Object.values(cues), {
    signal: controller.signal,
    reduced: getSave(saves).settings.reducedMotion === true || matchMedia('(prefers-reduced-motion: reduce)').matches,
  });
  const heading = node(hero, 'h2');
  heading.tabIndex = -1;
  const gold = node(hero, 'p');
  const nav = node(section, 'nav', '', 'village-nav');
  nav.setAttribute('aria-label', 'Sinh hoạt làng');
  const notice = node(section, 'p', '', 'village-note');
  notice.setAttribute('role', 'status');
  const host = node(section, 'fieldset', '', 'village-content');
  host.setAttribute('aria-label', 'Hoạt động đang chọn');
  const buttons = new Map<VillageTab, HTMLButtonElement>();

  if (rollback || capped) notice.textContent = rollback ? 'Đồng hồ thiết bị đã lùi. Tiến độ theo giờ vẫn được giữ.'
    : 'Đã tính tối đa 8 giờ khi bạn vắng mặt.';

  for (const [key, item] of Object.entries(tabs)) {
    const tab = key as VillageTab;
    buttons.set(tab, button(nav, item.name, () => {
      if (working || selected === tab) return;
      selected = tab;
      render();
      heading.focus();
    }, false, true));
  }

  const run: Run = async (task, effect) => {
    if (working || controller.signal.aborted) return false;
    working = true;
    const active = document.activeElement;
    host.disabled = true;
    const plot = active instanceof HTMLElement ? active.closest<HTMLElement>('.garden-card')?.dataset.plot : undefined;
    try {
      const result = await task();
      if (controller.signal.aborted) return false;
      notice.textContent = result.message;
      host.disabled = false;
      if (result.ok) {
        if (effect) fx?.play(cues[effect], { x: 260, y: 90 }, { durationScale: .55 });
        const restoreFocus = host.contains(active);
        render();
        if (restoreFocus) {
          const next = plot ? host.querySelector(`[data-plot="${plot}"]`) : host;
          const control = [...(next?.querySelectorAll<HTMLButtonElement>('button:enabled') ?? [])]
            .find(candidate => !candidate.closest('[hidden]'));
          (control ?? heading).focus();
        }
      }
      return result.ok;
    } catch {
      if (!controller.signal.aborted) notice.textContent = 'Chưa lưu được thay đổi. Hãy thử lại.';
      return false;
    } finally { host.disabled = false; working = false; }
  };

  function render() {
    view?.abort();
    view = new AbortController();
    host.replaceChildren();
    const snapshot = service.snapshot();
    heading.textContent = tabs[selected].name;
    hero.style.backgroundImage = `linear-gradient(90deg, #211a13ea, #211a1342), url("${tabs[selected].cover}")`;
    gold.textContent = `${snapshot.save.profile.gold} vàng`;
    for (const [id, control] of buttons) {
      if (id === selected) control.setAttribute('aria-current', 'page');
      else control.removeAttribute('aria-current');
    }
    const panel = { host, service, snapshot, run, signal: view.signal };
    if (selected === 'garden') farmView(panel, farmPreference);
    if (selected === 'kitchen') cookingView(panel, cookAssist);
    if (selected === 'fishing') fishingView(panel, fishAssist);
    if (selected === 'restaurant') restaurantView(panel);
    if (selected === 'bag') bagView(panel);
  }

  function updateTimers() {
    if (working || document.hidden) return;
    try {
      const { save, village: state, time } = service.snapshot();
      for (const timer of host.querySelectorAll<HTMLElement>('[data-harvest-at]')) {
        const left = Number(timer.dataset.harvestAt) - time;
        timer.textContent = left > 0 ? `Chín sau ${seconds(left)}` : 'Có thể thu hoạch';
      }
      for (const control of host.querySelectorAll<HTMLButtonElement>('[data-unlock-at]')) {
        control.disabled = Number(control.dataset.unlockAt) > time;
      }
      for (const timer of host.querySelectorAll<HTMLElement>('[data-order-at]')) {
        timer.textContent = `Gọi món sau ${seconds(Number(timer.dataset.orderAt) - time)}`;
      }
      const orderDue = state.restaurant?.open && state.restaurant.orders.some(order =>
        (order.status === 'waiting' && order.readyAt <= time) || (order.status === 'blocked' && order.deadline <= time));
      if (orderDue) {
        working = true;
        void service.sync().then(() => {
          if (controller.signal.aborted) return;
          if (selected === 'restaurant' && getSave(saves).profile.gold > save.profile.gold) {
            fx?.play(cues.service, { x: 260, y: 90 }, { durationScale: .65 });
          }
          if (selected === 'restaurant' || selected === 'bag') render();
          else gold.textContent = `${getSave(saves).profile.gold} vàng`;
        }).catch(() => { notice.textContent = 'Chưa cập nhật được các đơn đang chờ.'; })
          .finally(() => { working = false; });
      } else gold.textContent = `${save.profile.gold} vàng`;
    } catch {
      notice.textContent = 'Chưa đọc được tiến độ sinh hoạt làng.';
    }
  }

  render();
  heading.focus();
  working = true;
  void service.sync().then(() => { if (!controller.signal.aborted) render(); })
    .catch(() => { if (!controller.signal.aborted) notice.textContent = 'Chưa đồng bộ được tiến độ sinh hoạt làng.'; })
    .finally(() => { working = false; });
  const heartbeat = window.setInterval(updateTimers, 1000);
  return () => {
    controller.abort();
    view?.abort();
    window.clearInterval(heartbeat);
    section.remove();
  };
}
