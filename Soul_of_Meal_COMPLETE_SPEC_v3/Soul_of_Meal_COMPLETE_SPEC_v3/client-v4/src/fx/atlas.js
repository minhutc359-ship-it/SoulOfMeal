import { clearFrame, composite, createFrame, createFx } from './pixel-runtime.js';

export function bakeEffect(module, options, layer, makeCanvas = () => document.createElement('canvas')) {
  const { size: [width, height], origin: [x, y], duration, loop } = module.meta;
  if (module.meta.actor && !options.actor) throw new Error('Actor mask is required');
  const maxColumns = Math.floor(2048 / width);
  const maxRows = Math.floor(2048 / height);
  const fps = Math.min(module.meta.fps ?? 24, 24);
  const frameCount = Math.min(Math.max(2, Math.ceil(duration * fps)), maxColumns * maxRows);
  const columns = Math.min(maxColumns, frameCount);
  const canvas = makeCanvas();
  canvas.width = columns * width;
  canvas.height = Math.ceil(frameCount / columns) * height;
  const context = canvas.getContext('2d');
  const image = context.createImageData(width, height);
  const frame = createFrame(width, height);
  const fx = createFx(module, { ...options, x, y });
  const interval = duration / frameCount;
  const frames = [];
  for (let index = 0; index < frameCount; index++) {
    clearFrame(frame);
    fx.draw(frame, layer === 'both' ? undefined : layer);
    composite(frame, image.data);
    const left = index % columns * width;
    const top = Math.floor(index / columns) * height;
    context.putImageData(image, left, top);
    frames.push({ frame: { x: left, y: top, w: width, h: height }, duration: interval * 1000, pivot: { x, y } });
    fx.update(interval);
  }
  return { canvas, metadata: { frames, loop: Boolean(loop), layer, size: [canvas.width, canvas.height] } };
}
