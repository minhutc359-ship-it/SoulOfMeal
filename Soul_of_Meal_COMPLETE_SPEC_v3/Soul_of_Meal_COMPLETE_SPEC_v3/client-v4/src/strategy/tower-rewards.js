import { browserSaveStore } from '../core/save.ts';
import { HEROES } from '../tower/heroes.ts';

export function towerRewards() {
  const profile = browserSaveStore().inspect();
  if (profile.kind !== 'ready' && profile.kind !== 'backup') return { milestone: 0, unlocked: [] };
  const tower = profile.save.modes.infiniteTower;
  const best = tower?.best;
  return {
    milestone: Number.isSafeInteger(best) && best >= 0 ? Math.floor(best / 10) : 0,
    unlocked: HEROES.filter(hero=>hero.floor > 0 && Number(best)>=hero.floor && profile.save.collection.includes(hero.id))
      .map(hero=>hero.id),
  };
}
