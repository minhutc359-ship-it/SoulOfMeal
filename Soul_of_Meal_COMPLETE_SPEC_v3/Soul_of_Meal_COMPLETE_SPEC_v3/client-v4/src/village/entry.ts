import tavern from './art/tavern.webp';
import lilia from './art/lilia.webp';
import { stamp } from './art.ts';
import { waitingForSupper } from './invitations.ts';
import { portraits } from '../adventure/art.ts';
import { guidance, validParcel } from './supper.ts';
import { CROPS } from './content.ts';
import type { Panel, Place } from './dom.ts';
import water from '../../../client/assets/audio/sfx_element_water_impact.ogg';
import plant from '../../../client/assets/audio/sfx_footstep_leaves_a.ogg';
import cut from '../../../client/assets/audio/sfx_hit.ogg';
import tap from '../../../client/assets/audio/sfx_ui_confirm.ogg';
import reward from '../../../client/assets/audio/sfx_skill_ready.ogg';
import kitchen from './art/kitchen.webp';
import garden from './art/garden.webp';
import harbor from './art/river.webp';
import village from '../../../client/assets/original/scenes/village_merchant.webp';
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
  restaurant: { name: 'Quán Vạn Vị', cover: tavern },
  bag: { name: 'Túi đồ', cover: village },
};
export type VillageTab = keyof typeof tabs;

