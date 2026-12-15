import { ResultPause } from '../../../client/src/render/resultPause.js';
import { displayButton } from '../core/display.ts';
import { musicScene } from '../core/music.ts';
import { takeCombatLoadout } from '../village/loadout.ts';
import { FixedClock } from '../core/clock.ts';
import type { Receipt, SaveStore } from '../core/save.ts';
import { combatAudio, skillCue } from './audio.ts';
import { assistAttack, closestTarget, practiceLoadout } from './assist.ts';
import { arenaView } from './arena-view.ts';
import { arenaAppearance, artwork, elementIcons, portraits } from './art.ts';
import { CHALLENGE_BOSSES, CHALLENGE_LEVELS, CHALLENGE_RULES, challengeScore } from './challenge-content.ts';
import { challengeLobby } from './challenge-lobby.ts';
import { BOSS_REWARD, bossRewards, firstClearReceipt } from './challenge-rewards.ts';
import { Combat, direction } from './combat.ts';
import type { ArenaInput } from './combat.ts';
import { ADVENTURE_RULES, ENEMIES, FIELD, OBSTACLES, SPIRITS, isSpirit } from './content.ts';
import type { Action, Encounter, Point, SpiritId } from './content.ts';
import { canvasPoint, movementControls, PAD } from './input.ts';
import { adventureRewards, FOREST_REWARD, getSave, stage as questStage, storyRewardId, storyStep, TRIAL_REWARD } from './progress.ts';

import { CAMPAIGN_RULES, isCampaignRegion } from './formations.ts';
import { CHAPTERS, isStoryRegion } from './story-content.ts';
import { mountReplay } from './replay-view.ts';

const KEY_ACTIONS: Record<string, Action> = {
  KeyJ: 'attack', KeyK: 'heavy', KeyQ: 'skill1', KeyE: 'skill2', KeyR: 'ultimate',
  Space: 'dash', KeyL: 'parry',
};
const ACTIONS = [
  ['attack', 'Đánh', 'J', '⚔'], ['heavy', 'Đánh mạnh', 'K', '✸'], ['skill1', 'Kỹ năng I', 'Q', ''],
  ['skill2', 'Kỹ năng II', 'E', ''], ['ultimate', 'Tuyệt kỹ', 'R', ''], ['dash', 'Né', 'Space', '»'], ['parry', 'Đỡ', 'L', '⬟'],
] as const;
const roman = ['I', 'II', 'III'];

function renderRadar(ctx: CanvasRenderingContext2D, state: ReturnType<Combat['snapshot']>) {
  ctx.clearRect(0, 0, FIELD.w, FIELD.h);
  ctx.fillStyle = '#697e6d66';
  for (const rock of OBSTACLES) ctx.fillRect(rock.x, rock.y, rock.w, rock.h);
  ctx.strokeStyle = '#b1aa7280';
  ctx.lineWidth = 3;
  ctx.strokeRect(FIELD.x1, FIELD.y1, FIELD.x2 - FIELD.x1, FIELD.y2 - FIELD.y1);
  for (const enemy of state.enemies) {
    if (enemy.hp <= 0) continue;
    const size = enemy.kind === 'boss' ? 24 : 15;
    ctx.fillStyle = '#ff916e';
    ctx.fillRect(enemy.position.x - size / 2, enemy.position.y - size / 2, size, size);
  }
  ctx.fillStyle = '#b9ffda';
  ctx.fillRect(state.position.x-10,state.position.y-10,20,20);
}

