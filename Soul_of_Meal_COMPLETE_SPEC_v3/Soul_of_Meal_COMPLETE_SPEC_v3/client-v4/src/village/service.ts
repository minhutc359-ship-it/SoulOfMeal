import { waitingForSupper } from './invitations.ts';
import type { GuestDish } from './invitations.ts';
import { validParcel } from './supper.ts';
import { createSeededRng } from '../core/clock.ts';
import { isCount, isId } from '../core/contracts.ts';
import type { Json } from '../core/contracts.ts';
import { addItems, applyRewardLines, collectInbox, hasItems, spendItems } from '../core/inventory.ts';
import type { Save, SaveStore } from '../core/save.ts';
import { getSave, stage } from '../adventure/progress.ts';
import { isSpirit } from '../adventure/content.ts';
import { CROPS, EQUIPMENT, FISH, GUESTS, MAX_RANK, PONDS, RECIPES, QUALITY, mealId, rankCost } from './content.ts';
import type { Crop, Fish, GearId, Guest, Pond, Quality, RecipeId } from './content.ts';
import { fishFor } from './fishing.ts';
import { busyWorkers, readVillage, villageTime } from './state.ts';
import type { Restaurant, RestaurantStaff, Village } from './state.ts';

type ActionResult = { ok: boolean; message: string };

const yes = (message: string): ActionResult => ({ ok: true, message });
const no = (message: string): ActionResult => ({ ok: false, message });
const farmIssue = 'Ô vườn đã thay đổi. Hãy chọn lại.';
const chapterComplete = (save: Save) => stage(save) === 'completed';
export const canVisitSpring = (save:Save) => chapterComplete(save) || save.quest.supperGuest===true;
export const canHost = (save:Save) => canVisitSpring(save) || save.quest.liliaReturned===true;
export const portions = (save:Save,id:RecipeId) => ([0,1,2] as const).reduce<number>((n,q)=>n+(save.inventory.stacks[mealId(id,q)]??0),0);
export const canCook = (save: Save, id: RecipeId) => !RECIPES[id].advanced || save.quest.herbBrothRecipe === true;

// Only the portions promised to a manual table are held. No inventory is copied.
export function reserved(village:Village,id:RecipeId) {
  const shift=village.restaurant;
  return shift?.manual && shift.open ? shift.orders.filter(o=>o.recipe===id && ['waiting','blocked'].includes(o.status)).length : 0;
}
export const mastered=(save:Save,id:RecipeId)=>save.quest['chef_'+id]===true;
function storeVillage(save: Save, village: Village) {
  save.modes.villageEconomy = village as unknown as Json;
}

function settleOrders(save: Save, village: Village, serveIndex?:number) {
  const restaurant = village.restaurant;
  if (!restaurant?.open || restaurant.pausedAt!==undefined) return false;
  let changed = false;
  for (const [index,order] of restaurant.orders.entries()) {
    if (order.status !== 'waiting' && order.status !== 'blocked') continue;
    if (order.readyAt > village.clock.time) continue;
    const servedAt = !restaurant.manual && order.status === 'waiting' ? order.readyAt : village.clock.time;
    if (servedAt > order.deadline || restaurant.manual && servedAt === order.deadline) {
      order.status = 'expired';
      changed = true;
      continue;
    }
    if(restaurant.manual && serveIndex!==index) continue;
    const quality = ([2, 1, 0] as const).find(level => hasItems(save, { [mealId(order.recipe, level)]: 1 }));
    if (quality === undefined) {
      const status = village.clock.time >= order.deadline ? 'expired' : 'blocked';
      changed ||= order.status !== status;
      order.status = status;
      continue;
    }
    spendItems(save, { [mealId(order.recipe, quality)]: 1 });
    const prompt = servedAt <= order.readyAt + 15_000 + (restaurant.staff.server ? 12_000 : 0);
    order.payout = RECIPES[order.recipe].sale + (restaurant.manual?3:0) + quality * 3 + (prompt ? GUESTS[order.guest].tip : 0);
    applyRewardLines(save, [{ kind: 'gold', amount: order.payout }, { kind: 'experience', amount: 5 }]);
    order.status = 'served';
    changed = true;
  }
  if (restaurant.orders.every(order => !['waiting', 'blocked'].includes(order.status))) {
    restaurant.open = false;
    changed = true;
  }
  return changed;
}