export function mountVillage(root: HTMLElement, saves: SaveStore, onExit: (save: Save) => void,
  initialTab: VillageTab = 'garden', toTower?: () => void) {
  const service = new VillageService(saves);
  const controller = new AbortController();
  let view: AbortController | undefined;
  let selected: VillageTab = initialTab;
  let working = false;
  const farmPreference = { crop: 'scallion' as Crop, spot:-1,from:-1 };
  const sounds={water,plant,cut,tap,catch:reward};
  const channels=Object.fromEntries(Object.entries(sounds).map(([key,url])=>[key,new Audio(url)]));
  const reduced=getSave(saves).settings.reducedMotion===true || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const volume=getSave(saves).settings.sfx;
  const chime:Panel['chime']=(name)=>{
    const clip=channels[name]!;
    clip.volume=.38*(typeof volume==='number'?Math.max(0,Math.min(100,volume))/100:.8);
    if(!clip.volume)return;
    clip.currentTime=0;void clip.play().catch(()=>{});
  };
  let focus='',noticeTimer=0;
  const waiter={table:-1,from:-1,orders:''};
  async function leaveCounter() {
    if(selected!=='restaurant')return true;
    const shift=service.snapshot().village.restaurant;
    if(!shift?.open || !shift.manual || shift.pausedAt!==undefined) return true;
    working=true;
    try {await service.pauseShift(shift.id,true);return !controller.signal.aborted;}
    catch {notice.textContent='Không thể giữ bàn. Hãy thử lại.';return false;}
    finally {working=false;}
  }
  const go=async(place:Place, id='')=>{
    if(working)return;
    if(place!==selected && !await leaveCounter())return;
    if(place==='tower'){toTower?.();return;}
    focus=id;
    if(place==='garden'&&Object.hasOwn(CROPS,id))farmPreference.crop=id as Crop;
    selected=place;
    notice.textContent='';
    render();
    heading.focus({preventScroll:true});
  };
  const cookAssist = { value: false };
  const fishAssist = { value: false };
  const { rollback, capped } = service.snapshot();
  const section = node(root, 'section', '', 'adventure village-life');
  const hero = node(section, 'header', '', 'village-cover');
  const top = node(hero, 'div', '', 'village-cover-actions');
  section.dataset.still=String(reduced);
  const guide=node(section,'dialog','','lilia-guide');
  const story=button(top,'',()=>{
    const [title,line,destination]=guidance(getSave(saves));
    guide.replaceChildren();
    const guest=waitingForSupper(getSave(saves))[0];
    const img=node(guide,'img');img.src=guest?portraits[guest.actor]:lilia;img.alt=guest?.person??'Lilia';
    const script=node(guide,'div');
    node(script,'b',guest?guest.person+' · Tầng '+guest.floor:'LILIA   •   BẾP TRƯỞNG');
    node(script,'h3',title);node(script,'p',line);
    button(script,destination==='tower'?'Lên Tháp':tabs[destination].name,()=>{guide.close();go(destination,guest?.recipe);});
    button(script,'Để sau',()=>guide.close(),false,true);
    guide.showModal();
  });
  story.className='quest-orb';
  node(story,'img').src=lilia;
  const caption=node(story,'span');
  const back=button(top, 'Quay lại', async () => { if (!working && await leaveCounter()) onExit(getSave(saves)); }, false, true);
  top.prepend(back);
  back.classList.add('village-exit');
  const cues = { plant: 'nature/healing-bloom', water: 'water/splash',
    harvest: 'pickups/collect-burst', service: 'ui/coin-collect' };
  const fxCanvas = fxOverlay(section, 480, 270);
  const fx = animateOverlay(fxCanvas, Object.values(cues), {
    signal: controller.signal,
    reduced: getSave(saves).settings.reducedMotion === true || matchMedia('(prefers-reduced-motion: reduce)').matches,
  });
  const heading = node(hero, 'h2');
  heading.tabIndex = -1;
  const purse=node(hero,'div','','v-purse');
  stamp(purse,'gold');
  const gold = node(purse, 'p');
  const gem=node(purse,'div');stamp(gem,'essence');const count=node(gem,'strong');
  const nav = node(section, 'nav', '', 'village-nav');
  nav.setAttribute('aria-label', 'Sinh hoạt làng');
  const notice = node(section, 'p', '', 'village-note');
  notice.setAttribute('role', 'status');
  const host = node(section, 'fieldset', '', 'village-content');
  const depart=button(nav,'Lên Tháp',()=>go('tower'));
  depart.hidden=!toTower; stamp(depart,'lotus_charm');
  section.addEventListener('click',e=>{
    if((e.target as HTMLElement).closest('button:enabled'))chime('tap');
  },{signal:controller.signal});
  host.setAttribute('aria-label', 'Hoạt động đang chọn');
  const buttons = new Map<VillageTab, HTMLButtonElement>();

  if (rollback || capped) notice.textContent = rollback ? 'Đồng hồ thiết bị đã lùi. Tiến độ theo giờ vẫn được giữ.'
    : 'Đã tính tối đa 8 giờ khi bạn vắng mặt.';

  for (const [key, item] of Object.entries(tabs)) {
    const tab = key as VillageTab;
    buttons.set(tab, button(nav, item.name, () => {
      if (working || selected === tab) return;
      go(tab);
    }, false, true));
    stamp(buttons.get(tab)!,({garden:'sprout',kitchen:'herb_broth',fishing:'river_carp',restaurant:'ginger_rice',bag:'bag'})[tab]);
  }

  nav.append(depart);
  const run: Run = async (task, effect) => {
    if (working || controller.signal.aborted) return false;
    working = true;
    const active = document.activeElement;
    const keyboardFocus = active?.matches(':focus-visible');
    host.disabled = true;
    const plot = active instanceof HTMLElement ? active.closest<HTMLElement>('[data-plot]')?.dataset.plot : undefined;
    const rect = active instanceof HTMLElement ? active.getBoundingClientRect():null;
    const bounds=section.getBoundingClientRect();
    try {
      const result = await task();
      if (controller.signal.aborted) return false;
      notice.textContent = result.message;
      clearTimeout(noticeTimer);
      noticeTimer=window.setTimeout(()=>{notice.textContent='';},3500);
      host.disabled = false;
      if (result.ok) {
        if (effect) {
          chime(effect==='harvest'?'catch':effect);
          if(rect) fx?.play(cues[effect], {x:480*(rect.left+rect.width/2-bounds.left)/bounds.width,y:270*(rect.top+rect.height*.47-bounds.top)/bounds.height},{durationScale:.65});
        }
        const restoreFocus = host.contains(active);
        render();
        if (restoreFocus) {
          const next = plot ? host.querySelector(`[data-plot="${plot}"]`) : host;
          const control = [...(next?.querySelectorAll<HTMLButtonElement>('button:enabled') ?? [])]
            .find(candidate => !candidate.closest('[hidden]'));
          if(keyboardFocus)(control ?? heading).focus({preventScroll:true});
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
    if(notice.parentElement!==section) section.insertBefore(notice,host);
    host.replaceChildren();
    const snapshot = service.snapshot();
    heading.textContent = tabs[selected].name;
    section.style.backgroundImage=`url("${tabs[selected].cover}")`;
    section.dataset.place=selected;
    count.textContent=String(snapshot.save.profile.essence);
    count.title='Tinh hoa · dùng rèn đồ và tăng bậc';
    caption.textContent=guidance(snapshot.save)[0];
    const visitor=waitingForSupper(snapshot.save)[0];
    story.querySelector('img')!.src=visitor?portraits[visitor.actor]:lilia;
    story.setAttribute('aria-label',(visitor?.person??'Lilia')+' · '+caption.textContent);
    depart.dataset.packed=String(validParcel(snapshot.save.quest.parcel));
    gold.textContent = `${snapshot.save.profile.gold} vàng`;
    for (const [id, control] of buttons) {
      if (id === selected) control.setAttribute('aria-current', 'page');
      else control.removeAttribute('aria-current');
    }
    const panel:Panel = { host, service, snapshot, run, signal: view.signal, go, focus, remember:id=>{focus=id;},chime };
    if (selected === 'garden') farmView(panel, farmPreference);
    if (selected === 'kitchen') cookingView(panel, cookAssist);
    if (selected === 'fishing') fishingView(panel, fishAssist);
    if (selected === 'restaurant') {
      restaurantView(panel,waiter);
      host.querySelector('.inn:not(.inn-locked) .inn-bar')?.prepend(notice);
    }
    if (selected === 'bag') bagView(panel);
  }

  function updateTimers() {
    if (working || document.hidden) return;
    try {
      const { save, village: state, time } = service.snapshot();
      // The transaction itself may have expired a table during a late drop.
      if(selected==='restaurant' && state.restaurant && [...host.querySelectorAll<HTMLElement>('[data-seat]')].some(
        seat=>seat.dataset.state!==state.restaurant?.orders[Number(seat.dataset.seat)]?.status
      )) {
        render();
        return;
      }
      for (const timer of host.querySelectorAll<HTMLElement>('[data-harvest-at]')) {
        const left = Number(timer.dataset.harvestAt) - time;
        if(left<=0) {
          const card=timer.closest<HTMLElement>('[data-plot]')!;
          card.dataset.growth='ripe';
        } else if(left<Number(timer.dataset.duration)*.5) timer.closest<HTMLElement>('[data-plot]')!.dataset.growth='leaf';
        timer.textContent = left > 0 ? `Chín sau ${seconds(left)}` : 'Có thể thu hoạch';
      }
      const batch=host.querySelector<HTMLButtonElement>('[data-harvest-batch]');
      if(batch && time>=Number(batch.dataset.harvestBatch)){
        batch.hidden=false;
        host.querySelector<HTMLElement>('.farm-tools>span')!.hidden=true;
      }
      for (const control of host.querySelectorAll<HTMLButtonElement>('[data-unlock-at]')) {
        control.disabled = Number(control.dataset.unlockAt) > time;
      }
      for (const timer of host.querySelectorAll<HTMLElement>('[data-order-at]')) {
        timer.textContent = `Gọi món sau ${seconds(Number(timer.dataset.orderAt) - time)}`;
      }
      for(const timer of host.querySelectorAll<HTMLElement>('[data-deadline]')){
        const left=Number(timer.dataset.deadline)-time;
        timer.textContent=seconds(left);
        timer.dataset.urgent=String(left<=10000);
      }
      const orderDue = state.restaurant?.open && state.restaurant.pausedAt===undefined && state.restaurant.orders.some(order =>
        state.restaurant?.manual ? order.status==='waiting' && order.deadline<=time :
        (order.status === 'waiting' && order.readyAt <= time) || (order.status === 'blocked' && order.deadline <= time));
      if (orderDue) {
        working = true;
        void service.sync().then(() => {
          if (controller.signal.aborted) return;
          if (selected === 'restaurant' && getSave(saves).profile.gold > save.profile.gold) {
            fx?.play(cues.service, { x: 240, y: 150 }, { durationScale: .65 });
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
    clearTimeout(noticeTimer);
    for(const sound of Object.values(channels))sound.pause();
    controller.abort();
    view?.abort();
    window.clearInterval(heartbeat);
    section.remove();
  };
}
