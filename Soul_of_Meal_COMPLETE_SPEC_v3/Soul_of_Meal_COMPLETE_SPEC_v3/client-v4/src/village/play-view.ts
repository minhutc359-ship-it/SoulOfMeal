import { ResultPause } from '../../../client/src/render/resultPause.js';
import rattle from '../../../client/assets/audio/sfx_skill_ready.ogg';
import { atStove, atPier, landing, addSpice } from './station.ts';
import { stamp } from './art.ts';
import { animateOverlay, fxOverlay } from '../fx/scene.js';
import { FixedClock } from '../core/clock.ts';
import { STAT_NAMES, SUPPER_VALUES } from './supper.ts';

import { FISH, PONDS, QUALITY, RECIPES, SEASONINGS } from './content.ts';

import { Cooking } from './cooking.ts';
import { Fishing } from './fishing.ts';

import { button, node } from './dom.ts';
import type { Panel } from './dom.ts';

function clocked(signal: AbortSignal, step: (ticks: number) => void, draw: (milliseconds: number) => boolean) {
  const clock = new FixedClock();
  let previous = performance.now();
  let frame = 0;
  function refresh(now: number) {
    if (signal.aborted) return;
    const delta = document.hidden ? 0 : now - previous;
    clock.advance(delta, step);
    previous = now;
    if (draw(delta)) frame = requestAnimationFrame(refresh);
  }
  frame = requestAnimationFrame(refresh);
  signal.addEventListener('abort', () => cancelAnimationFrame(frame), { once: true });
}

function activityEffects(host: HTMLElement, ids: string[], panel: Panel) {
  const canvas = fxOverlay(host, 480, 230);
  return animateOverlay(canvas, ids, {
    signal: panel.signal,
    reduced: panel.snapshot.save.settings.reducedMotion === true || matchMedia('(prefers-reduced-motion: reduce)').matches,
  });
}

function gauge(parent: HTMLElement, name: string) {
  const line = node(parent, 'div', '', 'village-gauge');
  node(line, 'span', name);
  const bar = node(line, 'meter');
  bar.min = 0;
  bar.max = 100;
  bar.setAttribute('aria-label', name);
  const amount = node(line, 'small');
  return (value: number) => {
    bar.value = Math.max(0, Math.min(100, value));
    amount.textContent = `${Math.max(0, Math.min(100, value))}%`;
  };
}

