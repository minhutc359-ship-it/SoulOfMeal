import source from './marks.png';

// Atlas cells are authored art. This is the only decoding step, shared by the
// village, training telegraphs and Tower. Keep fractional edges for the 1254px atlas.
export const ring = { fire:0, water:1, wood:2, light:3, shadow:4, danger:5 };
const sheet = new Image();
sheet.src = source;
export function stamp(ctx: CanvasRenderingContext2D, cell: number, x: number, y: number, w: number, h = w) {
  if (!sheet.complete || !sheet.naturalWidth) return;
  const step = sheet.naturalWidth / 4;
  ctx.drawImage(sheet, cell % 4 * step + 2, Math.floor(cell / 4) * step + 2, step - 4, step - 4, x - w/2, y - h/2, w, h);
}
export function waypoints(ctx: CanvasRenderingContext2D, x: number, y: number, right: number, bottom: number,
  size: number, gap: number, shift = 0, id = 10) {
  const length = Math.hypot(right-x, bottom-y);
  if (length < 1) return;
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(Math.atan2(bottom-y,right-x));
  for (let d=shift; d<length; d+=gap) stamp(ctx,id,d,0,size);
  ctx.restore();
}
