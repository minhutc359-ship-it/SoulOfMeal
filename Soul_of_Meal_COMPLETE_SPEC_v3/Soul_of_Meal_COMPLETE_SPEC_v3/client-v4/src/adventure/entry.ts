import type { Save, SaveStore } from '../core/save.ts';
import { openArena } from './arena.ts';
import type { Encounter } from './content.ts';
import { getSave } from './progress.ts';
import { openWorld } from './world.ts';
import type { Area } from './world.ts';
import './play.css';
import './field.css';

export function mountAdventure(host: HTMLElement, saves: SaveStore, initial: 'village' | 'training' | 'challenge', onExit: (save: Save) => void) {
  let dispose: (() => void) | undefined;
  const replace = (mount: () => () => void) => {
    dispose?.();
    dispose = mount();
    window.scrollTo(0, 0);
  };
  const exit = () => onExit(getSave(saves));

  function walk(area: Area) {
    replace(() => openWorld(host, saves, area, next => {
      if ('area' in next) walk(next.area);
      else challenge(next.encounter, () => walk(area));
    }, exit));
  }

  function challenge(encounter: Encounter, back: () => void) {
    replace(() => openArena(host, saves, encounter, back));
  }

  if (initial === 'village') walk('village');
  else challenge(initial, exit);
  return () => {
    dispose?.();
    host.replaceChildren();
  };
}
