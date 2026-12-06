import { takeCombatLoadout } from '../village/loadout.ts';
import { FixedClock } from '../core/clock.ts';
import type { Receipt, SaveStore } from '../core/save.ts';
import { combatAudio } from './audio.ts';
import { arenaView } from './arena-view.ts';
import { Combat } from './combat.ts';
import type { ArenaInput } from './combat.ts';
import { ADVENTURE_RULES, FIELD, SPIRITS, TIME_LIMIT, isSpirit } from './content.ts';
import type { Action, Encounter, SpiritId } from './content.ts';
import { canvasPoint, movementControls, PAD } from './input.ts';
import { adventureRewards, FOREST_REWARD, getSave, TRIAL_REWARD } from './progress.ts';

const KEY_ACTIONS: Record<string, Action> = {
  KeyJ: 'attack', KeyK: 'heavy', KeyQ: 'skill1', KeyE: 'skill2', KeyR: 'ultimate',
  Space: 'dash', KeyL: 'parry',
};
const ACTIONS = [
  ['attack', 'Đánh', 'J'], ['heavy', 'Đánh mạnh', 'K'], ['skill1', 'Kỹ năng I', 'Q'],
  ['skill2', 'Kỹ năng II', 'E'], ['ultimate', 'Tuyệt kỹ', 'R'], ['dash', 'Né', 'Space'], ['parry', 'Đỡ', 'L'],
] as const;

