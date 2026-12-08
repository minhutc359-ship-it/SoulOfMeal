import { imageAsset } from '../adventure/art.ts';
import tableUrl from './art/pinball-table.webp';
import partsUrl from './art/pinball-parts.webp';
import parts from './art/pinball-parts.json';
import { sceneEffects } from '../fx/scene.js';
import { BOARD, Pinball } from './pinball.ts';

export function pinballView(host: HTMLElement, seed: number, enabled: () => boolean, signal: AbortSignal, reduced: boolean) {
  const pinball = new Pinball(seed);
  host.innerHTML = `
    <div class="arcade-score"><strong id="pinball-score">0 điểm</strong><span id="pinball-balls">3 bi</span>
      <span id="pinball-combo"></span></div>
    <canvas id="pinball-board" width="240" height="360" tabindex="0" aria-label="Bàn pinball hỏa linh"></canvas>
    <div id="pinball-input">
      <button id="pinball-left" type="button" disabled aria-label="Cần trái">←</button>
      <button id="pinball-launch" type="button" disabled>Giữ để phóng</button>
      <button id="pinball-right" type="button" disabled aria-label="Cần phải">→</button>
    </div>
    <meter id="pinball-charge" min="0" max="1" value="0" aria-label="Lực phóng"></meter>
    <p id="pinball-power"></p>`;
  const get = <T extends HTMLElement = HTMLElement>(id: string) => host.querySelector<T>(`#${id}`)!;
  const canvas = get<HTMLCanvasElement>('pinball-board');
  const paint = canvas.getContext('2d', { alpha: false });
  if (!paint) throw new Error('Canvas unavailable');
  const cues = { launch: 'impacts/ricochet', bumper: 'impacts/ricochet', drain: 'ui/heart-lost' };
  const fx = sceneEffects(canvas, [...new Set(Object.values(cues))], { signal, reduced });
  let lastTick = 0;
  let lastPhase = pinball.snapshot().phase;
  let lastBalls = 3;
  const hitAt = new Map<number, number>();
  let art: { board: HTMLImageElement; parts: HTMLImageElement } | undefined;
  let artFailed = false;
  void Promise.all([imageAsset(tableUrl), imageAsset(partsUrl)]).then(([board, pieces]) => {
    if (!signal.aborted) art = { board, parts: pieces };
  }).catch(() => { artFailed = true; });
  const charge = get<HTMLMeterElement>('pinball-charge');
  const controls = { left: get<HTMLButtonElement>('pinball-left'), launch: get<HTMLButtonElement>('pinball-launch'), right: get<HTMLButtonElement>('pinball-right') };
  const pointers = new Map<'left' | 'right' | 'launch', number>();
  const keys: Record<string, 'left' | 'right' | 'launch'> = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'launch',
  };
  const format = new Intl.NumberFormat('vi-VN');

  function set(control: 'left' | 'right' | 'launch', pressed: boolean) {
    if (pressed && (!enabled() || !art)) return;
    if (control === 'launch') {
      if (pressed) pinball.startCharge();
      else if (enabled()) pinball.launch();
      else pinball.cancelCharge();
    } else pinball.flip(control, pressed);
  }

  function clearInput() {
    pinball.flip('left', false);
    pinball.flip('right', false);
    pinball.cancelCharge();
    pointers.clear();
  }
  window.addEventListener('blur', clearInput, { signal });
  window.addEventListener('keydown', event => {
    const name = keys[event.code];
    if (!name || event.target instanceof HTMLButtonElement || event.metaKey || event.ctrlKey || event.altKey) return;
    event.preventDefault();
    if (!event.repeat) set(name, true);
  }, { signal });
  window.addEventListener('keyup', event => {
    const name = keys[event.code];
    if (name && !(event.target instanceof HTMLButtonElement)) set(name, false);
  }, { signal });
  for (const control of ['left', 'launch', 'right'] as const) {
    const button = controls[control];
    button.addEventListener('pointerdown', event => {
      if (!enabled() || !art || event.button !== 0 || pointers.has(control)) return;
      event.preventDefault();
      pointers.set(control, event.pointerId);
      button.setPointerCapture(event.pointerId);
      set(control, true);
    }, { signal });
    button.addEventListener('pointerup', event => {
      if (pointers.get(control) !== event.pointerId) return;
      pointers.delete(control);
      set(control, false);
    }, { signal });
    for (const name of ['pointercancel', 'lostpointercapture'] as const) {
      button.addEventListener(name, event => {
        if (pointers.get(control) !== event.pointerId) return;
        pointers.delete(control);
        if (control === 'launch') pinball.cancelCharge();
        else pinball.flip(control, false);
      }, { signal });
    }
    button.addEventListener('keydown', event => {
      if (event.code !== 'Space' && event.code !== 'Enter') return;
      event.preventDefault();
      if (!event.repeat) set(control, true);
    }, { signal });
    button.addEventListener('keyup', event => {
      if (event.code === 'Space' || event.code === 'Enter') set(control, false);
    }, { signal });
    button.addEventListener('blur', clearInput, { signal });
  }

  type Part = keyof typeof parts;
  function sprite(ctx: CanvasRenderingContext2D, name: Part, x: number, y: number, w: number, h: number) {
    const [sx, sy, sw, sh] = parts[name];
    ctx.drawImage(art!.parts, sx!, sy!, sw!, sh!, x, y, w, h);
  }
  function segment(ctx: CanvasRenderingContext2D, name: 'rail' | 'flipper',
    { a, b }: { a: { x: number; y: number }; b: { x: number; y: number } }, height: number, inset: number) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    ctx.save();
    ctx.translate(a.x, a.y);
    if (name === 'flipper' && dx < 0) {
      ctx.scale(-1, 1);
      ctx.rotate(Math.atan2(dy, -dx));
    } else ctx.rotate(Math.atan2(dy, dx));
    sprite(ctx, name, -inset, -height / 2, Math.hypot(dx, dy) + inset * 1.5, height);
    ctx.restore();
  }

  return {
    hz: 60,
    clearInput,
    advance: (ticks: number) => pinball.advance(ticks),
    render() {
      const ctx = paint;
      const state = pinball.snapshot();
      if (enabled()) fx?.tick((state.tick - lastTick) / 60);
      lastTick = state.tick;
      if (lastPhase === 'ready' && state.phase === 'running') fx?.play(cues.launch, BOARD.launch, { angle: -Math.PI / 2, durationScale: .4 });
      if (state.balls < lastBalls) fx?.play(cues.drain, { x: 106, y: 282 }, { durationScale: .6 });
      lastPhase = state.phase;
      lastBalls = state.balls;
      for (const button of Object.values(controls)) button.disabled = !art;
      if (!art) {
        get('pinball-power').textContent = artFailed ? 'Chưa tải được bàn. Quay lại rồi mở lại.' : 'Đang tải bàn pinball…';
        return;
      }
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(art.board, 0, 0, BOARD.w, BOARD.h);
      for (const wall of state.walls) segment(ctx, 'rail', wall, 4, 1);
      ctx.textAlign = 'center';
      ctx.font = 'bold 8px system-ui';
      fx?.draw(ctx, 'back');
      for (const [index, bumper] of state.bumpers.entries()) {
        if (bumper.hitAt >= 0 && bumper.hitAt !== hitAt.get(index)) {
          hitAt.set(index, bumper.hitAt);
          fx?.play(cues.bumper, bumper, { durationScale: .46 });
        }
        const { x, y, radius } = bumper;
        sprite(ctx, 'bumper', x - radius, y - radius, radius * 2, radius * 2);
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#241b12';
        ctx.fillStyle = '#fff4d3';
        ctx.strokeText(String(bumper.value), x, y + 3);
        ctx.fillText(String(bumper.value), x, y + 3);
      }
      for (const paddle of state.flippers) segment(ctx, 'flipper', paddle, 8, 5);
      if (state.phase !== 'ended') {
        const { x, y } = state.ball;
        const r = BOARD.ball;
        sprite(ctx, 'ball', x - r, y - r, r * 2, r * 2);
      }
      fx?.draw(ctx, 'front');
      get('pinball-score').textContent = `${format.format(state.score)} điểm`;
      charge.value = state.power;
      get('pinball-balls').textContent = `${state.balls} bi`;
      get('pinball-combo').textContent = state.combo > 1 ? `Liên hoàn ×${state.combo}` : '';
      get('pinball-power').textContent = state.phase === 'ready'
        ? `Lực phóng ${Math.round(state.power * 100)}% · Giữ Space hoặc nút phóng.`
        : state.phase === 'running' ? 'Dùng hai cần để giữ bi trên bàn.' : 'Đã hết bi.';
    },
    result() {
      const state = pinball.snapshot();
      return state.phase === 'ended' ? { title: `Hoàn thành · ${format.format(state.score)} điểm`,
        value: { score: state.score } } : null;
    },
  };
}
