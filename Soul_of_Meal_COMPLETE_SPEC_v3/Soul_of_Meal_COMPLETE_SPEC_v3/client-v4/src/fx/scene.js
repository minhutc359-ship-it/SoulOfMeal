import { PixelFxBridge } from './bridge.js';
import { effects as FX_CATALOG } from './catalog.generated.js';

const registry = new Map(FX_CATALOG.map(entry => [entry.id, entry.load]));
const pending = new Map();

export function preloadEffects(ids) {
  return Promise.all([...new Set(ids)].map(async id => {
    if (!pending.has(id)) {
      const load = registry.get(id);
      if (!load) throw new Error(`Unknown PixelFX effect: ${id}`);
      pending.set(id, load().catch(error => {
        pending.delete(id);
        throw error;
      }));
    }
    try { return [id, await pending.get(id)]; }
    catch { return [id, undefined]; }
  })).then(entries => new Map(entries));
}

/**
 * @param {Pick<HTMLCanvasElement, 'width' | 'height'>} canvas
 * @param {Iterable<string>} ids
 * @param {{ reduced?: boolean, signal?: AbortSignal, quality?: 'low' | 'high', weatherHz?: number }} [settings]
 */
export function sceneEffects(canvas, ids, { reduced = false, signal, quality = 'low', weatherHz = 0 } = {}) {
  if (reduced || signal?.aborted) return undefined;
  const bridge = new PixelFxBridge({ width: canvas.width, height: canvas.height, quality });
  let modules;
  let sequence = 0;
  let closed = false;
  let activeTick = 0;
  let snapshot = 0;
  const expiry = new Map();
  const queued = new Map();
  const ready = preloadEffects(ids).then(loaded => {
    if (closed) return;
    modules = loaded;
    for (const [id, cue] of queued) {
      if (activeTick - cue.at < .65) play(cue.name, cue.anchor, { ...cue.options, id });
    }
    queued.clear();
  });

  function dispose() {
    closed = true;
    queued.clear();
    expiry.clear();
    bridge.dispose();
  }
  signal?.addEventListener('abort', dispose, { once: true });

  /**
   * @param {string} name
   * @param {{x: number, y: number} | (() => {x: number, y: number})} at
   * @param {{ id?: string | number, seconds?: number, [name: string]: any }} [settings]
   */
  function play(name, at, { id = ++sequence, seconds, ...options } = {}) {
    if (closed) return;
    if (!modules) {
      if (queued.size < 12) queued.set(id, { name, anchor: at, options: { seconds, ...options }, at: activeTick });
      return id;
    }
    const module = modules.get(name);
    if (!module || !bridge.spawn(id, module, { anchor: typeof at === 'function' ? at : () => at,
      flashReduction: true, maxInstances: 3, ...options })) return;
    snapshot++;
    if (module.meta.loop && seconds !== undefined) expiry.set(id, activeTick + seconds);
    return id;
  }

  return {
    ready,
    play,
    stop(id) { queued.delete(id); expiry.delete(id); bridge.stop(id); snapshot++; },
    tick(seconds) {
      const previous = activeTick;
      activeTick += Math.min(.1, seconds);
      if (weatherHz && Math.floor(previous*weatherHz) !== Math.floor(activeTick*weatherHz)) snapshot++;
      for (const [id, ending] of expiry) if (activeTick >= ending) {
        bridge.stop(id);
        expiry.delete(id);
      }
      bridge.update(seconds);
    },
    draw(context, layer) {
      if (!bridge.count) return;
      if (weatherHz) bridge.draw(context, layer, undefined, { snapshot });
      else bridge.draw(context, layer);
    },
    get count() { return bridge.count; },
    get pending() { return bridge.count > 0 || queued.size > 0; },
    dispose,
  };
}

export function fxOverlay(parent, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.className = 'scene-fx';
  canvas.setAttribute('aria-hidden', 'true');
  parent.append(canvas);
  return canvas;
}

export function animateOverlay(canvas, ids, { reduced, signal }) {
  const field = sceneEffects(canvas, ids, { reduced, signal });
  const context = canvas.getContext('2d');
  if (!field || !context) return undefined;
  let frame = 0;
  let previous = performance.now();
  let hadPixels = false;
  function render(now) {
    if (signal.aborted) return;
    if (!document.hidden) {
      field.tick((now - previous) / 1000);
      if (field.count || hadPixels) context.clearRect(0, 0, canvas.width, canvas.height);
      field.draw(context, 'back');
      field.draw(context, 'front');
      hadPixels = field.count > 0;
    }
    previous = now;
    frame = requestAnimationFrame(render);
  }
  frame = requestAnimationFrame(render);
  signal.addEventListener('abort', () => cancelAnimationFrame(frame), { once: true });
  return field;
}