export function openArena(host: HTMLElement, saves: SaveStore, encounter: Encounter, onReturn: () => void) {
  const controller = new AbortController();
  const { signal } = controller;
  const save = getSave(saves);
  const owned = save.collection.filter(isSpirit);
  if (!owned.length) owned.push('chr_bunbo_holinh');
  const chosen = new Set(owned.slice(0, 4));
  const rewards = adventureRewards(saves);
  const rewardTableId = encounter === 'forest' ? FOREST_REWARD : TRIAL_REWARD;
  const heading = encounter === 'forest' ? 'Rừng Nguyên Liệu' : 'Võ đường Hỏa Linh';
  let attemptId: string | undefined;
  let audio: ReturnType<typeof combatAudio> | undefined;
  let battle: Combat | undefined;
  let view: Awaited<ReturnType<typeof arenaView>> | undefined;
  let animation = 0;
  let paused = false;
  let writing = false;
  let receipt: Receipt | undefined;
  const clock = new FixedClock();

  host.innerHTML = `
    <section class="adventure" aria-labelledby="arena-title">
      <header class="play-header">
        <div><p class="edition">Phiêu lưu</p><h2 id="arena-title" tabindex="-1"></h2></div>
        <button class="secondary" id="arena-back" type="button">Quay lại</button>
      </header>
      <div id="arena-lobby">
        <p>Chọn tối đa 4 Vị Linh. Vị Linh đầu tiên vào trận trước.</p>
        <fieldset id="arena-roster"><legend>Đội hình</legend></fieldset>
        <button id="arena-start" type="button">Vào trận</button>
      </div>
      <p id="arena-message" role="status"></p>
      <div id="arena-stage" hidden>
        <div class="arena-top">
          <span id="arena-wave"></span><span id="arena-time"></span>
          <button class="secondary" id="arena-audio" type="button" aria-pressed="false">Tắt âm</button>
          <button class="secondary" id="arena-pause" type="button" aria-pressed="false">Tạm dừng</button>
        </div>
        <canvas id="arena-canvas" width="480" height="270" tabindex="0" aria-label="Đấu trường, nhấn WASD để di chuyển"></canvas>
        <div class="arena-hud">
          <strong id="fighter-name"></strong><span id="fighter-vitals"></span>
        </div>
        <div class="arena-controls">
          ${PAD}
          <div id="arena-actions">${ACTIONS.map(([id, label, key]) => `
            <button type="button" data-action="${id}"><span>${label}</span><kbd>${key}</kbd></button>`).join('')}</div>
        </div>
        <div id="arena-party" aria-label="Đổi Vị Linh"></div>
        <p class="help-line">WASD hoặc phím mũi tên để di chuyển. Chạm mục tiêu để hướng đòn đánh. Vùng cảnh báo nét đứt có thể đỡ.</p>
      </div>
      <div id="arena-result" hidden>
        <h3 id="arena-result-title"></h3><p id="arena-receipt"></p>
        <button id="arena-retry-save" hidden type="button">Lưu lại kết quả</button>
        <button id="arena-replay-export" class="secondary" type="button">Tải dữ liệu trận đánh</button>
        <button id="arena-again" type="button">Thử lại</button>
      </div>
    </section>`;
  const get = <T extends HTMLElement = HTMLElement>(id: string) => host.querySelector<T>(`#${id}`)!;
  const canvas = get<HTMLCanvasElement>('arena-canvas');
  const info = get('arena-message');
  const start = get<HTMLButtonElement>('arena-start');
  const back = get<HTMLButtonElement>('arena-back');
  const pause = get<HTMLButtonElement>('arena-pause');
  const mute = get<HTMLButtonElement>('arena-audio');
  const again = get<HTMLButtonElement>('arena-again');
  const retrySave = get<HTMLButtonElement>('arena-retry-save');
  const actionButtons = [...get('arena-actions').querySelectorAll<HTMLButtonElement>('button')];
  const party = get('arena-party');

  get('arena-title').textContent = heading;
  get('arena-title').focus();
  for (const id of owned) {
    const label = document.createElement('label');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.value = id;
    box.checked = chosen.has(id);
    label.append(box, document.createTextNode(SPIRITS[id].name));
    get('arena-roster').append(label);
    box.addEventListener('change', () => {
      if (box.checked && chosen.size >= 4) {
        box.checked = false;
        info.textContent = 'Đội hình tối đa 4 Vị Linh.';
      } else {
        if (box.checked) chosen.add(id);
        else chosen.delete(id);
        info.textContent = '';
      }
      start.disabled = chosen.size === 0;
    }, { signal });
  }

  const dispatch = (input: ArenaInput) => !paused && battle?.dispatch(input);
  const clear = movementControls(get('arena-stage'), signal,
    point => { battle?.dispatch({ type: 'move', direction: point }); },
    () => Boolean(battle && !battle.snapshot().outcome && !paused), code => {
      if (KEY_ACTIONS[code]) return Boolean(dispatch({ type: 'action', action: KEY_ACTIONS[code] }));
      if (/^Digit[1-4]$/.test(code)) return Boolean(dispatch({ type: 'switch', slot: Number(code.at(-1)) - 1 }));
      return false;
    });

  function togglePause() {
    if (!battle || battle.snapshot().outcome) return;
    paused = !paused;
    if (paused) audio?.stop();
    clear();
    clock.reset();
    pause.textContent = paused ? 'Tiếp tục' : 'Tạm dừng';
    pause.setAttribute('aria-pressed', String(paused));
    info.textContent = paused ? 'Trận đấu đang tạm dừng.' : '';
    if (!paused) canvas.focus();
  }

  window.addEventListener('keydown', event => {
    if (event.code === 'Escape' && battle && !battle.snapshot().outcome) togglePause();
  }, { signal });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !paused && battle && !battle.snapshot().outcome) togglePause();
  }, { signal });
  pause.addEventListener('click', togglePause, { signal });
  mute.addEventListener('click', () => {
    audio?.toggle();
    syncMute();
  }, { signal });
  function syncMute() {
    mute.textContent = audio?.muted ? 'Bật âm' : 'Tắt âm';
    mute.setAttribute('aria-pressed', String(Boolean(audio?.muted)));
  }
  canvas.addEventListener('pointerdown', event => {
    if (!battle || paused || event.button !== 0) return;
    const point = canvasPoint(canvas, event);
    const from = battle.snapshot().position;
    dispatch({ type: 'aim', direction: { x: point.x - from.x, y: point.y - from.y } });
    dispatch({ type: 'action', action: 'attack' });
  }, { signal });
  for (const button of actionButtons) button.addEventListener('click', () => {
    dispatch({ type: 'action', action: button.dataset.action as Action });
  }, { signal });

  function renderHud(state: ReturnType<Combat['snapshot']>) {
    const fighter = state.party[state.slot]!;
    const spirit = SPIRITS[fighter.id];
    get('arena-wave').textContent = `Đợt ${state.wave}/${state.totalWaves}`;
    get('arena-time').textContent = `${Math.ceil((TIME_LIMIT - state.tick) / 30)} giây`;
    get('fighter-name').textContent = spirit.name;
    get('fighter-vitals').textContent = `HP ${fighter.hp}/${fighter.maxHp ?? spirit.maxHp} · Thể lực ${Math.floor(fighter.stamina)} · Năng lượng ${fighter.energy}%`;
    for (const button of actionButtons) {
      const action = button.dataset.action as Action;
      const left = (fighter.cooldowns[action] ?? 0) - state.tick;
      const skill = action === 'skill1' || action === 'skill2' || action === 'ultimate' ? spirit[action] : null;
      const label = skill?.label ?? ACTIONS.find(item => item[0] === action)![1];
      const text = left > 0 ? `${label} · ${Math.ceil(left / 30)}s` : label;
      const span = button.querySelector('span')!;
      if (span.textContent !== text) span.textContent = text;
      button.disabled = Boolean(state.outcome) || paused || left > 0 || (skill?.energy ?? 0) > fighter.energy;
    }
    [...party.querySelectorAll('button')].forEach((button, index) => {
      button.setAttribute('aria-pressed', String(index === state.slot));
      button.disabled = paused || Boolean(state.outcome) || state.party[index]!.hp === 0;
    });
  }

  async function settle() {
    if (!battle || !attemptId || writing || receipt) return;
    const state = battle.snapshot();
    if (!state.outcome) return;
    const id = attemptId;
    writing = true;
    back.disabled = again.disabled = retrySave.disabled = true;
    try {
      const hash = await rewards.finish(id, ADVENTURE_RULES, {
        result: state.outcome, defeated: state.defeated, ticks: state.tick, damageTaken: state.damageTaken,
        replayHash: battle.replay().hash,
      });
      receipt = await rewards.grantReward({ attemptId: id, rewardTableId, rulesVersion: ADVENTURE_RULES, outcomeHash: hash });
      const labels = { gold: 'vàng', experience: 'XP', essence: 'tinh hoa', item: 'thảo mộc rừng' };
      get('arena-receipt').textContent = receipt.lines.length
        ? receipt.lines.map(line => `+${line.amount} ${labels[line.kind]}`).join(' · ') : 'Đã lưu kết quả lượt đấu.';
      retrySave.hidden = true;
    } catch {
      retrySave.hidden = false;
      get('arena-receipt').textContent = 'Chưa lưu được kết quả. Có thể thử lưu lại.';
    } finally {
      writing = false;
      back.disabled = again.disabled = retrySave.disabled = false;
    }
  }

  function showResult() {
    const state = battle!.snapshot();
    if (!state.outcome) return;
    get('arena-result').hidden = false;
    get('arena-result-title').textContent = state.outcome === 'won' ? 'Chiến thắng'
      : state.outcome === 'lost' ? 'Đội hình đã kiệt sức' : 'Hết thời gian';
    pause.disabled = true;
    if (state.outcome === 'won') audio?.play('victory');
    clear();
    info.textContent = '';
    void settle();
  }

  async function begin() {
    if (!chosen.size || start.disabled || signal.aborted) return;
    start.disabled = true;
    audio?.dispose();
    audio = combatAudio(save.settings.sfx);
    syncMute();
    paused = false;
    receipt = undefined;
    pause.disabled = false;
    pause.setAttribute('aria-pressed', 'false');
    pause.textContent = 'Tạm dừng';
    get('arena-result').hidden = true;
    retrySave.hidden = true;
    get('arena-receipt').textContent = '';
    cancelAnimationFrame(animation);
    view?.dispose();
    view = undefined;
    battle = undefined;
    get('arena-stage').hidden = true;
    info.textContent = 'Đang chuẩn bị đấu trường…';
    const ids: SpiritId[] = [...chosen];
    const id = crypto.randomUUID();
    const seed = crypto.getRandomValues(new Uint32Array(1))[0]!;
    try {
      const loaded = await arenaView(canvas, ids, encounter === 'forest', save.settings.reducedMotion === true ||
        matchMedia('(prefers-reduced-motion: reduce)').matches);
      if (signal.aborted) { loaded.dispose(); return; }
      view = loaded;
      back.disabled = true;
      const loadout = await rewards.begin({ id, seed, modeId: encounter, rewardTableId, rulesVersion: ADVENTURE_RULES },
        draft => encounter === 'forest' ? takeCombatLoadout(draft, ids) : {});
      if (signal.aborted) { await rewards.abandon(id); return; }
      attemptId = id;
      const match = new Combat(seed, encounter, ids, loadout);
      battle = match;
      party.replaceChildren(...ids.map((spiritId, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'secondary';
        button.textContent = `${index + 1} · ${SPIRITS[spiritId].name}`;
        button.addEventListener('click', () => dispatch({ type: 'switch', slot: index }), { signal });
        return button;
      }));
      get('arena-lobby').hidden = true;
      get('arena-stage').hidden = false;
      info.textContent = '';
      clock.reset();
      let previous = performance.now();
      const frame = (now: number) => {
        const delta = Math.min(100, now - previous);
        previous = now;
        if (!paused) clock.advance(delta, ticks => match.advance(ticks));
        const snapshot = match.snapshot();
        const events = match.drainEvents();
        loaded.events(events, snapshot);
        for (const event of events) {
          if (event.type === 'tell') audio?.play('warning');
          if (event.type === 'hit' && event.amount > 0) audio?.play('impact');
          if (event.type === 'defense' && event.action === 'parry') audio?.play('guard');
        }
        const phase = events.find(event => event.type === 'phase');
        if (phase) info.textContent = `Nấm Vương chuyển sang pha ${phase.phase}.`;
        loaded.render(snapshot, delta, paused);
        renderHud(snapshot);
        if (snapshot.outcome) showResult();
        else animation = requestAnimationFrame(frame);
      };
      canvas.focus();
      animation = requestAnimationFrame(frame);
    } catch {
      if (!signal.aborted) info.textContent = 'Chưa mở được đấu trường. Hãy thử vào trận lại.';
      if (view) { view.dispose(); view = undefined; }
      audio?.dispose();
    } finally {
      start.disabled = chosen.size === 0;
      back.disabled = false;
    }
  }

  retrySave.addEventListener('click', () => void settle(), { signal });
  start.addEventListener('click', () => void begin(), { signal });
  again.addEventListener('click', () => {
    if (writing) return;
    if (!receipt && attemptId) void rewards.abandon(attemptId).catch(() => {});
    void begin();
  }, { signal });
  get('arena-replay-export').addEventListener('click', () => {
    if (!battle) return;
    const blob = new Blob([JSON.stringify(battle.replay())], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'soul-of-meal-tran-dau.json';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, { signal });

  function dispose() {
    controller.abort();
    audio?.dispose();
    cancelAnimationFrame(animation);
    view?.dispose();
    if (attemptId && !battle?.snapshot().outcome) void rewards.abandon(attemptId).catch(() => {});
  }
  back.addEventListener('click', () => {
    if (writing) return;
    dispose();
    onReturn();
  }, { signal });

  return dispose;
}
