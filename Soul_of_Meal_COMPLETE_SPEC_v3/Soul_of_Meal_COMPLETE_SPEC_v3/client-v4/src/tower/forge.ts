import {ITEMS,loot} from './progression.ts';
import type {Build,Gear} from './progression.ts';
import {floorSeed} from './world.ts';
import type {Encounter,Floor} from './world.ts';

// PROPOSED. Use spawn identity instead of attack count to prevent reroll on reload.
export function spoils(map:Floor,enemy:Encounter,round=0){
  const boss=enemy.type==='boss',elite=!boss&&enemy.affixes.length>0;
  let salt=round;
  for(const c of (map.district??'tower')+'/'+enemy.id)salt=(Math.imul(salt,31)+c.charCodeAt(0))>>>0;
  const gear=floorSeed(map.seed,salt,71)%100 < (boss?65:elite?25:0);
  const material=floorSeed(map.seed,72,salt)%100 < (boss?100:elite?55:18);
  return {gold:boss?36:elite?14:3,ingredients:material?(boss?2:1):0,
    item:gear?loot(map.seed,map.floor,salt,boss):null};
}
export const sale=(item:Gear)=>14+item.tier*5+(item.relic!==undefined?6:0);
export const price=(i:number,floor:number)=>52+28*i+Math.min(160,Math.floor(floor/5)*6);
export function spare(build:Build,id:string){
  return Object.hasOwn(ITEMS,id)&&build.inventory.includes(id)&&!Object.values(build.gear).includes(id);
}
export function proposal(build:Build,base:string){
  if(!spare(build,base))return;
  const item=ITEMS[base]!;
  if(item.tier>=5)return;
  const candidates=build.inventory.filter(id=>id!==base&&spare(build,id)&&ITEMS[id]!.tier===item.tier);
  const result=Object.values(ITEMS).find(i=>i.slot===item.slot&&i.relic===item.relic&&
    i.tier===item.tier+1&&!build.inventory.includes(i.id));
  if(!result)return;
  return {candidates,result,cost:18+item.tier*12};
}
export function forge(build:Build,base:string,parts:string[]){
  const plan=proposal(build,base);
  if(!plan||parts.length!==2||parts[0]===parts[1]||parts.some(id=>!plan.candidates.includes(id))||build.gold<plan.cost)return;
  const used=[base,...parts];
  build.gold-=plan.cost;
  build.inventory=build.inventory.filter(id=>!used.includes(id));
  build.inventory.push(plan.result.id);
  if(build.lastFind?.item&&used.includes(build.lastFind.item))delete build.lastFind;
  return plan.result;
}
export function sell(build:Build,id:string){
  if(!spare(build,id))return 0;
  const amount=sale(ITEMS[id]!);
  build.inventory.splice(build.inventory.indexOf(id),1);
  build.gold+=amount;
  if(build.lastFind?.item===id)delete build.lastFind;
  return amount;
}
