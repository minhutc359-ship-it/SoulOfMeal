// PixelFX mirrors its local X before rotating. Use the upright half-plane so
// westward casts never turn a sprite's ground edge into its ceiling.
export function uprightDirection(direction, tilt = true) {
  const flip = direction.x < 0;
  const sign = flip ? -1 : 1;
  return { flip, angle: tilt ? Math.atan2(direction.y * sign, Math.abs(direction.x)) : 0 };
}