export class VillageService {
  private readonly saves: SaveStore;
  private readonly now: () => number;

  constructor(saves: SaveStore, now = Date.now) {
    this.saves = saves;
    this.now = now;
  }

  snapshot() {
    const save = getSave(this.saves);
    const now = this.now();
    const village = readVillage(save, now);
    return { save, village, ...villageTime(village, now) };
  }

  sync() { return this.edit(() => no('')); }

  private edit(run: (save: Save, state: Village) => ActionResult) {
    return this.saves.transact(draft => {
      const now = this.now();
      if (!isCount(now)) throw new Error('Invalid clock');
      const village = readVillage(draft, now);
      const initial = draft.modes.villageEconomy === undefined;
      const clockChanged = now > village.clock.wall;
      if (clockChanged) {
        village.clock = { wall: now, time: villageTime(village, now).time };
      }
      const settled = settleOrders(draft, village);
      const value = run(draft, village);
      if (value.ok) settleOrders(draft, village);
      const changed = initial || clockChanged || settled || value.ok;
      if (changed) storeVillage(draft, village);
      return { changed, value };
    });
  }

  plant(slot: number, crop: Crop, id: string, worker: string | null = null) {
    return this.edit((save, village) => {
      if (!Number.isInteger(slot) || slot < 0 || slot >= village.plots.length ||
        village.plots[slot] || !Object.hasOwn(CROPS, crop) || !isId(id) ||
        village.plots.some(plot => plot?.id === id)) return no(farmIssue);
      if (worker && (!save.collection.includes(worker) || busyWorkers(village).has(worker))) return no('Vị Linh đang bận hoặc chưa thuộc đội.');
      const spec = CROPS[crop];
      if (save.profile.gold < spec.cost) return no('Chưa đủ vàng để mua hạt.');
      save.profile.gold -= spec.cost;
      village.plots[slot] = { id, crop, worker, waterAt: null, readyAt: null };
      return yes(`Đã gieo ${spec.name}. Hãy tưới nước.`);
    });
  }

  water(slot: number, id: string) {
    return this.edit((_save, village) => {
      const plot = village.plots[slot];
      if (!plot || plot.id !== id || plot.waterAt !== null) return no(farmIssue);
      plot.waterAt = village.clock.time;
      plot.readyAt = village.clock.time + Math.floor(CROPS[plot.crop].maturity * (plot.worker ? .8 : 1));
      return yes(`Đã tưới ${CROPS[plot.crop].name}.`);
    });
  }

  harvestAll(ids: string[]) {
    return this.edit((save,village)=>{
      let total=0;
      for (const [slot,plot] of village.plots.entries()) {
        if(!plot || !ids.includes(plot.id) || plot.readyAt===null || plot.readyAt>village.clock.time) continue;
        const amount=(plot.worker?3:2)+Number(plot.crop==='red_rice' && !!save.quest.stoneSupper);
        applyRewardLines(save,[{kind:'item',id:plot.crop,amount},{kind:'experience',amount:4}]);
        village.plots[slot]=null;
        total+=amount;
      }
      return total?yes('Đã hái '+total+' nguyên liệu. Chọn Bếp làng để nấu.'):no('Chưa có luống nào chín.');
    });
  }

