import { ResultPause } from '../../../client/src/render/resultPause.js';
import { FixedClock } from '../core/clock.ts';
import type { JsonObject } from '../core/contracts.ts';
import type { SaveStore } from '../core/save.ts';
import { getSave, stage } from '../adventure/progress.ts';
import { arcadeRewards, ARCADE_RULES, localDay } from './rewards.ts';
import type { ArcadeMode } from './rewards.ts';

interface Game {
  hz: number;
  advance(ticks: number): void;
  render(seconds: number): void;
  pendingEffects?(): boolean;
  result(): { title: string; value: JsonObject } | null;
  clearInput?(): void;
}

export function mountRun(host: HTMLElement, saves: SaveStore, mode: ArcadeMode, title: string, rules: string,
  build: (host: HTMLElement, seed: number, enabled: () => boolean, signal: AbortSignal) => Game,
  onBack: () => void) {
  const controller = new AbortController();
  const { signal } = controller;
  const service = arcadeRewards(saves);
  const eligible = stage(getSave(saves)) === 'completed';
  host.innerHTML = `
    <section class="adventure arcade" aria-labelledby="arcade-title">
      <header class="play-header"><div><p class="edition">Lễ hội Vạn Vị</p><h2 id="arcade-title" tabindex="-1"></h2></div>
        <button class="secondary" id="arcade-back" type="button">Quay lại</button></header>
      <p id="arcade-rules"></p>
      <div id="arcade-lobby" class="actions">
        <button id="arcade-practice" type="button">Luyện tập</button>
        <button id="arcade-rewards" type="button">Chơi có thưởng</button>
      </div>
      <p id="arcade-status" role="status"></p>
      <div id="arcade-play" hidden>
        <div class="arcade-toolbar"><button class="secondary" id="arcade-pause" type="button" aria-pressed="false">Tạm dừng</button></div>
        <div id="arcade-cabinet"></div>
      </div>
      <div id="arcade-result" hidden><h3 id="arcade-result-title"></h3><p id="arcade-receipt"></p>
        <button id="arcade-save" type="button" hidden>Thử lưu lại</button>
        <button id="arcade-again" type="button">Chơi lượt mới</button></div>
    </section>`;
  const get = <T extends HTMLElement = HTMLElement>(id: string) => host.querySelector<T>(`#${id}`)!;
  const titleNode = get('arcade-title');
  const back = get<HTMLButtonElement>('arcade-back');
  const rewardButton = get<HTMLButtonElement>('arcade-rewards');
  const start = get<HTMLButtonElement>('arcade-practice');
  const pause = get<HTMLButtonElement>('arcade-pause');
  const retry = get<HTMLButtonElement>('arcade-save');
  const again = get<HTMLButtonElement>('arcade-again');
  let attempt: string | undefined;
  let frame = 0;
  let game: Game | undefined;
  let run: AbortController | undefined;
  let paused = false;
  let saving = false;
  let starting = false;
  let finished = false;
  let rewardResult: JsonObject | undefined;

  titleNode.textContent = title;
  titleNode.focus();
  get('arcade-rules').textContent = rules;
  rewardButton.disabled = !eligible;
  get('arcade-status').textContent = eligible ? 'Tối đa 3 lượt nhận thưởng mỗi ngày. Luyện tập luôn miễn phí.'
    : 'Hoàn thành Chương I để mở lượt có thưởng. Có thể luyện tập ngay.';

  function togglePause() {
    if (!game || finished) return;
    paused = !paused;
    game.clearInput?.();
    pause.setAttribute('aria-pressed', String(paused));
    pause.textContent = paused ? 'Tiếp tục' : 'Tạm dừng';
  }

  async function settle() {
    if (!rewardResult || !attempt || saving) return;
    saving = true;
    const id = attempt;
    back.disabled = retry.disabled = again.disabled = true;
    try {
      const outcomeHash = await service.finish(id, ARCADE_RULES, rewardResult);
      const receipt = await service.grantReward({ attemptId: id, rewardTableId: mode, rulesVersion: ARCADE_RULES, outcomeHash });
      const labels = { gold: 'vàng', experience: 'XP', item: 'thảo mộc rừng', essence: 'tinh hoa' };
      get('arcade-receipt').textContent = receipt.lines.length
        ? receipt.lines.map(line => `+${line.amount} ${labels[line.kind]}`).join(' · ')
        : 'Lượt này không có thưởng. Bạn có thể luyện tập tiếp.';
      retry.hidden = true;
    } catch {
      retry.hidden = false;
      get('arcade-receipt').textContent = 'Chưa lưu được điểm. Hãy thử lưu lại.';
    } finally {
      saving = false;
      back.disabled = retry.disabled = again.disabled = false;
    }
  }

  async function begin(practice: boolean) {
    if (starting || game || signal.aborted) return;
    starting = true;
    start.disabled = rewardButton.disabled = true;
    const id = crypto.randomUUID();
    const seed = crypto.getRandomValues(new Uint32Array(1))[0]!;
    try {
      if (!practice) await service.begin({ id, modeId: mode, seed, rewardTableId: mode, rulesVersion: ARCADE_RULES });
      if (signal.aborted) { if (!practice) await service.abandon(id); return; }
      attempt = practice ? undefined : id;
      run = new AbortController();
      const session = build(get('arcade-cabinet'), seed, () => !paused && !finished, run.signal);
      game = session;
      const clock = new FixedClock(session.hz);
      get('arcade-lobby').hidden = true;
      get('arcade-play').hidden = false;
      get('arcade-cabinet').querySelector<HTMLElement>('canvas, .defense-tile')?.focus();
      get('arcade-status').textContent = practice ? 'Luyện tập' : 'Lượt có thưởng';
      const ending = new ResultPause();
      let last = performance.now();
      const loop = (now: number) => {
        const elapsed = now - last;
        last = now;
        if (!paused && !finished) clock.advance(elapsed, ticks => session.advance(ticks));
        const result = session.result();
        if (result && !finished) {
          finished = true;
          session.clearInput?.();
          back.disabled = pause.disabled = true;
        }
        const visualDelta = document.hidden || paused ? 0 : elapsed;
        session.render(visualDelta / 1000);
        if (!result || !ending.ready(visualDelta, session.pendingEffects?.() ?? false)) {
          frame = requestAnimationFrame(loop);
          return;
        }
        back.disabled = false;
        get('arcade-result').hidden = false;
        get('arcade-result-title').textContent = result.title;
        if (practice) get('arcade-receipt').textContent = 'Đã hoàn thành lượt luyện tập.';
        else { rewardResult = { ...result.value, day: localDay(), practice: false }; void settle(); }
      };
      frame = requestAnimationFrame(loop);
    } catch {
      run?.abort();
      if (attempt) void service.abandon(attempt).catch(() => {});
      attempt = undefined;
      get('arcade-status').textContent = 'Chưa mở được bàn chơi. Hãy thử lại.';
    } finally {
      starting = false;
      start.disabled = false;
      rewardButton.disabled = !eligible;
    }
  }

  start.addEventListener('click', () => void begin(true), { signal });
  rewardButton.addEventListener('click', () => void begin(false), { signal });
  pause.addEventListener('click', togglePause, { signal });
  retry.addEventListener('click', () => void settle(), { signal });
  again.addEventListener('click', () => {
    if (saving) return;
    run?.abort();
    game = undefined;
    attempt = undefined;
    rewardResult = undefined;
    paused = finished = false;
    pause.disabled = false;
    pause.textContent = 'Tạm dừng';
    pause.setAttribute('aria-pressed', 'false');
    get('arcade-lobby').hidden = false;
    get('arcade-play').hidden = get('arcade-result').hidden = true;
    get('arcade-status').textContent = eligible ? 'Chọn lượt mới.' : 'Chọn luyện tập.';
    start.focus();
  }, { signal });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !paused) togglePause();
  }, { signal });
  window.addEventListener('keydown', event => { if (event.code === 'Escape') togglePause(); }, { signal });
  back.addEventListener('click', () => { if (!saving) onBack(); }, { signal });
  return () => {
    controller.abort();
    run?.abort();
    cancelAnimationFrame(frame);
    if (attempt && !finished) void service.abandon(attempt).catch(() => {});
  };
}
