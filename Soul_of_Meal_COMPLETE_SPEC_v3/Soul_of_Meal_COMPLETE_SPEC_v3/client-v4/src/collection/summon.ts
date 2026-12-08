import { BANNERS, META, bannerOdds, drawSpirits, restoreMeta, spiritMember } from '../../../client/src/modes/metaProgress.js';
import { isRecord } from '../core/contracts.ts';
import type { Save, SaveStore } from '../core/save.ts';

export { BANNERS, META, bannerOdds };
export type SummonItem = { id: string; isNew: boolean; essence: number };
export type SummonRequest = { bannerId: string; count: 1 | 10; payment: 'gem' | 'ticket'; key: string };
export type SummonReceipt = SummonRequest & { items: SummonItem[] };
const localKey = 'gacha';

export function summonState(save: Save) {
  const stored = save.modes[localKey];
  const legacy = save.legacyArchive?.meta;
  const source = isRecord(stored) ? stored : isRecord(legacy) ? legacy : undefined;
  return restoreMeta(source, true, save.profile.name);
}

export function summon(saves: SaveStore, request: SummonRequest) {
  return saves.transact(draft => {
    const meta = summonState(draft);
    if (meta.serverOwned) throw new Error('Hồ sơ này quản lý triệu hồi trên máy chủ. Hãy dùng bản tài khoản V3.2.');
    const alreadyDrawn = meta.history.some((receipt: SummonReceipt) => receipt.key === request.key);
    const eligible = draft.collection.filter(id => META.characters.some(spirit => spirit.id === id));
    const result = drawSpirits({ meta, player: { ...draft.profile }, roster: eligible.map(spiritMember),
      adventure: { party: [] as string[] } }, request);
    if (alreadyDrawn) return { changed: false, value: result.receipt as SummonReceipt };
    draft.modes[localKey] = result.save.meta;
    draft.profile.essence = result.save.player.essence;
    draft.collection = [...new Set([...draft.collection, ...result.save.roster.map((spirit: { id: string }) => spirit.id)])];
    return { changed: true, value: result.receipt as SummonReceipt };
  });
}