  harvest(slot: number, id: string) {
    return this.edit((save, village) => {
      const plot = village.plots[slot];
      if (!plot || plot.id !== id || plot.readyAt === null || plot.readyAt > village.clock.time) return no('Chưa có cây chín ở ô này.');
      const quantity = (plot.worker ? 3 : 2)+Number(plot.crop==='red_rice' && !!save.quest.stoneSupper);
      applyRewardLines(save, [{ kind: 'item', id: plot.crop, amount: quantity }, { kind: 'experience', amount: 4 }]);
      village.plots[slot] = null;
      return yes(`Đã thu ${quantity} ${CROPS[plot.crop].name}.`);
    });
  }

  reserveRecipe(recipe: RecipeId, id: string, seed: number) {
    return this.edit((save, village) => {
      if (!Object.hasOwn(RECIPES, recipe) || !isId(id) || !isCount(seed) || village.lastMeal?.id === id) return no('Công thức không hợp lệ.');
      if (village.cooking) return no('Hãy hoàn thành hoặc hủy món đang nấu trước.');
      if (!canCook(save, recipe)) return no('Hãy tìm công thức trong Chương I.');
      if (!spendItems(save, RECIPES[recipe].ingredients)) return no('Chưa đủ nguyên liệu cho món này.');
      village.cooking = { id, recipe, seed };
      return yes(`Đã dành nguyên liệu cho ${RECIPES[recipe].name}.`);
    });
  }

  cancelRecipe(id: string) {
    return this.edit((save, village) => {
      const order = village.cooking;
      if (!order || id !== order.id) return no('Món này đã được xử lý.');
      addItems(save, RECIPES[order.recipe].ingredients);
      village.cooking = null;
      return yes('Đã hủy món và trả nguyên liệu.');
    });
  }

  finishRecipe(id: string, quality: Quality) {
    return this.edit((save, village) => {
      const order = village.cooking;
      if (!order || id !== order.id || ![0, 1, 2].includes(quality)) return no('Món này đã được xử lý hoặc chưa bắt đầu.');
      applyRewardLines(save, [{ kind: 'item', id: mealId(order.recipe, quality), amount: 1 },
        { kind: 'experience', amount: 7 }]);
      if(quality===2) save.quest['chef_'+order.recipe]=true;
      village.lastMeal = { id, recipe: order.recipe, quality };
      village.cooking = null;
      return yes(`${RECIPES[order.recipe].name} · ${QUALITY[quality]}. Đã cất vào túi.`);
    });
  }

  cookQuick(recipe: RecipeId) {
    return this.edit((save,village)=>{
      if(!Object.hasOwn(RECIPES,recipe) || !canCook(save,recipe) || !mastered(save,recipe) || village.cooking) return no('Cần đạt Tuyệt phẩm cho món này và để bếp trống.');
      const spec=RECIPES[recipe];
      if(!spendItems(save,spec.ingredients)) return no('Chưa đủ nguyên liệu.');
      addItems(save,{[mealId(recipe,1)]:1});
      return yes(spec.name+' · Thơm ngon. Nấu tay để đạt Tuyệt phẩm.');
    });
  }

  shareSupper(recipe:GuestDish,quality?:Quality) {
    return this.edit((save,village)=>{
      const guest=waitingForSupper(save).find(g=>g.recipe===recipe);
      if(!guest)return no('Bữa cơm này đã được trao hoặc khách chưa tới.');
      const q=([0,1,2] as const).find(q=>(quality===undefined || q===quality) && hasItems(save,{[mealId(recipe,q)]:1}));
      if(q===undefined || portions(save,recipe)<=reserved(village,recipe))return no('Hãy dành một phần chưa có khách đặt.');
      spendItems(save,{[mealId(recipe,q)]:1});
      save.quest[guest.done]=true;
      return yes(guest.person+' cảm ơn bạn! '+guest.benefit);
    });
  }