export function openArena(host: HTMLElement, saves: SaveStore, encounter: Encounter, onReturn: () => void) {
  const controller = new AbortController();
  const { signal } = controller;
  const save = getSave(saves);
  const owned = save.collection.filter(isSpirit);
  if (!owned.length) owned.push('chr_bunbo_holinh');
  const chosen = new Set(owned.slice(0, 4));
  const isBossChallenge = encounter === 'challenge';
  const region = isStoryRegion(encounter) ? encounter : undefined;
  musicScene(encounter === 'forest' ? 'forest' : 'village');
  const chapter = region ? CHAPTERS[region] : undefined;
  const rewards = isBossChallenge ? bossRewards(saves) : adventureRewards(saves);
  const rewardTableId = isBossChallenge ? BOSS_REWARD : region ? storyRewardId(region) : encounter === 'forest' ? FOREST_REWARD : TRIAL_REWARD;
  const campaign = isCampaignRegion(encounter);
  const rulesVersion = isBossChallenge ? CHALLENGE_RULES : campaign ? CAMPAIGN_RULES : ADVENTURE_RULES;
  const heading = chapter?.boss.name ?? (isBossChallenge ? 'Thử thách Boss' : encounter === 'forest' ? 'Rừng Nguyên Liệu' : 'Võ đường Hỏa Linh');
  const reduced = save.settings.reducedMotion === true || matchMedia('(prefers-reduced-motion: reduce)').matches;
  let challenge: ReturnType<ReturnType<typeof challengeLobby>['read']> | undefined;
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
    <section class="field-shell arena-shell" aria-labelledby="arena-title"
      style="--field-art: url('${isBossChallenge ? artwork.forest : arenaAppearance(encounter).art}')">
      <div id="arena-stage" class="field-stage" hidden>
        <canvas id="arena-canvas" class="field-canvas" width="960" height="540" tabindex="0"
          aria-label="Đấu trường. Dùng WASD hoặc phím mũi tên để di chuyển."></canvas>
        <div class="arena-hud">
          <div class="fighter-card">
            <img id="fighter-portrait" alt="">
            <div class="fighter-readout">
              <strong id="fighter-name"></strong>
              <span id="fighter-vitals"></span>
              <div class="fighter-meters" aria-hidden="true">
                <span class="meter hp"><i></i></span>
                <span class="meter stamina"><i></i></span>
                <span class="meter energy"><i></i></span>
              </div>
            </div>
          </div>
          <div class="tactics">
            <canvas id="arena-radar" width="96" height="54" aria-hidden="true"></canvas>
            <button type="button" id="arena-assist" aria-pressed="false" title="Đứng yên để tự đánh thường khi có mục tiêu trong tầm." ${isBossChallenge ? 'hidden' : ''}>Tự đánh</button>
          </div>
        </div>
        <div class="arena-objective">
          <div class="arena-round"><strong id="arena-wave"></strong><span id="arena-time"></span><small id="arena-remaining" aria-live="polite" ${campaign ? '' : 'hidden'}></small></div>
          <div id="arena-boss" hidden>
            <strong id="arena-boss-phase"></strong><span class="meter"><i></i></span>
            <span id="arena-boss-tip" hidden></span>
          </div>
        </div>
        ${PAD}
        <div id="arena-actions" aria-label="Đòn đánh và kỹ năng">
          ${ACTIONS.map(([id, label, key, icon]) => `
            <button type="button" data-action="${id}" aria-label="${label}">
              ${icon ? `<span class="action-icon" aria-hidden="true">${icon}</span>` : '<img alt="" class="action-icon">'}
              <span class="action-cooldown" aria-hidden="true"></span>
              <span class="action-key" aria-hidden="true" ${id === 'skill1' ? 'data-skill="I"'
                : id === 'skill2' ? 'data-skill="II"' : id === 'ultimate' ? 'data-skill="✦"' : ''}>${key === 'Space' ? '␣' : key}</span>
            </button>`).join('')}
        </div>
        <div id="arena-party" aria-label="Đổi Vị Linh"></div>
        <p id="arena-help" class="field-hint">Kéo cần để di chuyển · Kéo nút kỹ năng để ngắm, thả để tung chiêu.</p>
        <div id="arena-paused" class="field-banner" hidden>
          <strong>Trận đấu tạm dừng</strong><span>Nhấn Esc hoặc chọn Tiếp tục.</span>
        </div>
      </div>
      <header class="field-top">
        <h2 id="arena-title" tabindex="-1"></h2>
        <div class="field-toolbar">
          ${displayButton()}
          <button id="arena-audio" type="button" aria-pressed="false" hidden>Tắt âm</button>
          <button id="arena-pause" type="button" aria-pressed="false" hidden>Tạm dừng</button>
          <button id="arena-back" type="button">Quay lại</button>
        </div>
      </header>
      <div id="arena-lobby" class="field-menu">
        ${isBossChallenge ? '<div id="boss-lobby"></div>' : ''}
        <p>Chọn tối đa 4 Vị Linh. Vị Linh đầu tiên vào trận trước.</p>
        ${encounter === 'training' ? '<p class="practice-tip">Mỗi Vị Linh có sẵn một tuyệt kỹ (R). Đợi quái đến gần rồi tung chiêu. Bật Tự đánh để đánh thường khi đứng yên.</p>' : ''}
        <fieldset id="arena-roster"><legend>Đội hình</legend></fieldset>
        <button id="arena-start" type="button">Vào trận</button>
      </div>
      <p id="arena-message" class="field-message" role="status"></p>
      <div id="arena-result" class="field-menu" hidden>
        <h3 id="arena-result-title" tabindex="-1"></h3>
        <p id="boss-score" hidden></p><p id="arena-receipt" role="status"></p>
        <p id="boss-first-receipt" hidden></p>
        <div class="actions">
          <button id="arena-again" type="button">Thử lại</button>
          ${chapter ? '<button id="arena-continue-story" type="button" hidden>Tiếp tục hành trình</button>' : ''}
          <button id="arena-retry-save" hidden type="button">Lưu lại kết quả</button>
          ${isBossChallenge ? '<button id="arena-settings" class="secondary" type="button">Đổi thiết lập</button>' : ''}
          <button id="arena-replay-view" class="secondary" type="button">Xem lại trận</button>
          <button id="arena-replay-export" class="secondary" type="button">Tải dữ liệu trận đánh</button>
        </div>
      </div>
      <dialog class="replay-dialog" id="arena-replay" aria-labelledby="replay-title">
        <div class="replay-top"><h3 id="replay-title">Phát lại trận đấu</h3>
          <form method="dialog"><button class="secondary" autofocus>Đóng phát lại</button></form>
        </div>
        <canvas width="480" height="270" aria-label="Diễn biến trận đấu"></canvas>
        <progress value="0" max="1" aria-label="Tiến trình phát lại"></progress>
        <div class="replay-controls">
          <button id="replay-toggle" class="secondary" type="button">Tạm dừng phát</button>
          <button id="replay-restart" class="secondary" type="button">Phát từ đầu</button>
          <label>Tốc độ <select aria-label="Tốc độ phát">
            <option value="1">1×</option><option value="2">2×</option><option value="4">4×</option>
          </select></label>
        </div>
        <p id="replay-status" role="status"></p>
      </dialog>
    </section>`;
  const get = <T extends HTMLElement = HTMLElement>(id: string) => host.querySelector<T>(`#${id}`)!;
  const settings = isBossChallenge ? challengeLobby(get('boss-lobby'), saves, signal) : undefined;
  const replay = mountReplay(get<HTMLDialogElement>('arena-replay'), signal, reduced);
  const root = host.querySelector<HTMLElement>('.arena-shell')!;
  const lobby = get('arena-lobby');
  const result = get('arena-result');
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
  const assist = get<HTMLButtonElement>('arena-assist');
  let automatic = false;
  assist.addEventListener('click', () => {
    if (isBossChallenge || paused || !battle || battle.snapshot().outcome) return;
    automatic = !automatic;
    assist.setAttribute('aria-pressed', String(automatic));
    assist.textContent = automatic ? 'Tự đánh ✓' : 'Tự đánh';
    canvas.focus();
  }, { signal });
  const radar = get<HTMLCanvasElement>('arena-radar').getContext('2d');
  radar?.scale(.2, .2);
  const portrait = get<HTMLImageElement>('fighter-portrait');
  const meters = [...host.querySelectorAll<HTMLElement>('.fighter-meters i')];
  const stage = get('arena-stage');
  const intro = get('arena-help');
  let lastSpirit: SpiritId | undefined;
  let aiming: { id: number; button: HTMLButtonElement; action: Action; start: Point; vector: Point | null } | undefined;

  get('arena-title').textContent = heading;
  get('arena-title').focus();
  for (const id of owned) {
    const label = document.createElement('label');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.value = id;
    box.checked = chosen.has(id);
    const image = new Image();
    image.src = portraits[id];
    image.alt = '';
    label.append(box, image, document.createTextNode(SPIRITS[id].name));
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

  const dispatch = (input: ArenaInput) => {
    const accepted = !paused && battle?.dispatch(input);
    if (accepted && input.type === 'switch') clearAim();
    return accepted;
  };
  const clear = movementControls(stage, signal,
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
    clearAim();
    stage.toggleAttribute('data-paused', paused);
    get('arena-paused').hidden = !paused;
    clock.reset();
    pause.textContent = paused ? 'Tiếp tục' : 'Tạm dừng';
    pause.setAttribute('aria-pressed', String(paused));
    renderHud(battle.snapshot());
    if (paused) pause.focus();
    else canvas.focus();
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
    dispatch({ type: 'aim', direction: { x: point.x * FIELD.w / canvas.width - from.x, y: point.y * FIELD.h / canvas.height - from.y } });
    dispatch({ type: 'action', action: 'attack' });
  }, { signal });
  function clearAim() {
    if (!aiming) return;
    const { button, id } = aiming;
    aiming = undefined;
    delete button.dataset.aiming;
    if (button.hasPointerCapture(id)) button.releasePointerCapture(id);
  }

  function chooseTarget(action: Action) {
    const ability = battle?.abilityFor(action);
    if (battle && ability) return closestTarget(battle.snapshot(), ability);
  }

  function moveAim(event: PointerEvent) {
    if (aiming?.id !== event.pointerId) return;
    const x = event.clientX - aiming.start.x;
    const y = event.clientY - aiming.start.y;
    aiming.vector = Math.hypot(x, y) >= 10 ? direction({ x, y }) : null;
  }

  window.addEventListener('blur', clearAim, { signal });
  window.addEventListener('resize', clearAim, { signal });
  signal.addEventListener('abort', clearAim, { once: true });
  for (const button of actionButtons) {
    const action = button.dataset.action as Action;
    const targeted = action !== 'dash' && action !== 'parry';
    button.addEventListener('click', event => {
      if (!targeted || event.detail === 0) dispatch({ type: 'action', action });
    }, { signal });
    if (!targeted) continue;
    button.addEventListener('pointerdown', event => {
      if (aiming || !battle || paused || button.disabled || event.button !== 0) return;
      aiming = { id: event.pointerId, action, button, start: { x: event.clientX, y: event.clientY }, vector: null };
      button.dataset.aiming = 'true';
      button.setPointerCapture(event.pointerId);
    }, { signal });
    button.addEventListener('pointermove', moveAim, { signal });
    button.addEventListener('pointerup', event => {
      if (aiming?.id !== event.pointerId) return;
      moveAim(event);
      const vector = aiming.vector;
      clearAim();
      if (button.disabled || paused) return;
      const target = vector ?? chooseTarget(action);
      if (target && battle?.abilityFor(action)?.shape !== 'circle') dispatch({ type: 'aim', direction: target });
      dispatch({ type: 'action', action });
    }, { signal });
    for (const type of ['pointercancel', 'lostpointercapture'] as const) {
      button.addEventListener(type, event => { if (aiming?.id === event.pointerId) clearAim(); }, { signal });
    }
  }

  function renderHud(state: ReturnType<Combat['snapshot']>) {
    assist.disabled = paused || Boolean(state.outcome);
    const fighter = state.party[state.slot]!;
    const spirit = SPIRITS[fighter.id];
    const maxHp = fighter.maxHp ?? spirit.maxHp;
    get('arena-wave').textContent = challenge ? CHALLENGE_LEVELS[challenge.choice.difficulty].name
      : `Đợt ${state.wave}/${state.totalWaves}`;
    if (campaign) {
      const remaining = state.enemies.filter(enemy => enemy.hp > 0).length;
      const label = remaining ? `Còn ${remaining} địch` : 'Đã dọn đợt';
      const readout = get('arena-remaining');
      if (readout.textContent !== label) readout.textContent = label;
    }
    const seconds = Math.ceil(((battle?.timeLimit ?? 0) - state.tick) / 30);
    get('arena-time').textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    if (lastSpirit !== fighter.id) {
      lastSpirit = fighter.id;
      portrait.src = portraits[fighter.id];
      get('fighter-name').textContent = spirit.name;
    }
    get('fighter-vitals').textContent = `HP ${fighter.hp}/${maxHp} · TL ${Math.floor(fighter.stamina)} · NL ${fighter.energy}%`;
    [fighter.hp / maxHp, fighter.stamina / 100, fighter.energy / 100].forEach((value, index) => {
      meters[index]!.style.transform = `scaleX(${value})`;
    });
    if (radar) renderRadar(radar, state);
    const boss = state.enemies.find(enemy => enemy.kind === 'boss' && enemy.hp > 0);
    get('arena-boss').hidden = !boss;
    if (boss) {
      const kit = chapter?.boss ?? (challenge ? CHALLENGE_BOSSES[challenge.choice.boss] : undefined);
      const guard = state.tick < (boss.guardUntil ?? 0);
      get('arena-boss-phase').textContent = `${kit?.name ?? ENEMIES.boss.name} · Pha ${roman[boss.phase - 1]}`;
      const bar = get('arena-boss');
      bar.toggleAttribute('data-guard', guard);
      bar.querySelector('i')!.style.transform = `scaleX(${boss.hp / (boss.maxHp ?? ENEMIES.boss.hp)})`;
      const tip = get('arena-boss-tip');
      tip.hidden = !kit;
      if (kit) tip.textContent = guard ? 'Đang chuyển pha' : ('tips' in kit ? kit.tips : kit.tells)[boss.phase - 1]!;
    }
    actionButtons.forEach((button, index) => {
      const [action, fallback, key] = ACTIONS[index]!;
      const ability = battle?.abilityFor(action);
      const label = ability?.label ?? fallback;
      if (button.getAttribute('aria-label') !== label) {
        button.setAttribute('aria-label', label);
        button.title = `${label} (${key})`;
      }
      const icon = button.querySelector('img');
      if (icon && icon.getAttribute('src') !== elementIcons[spirit.element]) icon.src = elementIcons[spirit.element];
      const left = Math.max(0, (fighter.cooldowns[action] ?? 0) - state.tick);
      const duration = ability?.cooldown ?? (action === 'dash' ? 15 : 10);
      const countdown = button.querySelector('.action-cooldown')!;
      const text = left ? (left >= 30 ? String(Math.ceil(left / 30)) : (left / 30).toFixed(1)) : '';
      if (countdown.textContent !== text) countdown.textContent = text;
      button.style.setProperty('--recharge', `${360 * left / duration}deg`);
      const low = (ability?.energy ?? 0) > fighter.energy ||
        (ability?.stamina ?? (action === 'dash' ? 25 : action === 'parry' ? 15 : 0)) > fighter.stamina;
      button.toggleAttribute('data-low', low);
      button.disabled = Boolean(state.outcome) || paused || left > 0 || low;
      if (button.disabled && aiming?.button === button) clearAim();
    });
    [...party.querySelectorAll('button')].forEach((button, index) => {
      const member = state.party[index]!;
      button.setAttribute('aria-pressed', String(index === state.slot));
      button.disabled = paused || Boolean(state.outcome) || member.hp === 0;
      button.toggleAttribute('data-down', member.hp === 0);
      button.querySelector('i')!.style.transform = `scaleX(${member.hp / (member.maxHp ?? SPIRITS[member.id].maxHp)})`;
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
      receipt = await rewards.finishAndGrant(id, rulesVersion, {
        result: state.outcome, defeated: state.defeated, ticks: state.tick, damageTaken: state.damageTaken,
        replayHash: battle.replay().hash,
        ...(challenge ? { choice: challenge.choice, day: challenge.day, runId: id } : {}),
      });
      const labels = { gold: 'vàng', experience: 'XP', essence: 'tinh hoa', item: 'thảo mộc rừng' };
      const lines = (payment: Receipt) => payment.lines.map(line => `+${line.amount} ${labels[line.kind]}`).join(' · ');
      get('arena-receipt').textContent = receipt.lines.length ? lines(receipt)
        : challenge && state.outcome === 'won' ? 'Đã lưu điểm. Hôm nay đã hết lượt thưởng thường.'
        : 'Đã lưu kết quả lượt đấu.';
      if (challenge) {
        const first = firstClearReceipt(getSave(saves), challenge.choice, id);
        if (first) {
          get('boss-first-receipt').textContent = `Thưởng hạ boss lần đầu · ${lines(first)}`;
          get('boss-first-receipt').hidden = false;
        }
      }
      retrySave.hidden = true;
      if (region && storyStep(getSave(saves), region) === 'report') {
        get('arena-continue-story').hidden = false;
        again.hidden = true;
      }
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
    result.hidden = false;
    result.style.setProperty('--result-art', `url('${state.outcome === 'won' ? artwork.victory : artwork.defeat}')`);
    stage.inert = true;
    get('arena-result-title').textContent = state.outcome === 'won' ? 'Chiến thắng'
      : state.outcome === 'lost' ? 'Đội hình đã kiệt sức' : 'Hết thời gian';
    pause.disabled = true;
    get('arena-result-title').focus();
    if (state.outcome === 'won') audio?.play('victory');
    clear();
    info.textContent = '';
    if (challenge) {
      const time = (state.tick / 30).toFixed(1);
      const score = state.outcome === 'won' ? challengeScore(challenge.choice, state.tick, state.damageTaken) : 0;
      const localized = new Intl.NumberFormat('vi-VN').format(score);
      get('boss-score').textContent = `${localized} điểm · ${time} giây · Chịu ${state.damageTaken} sát thương`;
      get('boss-score').hidden = false;
      if (!challenge.ranked) get('arena-receipt').textContent = 'Lượt luyện thử miễn phí.';
    }
    void settle();
  }

  async function begin() {
    if (!chosen.size || start.disabled || signal.aborted) return;
    start.disabled = true;
    challenge = settings?.read();
    musicScene(challenge || region ? 'epic_boss_battle' : 'adventure_battle');
    if (settings) settings.fieldset.disabled = true;
    audio?.dispose();
    audio = combatAudio(save.settings.sfx);
    syncMute();
    paused = false;
    clearAim();
    stage.inert = false;
    stage.removeAttribute('data-paused');
    intro.hidden = false;
    get('arena-paused').hidden = true;
    pause.hidden = mute.hidden = true;
    receipt = undefined;
    pause.disabled = false;
    pause.setAttribute('aria-pressed', 'false');
    pause.textContent = 'Tạm dừng';
    result.hidden = true;
    get('boss-score').hidden = get('boss-first-receipt').hidden = true;
    retrySave.hidden = true;
    get('arena-receipt').textContent = '';
    cancelAnimationFrame(animation);
    view?.dispose();
    view = undefined;
    battle = undefined;
    attemptId = undefined;
    stage.hidden = true;
    info.textContent = 'Đang chuẩn bị đấu trường…';
    const ids: SpiritId[] = [...chosen];
    const id = crypto.randomUUID();
    const seed = crypto.getRandomValues(new Uint32Array(1))[0]!;
    try {
      const look = arenaAppearance(encounter, challenge?.choice);
      const loaded = await arenaView(canvas, ids, encounter, reduced, challenge?.choice);
      if (signal.aborted) { loaded.dispose(); return; }
      view = loaded;
      back.disabled = true;
      const recorded = !challenge || challenge.ranked;
      const loadout = recorded ? await rewards.begin({ id, seed, modeId: encounter, rewardTableId, rulesVersion },
        draft => {
          if (challenge && questStage(draft) !== 'completed') throw new Error('Boss rewards are locked');
          if (region && storyStep(draft, region) !== 'battle') throw new Error('Story encounter is locked');
          if (encounter === 'training') return practiceLoadout(ids);
          return encounter === 'forest' || region ? takeCombatLoadout(draft, ids) : {};
        }) : {};
      if (signal.aborted) { if (recorded) await rewards.abandon(id); return; }
      attemptId = recorded ? id : undefined;
      const match = new Combat(seed, encounter, ids, loadout, rulesVersion, challenge?.choice);
      root.toggleAttribute('data-reduced', reduced);
      root.style.setProperty('--field-art', `url('${look.art}')`);
      battle = match;
      party.replaceChildren(...ids.map((spiritId, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('aria-label', `Đổi sang ${SPIRITS[spiritId].name}`);
        button.title = `${SPIRITS[spiritId].name} (${index + 1})`;
        button.innerHTML = `<img src="${portraits[spiritId]}" alt=""><span aria-hidden="true">${index + 1}</span><b class="meter" aria-hidden="true"><i></i></b>`;
        button.addEventListener('click', () => dispatch({ type: 'switch', slot: index }), { signal });
        return button;
      }));
      lobby.hidden = true;
      stage.hidden = pause.hidden = mute.hidden = false;
      info.textContent = '';
      clock.reset();
      let previous = performance.now();
      const ending = new ResultPause();
      let hudTick = -1;
      const frame = (now: number) => {
        const delta = Math.min(100, now - previous);
        previous = now;
        if (!paused) clock.advance(delta, ticks => {
          if (!automatic || aiming) return match.advance(ticks);
          for (let i = 0; i < ticks; i++) {
            assistAttack(match);
            match.advance(1);
          }
        });
        const snapshot = match.snapshot();
        const events = match.drainEvents();
        loaded.events(events, snapshot);
        for (const event of events) {
          if (event.type === 'tell' && snapshot.enemies.some(enemy => enemy.kind === 'boss' && enemy.id === event.enemy)) audio?.play('warning');
          if (event.type === 'release' && snapshot.cast) {
            const spirit = SPIRITS[snapshot.party[snapshot.slot]!.id];
            audio?.play(skillCue(spirit.element, snapshot.cast.action), snapshot.cast.action === 'attack' ? 1.16 : 1);
          }
          if (event.type === 'projectile' && event.hostile) audio?.play(skillCue(look.shotElement, 'skill1'), .86);
          if (event.type === 'hit' && event.amount > 0) audio?.play('impact');
          if (event.type === 'defense' && event.action === 'parry') audio?.play('guard');
        }
        const ability = aiming && match.abilityFor(aiming.action);
        const guide = aiming && ability ? { ability,
          dir: direction(aiming.vector ?? closestTarget(snapshot, ability) ?? snapshot.aim) } : undefined;
        const waiting = loaded.render(snapshot, document.hidden ? 0 : delta, paused, guide);
        if (snapshot.outcome) pause.disabled = true;
        if (snapshot.tick !== hudTick) {
          hudTick = snapshot.tick;
          if (!intro.hidden && hudTick >= 150) intro.hidden = true;
          renderHud(snapshot);
        }
        if (snapshot.outcome && ending.ready(document.hidden ? 0 : delta, waiting)) showResult();
        else animation = requestAnimationFrame(frame);
      };
      renderHud(match.snapshot());
      canvas.focus();
      animation = requestAnimationFrame(frame);
    } catch {
      if (!signal.aborted) {
        lobby.hidden = false;
        info.textContent = 'Chưa mở được đấu trường. Hãy thử vào trận lại.';
      }
      if (view) { view.dispose(); view = undefined; }
      audio?.dispose();
    } finally {
      start.disabled = chosen.size === 0;
      if (settings) settings.fieldset.disabled = false;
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
  get('arena-replay-view').addEventListener('click', () => {
    if (battle) void replay(battle.replay());
  }, { signal });
  if (settings) get('arena-settings').addEventListener('click', () => {
    if (writing) return;
    if (!receipt && attemptId) void rewards.abandon(attemptId).catch(() => {});
    view?.dispose();
    view = undefined;
    battle = undefined;
    attemptId = undefined;
    result.hidden = stage.hidden = pause.hidden = mute.hidden = true;
    lobby.hidden = false;
    settings.refresh();
    get('arena-title').focus();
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
    if (attemptId && !receipt) void rewards.abandon(attemptId).catch(() => {});
  }
  function leave() {
    if (writing) return;
    dispose();
    onReturn();
  }
  back.addEventListener('click', leave, { signal });
  if (region) get('arena-continue-story').addEventListener('click', leave, { signal });

  return dispose;
}
