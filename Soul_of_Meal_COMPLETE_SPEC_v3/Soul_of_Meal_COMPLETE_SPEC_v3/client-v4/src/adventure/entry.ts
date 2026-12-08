import type { Save, SaveStore } from '../core/save.ts';
import { musicScene } from '../core/music.ts';
import { openArena } from './arena.ts';
import type { Encounter } from './content.ts';
import { getSave, stage } from './progress.ts';
import { openWorld } from './world.ts';
import type { Area } from './world.ts';
import { currentStoryArea } from './story-world.ts';
import { openStoryScene } from './story-scene.ts';
import './play.css';
import './field.css';
import './story.css';

export function mountAdventure(host: HTMLElement, saves: SaveStore, initial: 'village' | 'training' | 'challenge', onExit: (save: Save) => void) {
  let dispose: (() => void) | undefined;
  const replace = (mount: () => () => void) => {
    dispose?.();
    dispose = mount();
    window.scrollTo(0, 0);
  };
  const exit = () => onExit(getSave(saves));

  function walk(area: Area) {
    musicScene(area === 'village' ? 'village' : 'forest');
    replace(() => openWorld(host, saves, area, next => {
      if ('area' in next) walk(next.area);
      else if ('encounter' in next) challenge(next.encounter, () => walk(area));
      else cinematic(next.cinematic, next.destination);
    }, exit));
  }

  function challenge(encounter: Encounter, back: () => void) {
    replace(() => openArena(host, saves, encounter, back));
  }

  function cinematic(kind: 'opening' | 'epilogue', destination: Area, firstVisit = false) {
    musicScene(kind === 'opening' ? 'adventure' : 'village');
    replace(() => openStoryScene(host, kind, () => {
      if (firstVisit) void saves.transact(draft => {
        if (draft.quest.v4OpeningSeen === true) return { changed: false, value: null };
        draft.quest.v4OpeningSeen = true;
        return { changed: true, value: null };
      }).catch(() => {});
      walk(destination);
    }, getSave(saves).settings.reducedMotion === true || matchMedia('(prefers-reduced-motion: reduce)').matches));
  }

  if (initial === 'village') {
    const save = getSave(saves);
    if (stage(save) === 'new' && save.quest.v4OpeningSeen !== true && !save.legacyArchive) cinematic('opening', 'village', true);
    else walk(currentStoryArea(save) ?? 'village');
  } else challenge(initial, exit);
  return () => {
    dispose?.();
    host.replaceChildren();
  };
}
