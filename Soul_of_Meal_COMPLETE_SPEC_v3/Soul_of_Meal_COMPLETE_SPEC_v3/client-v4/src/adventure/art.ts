import { CHALLENGE_BOSSES } from './challenge-content.ts';
import type { Challenge } from './challenge-content.ts';
import type { Encounter } from './content.ts';
import { CHAPTERS, isStoryRegion } from './story-content.ts';
import bunboUrl from '../../../client/assets/original/atlases/chr_bunbo_holinh.webp';
import bunbo from '../../../client/assets/original/atlases/chr_bunbo_holinh.json';
import travelUrl from '../../../client/assets/original/atlases/chr_bunbo_holinh_travel.webp';
import travel from '../../../client/assets/original/atlases/chr_bunbo_holinh_travel.json';
import phoUrl from '../../../client/assets/original/atlases/chr_pho_lamvu.webp';
import pho from '../../../client/assets/original/atlases/chr_pho_lamvu.json';
import goiUrl from '../../../client/assets/original/atlases/chr_goicuon_diepnhi.webp';
import goi from '../../../client/assets/original/atlases/chr_goicuon_diepnhi.json';
import baoUrl from '../../../client/assets/original/atlases/chr_banhbao_bachngoc.webp';
import bao from '../../../client/assets/original/atlases/chr_banhbao_bachngoc.json';
import capheUrl from '../../../client/assets/original/atlases/chr_caphe_davu.webp';
import caphe from '../../../client/assets/original/atlases/chr_caphe_davu.json';
import mushroomUrl from '../../../client/assets/original/atlases/mob_mushroom_01.webp';
import mushroom from '../../../client/assets/original/atlases/mob_mushroom_01.json';
import pepperUrl from '../../../client/assets/original/atlases/mob_pepper_01.webp';
import pepper from '../../../client/assets/original/atlases/mob_pepper_01.json';
import arenaUrl from '../../../client/assets/original/scenes/arena.webp';
import forestUrl from '../../../client/assets/original/scenes/forest.webp';
import villageUrl from '../../../client/assets/original/scenes/village.webp';
import liliaUrl from '../../../client/assets/original/actors/npc_lilia.webp';

import bunboPortrait from '../../../client/assets/avatars/avatar_bunbo_holinh.png';
import phoPortrait from '../../../client/assets/avatars/avatar_pho_lamvu.png';
import goiPortrait from '../../../client/assets/avatars/avatar_goicuon_diepnhi.png';
import baoPortrait from '../../../client/assets/avatars/avatar_banhbao_bachngoc.png';
import caphePortrait from '../../../client/assets/avatars/avatar_caphe_davu.png';
import fireIcon from '../../../client/assets/original/effects/fire_impact.webp';
import waterIcon from '../../../client/assets/original/effects/water_impact.webp';
import woodIcon from '../../../client/assets/original/effects/wood_impact.webp';
import lightIcon from '../../../client/assets/original/effects/light_impact.webp';
import shadowIcon from '../../../client/assets/original/effects/shadow_impact.webp';
import victory from '../../../client/assets/original/ui/battle-victory.webp';
import defeat from '../../../client/assets/original/ui/battle-defeat.webp';

import forgeAtlas from '../../../client/assets/original/atlases/boss_bep_truong.json';
import forgeUrl from '../../../client/assets/original/atlases/boss_bep_truong.webp';
import calderaArt from '../../../client/assets/original/scenes/caldera.webp';
import harborArt from '../../../client/assets/original/scenes/harbor.webp';
import stormArt from '../../../client/assets/original/scenes/chess_court.webp';
import eclipseArt from '../../../client/assets/original/scenes/sanctum.webp';
import ruinsArt from '../../../client/assets/original/scenes/gacha_banquet.webp';
import homeArt from '../../../client/assets/original/scenes/home.webp';
import titleArt from '../../../client/assets/original/scenes/title.webp';
import tideArt from '../../../client/assets/original/props/tidal_conch.webp';
import frostArt from '../../../client/assets/original/actors/mob_smoke_wisp.webp';
import thunderArt from '../../../client/assets/original/actors/mob_honeybee.webp';
import shadowBossArt from '../../../client/assets/original/props/empty_bowl_seal.webp';
import hollowArt from '../../../client/assets/original/props/hollow_cauldron.webp';
import bunboActor from '../../../client/assets/original/actors/chr_bunbo_holinh.webp';
import phoActor from '../../../client/assets/original/actors/chr_pho_lamvu.webp';
import goiActor from '../../../client/assets/original/actors/chr_goicuon_diepnhi.webp';
import baoActor from '../../../client/assets/original/actors/chr_banhbao_bachngoc.webp';
import capheActor from '../../../client/assets/original/actors/chr_caphe_davu.webp';

