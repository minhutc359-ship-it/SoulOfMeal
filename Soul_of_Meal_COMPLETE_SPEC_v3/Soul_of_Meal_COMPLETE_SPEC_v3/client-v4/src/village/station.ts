import lilia from './art/lilia.webp';
import { hasItems } from '../core/inventory.ts';

import { FISH, PONDS, RECIPES, itemName, CROPS, SEASONINGS } from './content.ts';
import type { Pond, RecipeId, Fish } from './content.ts';
import { canCook,canVisitSpring,mastered } from './service.ts';
import { button, checkbox, newid, node, seed, selector } from './dom.ts';
import type { Panel } from './dom.ts';
import { STAT_NAMES,SUPPER_VALUES } from './supper.ts';
import { stamp } from './art.ts';

export function atStove(panel:Panel, assisted:{value:boolean}) {
  const {host,service,snapshot,run,go}=panel;
  const {save}=snapshot;
  const menu=node(host,'div','','cookbook');
  const head=node(menu,'h3','Sổ món · '+Object.keys(RECIPES).length);
  const toggle=checkbox(menu,'Bật hỗ trợ canh thời điểm và giữ lửa');
  toggle.checked=assisted.value;
  toggle.onchange=()=>{assisted.value=toggle.checked;};
  const cards=node(menu,'div','','recipe-list');
  const ids=Object.keys(RECIPES) as RecipeId[];
  const ready=(id:RecipeId)=>canCook(save,id)&&hasItems(save,RECIPES[id].ingredients);
  ids.sort((a,b)=>Number(ready(b))-Number(ready(a))||Number(canCook(save,b))-Number(canCook(save,a)));
  const focus=ids.find(id=>id===panel.focus)??ids[0]!;
  const chef=node(host,'aside','','kitchen-chef');
  const portrait=node(chef,'img');portrait.src=lilia;portrait.alt='Lilia';
  const selection=node(chef,'div','','ingredient-check');
  function inspect(id:RecipeId){
    panel.remember(id);
    for(const control of cards.querySelectorAll<HTMLElement>('[data-recipe]'))control.dataset.chosen=String(control.dataset.recipe===id);
    const spec=RECIPES[id];
    selection.replaceChildren();
    node(selection,'b',spec.name);
    node(selection,'small','Tháp · +'+SUPPER_VALUES[spec.bonus]+' đến +'+3*SUPPER_VALUES[spec.bonus]+' '+STAT_NAMES[spec.bonus]);
    if(mastered(save,id))button(selection,'Nấu nhanh · Thơm ngon',()=>void run(()=>service.cookQuick(id),'harvest'),!ready(id));
    const ingredients=node(selection,'div');
    for(const [key,qty] of Object.entries(spec.ingredients)) {
      const count=save.inventory.stacks[key]??0;
      const route=Object.hasOwn(CROPS,key)?'garden':Object.hasOwn(FISH,key)?'fishing':null;
      const item=button(ingredients,itemName(key)+' '+count+'/'+qty,()=>{if(route)go(route,key);},!route,true);
      stamp(item,key);
      item.dataset.missing=String(count<qty);
    }
    node(selection,'small',!canCook(save,id)?'Mời Nấm Vương ăn canh sau tầng 10 hoặc tìm ở Rừng.':ready(id)?'Đã đủ nguyên liệu. Nấu khi sẵn sàng!':'Chọn nguyên liệu để đi tìm.');
  }
  for(const id of ids){
    const recipe=RECIPES[id];
    const row=node(cards,'div','','recipe-row');
    row.dataset.recipe=id;
    const item=button(row,'',()=>inspect(id),false,true);
    stamp(item,id);node(item,'b',recipe.name);
    if(ready(id)){
      const start=button(row,'Nấu',()=>void run(()=>service.reserveRecipe(id,newid(),seed())));
      start.setAttribute('aria-label','Nấu '+recipe.name);
    } else node(item,'small',canCook(save,id)?'Xem':'Khóa');
  }
  inspect(focus);
  const active=cards.querySelector<HTMLElement>('[data-chosen=true]');
  if(active)cards.scrollTop=active.offsetTop-cards.offsetTop;
  head.textContent+='  ·  '+ids.filter(ready).length+' đủ đồ';
}

export function atPier(panel:Panel, assisted:{value:boolean}) {
  const {host,service,snapshot,run}=panel;
  const setup=node(host,'div','','pier-setup');
  const pond=selector(setup,'Thủy vực',[['river',PONDS.river.name],['spring',PONDS.spring.name]]);
  const unlocked=canVisitSpring(snapshot.save);
  if(!unlocked) {pond.options[1]!.disabled=true;pond.options[1]!.text+=' · Tầng 10 hoặc Rừng';}
  if(unlocked && (panel.focus==='spring'||['river_prawn','moon_koi'].includes(panel.focus)))pond.value='spring';
  const bait=checkbox(setup,snapshot.save.quest.lotusSupper?'Dùng mồi sen miễn phí':'Dùng 1 hành lá làm mồi');
  bait.disabled=!snapshot.save.quest.lotusSupper && !snapshot.save.inventory.stacks.scallion;
  const assistance=checkbox(setup,'Bật hỗ trợ móc câu và kéo dây');
  assistance.checked=assisted.value;
  assistance.onchange=()=>{assisted.value=assistance.checked;};
  node(setup,'small','Câu miễn phí. Mồi kéo dài lúc cá cắn. Bán cá trong Túi đồ hoặc nấu món mang lên Tháp.');
  const album=node(host,'div','','shoal');
  const waves=node(host,'div','','shoal-water');
  const prepare=()=>{
    panel.remember(pond.value);
    void run(()=>service.startFishing(pond.value as Pond,bait.checked,newid(),seed()));
  };
  function populate(){
    album.replaceChildren();waves.replaceChildren();
    const choices=PONDS[pond.value as Pond].fish;
    for(const [key,fish] of Object.entries(FISH)){
      const total=snapshot.village.caught[key as Fish]??0;
      const available=choices.some(id=>id===key);
      const target=button(album,'',()=>{
        if(available)prepare();
        else if(unlocked) {pond.value=pond.value==='river'?'spring':'river';populate();}
      },!available&&!unlocked,true);
      target.dataset.here=String(available);
      stamp(target,key);node(target,'b',fish.name);
      node(target,'small',total?'Đã câu '+total:!available?unlocked?'Đổi bến':'Chương I':fish.rarity==='rare'?'Hiếm':'Thường');
      target.title=available?'Chuẩn bị cần ở '+PONDS[pond.value as Pond].name:'Chuyển bến';
    }
    for(const key of choices)stamp(waves,key);
  }
  pond.onchange=populate;
  populate();
  const cast=button(host,'Chuẩn bị cần câu',prepare);
  cast.className='pier-cast';stamp(cast,'bobber');
}

export function landing(panel: Panel,area:HTMLElement,id:string){
  if(panel.host.closest('[data-still=true]'))return;
  const bit=stamp(area,id);bit.classList.add('drop-in');
  bit.addEventListener('animationend',()=>bit.remove(),{once:true});
}
export function addSpice(el:HTMLElement,index:number){stamp(el,SEASONINGS[index]!);}
