import { clearFrame, composite, createFrame, createFx } from './pixel-runtime.js';

const budgets = { low: { transient: 12, ambient: 8 }, high: { transient: 32, ambient: 16 } };
const finiteAnchor = value => value && Number.isFinite(value.x) && Number.isFinite(value.y);

export function spriteActor(image, foot, sockets = {}) {
  const { width: w, height: h, data } = image;
  const mask = { w, h, data: new Uint8Array(w * h) };
  const pixels = new Uint32Array(w * h);
  for (let i = 0; i < pixels.length; i++) {
    const offset = i * 4;
    const alpha = data[offset + 3];
    if (!alpha) continue;
    mask.data[i] = 1;
    pixels[i] = ((alpha << 24) | (data[offset + 2] << 16) | (data[offset + 1] << 8) | data[offset]) >>> 0;
  }
  const x = -Math.round(foot.x);
  const y = -Math.round(foot.y);
  return { mask, pixels, x, y, w, h, k: 2,
    head: sockets.head ?? [0, y + Math.round(h * .1)],
    chest: sockets.chest ?? [0, y + Math.round(h * .42)] };
}

function surface(width, height, makeCanvas) {
  const frame = createFrame(width, height);
  const canvas = makeCanvas(width, height);
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  return { frame, canvas, context, image: context.createImageData(width, height), snapshot:null, painted:false };
}

export class PixelFxBridge {
  #effects = new Map();
  #layers;
  #quality;
  #closed = false;

  constructor({ width, height, quality = 'high', makeCanvas = () => document.createElement('canvas') }) {
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 ||
        width > 1024 || height > 1024 || !Object.hasOwn(budgets, quality)) throw new RangeError('Invalid FX viewport');
    this.#quality = quality;
    this.#layers = { back: surface(width, height, makeCanvas), front: surface(width, height, makeCanvas) };
  }

  get count() { return this.#effects.size; }

  spawn(id, module, { anchor, ambient = false, critical = false, maxInstances = 6,
    durationScale = 1, layer = 'both', reducedMotion = false, flashReduction = false, ...options } = {}) {
    if (this.#closed || this.#effects.has(id) || !module?.meta || typeof anchor !== 'function' ||
        !['both', 'back', 'front'].includes(layer) || !Number.isFinite(durationScale) ||
        durationScale < .25 || durationScale > 4 || !Number.isInteger(maxInstances) || maxInstances < 1 ||
        (module.meta.actor && !options.actor)) return false;
    if (reducedMotion && !critical) return false;
    const group = ambient ? 'ambient' : 'transient';
    const same = [...this.#effects.values()].filter(effect => effect.group === group);
    const matching = same.filter(effect => effect.module === module);
    const cosmetic = matching.length >= maxInstances ? matching.find(effect => !effect.critical)
      : same.length >= budgets[this.#quality][group] ? same.find(effect => !effect.critical) : undefined;
    if (matching.length >= maxInstances || same.length >= budgets[this.#quality][group]) {
      if (!critical || !cosmetic) return false;
      this.#effects.delete(cosmetic.id);
    }
    if (flashReduction) options.light = Math.min(options.light ?? 1, .24);
    this.#effects.set(id, { id, module, fx: createFx(module, options), group, critical, anchor, layer, durationScale });
    return true;
  }

  stop(id) { this.#effects.get(id)?.fx.stop(); }

  actorOpacity(id) {
    const effect = this.#effects.get(id);
    if (!effect || typeof effect.module.actorAlpha !== 'function') return 1;
    const { duration, loop } = effect.module.meta;
    const time = loop ? effect.fx.t % duration : Math.min(effect.fx.t, duration);
    return effect.module.actorAlpha(time, effect.fx.options);
  }

  update(seconds) {
    if (!Number.isFinite(seconds) || seconds <= 0) return;
    const dt = Math.min(seconds, .1);
    for (const effect of this.#effects.values()) {
      effect.fx.update(dt / effect.durationScale);
      if (effect.fx.done()) this.#effects.delete(effect.id);
    }
  }

  draw(context, layer, camera = { x: 0, y: 0 }, { scale = 1, drawX = 0, drawY = 0, snapshot = null } = {}) {
    if (this.#closed || !Object.hasOwn(this.#layers, layer) || !finiteAnchor(camera)) return;
    const surface = this.#layers[layer];
    // Only the stationary weather pass supplies a snapshot key. Dynamic
    // anchors and all gameplay effects must follow the camera every draw.
    if (snapshot === null || snapshot !== surface.snapshot) {
      surface.snapshot = snapshot;
      surface.painted = this.#raster(surface, layer, camera);
    }
    if (!surface.painted) return;
    const { canvas } = surface;
    const smoothing = context.imageSmoothingEnabled;
    context.imageSmoothingEnabled = false;
    context.drawImage(canvas, drawX, drawY, canvas.width * scale, canvas.height * scale);
    context.imageSmoothingEnabled = smoothing;
  }

  #raster({ frame, context: layerContext, image }, layer, camera) {
    let visible = 0;
    for (const effect of this.#effects.values()) {
      if (effect.layer !== 'both' && effect.layer !== layer) continue;
      const point = effect.anchor();
      if (!finiteAnchor(point)) continue;
      const x = point.x - camera.x;
      const y = point.y - camera.y;
      const [width, height] = effect.module.meta.size;
      // Rotation and mirroring can extend beyond the authored origin.
      const radius = Math.hypot(width, height);
      if (x < -radius || y < -radius || x > frame.w + radius || y > frame.h + radius) continue;
      if (!visible) clearFrame(frame);
      Object.assign(effect.fx.options, { x: Math.round(x), y: Math.round(y) });
      effect.fx.draw(frame, layer);
      visible++;
    }
    if (!visible) return false;
    composite(frame, image.data);
    layerContext.putImageData(image, 0, 0);
    return true;
  }

  clear() {
    this.#effects.clear();
    this.#layers.front.snapshot = this.#layers.back.snapshot = null;
  }

  dispose() {
    this.clear();
    this.#closed = true;
    for (const layer of Object.values(this.#layers)) layer.canvas.width = layer.canvas.height = 1;
  }
}
