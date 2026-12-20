import { waitingForSupper } from './invitations.ts';
import { canHost,reserved } from './service.ts';
import { SPIRITS, isSpirit } from '../adventure/content.ts';
import { storyActors, portraits } from '../adventure/art.ts';
import { LEVEL_CAP, xpForLevel } from '../core/inventory.ts';
import { EQUIPMENT, MAX_RANK, QUALITY, RECIPES, itemName, rankCost, FISH, CROPS } from './content.ts';
import type { GearId, Fish } from './content.ts';
import { button,node } from './dom.ts';
import type { Panel } from './dom.ts';
import { validParcel, VILLAGE_VALUES, SUPPER_VALUES, HEIRLOOM_VALUES, STAT_NAMES, findMeal } from './supper.ts';
import { stamp } from './art.ts';

const effects={burn:'Gây bỏng',wet:'Làm ướt',root:'Trói chân',shield:'Tạo khiên',curse:'Nguyền rủa'};
export function bagView(panel:Panel) {
  const {host,service,snapshot:{save,village},run,go}=panel;
  const {level,gold,essence,experience}=save.profile;
  const owned=save.collection.filter(isSpirit);
  const entries=Object.entries(save.inventory.stacks).sort(([a],[b])=>Number(!!findMeal(b))-Number(!!findMeal(a)));
  const [oldTab,oldSpirit,oldItem]=panel.focus.split('/');
  let actor=owned.find(id=>id===oldSpirit)??owned[0]!;
  let tab=oldTab || 'pack', selected=oldItem??'';
  const shell=node(host,'div','','satchel');
  const stage=node(shell,'section','','v-identity');
  const face=node(stage,'img','','v-figure');
  const identity=node(stage,'b');
  const roster=node(stage,'div','','v-portraits');
  const pouch=node(shell,'div','','satchel-body');
  const summary=node(pouch,'div','','v-progress');
  node(summary,'strong','Cấp '+level);
  const xp=node(summary,'progress');xp.setAttribute('aria-label','Kinh nghiệm');
  xp.max=level===LEVEL_CAP?1:xpForLevel(level+1)-xpForLevel(level);
  xp.value=level===LEVEL_CAP?1:experience-xpForLevel(level);
  node(summary,'small',level===LEVEL_CAP?'Tối đa':xp.value+' / '+xp.max+' XP');
  const tabs=node(pouch,'div','','v-tabs'), grid=node(pouch,'div','','pack-grid');
  const inspect=node(shell,'div','','inspect');
  const parcel=save.quest.parcel;
  const pack=validParcel(parcel)?parcel:null;
  for(const id of owned){
    const portrait=button(roster,'',()=>{actor=id;draw();});
    portrait.dataset.actor=id;
    const hero=node(portrait,'img');hero.src=portraits[id];hero.alt=SPIRITS[id].name;
  }
  for(const [id,name] of Object.entries({pack:'Vật phẩm',equip:'Rèn đồ',skills:'Kỹ năng'})){
    const control=button(tabs,name,()=>{tab=id;selected='';draw();});
    control.dataset.stash=id;
  }
  function add(id:string,name:string,badge:string,disabled=false){
    const slot=button(grid,'',()=>{selected=id;draw();},disabled);
    stamp(slot,id);
    slot.setAttribute('aria-pressed',String(selected===id));
    slot.setAttribute('aria-label',name);
    node(slot,'small',badge);
    node(slot,'b',name);
    return slot;
  }
  function draw(){
    const hero=SPIRITS[actor];
    face.src=actor in storyActors?storyActors[actor as keyof typeof storyActors]:portraits[actor];
    face.alt=hero.name;identity.textContent=hero.name;
    for(const c of roster.querySelectorAll('button'))c.setAttribute('aria-pressed',String(c.dataset.actor===actor));
    for(const c of tabs.querySelectorAll('button'))c.setAttribute('aria-pressed',String(c.dataset.stash===tab));
    grid.replaceChildren();inspect.replaceChildren();
    const line=(text:string)=>node(inspect,'p',text);
    const title=(id:string,name:string)=>{
      const label=node(inspect,'h3',name);
      stamp(label,id);
    };
    const empty=()=>{for(let i=grid.children.length;i<8;i++)node(grid,'span','','empty-slot');};
    if(tab==='pack'){
      if(!entries.some(([id])=>id===selected))selected=entries[0]?.[0]??'';
      entries.forEach(([id,qty])=>add(id,itemName(id),'×'+qty));
      empty();
      if(selected) {
        title(selected,itemName(selected));
        const meal=findMeal(selected);
        if(meal){
          const spec=RECIPES[meal.recipe];
          const key=spec.bonus;
          const held=reserved(village,meal.recipe);
          if(held)line('Quán giữ '+held+' phần trong túi đến khi dọn xong hoặc đóng ca.');
          if(meal.recipe==='mushroom_soup' && save.quest.supperGuest && !save.quest.guestFed)
            button(inspect,'Mời Nấm Vương ăn canh',()=>void run(()=>service.serveGuest(),'harvest'));
          const visitor=waitingForSupper(save).find(g=>g.recipe===meal.recipe);
          if(visitor){
            line('Quà · '+visitor.benefit);
            button(inspect,'Mời '+visitor.person+' dùng bữa',()=>void run(()=>service.shareSupper(visitor.recipe,meal.quality),'harvest'));
          }
          line('Tháp · +'+SUPPER_VALUES[key]*(1+meal.quality)+' '+STAT_NAMES[key]+' trong một lượt Hành trình.');
          button(inspect,pack?'Đã có hộp cơm':'Gói lên Tháp',()=>void run(()=>service.packTower(meal.recipe,meal.quality),'harvest'),!!pack);
          const label=key==='energy'?'Năng lượng':STAT_NAMES[key];
          button(inspect,village.buff?'Đã chuẩn bị cho Rừng':'Để dành cho Rừng · +'+VILLAGE_VALUES[key]*(meal.quality+1)+' '+label,
            ()=>void run(()=>service.prepareMeal(meal.recipe,meal.quality)),!!village.buff,true);
          if(canHost(save))button(inspect,'Dọn ở quán · từ '+(spec.sale+meal.quality*3)+' vàng',()=>go('restaurant',meal.recipe),false,true);
        }else{
          const fish=Object.hasOwn(FISH,selected)?selected as Fish:undefined;
          const source=fish?(fish==='moon_koi'||fish==='river_prawn'?'Suối Diệp':fish==='rock_perch'?'Cả hai bến':'Sông Lam'):
            Object.hasOwn(CROPS,selected)?'Vườn làng':'Rừng Nguyên Liệu';
          line('Nguồn · '+source+(selected==='scallion'?' · Có thể làm mồi câu.':''));
          for(const [id,r] of Object.entries(RECIPES))if(r.ingredients[selected])
            button(inspect,'Nấu '+r.name,()=>go('kitchen',id));
          if(fish)button(inspect,'Bán 1 · '+(FISH[fish].rarity==='rare'?12:5)+' vàng',()=>void run(()=>service.sellFish(fish),'harvest'),false,true);
        }
      }else if(!pack){
        title('bag','Túi đang trống');
        line('Trồng nấm hương và hành lá để nấu canh tăng phòng thủ. Hoặc rèn một món cho '+hero.name+'.');
        button(inspect,'Ra vườn',()=>go('garden','shiitake'));
        button(inspect,'Chọn trang bị',()=>{tab='equip';selected='';draw();},false,true);
      }
      if(pack){
        node(inspect,'strong','Đã gói · '+RECIPES[pack.recipe].name+' · '+QUALITY[pack.quality]);
        button(inspect,'Mang cơm đến Tháp',()=>go('tower'));
        button(inspect,'Trả món vào túi',()=>void run(()=>service.unpackTower()),false,true);
      }
      if(village.buff)line('Đã dành cho Rừng · '+RECIPES[village.buff.recipe].name);
      const overflow=Object.entries(save.inventory.inbox??{});
      if(overflow.length){
        line('Hòm dự trữ · '+overflow.map(([id,count])=>itemName(id)+' ×'+count).join(', '));
        button(inspect,'Nhận vật phẩm còn chỗ',()=>void run(()=>service.recoverOverflow()));
      }
    } else if(tab==='equip'){
      if(!Object.hasOwn(EQUIPMENT,selected))selected='spice_blade';
      const id=selected as GearId;
      for(const [gear,spec] of Object.entries(EQUIPMENT)){
        const item=village.gear.find(g=>g.id===gear);
        add(gear,spec.name,!item?'Rèn':item.owner===actor?'Đang mặc':item.owner?'Đã gắn':'Kho');
      }
      const spec=EQUIPMENT[id];
      const item=village.gear.find(g=>g.id===id);
      const owner=item?.owner&&isSpirit(item.owner)?SPIRITS[item.owner].name:null;
      title(id,spec.name);
      line('Rừng · +'+spec.power+' '+STAT_NAMES[spec.effect]);
      line('Hành trình Tháp · +'+HEIRLOOM_VALUES[id]+' '+STAT_NAMES[spec.effect]+'. Gắn cho Vị Linh đang leo rồi rời nhà để áp dụng.');
      if(id==='spice_blade')line('Thiêu đốt · Mỗi đốm tăng từ 25% lên 30% sát thương.');
      if(id==='jade_apron')line('Hộ thân · Khiên tăng từ 10% lên 15% HP.');
      if(item){
        if(owner)line('Đang dùng · '+owner);
        const remove=item.owner===actor;
        button(inspect,remove?'Tháo ra':(owner?'Chuyển cho ':'Trang bị cho ')+hero.name,()=>void run(()=>service.equipGear(id,remove?null:actor),'harvest'));
      }else{
        const can=gold>=spec.cost&&essence>=spec.essence;
        button(inspect,'Rèn · '+spec.cost+' vàng + '+spec.essence+' tinh hoa',()=>void run(()=>service.craftGear(id),'harvest'),!can);
        if(!can)line('Bán cá lấy vàng. Hạ boss Tháp lần đầu để nhận tinh hoa.');
      }
      button(inspect,'Đến Tháp',()=>go('tower'),false,true);
    } else {
      const skills=[hero.skill1,hero.skill2,hero.ultimate];
      if(!['0','1','2'].includes(selected))selected='0';
      for(const [i,ability] of skills.entries()){
        const choice=add(String(i),ability.label,i===2?'Tuyệt kỹ':'Chiêu '+(i+1));
        choice.querySelector('i')!.remove();
        stamp(choice,['weapon','amulet','relic'][i]!);
      }
      const skill=skills[Number(selected)]!;
      const rank=village.ranks[actor]??1;
      const cost=rankCost(rank);
      title('essence',skill.label);
      line('Rừng · '+Math.round(skill.power/100)+'% công mỗi nhịp'+(skill.status?' · '+effects[skill.status]:'')+(skill.heal?' · Hồi '+skill.heal+' HP':''));
      line('Bậc '+rank+'/'+MAX_RANK+' · Tăng 7,5% sát thương kỹ năng Rừng và 3% sức mạnh nguyên tố Tháp mới mỗi bậc thêm. Học chiêu Tháp ở bảng Linh Ấn.');
      button(inspect,rank===MAX_RANK?'Đã tối đa':'Nâng bậc · '+cost.gold+' vàng + '+cost.essence+' tinh hoa',()=>void run(()=>service.rankUp(actor),'harvest'),rank>=MAX_RANK||gold<cost.gold||essence<cost.essence);
    }
    panel.remember([tab,actor,selected].join('/'));
  }
  draw();
}
