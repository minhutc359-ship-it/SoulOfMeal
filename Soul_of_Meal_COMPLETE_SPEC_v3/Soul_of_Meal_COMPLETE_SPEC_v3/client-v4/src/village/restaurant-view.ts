import lilia from './art/lilia.webp';
import { stamp } from './art.ts';
import { SPIRITS, isSpirit } from '../adventure/content.ts';
import { stage } from '../adventure/progress.ts';
import { GUESTS, RECIPES, mealId } from './content.ts';
import type { RecipeId } from './content.ts';
import { busyWorkers } from './state.ts';
import { canCook } from './service.ts';
import { button, checkbox, newid, node, seconds, seed, selector } from './dom.ts';
import type { Panel } from './dom.ts';

export function restaurantView({ host, service, snapshot, run }: Panel) {
  const { save, village, time } = snapshot;
  const clerk=node(host,'img','','hostess');clerk.src=lilia;clerk.alt='Lilia';
  host=node(host,'section','','shop-menu');
  node(host,'h3','Lilia · Quán Vạn Vị');
  if (stage(save) !== 'completed') {
    node(host, 'p', 'Hoàn thành Chương I với Lilia và Diệp Nhi để mở Quán Vạn Vị.', 'village-note');
    return;
  }
  const current = village.restaurant;
  node(host, 'p', 'Mỗi ca có ba bàn. Quán dùng món đã nấu trong túi và trả vàng theo chất lượng món cùng thời gian phục vụ.');
  if (current) {
    const tables = node(host, 'div', '', 'village-cards');
    const statusText = { waiting: 'Đang chờ gọi món', blocked: 'Thiếu món', served: 'Đã phục vụ',
      expired: 'Khách đã rời bàn', cancelled: 'Đã hủy' };
    current.orders.forEach((order, index) => {
      const table = node(tables, 'article', '', 'village-card');
      stamp(table,order.recipe);
      node(table, 'h3', `Bàn ${index + 1} · ${GUESTS[order.guest].name}`);
      node(table, 'p', RECIPES[order.recipe].name);
      const label = node(table, 'strong', statusText[order.status]);
      if (order.status === 'waiting') {
        label.textContent = `Gọi món sau ${seconds(order.readyAt - time)}`;
        label.dataset.orderAt = String(order.readyAt);
      }
      if (order.payout) node(table, 'p', `+${order.payout} vàng`);
    });
    if (current.open) {
      button(host, 'Đóng ca đang mở', () => void run(() => service.closeRestaurant(current.id)), false, true);
      return;
    }
  }

  node(host, 'h3', 'Thực đơn ca mới');
  const choices = node(host, 'div', '', 'village-tools');
  const chosen = new Map<RecipeId, HTMLInputElement>();
  for (const id of Object.keys(RECIPES) as RecipeId[]) {
    if (!canCook(save, id)) continue;
    const inBag = ([0, 1, 2] as const).reduce<number>((sum, level) => sum + (save.inventory.stacks[mealId(id, level)] ?? 0), 0);
    const check = checkbox(choices, `${RECIPES[id].name} · ${inBag} phần`);
    stamp(check.parentElement!,id);
    check.checked = current?.menu.includes(id) ?? false;
    chosen.set(id, check);
  }
  const working = busyWorkers(village);
  const available = save.collection.filter(isSpirit).filter(id => !working.has(id));
  const options: [string, string][] = [['', 'Không giao việc'], ...available.map<[string, string]>(id => [id, SPIRITS[id].name])];
  const staff = node(host, 'div', '', 'village-tools');
  const cook = selector(staff, 'Phụ bếp · gọi món sớm hơn', options);
  const waiter = selector(staff, 'Phục vụ · thêm thời gian nhận tip', options);
  button(host, 'Mở ca ba bàn', () => {
    const menu = [...chosen].filter(([, input]) => input.checked).map(([id]) => id);
    void run(() => service.openRestaurant(menu, { cook: cook.value || null, server: waiter.value || null }, newid(), seed()));
  });
}
