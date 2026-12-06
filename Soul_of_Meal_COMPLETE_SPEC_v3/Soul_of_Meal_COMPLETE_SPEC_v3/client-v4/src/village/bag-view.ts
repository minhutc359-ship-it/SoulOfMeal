import { SPIRITS, isSpirit } from '../adventure/content.ts';
import { LEVEL_CAP, STACK_LIMIT, xpForLevel } from '../core/inventory.ts';
import { EQUIPMENT, MAX_RANK, QUALITY, RECIPES, itemIcon, itemName, mealId, rankCost } from './content.ts';
import type { GearId, RecipeId } from './content.ts';
import { button, node, selector } from './dom.ts';
import type { Panel } from './dom.ts';

export function bagView({ host, service, snapshot, run }: Panel) {
  const { save, village } = snapshot;
  const { level, experience, gold, essence } = save.profile;
  const progression = node(host, 'div', '', 'village-summary');
  node(progression, 'strong', `Cấp ${level} · ${experience} XP`);
  node(progression, 'span', level >= LEVEL_CAP ? 'Đã đạt giới hạn cấp V4'
    : `Còn ${Math.max(0, xpForLevel(level + 1) - experience)} XP tới cấp ${level + 1}`);
  node(progression, 'span', `${gold} vàng · ${essence} tinh hoa`);
  const inventory = node(host, 'div', '', 'village-cards');
  for (const [id, count] of Object.entries(save.inventory.stacks)) {
    const item = node(inventory, 'article', '', 'village-card item-card');
    node(item, 'strong', `${itemIcon(id)} ${itemName(id)}`);
    node(item, 'span', `×${count}`);
  }
  if (!inventory.children.length) node(inventory, 'p', 'Túi đang trống. Hãy thu hoạch hoặc đi câu.');
  const overflow = Object.entries(save.inventory.inbox ?? {});
  if (overflow.length) {
    node(host, 'h3', 'Hòm dự trữ');
    node(host, 'p', overflow.map(([id, count]) => `${itemName(id)} ×${count}`).join(' · '));
    button(host, 'Nhận vật phẩm còn chỗ', () => void run(() => service.recoverOverflow()));
    node(host, 'small', `Mỗi chồng mới chứa tối đa ${STACK_LIMIT} vật phẩm.`);
  }

  node(host, 'h3', 'Món dùng trước trận');
  if (village.buff) {
    node(host, 'p', `Đã chuẩn bị ${RECIPES[village.buff.recipe].name} · ${QUALITY[village.buff.quality]} cho Vị Linh dẫn đầu trận Phiêu lưu tiếp theo.`);
  } else {
    const prepared = node(host, 'div', '', 'village-tools');
    for (const recipe of Object.keys(RECIPES) as RecipeId[]) {
      for (const quality of [0, 1, 2] as const) {
        if (!save.inventory.stacks[mealId(recipe, quality)]) continue;
        button(prepared, `Dùng ${itemName(mealId(recipe, quality))}`, () => void run(() => service.prepareMeal(recipe, quality)), false, true);
      }
    }
    if (!prepared.children.length) node(prepared, 'p', 'Chưa có món đã nấu trong túi.');
  }

  const owned = save.collection.filter(isSpirit);
  node(host, 'h3', 'Chế tạo và trang bị');
  const equipment = node(host, 'div', '', 'village-cards');
  const slots = { weapon: 'Vũ khí', accessory: 'Phụ kiện', charm: 'Bùa' };
  const effects = { attack: 'tấn công', defense: 'phòng thủ', hp: 'HP' };
  for (const [id, spec] of Object.entries(EQUIPMENT)) {
    const card = node(equipment, 'article', '', 'village-card');
    node(card, 'h4', spec.name);
    node(card, 'p', `${slots[spec.slot]} · +${spec.power} ${effects[spec.effect]}`);
    const item = village.gear.find(value => value.id === id);
    if (!item) button(card, `Chế tạo · ${spec.cost} vàng + ${spec.essence} tinh hoa`,
      () => void run(() => service.craftGear(id as GearId)), gold < spec.cost || essence < spec.essence);
    else {
      const assignment = selector(card, 'Trang bị cho', [['', 'Trong kho'], ...owned.map<[string, string]>(spirit => [spirit, SPIRITS[spirit].name])]);
      assignment.value = item.owner ?? '';
      button(card, `Lưu người dùng ${spec.name}`, () => void run(() => service.equipGear(id as GearId, assignment.value || null)));
    }
  }

  node(host, 'h3', 'Kỹ năng Phiêu lưu');
  const ranks = node(host, 'div', '', 'village-cards');
  for (const character of owned) {
    const rank = village.ranks[character] ?? 1;
    const cost = rankCost(rank);
    const card = node(ranks, 'article', '', 'village-card');
    node(card, 'h4', SPIRITS[character].name);
    node(card, 'p', `Bậc kỹ năng ${rank}/${MAX_RANK}`);
    button(card, rank === MAX_RANK ? 'Đã đạt bậc tối đa' : `Nâng bậc · ${cost.gold} vàng + ${cost.essence} tinh hoa`,
      () => void run(() => service.rankUp(character)), rank === MAX_RANK || gold < cost.gold || essence < cost.essence, true);
  }
}
