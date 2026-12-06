import spriteUrl from '../../../client/assets/characters/chr_bunbo_holinh/original_battle/poses/chr_bunbo_holinh_pose_00.png';
import spriteSpec from '../../../client/assets/characters/chr_bunbo_holinh/original_battle/source.sprite.json';
import { spriteActor } from './bridge.js';

export async function loadHeroPreview() {
  const source = new Image();
  source.src = spriteUrl;
  await source.decode();
  const image = document.createElement('canvas');
  image.width = image.height = 64;
  const paint = image.getContext('2d', { willReadFrequently: true });
  paint.imageSmoothingEnabled = false;
  paint.drawImage(source, 0, 0, image.width, image.height);
  const foot = { x: image.width * spriteSpec.ground_anchor[0], y: image.height * spriteSpec.ground_anchor[1] };
  return { image, foot, actor: spriteActor(paint.getImageData(0, 0, image.width, image.height), foot) };
}