  serveGuest() {
    return this.edit((save,village)=>{
      if(!save.quest.supperGuest || save.quest.guestFed) return no('Vị khách đã dùng bữa hoặc chưa về làng.');
      const id='mushroom_soup';
      const q=([0,1,2] as const).find(q=>hasItems(save,{[mealId(id,q)]:1}));
      if(q===undefined || portions(save,id)<=reserved(village,id)) return no('Cần một phần Canh nấm hành chưa đặt bàn.');
      spendItems(save,{[mealId(id,q)]:1});
      save.quest.guestFed=true;
      save.quest.herbBrothRecipe=true;
      addItems(save,{forest_herb:2});
      return yes('Nấm Vương để lại công thức Canh thảo mộc và 2 Thảo mộc rừng.');
    });
  }

  startFishing(pond: Pond, bait: boolean, id: string, seed: number) {
    return this.edit((save, village) => {
      if (!Object.hasOwn(PONDS, pond) || !isId(id) || !isCount(seed) || village.lastCatch?.id === id) return no('Điểm câu không hợp lệ.');
      if (village.fishing) return no('Hãy tiếp tục lượt câu đang dở.');
      if (pond === 'spring' && !canVisitSpring(save)) return no('Vượt tầng 10 Hành trình hoặc hoàn thành Rừng để mở Suối Diệp.');
      if (bait && !save.quest.lotusSupper && !spendItems(save, { scallion: 1 })) return no('Cần 1 hành lá để làm mồi.');
      village.fishing = { id, pond, bait, seed };
      return yes(bait && save.quest.lotusSupper?'Đã mắc mồi sen của Lam Vũ.':bait ? 'Đã dùng 1 hành lá làm mồi.' : 'Đã chuẩn bị cần câu.');
    });
  }

  finishFishing(id: string, fish: Fish | null) {
    return this.edit((save, village) => {
      const order = village.fishing;
      if (!order || id !== order.id || (fish && fish !== fishFor(order.seed, order.pond, order.bait))) {
        return no('Lượt câu này đã được xử lý hoặc chưa bắt đầu.');
      }
      if (fish) {
        applyRewardLines(save, [{ kind: 'item', id: fish, amount: 1 }, { kind: 'experience', amount: 6 }]);
        if(order.pond==='spring' && save.quest.guestFed) save.quest.springCatch=true;
        village.caught[fish] = (village.caught[fish] ?? 0) + 1;
      }
      village.lastCatch = { id, fish };
      village.fishing = null;
      return yes(fish ? 'Đã cất mẻ câu vào túi.' : 'Đã kết thúc lượt câu.');
    });
  }

  openRestaurant(menu: readonly RecipeId[], staff: RestaurantStaff, id: string, seed: number, manual=false) {
    return this.edit((save, village) => {
      if (!canHost(save)) return no('Hoàn thành Chương I hoặc trả bát cho Lilia để mở quán.');
      if (village.restaurant?.open || village.restaurant?.id === id || !isId(id) || !isCount(seed)) return no('Quán đang có ca phục vụ.');
      if (!menu.length || menu.length > 3 || new Set(menu).size !== menu.length ||
          menu.some(recipe => !Object.hasOwn(RECIPES, recipe) || !canCook(save, recipe))) {
        return no('Chọn từ 1 đến 3 món đã mở công thức.');
      }
      const working = busyWorkers(village);
      const assigned = [staff.cook, staff.server].filter((id): id is string => id !== null);
      if (new Set(assigned).size !== assigned.length ||
          assigned.some(spirit => !isSpirit(spirit) || !save.collection.includes(spirit) || working.has(spirit))) {
        return no('Chọn tối đa hai Vị Linh rảnh và khác nhau.');
      }
      // One of each selected dish before repeats. Only assign portions in stock.
      const tray:RecipeId[]=[];
      if(manual) {
        for(let i=0;i<3;i++) for(const recipe of menu) if(portions(save,recipe)>i && tray.length<3) tray.push(recipe);
        if(tray.length!==3 || menu.some(recipe=>!tray.includes(recipe))) return no('Chọn món đang có trong túi, tổng cộng ít nhất ba phần.');
      }
      const order = createOrders(menu, staff, id, seed, village.clock.time,tray);
      village.restaurant = order;
      return yes('Đã mở quán và đón ba lượt khách.');
    });
  }

