import catalog from '../../../client/src/modes/metaCatalog.json';
import splash from '../../../client/src/render/splashCatalog.json';
import type { Element } from '../adventure/content.ts';

export type SpiritRecord = {
  id: string; name: string; element: Element; role: string; rarity: string; skill?: string;
};
export const ROSTER = catalog.characters as SpiritRecord[];
export const rosterById = new Map(ROSTER.map(spirit => [spirit.id, spirit]));
export const ELEMENT_NAME: Record<Element, string> = { fire: 'Hỏa', water: 'Thủy', wood: 'Mộc', light: 'Quang', shadow: 'Ảnh' };

const previews = import.meta.glob<string>(['../../../client/assets/splash/previews/card_chr_som_*.webp', '../../../client/assets/splash/previews/card_demo_0[1-5].webp'], {
  eager: true, import: 'default', query: '?url',
});
const fullSize = import.meta.glob<string>(['../../../client/assets/splash/cards/card_chr_som_*.webp', '../../../client/assets/splash/cards/card_demo_0[1-5].webp'], {
  import: 'default', query: '?url',
});
const actors = import.meta.glob<string>('../../../client/assets/original/actors/*.webp', {
  eager: true, import: 'default', query: '?url',
});
const entries: Record<string, { preview: string; hd: string }> = splash.characters;

function assetPath(path: string) { return '../../../client/' + path.slice(2); }

export function spiritSplash(id: string) {
  const asset = entries[id];
  return asset && previews[assetPath(asset.preview)] || actorArt(id);
}
export function spiritSplashHd(id: string) {
  const asset = entries[id];
  return asset ? fullSize[assetPath(asset.hd)]?.() : undefined;
}
export function actorArt(id: string) { return actors[`../../../client/assets/original/actors/${id}.webp`]; }
