import { ResultPause } from '../../../client/src/render/resultPause.js';
import rattle from '../../../client/assets/audio/sfx_skill_ready.ogg';
import kitchen from '../../../client/assets/original/scenes/village_kitchen.webp';
import harbor from '../../../client/assets/original/scenes/harbor.webp';
import { animateOverlay, fxOverlay } from '../fx/scene.js';
import { FixedClock } from '../core/clock.ts';
import { hasItems } from '../core/inventory.ts';
import { stage } from '../adventure/progress.ts';
import { FISH, PONDS, QUALITY, RECIPES, SEASONINGS, itemName, mealId } from './content.ts';
import type { Pond, RecipeId } from './content.ts';
import { Cooking } from './cooking.ts';
import { Fishing } from './fishing.ts';
import { canCook } from './service.ts';
import { button, checkbox, newid, node, seed, selector } from './dom.ts';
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
  const canvas = fxOverlay(host, 240, 92);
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
  if (!order) {
    const toggle = checkbox(host, 'Bật hỗ trợ canh thời điểm và giữ lửa');
    toggle.checked = assisted.value;
    toggle.onchange = () => { assisted.value = toggle.checked; };
    const cards = node(host, 'div', '', 'village-cards');
    for (const [id, spec] of Object.entries(RECIPES)) {
      const recipe = id as RecipeId;
      const card = node(cards, 'article', '', 'village-card recipe-card');
      node(card, 'h3', `${spec.icon} ${spec.name}`);
      node(card, 'p', Object.entries(spec.ingredients).map(([item, qty]) =>
        `${itemName(item)} ${snapshot.save.inventory.stacks[item] ?? 0}/${qty}`).join(' · '));
      const locked = !canCook(snapshot.save, recipe);
      const count = ([0, 1, 2] as const).reduce<number>((total, quality) =>
        total + (snapshot.save.inventory.stacks[mealId(recipe, quality)] ?? 0), 0);
      node(card, 'small', locked ? 'Tìm công thức trong Chương I' : `${count} phần trong túi`);
      button(card, `Nấu ${spec.name}`, () => void run(() => service.reserveRecipe(recipe, newid(), seed())),
        locked || !hasItems(snapshot.save, spec.ingredients));
    }
    return;
  }

  const game = new Cooking(order.seed, assisted.value);
  let phase: ReturnType<Cooking['snapshot']>['phase'] | undefined;
  const plate = node(host, 'article', '', 'village-card activity-card');
  node(plate, 'h3', `Đang nấu ${RECIPES[order.recipe].name}`);
  const stage = node(plate, 'div', '', 'activity-effect');
  stage.style.backgroundImage = `url("${kitchen}")`;
  const cues = { prep: 'impacts/hit-spark', heat: 'fire/campfire',
    season: 'pickups/collect-burst', done: 'ui/achievement' };
  const fx = activityEffects(stage, Object.values(cues), panel);
  const center = { x: 120, y: 72 };
  let activeFx: string | number | undefined;
  let previousCuts = 0;
  let previousSeasoning = 0;
  const tip = node(plate, 'p');
  const knife = gauge(plate, 'Nhịp sơ chế');
  const fire = gauge(plate, 'Nhiệt độ');
  const gauges = [...plate.querySelectorAll<HTMLElement>('.village-gauge')];
  const cut = button(plate, 'Sơ chế', () => game.cut());
  const stove = node(plate, 'div', '', 'village-tools');
  button(stove, 'Bớt lửa', () => game.adjustHeat(-1), assisted.value, true);
  button(stove, 'Thêm lửa', () => game.adjustHeat(1), assisted.value);
  const spices = node(plate, 'div', '', 'village-tools');
  for (const [i, spice] of SEASONINGS.entries()) button(spices, spice, () => game.season(i), false, true);
  const save = button(plate, 'Cất món vào túi', () => void run(() => service.finishRecipe(order.id, game.snapshot().quality)));
  button(plate, 'Hủy và trả nguyên liệu', () => void run(() => service.cancelRecipe(order.id)), false, true);

  function draw() {
    const state = game.snapshot();
    const restoreFocus = plate.contains(document.activeElement) && phase !== state.phase;
    if (phase !== state.phase) {
      fx?.stop(activeFx);
      if (state.phase === 'heat' || state.phase === 'done') {
        activeFx = fx?.play(cues[state.phase], center, { durationScale: .72 });
      }
      phase = state.phase;
    }
    if (state.cuts > previousCuts) fx?.play(cues.prep, center, { durationScale: .4 });
    if (state.seasoning > previousSeasoning) fx?.play(cues.season, center, { durationScale: .45 });
    previousCuts = state.cuts;
    previousSeasoning = state.seasoning;
    cut.hidden = gauges[0]!.hidden = state.phase !== 'prep';
    stove.hidden = gauges[1]!.hidden = state.phase !== 'heat';
    spices.hidden = state.phase !== 'season';
    save.hidden = state.phase !== 'done';
    if (state.phase === 'prep') {
      tip.textContent = `Sơ chế ${state.cuts}/3. Bấm khi nhịp ở gần 50%.`;
      knife(state.knife);
    }
    if (state.phase === 'heat') {
      tip.textContent = `Giữ lửa từ 40% đến 65% trong ${Math.ceil(state.heatTime)} giây nữa.`;
      fire(state.heat);
    }
    if (state.phase === 'season') tip.textContent = `Nêm theo thứ tự ${state.recipeOrder.join(' → ')}. Đã nêm ${state.seasoning}/3.`;
    if (state.phase === 'done') tip.textContent = `Chất lượng ${QUALITY[state.quality]}.`;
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
  if (!order) {
    const pond = selector(host, 'Điểm câu', [['river', PONDS.river.name], ['spring',
      stage(snapshot.save) === 'completed' ? PONDS.spring.name : `${PONDS.spring.name} · Mở sau Chương I`]]);
    if (stage(snapshot.save) !== 'completed') pond.options[1]!.disabled = true;
    const bait = checkbox(host, 'Dùng 1 hành lá làm mồi');
    bait.disabled = !snapshot.save.inventory.stacks.scallion;
    const assistance = checkbox(host, 'Bật hỗ trợ móc câu và kéo dây');
    assistance.checked = assisted.value;
    assistance.onchange = () => { assisted.value = assistance.checked; };
    button(host, 'Chuẩn bị cần câu', () => void run(() => service.startFishing(pond.value as Pond, bait.checked, newid(), seed())));
    const collection = node(host, 'div', '', 'village-cards');
    node(host, 'p', 'Bến sông Lam có thể câu miễn phí. Mồi giúp giữ cá cắn câu lâu hơn.');
    for (const [key, fish] of Object.entries(FISH)) {
      const total = snapshot.village.caught[key as keyof typeof FISH] ?? 0;
      const card = node(collection, 'article', '', 'village-card item-card');
      node(card, 'strong', `${fish.icon} ${fish.name}`);
      node(card, 'span', total ? `Đã câu ${total}` : fish.rarity === 'rare' ? 'Hiếm' : 'Thường');
    }
    return;
  }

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
  water.style.backgroundImage = `url("${harbor}")`;
  const cues = { wait: 'water/ripples', bite: 'water/splash', reel: 'water/bubbles',
    catch: 'pickups/collect-burst', miss: 'water/drip' };
  const fx = activityEffects(water, Object.values(cues), panel);
  const center = { x: 120, y: 60 };
  let activeFx: string | number | undefined;
  const tip = node(card, 'p');
  const tension = gauge(card, 'Độ căng dây');
  const stamina = gauge(card, 'Sức cá');
  const meter = [...card.querySelectorAll<HTMLElement>('.village-gauge')];
  const cast = button(card, 'Thả phao', () => game.cast());
  const hook = button(card, 'Móc câu', () => game.hook());
  const reel = button(card, 'Giữ để kéo dây', () => {});
  const receipt = button(card, 'Cất cá vào túi', () => void run(() => service.finishFishing(order.id, game.snapshot().result)));
  const leave = button(card, 'Kết thúc lượt câu', () => void run(() => service.finishFishing(order.id, null)), false, true);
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
    if (card.dataset.phase !== state.phase) {
      fx?.stop(activeFx);
      const effect = state.phase === 'done' ? (state.result ? cues.catch : cues.miss)
        : state.phase !== 'aim' ? cues[state.phase] : undefined;
      activeFx = effect ? fx?.play(effect, center, { seconds: 1 }) : undefined;
      card.dataset.phase = state.phase;
    }
    const endingNow = state.phase === 'done';
    const finished = endingNow && ending.ready(delta, Boolean(fx?.pending));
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
      tip.textContent = 'Chọn lúc lực phao lên cao rồi thả.';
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
      tip.textContent = 'Giữ để kéo. Thả tay khi dây vượt 78%.';
    }
    if (endingNow) tip.textContent = !finished ? 'Dây câu đang lắng…'
      : state.result ? `Đã câu được ${FISH[state.result].name}!` : 'Cá đã thoát. Có thể thử lượt mới.';
    return !finished;
  }
  draw();
  clocked(signal, ticks => game.advance(ticks), draw);
}