export function cookingView(panel: Panel, assisted: { value: boolean }) {
  const { host, service, snapshot, run, signal } = panel;
  const order = snapshot.village.cooking;
  if (!order) return atStove(panel, assisted);
  const game = new Cooking(order.seed, assisted.value);
  let phase: ReturnType<Cooking['snapshot']>['phase'] | undefined;
  const plate = node(host, 'article', '', 'village-card activity-card');
  node(plate, 'h3', `Đang nấu ${RECIPES[order.recipe].name}`);
  const stage = node(plate, 'div', '', 'activity-effect');
  const task=node(plate,'div','','field-hud');
  const result=node(stage,'div','','dish-result');
  stamp(result,order.recipe);
  result.hidden=true;
  const recipe=RECIPES[order.recipe];
  const pieces=Object.keys(recipe.ingredients);
  const work=node(stage,'div','','chop-pieces');
  for(const id of pieces)stamp(work,id);

  const cues = { prep: 'impacts/hit-spark', heat: 'water/bubbles',
    season: 'pickups/collect-burst', done: 'pickups/collect-burst' };
  const fx = activityEffects(stage, Object.values(cues), panel);
  const center = { x: 240, y: 116 };
  let activeFx: string | number | undefined;
  let previousCuts = 0;
  let previousSeasoning = 0;
  const tip = node(task, 'p');
  const knife = gauge(task, 'Nhịp sơ chế');
  const fire = gauge(task, 'Nhiệt độ');
  const gauges = [...plate.querySelectorAll<HTMLElement>('.village-gauge')];
  const cut = button(task, 'Sơ chế', () => game.cut());
  const stove = node(task, 'div', '', 'village-tools');
  button(stove, 'Bớt lửa', () => game.adjustHeat(-1), assisted.value, true);
  button(stove, 'Thêm lửa', () => game.adjustHeat(1), assisted.value);
  const spices = node(task, 'div', '', 'village-tools');
  for (const [i, spice] of SEASONINGS.entries()) {
    const jar=button(spices, spice, ()=>{game.season(i);landing(panel,stage,spice);panel.chime('plant');}, false, true);
    addSpice(jar,i);
  }
  const save = button(task, 'Cất món vào túi', () => void run(() => service.finishRecipe(order.id, game.snapshot().quality)));
  const cancel=button(plate, 'Hủy và trả nguyên liệu', () => void run(() => service.cancelRecipe(order.id)), false, true);


  cancel.classList.add('exit-task');
  const progress=node(task,'div','','spice-progress');
  const benefit=node(task,'strong');
  let swipe=0;
  stage.onpointerdown=e=>{swipe=e.clientY;stage.setPointerCapture(e.pointerId);};
  stage.onpointerup=e=>{
    if(phase==='prep')game.cut();
    else if(phase==='heat'&&!assisted.value && Math.abs(swipe-e.clientY)>15) game.adjustHeat(swipe>e.clientY?1:-1);
  };
  stage.style.touchAction='none';
  function draw() {
    const state = game.snapshot();
    const restoreFocus = plate.contains(document.activeElement) && phase !== state.phase;
    if (phase !== state.phase) {
      fx?.stop(activeFx);
      if (state.phase === 'heat' || state.phase === 'done') {
        activeFx = fx?.play(cues[state.phase], center, { durationScale: .72 });
      }
      plate.dataset.phase=state.phase;
      phase = state.phase;
      work.hidden=phase!=='prep';result.hidden=phase!=='done';
      if(phase==='heat')panel.chime('water');
      if(phase==='done') {
        panel.chime('catch');
        benefit.textContent='Tháp · +'+SUPPER_VALUES[recipe.bonus]*(state.quality+1)+' '+STAT_NAMES[recipe.bonus];
      }
    }
    if(state.cuts>previousCuts){
      panel.chime('cut');landing(panel,stage,pieces[previousCuts%pieces.length]!);
      fx?.play(cues.prep,center,{durationScale:.4});
    }
    if(state.phase==='season' && !progress.childElementCount){
      for(const spice of state.recipeOrder)stamp(progress,spice);
    }
    progress.hidden=state.phase!=='season';
    if(state.phase==='season') for(const [i,part] of [...progress.children].reverse().entries())part.classList.toggle('used',i<state.seasoning);
    if (state.seasoning > previousSeasoning) fx?.play(cues.season, center, { durationScale: .45 });
    previousCuts = state.cuts;
    previousSeasoning = state.seasoning;
    cut.hidden = gauges[0]!.hidden = state.phase !== 'prep';
    stove.hidden = gauges[1]!.hidden = state.phase !== 'heat';
    spices.hidden = state.phase !== 'season';
    save.hidden = state.phase !== 'done';
    if (state.phase === 'prep') {
      tip.textContent = `Sơ chế ${state.cuts}/3 · Chạm nồi khi nhịp gần 50%.`;
      knife(state.knife);
    }
    if (state.phase === 'heat') {
      tip.textContent = `Giữ lửa từ 40% đến 65% trong ${Math.ceil(state.heatTime)} giây nữa.${assisted.value?'':' Vuốt lên hoặc xuống trên nồi.'}`;
      fire(state.heat);
    }
    if (state.phase === 'season') tip.textContent = `Nêm theo thứ tự ${state.recipeOrder.join(' → ')}. Đã nêm ${state.seasoning}/3.`;
    if (state.phase === 'done') tip.textContent = `${QUALITY[state.quality]} · Cắt ${state.prepScore}% · Lửa ${state.heatScore}% · Nêm ${state.seasoningScore}/3${state.quality===2?' · Mở nấu nhanh':''}`;
    if (restoreFocus) {
      const next = state.phase === 'heat' ? stove.querySelector<HTMLButtonElement>('button:not(:disabled)')
        : state.phase === 'season' ? spices.querySelector<HTMLButtonElement>('button')
        : state.phase === 'done' ? save : cut;
      (next ?? plate.querySelector('button'))?.focus();
    }
    return state.phase !== 'done';
  }
  draw();
  clocked(signal, ticks => game.advance(ticks), draw);
}

