import { combatAudio } from '../adventure/audio.ts';
import { AUDIO_GROUP, SKILLS } from './progression.ts';
import type { Event } from './combat.ts';
import type { SaveStore } from '../core/save.ts';
import wind from '../../../client/assets/audio/forest_wind.ogg';
import confirm from '../../../client/assets/audio/sfx_ui_confirm.ogg';
import slashA from '../../../client/assets/audio/sfx_slash_a.ogg';
import slashB from '../../../client/assets/audio/sfx_slash_b.ogg';
import step from '../../../client/assets/audio/sfx_footstep_leaves_a.ogg';
import ready from '../../../client/assets/audio/sfx_skill_ready.ogg';

export type Mixer = { sfx: number; ui: number; ambience: number; music: number };
export function mixerSettings(store: SaveStore): Mixer {
  const profile = store.inspect();
  const data = 'save' in profile ? profile.save.settings : {};
  const read = (key: string) => typeof data[key]==='number'?Math.min(100,Math.max(0,data[key])):70;
  return {sfx:read('sfx'),ui:read('towerUi'),ambience:read('ambience'),music:read('music')};
}
export function towerSound(levels: Mixer) {
  const effects = combatAudio(levels.sfx, {
    slashA:{url:slashA,filename:'sfx_slash_a.ogg'}, slashB:{url:slashB,filename:'sfx_slash_b.ogg'},
    step:{url:step,filename:'sfx_footstep_leaves_a.ogg'},
  });
  const ui = combatAudio(levels.ui,{confirm:{url:confirm,filename:'sfx_ui_confirm.ogg'},ready:{url:ready,filename:'sfx_skill_ready.ogg'}},false);
  const ambient = new Audio(wind);
  ambient.preload = 'none';
  ambient.loop = true;
  let slash = false;
  let enabled = true;
  function sync() {
    ambient.volume = levels.ambience/100*.3;
    if (document.hidden || !enabled || !ambient.volume) ambient.pause();
    else if (ambient.paused) void ambient.play().catch(()=>{});
  }
  sync();
  return {
    events(events: Event[]) {
      for (const e of events) {
        if (e.type==='cast' && e.hostile) effects.play('warning',e.element==='ice'?.94:1);
        else if (e.type==='hit') effects.play(!e.amount?'guard':'impact',e.critical?.8:1.08);
        else if (e.type==='effect' && e.element) {
          const skill = e.skill ? SKILLS[e.skill] : undefined;
          if (e.skill==='basic') {slash=!slash;effects.play(slash?'slashA':'slashB');}
          else {
            const tone = (e.skill?.length??0)%6;
            effects.play(AUDIO_GROUP[e.element]+'_'+(skill?.ultimate?'ultimate': e.element==='storm'?'impact':'cast'),
              e.element==='ice'?.82+tone*.035:e.element==='storm'?1.16+tone*.045:.92+tone*.059);
          }
        } else if (e.type==='land') effects.play('step',.94);
        else if (e.type==='reward' || e.type==='phase') ui.play('ready');
      }
    },
    confirm() { ui.play('confirm'); },
    victory() { effects.play('victory'); },
    update() { effects.setVolume(levels.sfx); ui.setVolume(levels.ui); sync(); },
    visibility(active: boolean) {enabled = active;sync();},
    dispose() {ambient.pause();ambient.removeAttribute('src');ambient.load();effects.dispose();ui.dispose();},
  };
}