type Frame = { x: number; y: number; w: number; h: number };
type Direction = { frames: string[]; anchor_normalized?: number[] };
type Clip = { fps: number; loop: boolean; directions: Record<string, Direction> };
type Atlas = { frames: Record<string, Frame>; clips: Record<string, Clip> };
export type Sprite = { image: HTMLImageElement; atlas: Atlas };

const sheets: Record<string, { url: string; atlas: Atlas }> = {
  chr_bunbo_holinh: { url: bunboUrl, atlas: bunbo },
  travel: { url: travelUrl, atlas: travel },
  chr_pho_lamvu: { url: phoUrl, atlas: pho },
  chr_goicuon_diepnhi: { url: goiUrl, atlas: goi },
  chr_banhbao_bachngoc: { url: baoUrl, atlas: bao },
  chr_caphe_davu: { url: capheUrl, atlas: caphe },
  forge: { url: forgeUrl, atlas: forgeAtlas },
  mushroom: { url: mushroomUrl, atlas: mushroom },
  pepper: { url: pepperUrl, atlas: pepper },
};

const cache = new Map<string, Promise<HTMLImageElement>>();
export function imageAsset(url: string) {
  let asset = cache.get(url);
  if (!asset) {
    const image = new Image();
    image.src = url;
    asset = image.decode().then(() => image).catch(error => {
      cache.delete(url);
      throw error;
    });
    cache.set(url, asset);
  }
  return asset;
}

export const artwork = { arena: arenaUrl, forest: forestUrl, village: villageUrl, lilia: liliaUrl, victory, defeat };
export const portraits = {
  chr_bunbo_holinh: bunboPortrait, chr_pho_lamvu: phoPortrait, chr_goicuon_diepnhi: goiPortrait,
  chr_banhbao_bachngoc: baoPortrait, chr_caphe_davu: caphePortrait,
};
const storyScenes: Record<string, string> = {
  home: homeArt, title: titleArt, village: villageUrl, caldera: calderaArt, harbor: harborArt,
  snow: forestUrl, storm: stormArt, eclipse: eclipseArt, ruins: ruinsArt,
};
export function storyArt(scene: string) { return storyScenes[scene] ?? villageUrl; }

export const storyActors = {
  lilia: liliaUrl, chr_bunbo_holinh: bunboActor, chr_pho_lamvu: phoActor, chr_goicuon_diepnhi: goiActor,
  chr_banhbao_bachngoc: baoActor, chr_caphe_davu: capheActor,
};
const storyBossArt: Record<string, string> = {
  tide: tideArt, frost: frostArt, thunder: thunderArt, shadow: shadowBossArt, hollow: hollowArt,
};

export function arenaAppearance(encounter: Encounter, challenge?: Challenge) {
  if (isStoryRegion(encounter)) {
    const chapter = CHAPTERS[encounter];
    return { art: storyArt(chapter.scene), tint: encounter === 'snow', bossSprite: chapter.boss.art,
      bossArt: storyBossArt[chapter.boss.art] };
  }
  const kit = challenge ? CHALLENGE_BOSSES[challenge.boss] : undefined;
  return { art: encounter === 'forest' || kit?.arena === 'forest' ? forestUrl : arenaUrl,
    tint: false, bossSprite: kit?.sprite ?? 'mushroom', bossArt: undefined };
}

export const elementIcons = { fire: fireIcon, water: waterIcon, wood: woodIcon, light: lightIcon, shadow: shadowIcon };

export async function loadSprites(ids: readonly string[]) {
  const entries = await Promise.all(ids.map(async id => {
    const sheet = sheets[id];
    if (!sheet) throw new Error(`Missing sprite ${id}`);
    return [id, { image: await imageAsset(sheet.url), atlas: sheet.atlas }] as const;
  }));
  return new Map<string, Sprite>(entries);
}

export function drawSprite(ctx: CanvasRenderingContext2D, sprite: Sprite, clipName: string,
  age: number, x: number, y: number, facing: number, size = 64, actionDuration?: number) {
  const clip = sprite.atlas.clips[clipName] ?? sprite.atlas.clips.idle!;
  const dir = clip.directions[facing < 0 ? 'W' : 'E'];
  const sequence = dir ?? Object.values(clip.directions)[0]!;
  const count = sequence.frames.length;
  const index = Math.floor(age * (actionDuration ? count / actionDuration : clip.fps / 30));
  const frame = sprite.atlas.frames[sequence.frames[clip.loop ? index % count : Math.min(index, count - 1)]!]!;
  const [anchorX = .5, anchorY = .9] = sequence.anchor_normalized ?? [];
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  if (!dir && facing < 0) ctx.scale(-1, 1);
  ctx.drawImage(sprite.image, frame.x, frame.y, frame.w, frame.h, -size * anchorX, -size * anchorY, size, size);
  ctx.restore();
}
