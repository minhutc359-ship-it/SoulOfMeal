import { sceneEffects } from '../fx/scene.js';
import { BOARD, Pinball } from './pinball.ts';

export function pinballView(host: HTMLElement, seed: number, enabled: () => boolean, signal: AbortSignal, reduced: boolean) {
  const pinball = new Pinball(seed);
  host.innerHTML = `
    <div class="arcade-score"><strong id="pinball-score">0 điểm</strong><span id="pinball-balls">3 bi</span>
      <span id="pinball-combo"></span></div>
    <canvas id="pinball-board" width="240" height="360" tabindex="0" aria-label="Bàn pinball hỏa linh"></canvas>
    <div id="pinball-input">
      <button id="pinball-left" type="button" aria-label="Cần trái">←</button>
      <button id="pinball-launch" type="button">Giữ để phóng</button>
      <button id="pinball-right" type="button" aria-label="Cần phải">→</button>
    </div>
    <p id="pinball-power"></p>`;
  const get = <T extends HTMLElement = HTMLElement>(id: string) => host.querySelector<T>(`#${id}`)!;
  const canvas = get<HTMLCanvasElement>('pinball-board');
  const paint = canvas.getContext('2d', { alpha: false });
  if (!paint) throw new Error('Canvas unavailable');
  const cues = { launch: 'fire/meteor', bumper: 'impacts/ricochet', combo: 'ui/combo-counter', drain: 'ui/heart-lost' };
  const fx = sceneEffects(canvas, Object.values(cues), { signal, reduced });
  let lastTick = 0;
  let lastPhase = pinball.snapshot().phase;
  let lastBalls = 3;
  const hitAt = new Map<number, number>();
  const keys: Record<string, 'left' | 'right' | 'launch'> = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'launch',
  };
  const format = new Intl.NumberFormat('vi-VN');

  function set(control: 'left' | 'right' | 'launch', pressed: boolean) {
    if (pressed && !enabled()) return;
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
    const button = get<HTMLButtonElement>(`pinball-${control}`);
    button.addEventListener('pointerdown', event => {
      if (!enabled() || event.button !== 0) return;
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      set(control, true);
    }, { signal });
    button.addEventListener('pointerup', () => set(control, false), { signal });
    button.addEventListener('pointercancel', clearInput, { signal });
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

  function line(ctx: CanvasRenderingContext2D, wall: { a: { x: number; y: number }; b: { x: number; y: number } }) {
    ctx.beginPath();
    ctx.moveTo(wall.a.x, wall.a.y);
    ctx.lineTo(wall.b.x, wall.b.y);
    ctx.stroke();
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
      if (lastPhase === 'ready' && state.phase === 'running') fx?.play(cues.launch, BOARD.launch, { durationScale: .55 });
      if (state.balls < lastBalls) fx?.play(cues.drain, { x: 106, y: 282 }, { durationScale: .6 });
      lastPhase = state.phase;
      lastBalls = state.balls;
      const glow = ctx.createRadialGradient(114, 132, 24, 114, 132, 240);
      glow.addColorStop(0, '#583424');
      glow.addColorStop(1, '#272022');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, BOARD.w, BOARD.h);
      ctx.fillStyle = '#4d3335';
      ctx.fillRect(208, 102, 23, 241);
      ctx.strokeStyle = '#d49b65';
      ctx.lineWidth = 3;
      for (const wall of state.walls) line(ctx, wall);
      ctx.textAlign = 'center';
      ctx.font = '9px system-ui';
      fx?.draw(ctx, 'back');
      for (const [index, bumper] of state.bumpers.entries()) {
        if (bumper.hitAt >= 0 && bumper.hitAt !== hitAt.get(index)) {
          hitAt.set(index, bumper.hitAt);
          fx?.play(cues.bumper, bumper, { durationScale: .46 });
          if (state.combo > 1) fx?.play(cues.combo, { x: 106, y: 246 }, { durationScale: .6, count: state.combo, label: 'COMBO' });
        }
        ctx.beginPath();
        ctx.arc(bumper.x, bumper.y, bumper.radius, 0, Math.PI * 2);
        ctx.fillStyle = bumper.value >= 300 ? '#b36335' : '#815234';
        ctx.fill();
        ctx.strokeStyle = '#f2c282';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#ffedba';
        ctx.fillText(String(bumper.value), bumper.x, bumper.y + 3);
      }
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      for (const paddle of state.flippers) {
        ctx.strokeStyle = paddle.pressed ? '#fff3b1' : '#e9a256';
        line(ctx, paddle);
      }
      if (state.phase !== 'ended') {
        ctx.beginPath();
        ctx.arc(state.ball.x, state.ball.y, BOARD.ball, 0, Math.PI * 2);
        ctx.fillStyle = '#fff0c7';
        ctx.fill();
      }
      ctx.fillStyle = '#f0b873';
      ctx.font = '700 13px Georgia';
      ctx.fillText('HỎA LINH', 106, 220);
      fx?.draw(ctx, 'front');
      get('pinball-score').textContent = `${format.format(state.score)} điểm`;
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
