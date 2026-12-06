import type { Point } from './content.ts';

const vectors: Record<string, Point> = {
  KeyW: { x: 0, y: -1 }, ArrowUp: { x: 0, y: -1 },
  KeyS: { x: 0, y: 1 }, ArrowDown: { x: 0, y: 1 },
  KeyA: { x: -1, y: 0 }, ArrowLeft: { x: -1, y: 0 },
  KeyD: { x: 1, y: 0 }, ArrowRight: { x: 1, y: 0 },
};

export function movementControls(pad: HTMLElement, signal: AbortSignal, changed: (point: Point) => void,
  enabled: () => boolean, action: (code: string) => boolean = () => false) {
  const keys = new Set<string>();
  const pointers = new Map<number, string>();

  function publish() {
    const codes = new Set([...keys, ...pointers.values()]);
    const point = { x: 0, y: 0 };
    for (const code of codes) {
      const vector = vectors[code];
      if (vector) { point.x += vector.x; point.y += vector.y; }
    }
    changed({ x: Math.sign(point.x), y: Math.sign(point.y) });
  }

  function clear() { keys.clear(); pointers.clear(); publish(); }

  window.addEventListener('keydown', event => {
    if (!enabled() || event.metaKey || event.ctrlKey || event.altKey) return;
    const native = event.target instanceof HTMLElement && ['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(event.target.tagName);
    if (native && ['Space', 'Enter', 'ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'].includes(event.code)) return;
    if (vectors[event.code]) {
      event.preventDefault();
      keys.add(event.code);
      publish();
    } else if (!event.repeat && action(event.code)) event.preventDefault();
  }, { signal });
  window.addEventListener('keyup', event => {
    if (keys.delete(event.code)) publish();
  }, { signal });
  window.addEventListener('blur', clear, { signal });
  document.addEventListener('visibilitychange', () => { if (document.hidden) clear(); }, { signal });

  for (const button of pad.querySelectorAll<HTMLButtonElement>('[data-move]')) {
    button.addEventListener('pointerdown', event => {
      if (!enabled() || event.button !== 0) return;
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, button.dataset.move!);
      publish();
    }, { signal });
    for (const eventType of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      button.addEventListener(eventType, event => { if (pointers.delete(event.pointerId)) publish(); }, { signal });
    }
    button.addEventListener('keydown', event => {
      if (!enabled() || !['Space', 'Enter'].includes(event.code)) return;
      event.preventDefault();
      keys.add(button.dataset.move!);
      publish();
    }, { signal });
    button.addEventListener('keyup', event => {
      if (['Space', 'Enter'].includes(event.code) && keys.delete(button.dataset.move!)) publish();
    }, { signal });
    button.addEventListener('blur', () => { if (keys.delete(button.dataset.move!)) publish(); }, { signal });
  }
  return clear;
}

export const PAD = `
  <div class="d-pad" aria-label="Di chuyển">
    <button class="dir up" type="button" data-move="ArrowUp" aria-label="Đi lên">↑</button>
    <button class="dir left" type="button" data-move="ArrowLeft" aria-label="Đi trái">←</button>
    <button class="dir down" type="button" data-move="ArrowDown" aria-label="Đi xuống">↓</button>
    <button class="dir right" type="button" data-move="ArrowRight" aria-label="Đi phải">→</button>
  </div>`;

export function canvasPoint(canvas: HTMLCanvasElement, event: PointerEvent): Point {
  const bounds = canvas.getBoundingClientRect();
  return { x: (event.clientX - bounds.left) * canvas.width / bounds.width,
    y: (event.clientY - bounds.top) * canvas.height / bounds.height };
}
