import { ResultPause } from '../../../client/src/render/resultPause.js';
import { displayButton } from '../core/display.ts';
import { FixedClock, localDay } from '../core/clock.ts';
import type { Save, SaveStore } from '../core/save.ts';
import { artwork, portraits } from '../adventure/art.ts';
import { combatAudio, skillCue } from '../adventure/audio.ts';
import { SPIRITS, isSpirit } from '../adventure/content.ts';
import { movementControls, PAD } from '../adventure/input.ts';
import { getSave, stage } from '../adventure/progress.ts';
import { BOSS_TICK, DASH_COOLDOWN, FIGHTERS, SURVIVAL_RULES, SURVIVAL_TICKS, UPGRADES, UPGRADE_IDS } from './content.ts';
import type { Upgrade } from './content.ts';
import { Survival } from './game.ts';
import { SURVIVAL_REWARD, survivalBest, survivalDaily, survivalRewards } from './rewards.ts';
import { survivalView } from './view.ts';
import '../adventure/play.css';
import '../adventure/field.css';
import './survival.css';

const points = new Intl.NumberFormat('vi-VN');

function duration(ticks: number) {
  const seconds = Math.ceil(ticks / 30);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export function mountSurvival(host: HTMLElement, saves: SaveStore, onExit: (save: Save) => void) {
  const controller = new AbortController();
  const { signal } = controller;
  const save = getSave(saves);
  const owned = save.collection.filter(isSpirit);
  if (!owned.length) owned.push('chr_bunbo_holinh');
  const rewards = survivalRewards(saves);
  const reduced = save.settings.reducedMotion === true || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clock = new FixedClock();
  let game: Survival | undefined;
  let view: Awaited<ReturnType<typeof survivalView>> | undefined;
  let audio: ReturnType<typeof combatAudio> | undefined;
  let previous = 0;
  let frame = 0;
  let attempt: string | undefined;
  let attemptDay = 0;
  let receipt = false;
  let paused = false;
  let opening = false;
  let saving = false;

  host.innerHTML = `
    <section class="field-shell survival-shell" aria-labelledby="survival-title" style="--field-art: url('${artwork.forest}')">
      <div id="survival-stage" class="field-stage" hidden>
        <canvas id="survival-canvas" class="field-canvas" width="480" height="270" tabindex="0"
          aria-label="Sân Sinh tồn. Dùng WASD hoặc phím mũi tên để di chuyển, Space để né."></canvas>
        <div class="arena-hud">
          <div class="fighter-card survival-fighter">
            <img id="survival-portrait" alt="">
            <div class="fighter-readout">
              <strong id="survival-fighter"></strong>
              <div class="survival-vital"><span>Máu</span><span id="survival-hp"></span></div>
              <span class="meter survival-hp-bar" aria-hidden="true"><i></i></span>
              <div class="survival-vital"><span id="survival-level"></span><span id="survival-xp"></span></div>
              <span class="meter survival-xp-bar" aria-hidden="true"><i></i></span>
            </div>
          </div>
        </div>
        <div class="arena-objective survival-objective">
          <div><strong id="survival-time"></strong><span id="survival-wave"></span></div>
          <div id="survival-boss" hidden><strong>Thủ Lĩnh Bào Tử</strong><span class="meter" aria-hidden="true"><i></i></span></div>
        </div>
        <p class="field-hint" id="survival-hint"></p>
        <div id="survival-build" aria-label="Kỹ năng đã chọn"></div>
        ${PAD}
        <button id="survival-dash" type="button" aria-label="Né"><span aria-hidden="true">»</span><small>Né</small></button>
        <div id="survival-paused" class="field-banner" hidden>
          <strong>Đang tạm dừng</strong><span>Chọn Tiếp tục để trở lại sân.</span>
        </div>
      </div>
      <header class="field-top">
        <h2 id="survival-title" tabindex="-1">Sinh tồn</h2>
        <div class="field-toolbar">
          ${displayButton()}
          <button id="survival-audio" type="button" aria-pressed="false" hidden>Tắt âm</button>
          <button id="survival-pause" type="button" aria-pressed="false" hidden>Tạm dừng</button>
          <button id="survival-back" type="button">Quay lại</button>
        </div>
      </header>
      <div id="survival-lobby" class="field-menu">
        <h3>Giữ Rừng Nguyên Liệu</h3>
        <p>Cầm cự 5 phút và hạ Thủ Lĩnh Bào Tử. Vị Linh tự đánh. Di chuyển để tránh quái và thu tinh thể XP, rồi chọn nâng cấp.</p>
        <div class="survival-choice">
          <img id="survival-choice-portrait" alt="">
          <div><label for="survival-choice">Vị Linh</label><select id="survival-choice">
            ${owned.map(id => `<option value="${id}">${SPIRITS[id].name}</option>`).join('')}
          </select></div>
        </div>
        <p id="survival-perk"></p><p id="survival-best" hidden></p>
        <div class="actions">
          <button id="survival-start" type="button">Luyện thử</button>
          <button id="survival-reward" class="secondary" type="button">Chơi có thưởng</button>
        </div>
        <p id="survival-rules"></p>
      </div>
      <div id="survival-result" class="field-menu" hidden>
        <h3 id="survival-result-title" tabindex="-1"></h3>
        <p id="survival-stats"></p>
        <p id="survival-receipt" role="status"></p>
        <div class="actions">
          <button id="survival-again" type="button">Về thiết lập</button>
          <button id="survival-retry" class="secondary" type="button" hidden>Thử lưu lại</button>
        </div>
      </div>
      <p id="survival-message" class="field-message" role="status"></p>
      <dialog id="survival-upgrades" aria-labelledby="survival-upgrade-title">
        <h3 id="survival-upgrade-title">Chọn nâng cấp</h3>
        <p>Trận tạm dừng cho đến khi bạn chọn.</p>
        <div id="survival-options"></div>
      </dialog>
    </section>`;
  const get = <T extends HTMLElement = HTMLElement>(id: string) => host.querySelector<T>(`#${id}`)!;
  const lobby = get('survival-lobby');
  const stageNode = get('survival-stage');
  const result = get('survival-result');
  const canvas = get<HTMLCanvasElement>('survival-canvas');
  const choice = get<HTMLSelectElement>('survival-choice');
  const pause = get<HTMLButtonElement>('survival-pause');
  const mute = get<HTMLButtonElement>('survival-audio');
  const dash = get<HTMLButtonElement>('survival-dash');
  const back = get<HTMLButtonElement>('survival-back');
  const start = get<HTMLButtonElement>('survival-start');
  const rewarded = get<HTMLButtonElement>('survival-reward');
  const again = get<HTMLButtonElement>('survival-again');
  const retry = get<HTMLButtonElement>('survival-retry');
  const message = get('survival-message');
  const options = get('survival-options');
  const dialog = get<HTMLDialogElement>('survival-upgrades');
  const hpBar = host.querySelector<HTMLElement>('.survival-hp-bar i')!;
  const xpBar = host.querySelector<HTMLElement>('.survival-xp-bar i')!;
  const boss = get('survival-boss');
  const bossBar = boss.querySelector('i')!;
  const controlsReady = () => Boolean(game && !game.outcome && !game.choices.length && !paused);
  const clear = movementControls(stageNode, signal, point => game?.steer(point), controlsReady,
    code => code === 'Space' && Boolean(game?.dash()));

  function setChoice() {
    const selected = choice.value;
    if (!isSpirit(selected)) return;
    get<HTMLImageElement>('survival-choice-portrait').src = portraits[selected];
    get('survival-perk').textContent = FIGHTERS[selected].perk;
  }

  function refreshLobby() {
    const current = getSave(saves);
    const unlocked = stage(current) === 'completed';
    const best = survivalBest(current);
    rewarded.disabled = !unlocked;
    get('survival-rules').textContent = unlocked
      ? `Còn ${survivalDaily(current, localDay()).remaining}/3 lượt thưởng hôm nay. Lượt kéo dài từ 1 phút có thể nhận thưởng.`
      : 'Hoàn thành Chương I để mở lượt có thưởng.';
    get('survival-best').hidden = !best;
    if (best) get('survival-best').textContent = `Kỷ lục ${points.format(best.score)} điểm · ${SPIRITS[best.fighter].name}`;
    setChoice();
  }

  function setPaused(value: boolean) {
    if (!game || game.outcome || dialog.open) return;
    paused = value;
    clock.reset();
    clear();
    if (paused) audio?.stop();
    stageNode.toggleAttribute('data-paused', paused);
    pause.setAttribute('aria-pressed', String(paused));
    pause.textContent = paused ? 'Tiếp tục' : 'Tạm dừng';
    get('survival-paused').hidden = !paused;
    renderHud(game);
    if (!paused) canvas.focus();
  }

  function renderHud(active: Survival) {
    get('survival-time').textContent = duration(SURVIVAL_TICKS - active.tick);
    get('survival-wave').textContent = `Đợt ${active.wave}/5`;
    get('survival-hp').textContent = `${active.player.hp}/${active.player.maxHp}`;
    get('survival-level').textContent = `Cấp ${active.level}`;
    get('survival-xp').textContent = `${Math.min(active.xp, active.xpGoal)}/${active.xpGoal} XP`;
    hpBar.style.transform = `scaleX(${active.player.hp / active.player.maxHp})`;
    xpBar.style.transform = `scaleX(${Math.min(1, active.xp / active.xpGoal)})`;
    boss.hidden = active.boss.hp <= 0;
    if (!boss.hidden) bossBar.style.transform = `scaleX(${active.boss.hp / active.boss.maxHp})`;
    const cooling = Math.max(0, active.player.dashReady - active.tick);
    dash.disabled = paused || Boolean(active.outcome) || cooling > 0;
    dash.querySelector('small')!.textContent = cooling ? `${(cooling / 30).toFixed(1)}s` : 'Né';
    dash.style.setProperty('--dash-charge', `${360 * (1 - cooling / DASH_COOLDOWN)}deg`);
    const hint = get('survival-hint');
    hint.hidden = active.tick > 240 && (active.tick < BOSS_TICK || active.tick >= BOSS_TICK + 150);
    hint.textContent = active.tick >= BOSS_TICK
      ? 'Thủ Lĩnh Bào Tử đã xuất hiện. Tránh vòng cảnh báo và hạ boss trước khi hết giờ.'
      : 'Tự đánh · Di chuyển để thu XP · Né bằng nút hoặc Space.';
  }

  function renderBuild(active: Survival) {
    get('survival-build').replaceChildren(...UPGRADE_IDS.filter(id => active.ranks[id]).map(id => {
      const badge = document.createElement('span');
      badge.textContent = `${UPGRADES[id].name} ${active.ranks[id]}`;
      badge.dataset.kind = UPGRADES[id].kind;
      return badge;
    }));
  }

  function offer(active: Survival) {
    const lead = get('survival-upgrade-title');
    lead.textContent = `Cấp ${active.level + 1} · Chọn nâng cấp`;
    options.replaceChildren(...active.choices.map((id, index) => {
      const option = UPGRADES[id];
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.upgrade = id;
      button.style.setProperty('--upgrade-color', option.color);
      button.innerHTML = `<strong>${index + 1} · ${option.name}</strong>
        <small>${option.kind === 'skill' ? 'Kỹ năng' : 'Nội tại'} · Cấp ${active.ranks[id] + 1}</small>
        <span>${option.description}</span>`;
      return button;
    }));
    if (!dialog.open) dialog.showModal();
    options.querySelector('button')?.focus();
  }

  function select(id: Upgrade) {
    if (!game?.choose(id)) return;
    renderHud(game);
    renderBuild(game);
    if (game.choices.length) { offer(game); return; }
    dialog.close();
    clock.reset();
    previous = performance.now();
    canvas.focus();
  }

  async function settle() {
    if (!game?.outcome || !attempt || saving || receipt) return;
    saving = true;
    back.disabled = again.disabled = retry.disabled = true;
    try {
      const payment = await rewards.finishAndGrant(attempt, SURVIVAL_RULES, { ...game.result(), day: attemptDay });
      const labels = { gold: 'vàng', experience: 'XP', essence: 'tinh hoa', item: 'vật phẩm' };
      get('survival-receipt').textContent = payment.lines.length
        ? payment.lines.map(line => `+${line.amount} ${labels[line.kind]}`).join(' · ')
        : 'Đã lưu điểm. Lượt này không có thưởng.';
      receipt = true;
      retry.hidden = true;
    } catch {
      get('survival-receipt').textContent = 'Chưa lưu được kết quả. Bạn có thể thử lại.';
      retry.hidden = false;
    } finally {
      saving = false;
      back.disabled = again.disabled = retry.disabled = false;
    }
  }

  function finish(active: Survival) {
    clear();
    pause.hidden = mute.hidden = true;
    stageNode.inert = true;
    result.hidden = false;
    result.style.setProperty('--survival-result-art', `url('${active.outcome === 'won' ? artwork.victory : artwork.defeat}')`);
    const title = get('survival-result-title');
    title.textContent = active.outcome === 'won' ? 'Giữ được khu rừng'
      : active.outcome === 'lost' ? 'Vị Linh đã kiệt sức' : 'Thủ Lĩnh Bào Tử sống sót';
    const stats = active.result();
    get('survival-stats').textContent = `${points.format(stats.score)} điểm · ${duration(stats.ticks)} · ${stats.kills} quái · Cấp ${stats.level}`;
    get('survival-receipt').textContent = attempt ? 'Đang lưu kết quả…' : 'Lượt luyện thử miễn phí.';
    if (active.outcome === 'won') audio?.play('victory');
    title.focus();
    void settle();
  }

  let playedMark = 0;
  let ending = new ResultPause();

  function animate(now: number) {
    const active = game!;
    const delta = Math.min(100, now - previous);
    previous = now;
    if (controlsReady()) {
      const before = active.tick;
      const warning = active.hazard.resolve;
      const hp = active.player.hp;
      clock.advance(delta, ticks => active.advance(ticks));
      if (active.tick !== before) {
        if (active.hazard.resolve !== warning && active.hazard.resolve) audio?.play('warning');
        if (active.player.hp < hp) audio?.play('impact');
        const element = SPIRITS[active.fighter].element;
        let latestMark = playedMark;
        for (const mark of active.marks) {
          latestMark = Math.max(latestMark, mark.serial);
          if (mark.serial <= playedMark || mark.until <= active.tick) continue;
          if (mark.kind === 'bolt') audio?.play(skillCue(element, 'attack'), 1.1);
          if (mark.kind === 'blades') audio?.play(skillCue(element, 'skill2'));
          if (mark.kind === 'pulse') audio?.play(skillCue('water', 'skill2'));
          if (mark.kind === 'meteor') audio?.play(skillCue('fire', 'ultimate'));
          if (mark.kind === 'vortex') audio?.play(skillCue('shadow', 'ultimate'));
        }
        playedMark = latestMark;
        view?.render(active, (active.tick - before) / 30);
        renderHud(active);
      }
      if (active.choices.length && !dialog.open) {
        clear();
        clock.reset();
        offer(active);
      }
    }
    if (active.outcome) {
      back.disabled = pause.disabled = true;
      const visualDelta = document.hidden ? 0 : delta;
      const waiting = view?.render(active, visualDelta / 1000);
      if (ending.ready(visualDelta, Boolean(waiting))) {
        back.disabled = pause.disabled = false;
        finish(active);
        return;
      }
    }
    frame = requestAnimationFrame(animate);
  }

  async function begin(paid: boolean) {
    const fighter = choice.value;
    if (opening || game || signal.aborted || !isSpirit(fighter) || !owned.includes(fighter) || (paid && rewarded.disabled)) return;
    opening = true;
    start.disabled = rewarded.disabled = choice.disabled = true;
    message.textContent = 'Đang chuẩn bị sân Sinh tồn…';
    const seed = crypto.getRandomValues(new Uint32Array(1))[0]!;
    const id = crypto.randomUUID();
    playedMark = 0;
    ending = new ResultPause();
    audio = combatAudio(save.settings.sfx);
    try {
      view = await survivalView(canvas, fighter, reduced);
      if (signal.aborted) { view.dispose(); return; }
      if (paid) {
        await rewards.begin({ id, modeId: 'survival', seed, rulesVersion: SURVIVAL_RULES, rewardTableId: SURVIVAL_REWARD }, draft => {
          if (stage(draft) !== 'completed') throw new Error('Survival rewards are locked');
        });
        if (signal.aborted) { await rewards.abandon(id); return; }
        attempt = id;
      }
      attemptDay = localDay();
      game = new Survival(seed, fighter);
      receipt = false;
      paused = false;
      stageNode.inert = false;
      stageNode.removeAttribute('data-paused');
      get('survival-paused').hidden = true;
      pause.setAttribute('aria-pressed', 'false');
      pause.textContent = 'Tạm dừng';
      mute.textContent = audio.muted ? 'Bật âm' : 'Tắt âm';
      mute.setAttribute('aria-pressed', String(audio.muted));
      get<HTMLImageElement>('survival-portrait').src = portraits[fighter];
      get('survival-fighter').textContent = SPIRITS[fighter].name;
      lobby.hidden = result.hidden = retry.hidden = true;
      stageNode.hidden = mute.hidden = pause.hidden = false;
      message.textContent = '';
      view.render(game, 0);
      renderHud(game);
      renderBuild(game);
      canvas.focus();
      clock.reset();
      previous = performance.now();
      frame = requestAnimationFrame(animate);
    } catch {
      if (!signal.aborted) {
        view?.dispose();
        audio?.dispose();
        if (attempt) void rewards.abandon(attempt).catch(() => {});
        view = audio = attempt = undefined;
        message.textContent = 'Chưa mở được sân Sinh tồn. Hãy thử lại.';
      }
    } finally {
      opening = false;
      start.disabled = choice.disabled = false;
      if (!signal.aborted) refreshLobby();
    }
  }

  function reset() {
    if (saving) return;
    if (attempt && !receipt) void rewards.abandon(attempt).catch(() => {});
    view?.dispose();
    audio?.dispose();
    view = audio = game = attempt = undefined;
    result.hidden = stageNode.hidden = true;
    lobby.hidden = false;
    refreshLobby();
    get('survival-title').focus();
  }

  choice.addEventListener('change', setChoice, { signal });
  start.addEventListener('click', () => void begin(false), { signal });
  rewarded.addEventListener('click', () => void begin(true), { signal });
  pause.addEventListener('click', () => setPaused(!paused), { signal });
  mute.addEventListener('click', () => {
    audio?.toggle();
    mute.textContent = audio?.muted ? 'Bật âm' : 'Tắt âm';
    mute.setAttribute('aria-pressed', String(Boolean(audio?.muted)));
  }, { signal });
  dash.addEventListener('click', () => {
    if (controlsReady()) game?.dash();
  }, { signal });
  options.addEventListener('click', event => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-upgrade]');
    if (button?.dataset.upgrade) select(button.dataset.upgrade as Upgrade);
  }, { signal });
  dialog.addEventListener('cancel', event => event.preventDefault(), { signal });
  window.addEventListener('keydown', event => {
    if (dialog.open && !event.repeat && /^Digit[1-3]$/.test(event.code)) {
      const id = game?.choices[Number(event.code.at(-1)) - 1];
      if (id) select(id);
    } else if (!event.repeat && event.code === 'Escape' && !dialog.open) setPaused(!paused);
  }, { signal });
  document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true); }, { signal });
  again.addEventListener('click', reset, { signal });
  retry.addEventListener('click', () => void settle(), { signal });
  back.addEventListener('click', () => { if (!saving) onExit(getSave(saves)); }, { signal });
  get('survival-title').focus();
  refreshLobby();
  window.scrollTo(0, 0);

  return () => {
    controller.abort();
    cancelAnimationFrame(frame);
    if (dialog.open) dialog.close();
    view?.dispose();
    audio?.dispose();
    if (attempt && !receipt) void rewards.abandon(attempt).catch(() => {});
    host.replaceChildren();
  };
}