  pauseShift(id:string,pause:boolean) {
    return this.edit((_save,village)=>{
      const shift=village.restaurant;
      if(!shift?.open || !shift.manual || shift.id!==id || pause===(shift.pausedAt!==undefined)) return no('Ca đã thay đổi.');
      if(pause) shift.pausedAt=village.clock.time;
      else {
        const delay=Math.max(0,village.clock.time-shift.pausedAt!);
        for(const o of shift.orders) if(o.status==='waiting'||o.status==='blocked'){
          o.readyAt+=delay;
          o.deadline+=delay;
        }
        delete shift.pausedAt;
      }
      return yes(pause?'Đã giữ bàn và phần ăn.':'Khách đang chờ món.');
    });
  }

  serveTable(id:string,index:number,recipe:RecipeId) {
    return this.edit((save,village)=>{
      const shift=village.restaurant;
      if(!shift?.open || !shift.manual || shift.pausedAt!==undefined || shift.id!==id || !Number.isInteger(index)) return no('Ca đã kết thúc.');
      const order=shift.orders[index];
      if(!order || !['waiting','blocked'].includes(order.status)) return no('Bàn này không còn chờ món.');
      if(order.recipe!==recipe) return no(`Bàn ${index+1} đang chờ ${RECIPES[order.recipe].name}.`);
      if(!portions(save,recipe)) return no('Đã hết món này. Hãy nấu thêm ở Bếp làng.');
      settleOrders(save,village,index);
      return yes(`${GUESTS[order.guest].name} · +${order.payout} vàng · +5 kinh nghiệm`);
    });
  }

  closeRestaurant(id: string) {
    return this.edit((_save, village) => {
      const restaurant = village.restaurant;
      if (!restaurant?.open || restaurant.id !== id) return no('Ca phục vụ đã kết thúc.');
      restaurant.open = false;
      for (const order of restaurant.orders) if (['waiting', 'blocked'].includes(order.status)) order.status = 'cancelled';
      return yes('Đã đóng ca và trả tự do cho Vị Linh phụ quán.');
    });
  }

  recoverOverflow() {
    return this.edit(save => {
      const count = collectInbox(save);
      return count ? yes(`Đã chuyển ${count} vật phẩm từ hòm vào túi.`) : no('Túi chưa có chỗ hoặc hòm đang trống.');
    });
  }

  packTower(recipe: RecipeId, quality: Quality) {
    return this.edit((save,village) => {
      if (!validParcel({recipe, quality}) || validParcel(save.quest.parcel)) return no('Hộp cơm đã có món hoặc món không hợp lệ.');
      if(portions(save,recipe)<=reserved(village,recipe)) return no('Quán đang giữ phần này. Dọn bàn hoặc đóng ca trước.');
      if (!spendItems(save,{[mealId(recipe,quality)]:1})) return no('Món đã hết.');
      save.quest.parcel = {recipe,quality};
      return yes('Đã gói '+RECIPES[recipe].name+'. Chọn Lên Tháp để mang đi.');
    });
  }

  unpackTower() {
    return this.edit(save => {
      const p=save.quest.parcel;
      if(!validParcel(p)) return no('Hộp cơm trống.');
      addItems(save,{[mealId(p.recipe,p.quality)]:1});
      delete save.quest.parcel;
      return yes('Đã trả món về túi.');
    });
  }

  sellFish(id: Fish) {
    return this.edit(save => {
      if(!Object.hasOwn(FISH,id)||!spendItems(save,{[id]:1})) return no('Không còn cá trong túi.');
      const amount=FISH[id].rarity==='rare'?12:5;
      applyRewardLines(save,[{kind:'gold',amount}]);
      return yes('Giao chợ một '+FISH[id].name+' · +'+amount+' vàng');
    });
  }

