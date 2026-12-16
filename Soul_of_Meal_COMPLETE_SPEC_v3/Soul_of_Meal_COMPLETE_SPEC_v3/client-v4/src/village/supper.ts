import { isRecord } from '../core/contracts.ts';
import type { Save } from '../core/save.ts';
import { readVillage } from './state.ts';
import { EQUIPMENT, RECIPES, QUALITY, MAX_RANK, mealId } from './content.ts';
import type { Bonus, GearId, RecipeId, Quality } from './content.ts';

// PROPOSED. The village owns quantities. The tower snapshots references, never the computed totals.
export type Parcel = {recipe: RecipeId; quality: Quality};
export type Keepsakes = {meal: Parcel | null; equipment: GearId[]; rank: number};
export const STAT_NAMES = {hp:'HP tối đa', attack:'Tấn công', defense:'Phòng thủ', energy:'Mana tối đa'};
export const VILLAGE_VALUES = { hp:12, defense:4, attack:3, energy:10 };
export const SUPPER_VALUES = { hp:10, defense:2, attack:1, energy:5 };
export const HEIRLOOM_VALUES = {spice_blade:2,jade_apron:3,lotus_charm:10};
export function validParcel(p:unknown):p is Parcel {
  return isRecord(p) && typeof p.recipe==='string' && Object.hasOwn(RECIPES,p.recipe)
    && (p.quality===0||p.quality===1||p.quality===2);
}
export function validKeepsakes(value:unknown):value is Keepsakes {
  return isRecord(value) && (value.meal===null||validParcel(value.meal)) &&
    Array.isArray(value.equipment) && value.equipment.length===new Set(value.equipment).size &&
    value.equipment.every(id=>typeof id==='string' && Object.hasOwn(EQUIPMENT,id))
    && typeof value.rank==='number' && Number.isInteger(value.rank) && value.rank>=1 && value.rank<=MAX_RANK;
}
export function plannedSupper(save:Save, hero:string):Keepsakes {
  const v=readVillage(save,0);
  return {meal:validParcel(save.quest.parcel)?save.quest.parcel:null,
    equipment:[...new Set(v.gear.filter(g=>g.owner===hero).map(g=>g.id))],rank:v.ranks[hero]??1};
}
export function bonuses(data?:Keepsakes):Bonus {
  const result:Bonus={hp:0,attack:0,defense:0,energy:0};
  if(data) {
    for(const id of data.equipment) result[EQUIPMENT[id].effect]+=HEIRLOOM_VALUES[id];
    if(data.meal) {
      const key=RECIPES[data.meal.recipe].bonus;
      result[key]+=(data.meal.quality+1)*SUPPER_VALUES[key];
    }
  }
  return result;
}
export function provisionsText(data?:Keepsakes) {
  if(!data) return '';
  const names=data.equipment.map(id=>EQUIPMENT[id].name as string);
  if(data.meal) names.unshift(RECIPES[data.meal.recipe].name+' · '+QUALITY[data.meal.quality]);
  const bonus=Object.entries(bonuses(data)).filter(([,v])=>v).map(([k,v])=>'+'+v+' '+STAT_NAMES[k as keyof Bonus]);
  if(data.rank>1) bonus.push('+'+(data.rank-1)*3+'% sức mạnh nguyên tố');
  return [...names,...bonus].join(' · ');
}
export function findMeal(id:string) {
  for (const recipe of Object.keys(RECIPES) as RecipeId[]) for (const quality of [0,1,2] as const) {
    if(mealId(recipe,quality)===id) return {recipe,quality};
  }
}
export function guidance(save:Save) {
  if(save.quest.liliaReturned===true) return ['Chiếc bát đã về','Dưới đáy bát hiện tên ta, Lilia! Nhờ cậu mà ta nhớ ai đã nấu bữa tối ấy. Ta gửi hai gói tinh hoa để cậu rèn đồ. Quán Vạn Vị đã mở, đến dọn bữa cho khách cùng ta nhé!','restaurant'] as const;
  if(validParcel(save.quest.parcel)) return ['Bữa cơm lên Tháp','Mở Hành trình mới hoặc tiếp tục lượt chưa nhận cơm. Vượt một tầng cùng món của làng để gọi tên người nấu.','tower'] as const;
  if(save.quest.liliaSent===true) return ['Đợi người về','Qua một tầng với hộp cơm, rồi quay về gặp ta. Hãy nghe xem chiếc bát gọi tên ai.','tower'] as const;
  const bag=save.inventory.stacks;
  if(Object.keys(bag).some(id=>findMeal(id))) return ['Gói một phần cơm','Chiếc bát trên Tháp đã mất tên người nấu. Chọn món trong Túi đồ và gói lên Tháp.','bag'] as const;
  if(readVillage(save,0).cooking || Object.values(RECIPES).some(r=>(!r.advanced||save.quest.herbBrothRecipe) && Object.entries(r.ingredients).every(([id,q])=>(bag[id]??0)>=q)))
    return ['Bếp nhà còn ấm','Đủ nguyên liệu rồi! Nấu món sáng lên trong Bếp. Canh đúng nhịp để món thêm mạnh.','kitchen'] as const;
  return ['Chiếc bát mất tên','Đêm Thất Vị, người ta quên cả tên người nấu. Trồng hành lá và nấm hương, rồi mang canh lên Tháp giúp ta nhé!','garden'] as const;
}
