import type { Point } from './content.ts';

const vectors: Record<string, Point> = {
  KeyW: { x: 0, y: -1 }, ArrowUp: { x: 0, y: -1 },
  KeyS: { x: 0, y: 1 }, ArrowDown: { x: 0, y: 1 },
  KeyA: { x: -1, y: 0 }, ArrowLeft: { x: -1, y: 0 },
  KeyD: { x: 1, y: 0 }, ArrowRight: { x: 1, y: 0 },
};

const neutral = { x: 0, y: 0 };

export function movementControls(root: HTMLElement, signal: AbortSignal, changed: (point: Point) => void,
  enabled: () => boolean, action: (code: string) => boolean = () => false) {
  const pad = root.querySelector<HTMLElement>('.joystick')!;
  const thumb = pad.querySelector<HTMLElement>('.joystick-thumb')!;
  const keys = new Set<string>();
  let pointer: { id: number; x: number; y: number; radius: number } | undefined;
  let stick = neutral;
  let previous = neutral;

  function publish() {
    const point = { ...neutral };
    for (const vector of new Set([...keys].map(code => vectors[code]!))) {
      point.x += vector.x;
      point.y += vector.y;
    }
    const next = keys.size ? point : stick;
    if (next.x === previous.x && next.y === previous.y) return;
    previous = next;
    changed(next);
  }

  function release() {
    const id = pointer?.id;
    pointer = undefined;
    if (id !== undefined && pad.hasPointerCapture(id)) pad.releasePointerCapture(id);
    stick = neutral;
    thumb.style.transform = '';
    delete pad.dataset.held;
    publish();
  }

  function clear() {
    keys.clear();
    release();
  }

  function steer(event: PointerEvent) {
    if (pointer?.id !== event.pointerId) return;
    const x = event.clientX - pointer.x;
    const y = event.clientY - pointer.y;
    const distance = Math.hypot(x, y);
    const scale = distance ? Math.min(1, pointer.radius / distance) : 1;
    thumb.style.transform = `translate(${x * scale}px, ${y * scale}px)`;
    stick = distance >= 7 ? { x: x / distance, y: y / distance } : neutral;
    publish();
  }

  pad.addEventListener('pointerdown', event => {
    if (!enabled() || pointer || event.button !== 0) return;
    event.preventDefault();
    const bounds = pad.getBoundingClientRect();
    pointer = { id: event.pointerId, x: bounds.left + bounds.width / 2,
      y: bounds.top + bounds.height / 2, radius: bounds.width * .29 };
    pad.setPointerCapture(event.pointerId);
    pad.dataset.held = 'true';
    steer(event);
  }, { signal });
  pad.addEventListener('pointermove', steer, { signal });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    pad.addEventListener(type, event => { if (pointer?.id === event.pointerId) release(); }, { signal });
  }

  window.addEventListener('keydown', event => {
    if (!enabled() || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.target instanceof HTMLElement) {
      if (event.target.closest('input, select, textarea, [contenteditable]')) return;
      if (event.target.closest('button, summary') &&
        (event.code === 'Space' || event.code === 'Enter' || event.code.startsWith('Arrow'))) return;
    }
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
  window.addEventListener('resize', release, { signal });
  document.addEventListener('visibilitychange', () => { if (document.hidden) clear(); }, { signal });
  signal.addEventListener('abort', clear, { once: true });
  return clear;
}

export const PAD = `
  <div class="joystick" role="img" aria-label="Joystick di chuyển">
    <span class="joystick-ring"></span><span class="joystick-thumb"></span>
  </div>`;

export function canvasPoint(canvas: HTMLCanvasElement, event: PointerEvent): Point {
  const bounds = canvas.getBoundingClientRect();
  return { x: (event.clientX - bounds.left) * canvas.width / bounds.width,
    y: (event.clientY - bounds.top) * canvas.height / bounds.height };
}
