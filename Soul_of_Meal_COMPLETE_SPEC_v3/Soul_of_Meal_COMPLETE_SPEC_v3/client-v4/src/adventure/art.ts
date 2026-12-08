import { SpiritRig, portraitRigDefinition, portraitSoles } from '../../../client/src/render/spiritRig.js';
import { actorArt, ROSTER } from '../collection/data.ts';
import { CHALLENGE_BOSSES } from './challenge-content.ts';
import type { Challenge } from './challenge-content.ts';
import type { Element, Encounter, Point, SpiritId } from './content.ts';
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
import directionalUrl from './sprites/directional.webp';
import cardinal from './sprites/directional.json';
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
import snowArt from './scenes/snow.webp';
import harborArt from '../../../client/assets/original/scenes/harbor.webp';
import stormArt from '../../../client/assets/original/scenes/chess_court.webp';
import eclipseArt from '../../../client/assets/original/scenes/sanctum.webp';
import ruinsArt from '../../../client/assets/original/scenes/gacha_banquet.webp';
import homeArt from '../../../client/assets/original/scenes/home.webp';
import titleArt from '../../../client/assets/original/scenes/title.webp';
import tideArt from './bosses/tide.png';
import frostArt from './bosses/frost.png';
import thunderArt from './bosses/thunder.png';
import shadowBossArt from './bosses/shadow.png';
import hollowArt from './bosses/hollow.png';
import bunboActor from '../../../client/assets/original/actors/chr_bunbo_holinh.webp';
import phoActor from '../../../client/assets/original/actors/chr_pho_lamvu.webp';
import goiActor from '../../../client/assets/original/actors/chr_goicuon_diepnhi.webp';
import baoActor from '../../../client/assets/original/actors/chr_banhbao_bachngoc.webp';
import capheActor from '../../../client/assets/original/actors/chr_caphe_davu.webp';

type Frame = { x: number; y: number; w: number; h: number };
type Direction = { frames: string[]; anchor_normalized?: number[] };
type Clip = { fps: number; loop: boolean; directions: Record<string, Direction> };
type Atlas = { frames: Record<string, Frame>; clips: Record<string, Clip> };
type Cardinal = { image: HTMLImageElement; units: { N: string[]; S: string[] } };
export type Sprite = ({ image: HTMLImageElement; atlas: Atlas } | { rig: SpiritRig; size: number }) & { cardinal?: Cardinal };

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
} as Record<SpiritId, string>;
for (const spirit of ROSTER) {
  const id = spirit.id as SpiritId;
  portraits[id] ||= actorArt(id)!;
}
const storyScenes: Record<string, string> = {
  home: homeArt, title: titleArt, village: villageUrl, caldera: calderaArt, harbor: harborArt,
  snow: snowArt, storm: stormArt, eclipse: eclipseArt, ruins: ruinsArt,
};
export function storyArt(scene: string) { return storyScenes[scene] ?? villageUrl; }

export const storyActors = {
  lilia: liliaUrl, chr_bunbo_holinh: bunboActor, chr_pho_lamvu: phoActor, chr_goicuon_diepnhi: goiActor,
  chr_banhbao_bachngoc: baoActor, chr_caphe_davu: capheActor,
};
export const storyBossArt: Record<string, string> = {
  tide: tideArt, frost: frostArt, thunder: thunderArt, shadow: shadowBossArt, hollow: hollowArt,
};

const encounterMobs = {
  caldera: ['mob_smoke_wisp', 'pepper'], river: ['mob_lotus_crab', 'pepper'], snow: ['mob_sesame_boar', 'mob_smoke_wisp'],
  storm: ['mob_honeybee', 'pepper'], eclipse: ['mob_smoke_wisp', 'pepper'], ruins: ['mob_lotus_crab', 'mob_honeybee'],
} as const;

export function arenaAppearance(encounter: Encounter, challenge?: Challenge) {
  if (isStoryRegion(encounter)) {
    const chapter = CHAPTERS[encounter];
    const shotElement: Element = encounter === 'snow' ? 'shadow' : encounter === 'ruins' ? 'wood' : 'fire';
    return { art: storyArt(chapter.scene), tint: false, bossSprite: chapter.boss.art, mobs: encounterMobs[encounter], shotElement };
  }
  const kit = challenge ? CHALLENGE_BOSSES[challenge.boss] : undefined;
  return { art: encounter === 'forest' || kit?.arena === 'forest' ? forestUrl : arenaUrl,
    tint: false, bossSprite: kit?.sprite ?? 'mushroom', mobs: ['mushroom', 'pepper'] as const, shotElement: 'fire' as const };
}

