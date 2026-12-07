import { SPIRITS, isSpirit } from '../adventure/content.ts';
import { CROPS } from './content.ts';
import type { Crop } from './content.ts';
import { busyWorkers } from './state.ts';
import { button, newid, node, seconds, selector } from './dom.ts';
import type { Panel } from './dom.ts';

export function farmView({ host, service, snapshot, run }: Panel, preference: { crop: Crop }) {
  const { save, village, time } = snapshot;
  node(host, 'p', 'Gieo một trong năm loại cây rồi tưới nước. Vị Linh hỗ trợ giúp cây chín nhanh và tăng sản lượng.');
  const tools = node(host, 'div', '', 'village-tools');
  const kind = selector(tools, 'Hạt giống', Object.entries(CROPS).map(([id, value]) =>
    [id, `${value.name} · ${value.cost} vàng`]));
  kind.value = preference.crop;
  kind.onchange = () => { preference.crop = kind.value as Crop; };
  const occupied = busyWorkers(village);
  const available = save.collection.filter(isSpirit).filter(id => !occupied.has(id));
  const worker = selector(tools, 'Vị Linh hỗ trợ', [['', 'Tự trồng'], ...available.map<[string, string]>(id => [id, SPIRITS[id].name])]);
  const plots = node(host, 'div', '', 'garden-grid');
  village.plots.forEach((plot, slot) => {
    const card = node(plots, 'article', '', 'garden-card');
    card.dataset.plot = String(slot);
    card.dataset.planted = String(Boolean(plot));
    node(card, 'h3', `Luống ${slot + 1}`);
    if (!plot) {
      node(card, 'p', 'Đất trống');
      button(card, `Gieo luống ${slot + 1}`, () => {
        void run(() => service.plant(slot, kind.value as Crop, newid(), worker.value || null), 'plant');
      }, false, true);
      return;
    }
    const crop = CROPS[plot.crop];
    node(card, 'p', `${crop.icon} ${crop.name}`, 'garden-crop');
    if (plot.worker && isSpirit(plot.worker)) node(card, 'small', SPIRITS[plot.worker].name);
    if (plot.readyAt === null) {
      button(card, `Tưới luống ${slot + 1}`, () => void run(() => service.water(slot, plot.id), 'water'));
      return;
    }
    const timer = node(card, 'small', plot.readyAt > time ? `Chín sau ${seconds(plot.readyAt - time)}` : 'Có thể thu hoạch');
    timer.dataset.harvestAt = String(plot.readyAt);
    const control = button(card, `Thu hoạch luống ${slot + 1}`, () => void run(() => service.harvest(slot, plot.id), 'harvest'), plot.readyAt > time);
    control.dataset.unlockAt = String(plot.readyAt);
  });
}
