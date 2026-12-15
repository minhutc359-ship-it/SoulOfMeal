import type { SaveStore } from '../core/save.ts';
import { musicScene } from '../core/music.ts';
import { openArena } from './arena.ts';
import type { Encounter, Point } from './content.ts';
import { forestTrailProgress, getSave, stage } from './progress.ts';
import { openWorld } from './world.ts';
import type { Area } from './world.ts';
import { currentStoryArea } from './story-world.ts';
import { openStoryScene } from './story-scene.ts';
import { isRoom, townMaps } from './world-layout.ts';
import type { Activity } from './world-layout.ts';
import './play.css';
import './field.css';
import './story.css';
import './world.css';
import './feast.css';

export function mountAdventure(host: HTMLElement, saves: SaveStore, onExit: () => void,
  music: { muted: () => boolean; toggle: () => void }, notice = '',
  door: 'adventure' | 'training' | 'challenge' | Activity = 'adventure', toTower?: () => void) {
  let dispose: (() => void) | undefined;
  let active = true;
  let loading = false;
  let townDoor: Point | undefined;
  const replace = (mount: () => () => void) => {
    dispose?.();
    host.replaceChildren();
    dispose = mount();
    window.scrollTo(0, 0);
  };

  function walk(area: Area, spawn?: Point, resumeAtGoal = false) {
    if ((area === 'forest' || area === 'village') && stage(getSave(saves)) === 'ready') {
      void saves.transact(save => {
        if (stage(save) !== 'ready' || save.quest.v4ForestArea === area) return { changed: false, value: null };
        save.quest.v4ForestArea = area;
        return { changed: true, value: null };
      }).catch(() => {});
    }
    musicScene(area === 'village' || isRoom(area) ? 'village' : 'forest');
    replace(() => openWorld(host, saves, area, (next, position) => {
      if (loading) return;
      if ('area' in next) {
        if (isRoom(next.area) && area === 'village') townDoor = position;
        const door = isRoom(area) && next.area === 'village' ? townDoor
          : area === 'forest' && next.area === 'village' ? townMaps.village.nodes.find(node => node.id === 'forest')
          : undefined;
        walk(next.area, door);
      } else if ('encounter' in next) challenge(next.encounter, () => walk(area, position));
      else if ('activity' in next) void visit(next.activity, () => walk(area, position));
      else cinematic(next.cinematic, next.destination, false, position);
    }, onExit, music, spawn, notice, resumeAtGoal));
    notice = '';
  }

  async function visit(activity: Activity, back: () => void) {
    loading = true;
    try {
      if (activity === 'spirits' || activity === 'summon') {
        const { mountCollection } = await import('../collection/entry.ts');
        if (active) replace(() => mountCollection(host, saves, activity, back));
      } else if (activity === 'festival') {
        const { mountArcade } = await import('../arcade/entry.ts');
        if (active) replace(() => mountArcade(host, saves, back));
      } else if (activity === 'survival') {
        const { mountSurvival } = await import('../survival/entry.ts');
        if (active) {
          musicScene('adventure_battle');
          replace(() => mountSurvival(host, saves, back));
        }
      } else {
        const { mountVillage } = await import('../village/entry.ts');
        if (active) replace(() => mountVillage(host, saves, back, activity, toTower));
      }
    } catch {
      const status = host.querySelector('#world-emote');
      if (status) status.textContent = 'Chưa tải được hoạt động. Hãy thử lại.';
      else if (active) { notice = 'Chưa tải được hoạt động. Hãy thử lại.'; back(); }
    } finally { loading = false; }
  }

  function challenge(encounter: Encounter, back: () => void) {
    replace(() => openArena(host, saves, encounter, back));
  }

  function cinematic(kind: 'opening' | 'epilogue', destination: Area, firstVisit = false, spawn?: Point) {
    musicScene(kind === 'opening' ? 'adventure' : 'village');
    replace(() => openStoryScene(host, kind, () => {
      if (firstVisit) void saves.transact(draft => {
        if (draft.quest.v4OpeningSeen === true) return { changed: false, value: null };
        draft.quest.v4OpeningSeen = true;
        return { changed: true, value: null };
      }).catch(() => {});
      walk(destination, spawn);
    }, getSave(saves).settings.reducedMotion === true || matchMedia('(prefers-reduced-motion: reduce)').matches));
  }

  const save = getSave(saves);
  if (door === 'training' || door === 'challenge') challenge(door, onExit);
  else if (door !== 'adventure') {
    musicScene('village');
    void visit(door, onExit);
  } else if (stage(save) === 'new' && save.quest.v4OpeningSeen !== true && !save.legacyArchive) cinematic('opening', 'village', true);
  else {
    const resumeForest = stage(save) === 'ready' && (
      save.quest.v4ForestArea === 'forest' || (save.quest.v4ForestArea !== 'village' && forestTrailProgress(save) > 0)
    );
    const chapter = currentStoryArea(save);
    walk(chapter ?? (resumeForest ? 'forest' : 'village'), undefined, Boolean(chapter || resumeForest));
  }
  return () => {
    active = false;
    dispose?.();
    host.replaceChildren();
  };
}