export function fishingView(panel: Panel, assisted: { value: boolean }) {
  const { host, service, snapshot, run, signal } = panel;
  const order = snapshot.village.fishing;
  if (!order) return atPier(panel, assisted);
  const game = new Fishing(order.seed, order.pond, order.bait, assisted.value);
  const cue = new Audio(rattle);
  const configured = snapshot.save.settings.sfx;
  cue.volume = (typeof configured === 'number' && Number.isFinite(configured)
    ? Math.max(0, Math.min(1, configured / 100)) : .8) * .6;
  let notified = false;
  const ending = new ResultPause();
  const card = node(host, 'article', '', 'village-card activity-card fishing-activity');
  node(card, 'h3', PONDS[order.pond].name);
  const water = node(card, 'div', '', 'activity-effect');
  const task=node(card,'div','','field-hud');
  const bobber=stamp(water,'bobber');bobber.classList.add('float');
  const fish=stamp(water,'river_carp'); fish.classList.add('shadow-fish');
  const prize=node(water,'div','','dish-result');prize.hidden=true;
  const shout=node(water,'b','Cắn câu!','fish-bite');
  const still=host.closest('[data-still=true]');
  let elapsed=0,castX=.5;

  const cues = { wait: 'water/ripples', bite: 'water/splash', reel: 'water/ripples',
    catch: 'pickups/collect-burst', miss: 'water/drip' };
  const fx = activityEffects(water, Object.values(cues), panel);
  const center = { x: 240, y: 115 };
  let activeFx: string | number | undefined;
  const tip = node(task, 'p');
  const tension = gauge(task, 'Độ căng dây');
  const stamina = gauge(task, 'Sức cá');
  const meter = [...card.querySelectorAll<HTMLElement>('.village-gauge')];
  const cast = button(task, 'Thả phao', () => game.cast());
  const hook = button(task, 'Móc câu', () => game.hook());
  const reel = button(task, 'Giữ để kéo dây', () => {});
  const receipt = button(task, 'Cất cá vào túi', () => void run(() => service.finishFishing(order.id, game.snapshot().result)));
  const leave = button(card, 'Kết thúc lượt câu', () => void run(() => service.finishFishing(order.id, null)), false, true);
  leave.classList.add('exit-task');
  water.onpointerdown=e=>{
    const phase=game.snapshot().phase;
    if(phase==='aim'){
      const rect=water.getBoundingClientRect();
      castX=Math.min(.84,Math.max(.22,(e.clientX-rect.left)/rect.width));
      game.cast();
    }else if(phase==='bite')game.hook();
    else if(phase==='reel'){water.setPointerCapture(e.pointerId);game.reel(true);}
  };
  for(const event of ['pointerup','pointercancel','lostpointercapture'])water.addEventListener(event,()=>game.reel(false),{signal});
  water.style.touchAction='none';
  reel.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    event.preventDefault();
    reel.setPointerCapture(event.pointerId);
    game.reel(true);
  }, { signal });
  for (const eventType of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur'] as const) {
    reel.addEventListener(eventType, () => game.reel(false), { signal });
  }
  for (const [eventType, pressed] of [['keydown', true], ['keyup', false]] as const) {
    reel.addEventListener(eventType, event => {
      if (!['Space', 'Enter'].includes(event.code)) return;
      event.preventDefault();
      game.reel(pressed);
    }, { signal });
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) game.reel(false); }, { signal });
  signal.addEventListener('abort', () => cue.pause(), { once: true });

  function draw(delta = 0) {
    const state = game.snapshot();
    elapsed+=still?0:delta;
    const x=state.phase==='reel'?castX+Math.sin(elapsed*.006)*.055:castX;
    const y=state.phase==='aim'?44:state.phase==='bite'?53:state.phase==='reel'?46+(100-state.stamina)*.18:45+Math.sin(elapsed*.004)*1.6;
    center.x=state.phase==='done' && state.result ? 240 : x*480;
    center.y=state.phase==='done' && state.result ? 125 : y*2.3;
    bobber.style.left=x*100+'%';bobber.style.top=y+'%';
    fish.style.left=(x*100+(state.phase==='wait'?13:4)+Math.sin(elapsed*.007)*3)+'%';
    fish.style.top=y+4+'%';shout.style.left=x*100+'%';
    if (card.dataset.phase !== state.phase) {
      if(state.phase==='wait')panel.chime('water');
      if(state.result){stamp(prize,state.result);panel.chime('catch');}
      fx?.stop(activeFx);
      const effect = state.phase === 'done' ? (state.result ? cues.catch : cues.miss)
        : state.phase !== 'aim' ? cues[state.phase] : undefined;
      activeFx = effect ? fx?.play(effect, center, { seconds: 1 }) : undefined;
      card.dataset.phase = state.phase;
    }
    const endingNow = state.phase === 'done';
    const finished = endingNow && ending.ready(delta, Boolean(fx?.pending));
    prize.hidden=!endingNow||!state.result;
    cast.hidden = state.phase !== 'aim';
    hook.hidden = !['wait', 'bite'].includes(state.phase);
    hook.disabled = state.phase !== 'bite';
    reel.hidden = state.phase !== 'reel';
    receipt.hidden = !finished || !state.result;
    leave.hidden = endingNow && (!finished || Boolean(state.result));
    meter[0]!.hidden = !['aim', 'reel'].includes(state.phase);
    meter[1]!.hidden = state.phase !== 'reel';
    if (state.phase === 'aim') {
      meter[0]!.firstElementChild!.textContent = 'Lực thả phao';
      meter[0]!.querySelector('meter')!.setAttribute('aria-label', 'Lực thả phao');
      tension(state.power);
      tip.textContent = 'Chạm mặt nước khi lực cao để giảm độ căng ban đầu.';
    }
    if (state.phase === 'wait') tip.textContent = 'Chờ phao rung khi cá đến.';
    if (state.phase === 'bite') {
      tip.textContent = 'Cá cắn câu! Bấm Móc câu.';
      if (!notified && cue.volume > 0) { notified = true; void cue.play().catch(() => {}); }
    }
    if (state.phase === 'reel') {
      meter[0]!.firstElementChild!.textContent = 'Độ căng dây';
      meter[0]!.querySelector('meter')!.setAttribute('aria-label', 'Độ căng dây');
      tension(state.tension);
      stamina(state.stamina);
      tip.textContent = state.surge?'Cá giật mạnh! Thả tay khi dây gần 78%.':'Giữ để kéo · Duy trì 20–78% · Thả trước khi đứt dây.';
    }
    if (endingNow) tip.textContent = !finished ? 'Dây câu đang lắng…'
      : state.result ? `Đã câu được ${FISH[state.result].name}! Dùng nấu ${Object.values(RECIPES).find(r=>r.ingredients[state.result!])?.name}.` : 'Cá đã thoát. Có thể thử lượt mới.';
    return !finished;
  }
  draw();
  clocked(signal, ticks => game.advance(ticks), draw);
}