export const elementIcons = { fire: fireIcon, water: waterIcon, wood: woodIcon, light: lightIcon, shadow: shadowIcon };

const prepared = new Map<string, Promise<Sprite>>();
export function loadSprite(id: string): Promise<Sprite> {
  let pending = prepared.get(id);
  if (!pending) {
    pending = (async () => {
      const sheet = sheets[id];
      const key = id === 'chr_bunbo_holinh' ? 'travel' : id;
      const units = cardinal.units[key as keyof typeof cardinal.units];
      const url = sheet?.url ?? storyBossArt[id] ?? actorArt(id);
      if (!url) throw new Error(`Missing sprite ${id}`);
      const [image, extra] = await Promise.all([imageAsset(url), units ? imageAsset(directionalUrl) : undefined]);
      const directional = units && extra ? { image: extra, units } : undefined;
      if (sheet) return { image, atlas: sheet.atlas, cardinal: directional };
      const { width, height } = image;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const paint = canvas.getContext('2d', { willReadFrequently: true })!;
      paint.drawImage(image, 0, 0);
      const pixels = paint.getImageData(0, 0, width, height).data;
      const soles = portraitSoles(pixels, width, height);
      const spirit = ROSTER.find(member => member.id === id) ?? { id, role: 'fighter' };
      const definition = portraitRigDefinition as unknown as (actor: { id: string; role: string }, w: number, h: number,
        anchors: ReturnType<typeof portraitSoles>) => ReturnType<typeof portraitRigDefinition>;
      const [data, regions] = definition(spirit, width, height, soles);
      return { rig: new SpiritRig(data, regions, image), size: Math.min(89, 106 * height / width), cardinal: directional };
    })().catch(error => { prepared.delete(id); throw error; });
    prepared.set(id, pending);
  }
  return pending;
}

export async function loadSprites(ids: readonly string[]) {
  return new Map(await Promise.all(ids.map(async id => [id, await loadSprite(id)] as const)));
}

export function drawSprite(ctx: CanvasRenderingContext2D, sprite: Sprite, clipName: string,
  age: number, x: number, y: number, facing: number | Point, size = 64, actionDuration?: number) {
  age = Math.max(0, age);
  const dx = typeof facing === 'number' ? facing : facing.x;
  const dy = typeof facing === 'number' ? 0 : facing.y;
  const lateral = dx < 0 ? 'W' : 'E';
  const vertical = Math.abs(dy) > Math.abs(dx) * 1.15 ? (dy > 0 ? 'S' : 'N') : undefined;
  if (vertical && sprite.cardinal && ['idle', 'walk', 'run'].includes(clipName)) {
    const frames = sprite.cardinal.units[vertical];
    const index = clipName === 'idle' ? 0 : Math.floor(age * cardinal.fps / 30) % frames.length;
    const frame = cardinal.frames[frames[index]! as keyof typeof cardinal.frames];
    const ground = cardinal.anchor_normalized[1]!;
    ctx.drawImage(sprite.cardinal.image, frame.x, frame.y, frame.w, frame.h, x - size * .5, y - size * ground, size, size);
    return;
  }
  if ('rig' in sprite) {
    const id = sprite.rig.clips[clipName] ? clipName : 'idle';
    const duration = actionDuration || sprite.rig.clips[id]!.duration * 30;
    const phase = ['idle', 'walk', 'run'].includes(id) ? (age / duration) % 1 : Math.min(1, age / duration);
    sprite.rig.draw(ctx, { id, phase, transition: undefined }, x, y, lateral, size * .76 / sprite.size);
    return;
  }
  const clip = sprite.atlas.clips[clipName] ?? sprite.atlas.clips.idle!;
  const requested = vertical && clip.directions[vertical] ? vertical : lateral;
  const source = clip.directions[requested] ? requested : clip.directions[lateral === 'E' ? 'W' : 'E']
    ? (lateral === 'E' ? 'W' : 'E') : Object.keys(clip.directions)[0]!;
  const sequence = clip.directions[source]!;
  const count = sequence.frames.length;
  const index = Math.floor(age * (actionDuration ? count / actionDuration : clip.fps / 30));
  const frame = sprite.atlas.frames[sequence.frames[clip.loop ? index % count : Math.min(index, count - 1)]!]!;
  const [anchorX = .5, anchorY = .9] = sequence.anchor_normalized ?? [];
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  if ((source === 'E' || source === 'W') && source !== lateral) ctx.scale(-1, 1);
  ctx.drawImage(sprite.image, frame.x, frame.y, frame.w, frame.h, -size * anchorX, -size * anchorY, size, size);
  ctx.restore();
}