  prepareMeal(recipe: RecipeId, quality: Quality) {
    return this.edit((save, village) => {
      if (!Object.hasOwn(RECIPES, recipe) || ![0, 1, 2].includes(quality)) return no('Món ăn không hợp lệ.');
      if (village.buff) return no('Đã chuẩn bị một món cho trận tiếp theo.');
      if(portions(save,recipe)<=reserved(village,recipe)) return no('Quán đang giữ phần này. Dọn bàn hoặc đóng ca trước.');
      if (!spendItems(save, { [mealId(recipe, quality)]: 1 })) return no('Trong túi không còn món này.');
      village.buff = { recipe, quality };
      return yes('Đã dành món cho Vị Linh dẫn đầu ở trận Rừng tiếp theo.');
    });
  }

  craftGear(id: GearId) {
    return this.edit((save, village) => {
      if (!Object.hasOwn(EQUIPMENT, id) || village.gear.some(item => item.id === id)) return no('Trang bị này đã có hoặc chưa hợp lệ.');
      const item = EQUIPMENT[id];
      if (save.profile.gold < item.cost || save.profile.essence < item.essence) return no('Chưa đủ vàng hoặc tinh hoa.');
      save.profile.gold -= item.cost;
      save.profile.essence -= item.essence;
      village.gear.push({ id, owner: null });
      return yes(`Đã chế tạo ${item.name}.`);
    });
  }

  equipGear(id: GearId, owner: string | null) {
    return this.edit((save, village) => {
      const item = village.gear.find(gear => gear.id === id);
      if (!item || (owner && (!isSpirit(owner) || !save.collection.includes(owner)))) return no('Trang bị hoặc Vị Linh không hợp lệ.');
      for (const previous of village.gear) {
        if (previous.owner === owner && EQUIPMENT[previous.id].slot === EQUIPMENT[id].slot) previous.owner = null;
      }
      item.owner = owner;
      return yes(owner ? 'Đã trang bị cho Vị Linh.' : 'Đã tháo trang bị.');
    });
  }

  rankUp(spirit: string) {
    return this.edit((save, village) => {
      if (!isSpirit(spirit) || !save.collection.includes(spirit)) return no('Vị Linh chưa thuộc đội.');
      const rank = village.ranks[spirit] ?? 1;
      if (rank >= MAX_RANK) return no('Kỹ năng đã ở bậc cao nhất.');
      const cost = rankCost(rank);
      if (save.profile.gold < cost.gold || save.profile.essence < cost.essence) return no('Chưa đủ vàng hoặc tinh hoa.');
      save.profile.gold -= cost.gold;
      save.profile.essence -= cost.essence;
      village.ranks[spirit] = rank + 1;
      return yes(`Đã nâng kỹ năng lên bậc ${rank + 1}.`);
    });
  }
}

function createOrders(menu: readonly RecipeId[], staff: RestaurantStaff, id: string, seed: number, time: number,tray:RecipeId[]): Restaurant {
  const rng = createSeededRng(seed);
  const guests = Object.keys(GUESTS) as Guest[];
  const offset = Math.floor(rng() * guests.length);
  return {
    ...(tray.length?{manual:true}:{}), id, menu: [...menu], staff: { ...staff }, open: true,
    orders: guests.map((_, index) => {
      const guest = guests[(index + offset) % guests.length]!;
      const recipe = tray[index] ?? menu[Math.floor(rng() * menu.length)]!;
      const readyAt = tray.length ? time : time + (index + 1) * (staff.cook ? 8_000 : 12_000);
      return { guest, recipe, readyAt, deadline: readyAt + GUESTS[guest].wait + (tray.length && staff.cook ? 12_000 : 0), status: 'waiting', payout: 0 };
    }),
  };
}
