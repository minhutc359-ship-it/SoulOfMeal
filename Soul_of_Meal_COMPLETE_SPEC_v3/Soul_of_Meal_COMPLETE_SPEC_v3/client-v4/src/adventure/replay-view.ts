import { ResultPause } from '../../../client/src/render/resultPause.js';
import { FixedClock } from '../core/clock.ts';
import { arenaView } from './arena-view.ts';
import { combatPlayback } from './combat.ts';
import type { Replay } from './combat.ts';

export function mountReplay(dialog: HTMLDialogElement, signal: AbortSignal, reduced: boolean) {
  const canvas = dialog.querySelector('canvas')!;
  const progress = dialog.querySelector('progress')!;
  const speed = dialog.querySelector('select')!;
  const toggle = dialog.querySelector<HTMLButtonElement>('#replay-toggle')!;
  const restart = dialog.querySelector<HTMLButtonElement>('#replay-restart')!;
  const status = dialog.querySelector<HTMLElement>('#replay-status')!;
  const clock = new FixedClock();
  let load = 0;
  let animation = 0;
  let tick = 0;
  let paused = false;
  let playback: ReturnType<typeof combatPlayback> | undefined;
  let view: Awaited<ReturnType<typeof arenaView>> | undefined;
  let log: Replay | undefined;

  function stop() {
    load++;
    cancelAnimationFrame(animation);
    view?.dispose();
    view = playback = log = undefined;
  }

  function play(activeLog: Replay, activeView: NonNullable<typeof view>) {
    cancelAnimationFrame(animation);
    const player = combatPlayback(activeLog);
    playback = player;
    clock.reset();
    progress.value = tick = 0;
    paused = false;
    toggle.disabled = restart.disabled = false;
    toggle.textContent = 'Tạm dừng phát';
    status.textContent = 'Đang phát lại';
    const ending = new ResultPause();
    let previous = performance.now();

    function frame(now: number) {
      const delta = Math.min(100, now - previous);
      previous = now;
      try {
        if (!paused) clock.advance(delta * Number(speed.value), steps => { player.advance(steps); });
        const snapshot = player.battle.snapshot();
        const events = player.battle.drainEvents();
        activeView.events(events, snapshot);
        const waiting = activeView.render(snapshot, document.hidden ? 0 : delta, paused);
        if (snapshot.tick !== tick) progress.value = tick = snapshot.tick;
        if (player.done) toggle.disabled = true;
        if (player.done && ending.ready(document.hidden ? 0 : delta, waiting)) {
          status.textContent = 'Đã phát hết trận';
        } else animation = requestAnimationFrame(frame);
      } catch {
        toggle.disabled = true;
        status.textContent = 'Không thể xác minh kết quả phát lại.';
      }
    }
    animation = requestAnimationFrame(frame);
  }

  toggle.addEventListener('click', () => {
    if (!playback || playback.done) return;
    paused = !paused;
    clock.reset();
    toggle.textContent = paused ? 'Tiếp tục phát' : 'Tạm dừng phát';
    status.textContent = paused ? 'Đã tạm dừng' : 'Đang phát lại';
  }, { signal });
  restart.addEventListener('click', () => { if (log) void loadReplay(log); }, { signal });
  dialog.addEventListener('close', () => { if (!dialog.open) stop(); }, { signal });
  signal.addEventListener('abort', stop, { once: true });

  async function loadReplay(data: Replay) {
    stop();
    progress.value = 0;
    progress.max = Math.max(1, data.ticks);
    toggle.disabled = restart.disabled = true;
    status.textContent = 'Đang chuẩn bị phát lại…';
    const request = load;
    try {
      const loaded = await arenaView(canvas, data.party, data.encounter, reduced, data.challenge);
      if (request !== load || !dialog.open || signal.aborted) { loaded.dispose(); return; }
      view = loaded;
      log = data;
      play(data, loaded);
    } catch {
      if (request === load) status.textContent = 'Chưa mở được bản phát lại.';
    }
  }

  return (data: Replay) => {
    if (dialog.open || signal.aborted) return;
    dialog.showModal();
    return loadReplay(data);
  };
}
