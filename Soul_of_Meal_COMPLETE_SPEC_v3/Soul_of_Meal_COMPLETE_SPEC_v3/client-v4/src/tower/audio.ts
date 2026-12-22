import { combatAudio } from '../adventure/audio.ts';
import { AUDIO_GROUP, SKILLS } from './progression.ts';
import type { Shape } from './progression.ts';
import type { Event } from './combat.ts';
import type { Biome } from './world.ts';
import type { SaveStore } from '../core/save.ts';
import wind from '../../../client/assets/audio/forest_wind.ogg';
import confirm from '../../../client/assets/audio/sfx_ui_confirm.ogg';
import slashA from '../../../client/assets/audio/sfx_slash_a.ogg';
import slashB from '../../../client/assets/audio/sfx_slash_b.ogg';
import step from '../../../client/assets/audio/sfx_footstep_leaves_a.ogg';
import ready from '../../../client/assets/audio/sfx_skill_ready.ogg';

const loops = import.meta.glob<string>('./art/ambience/*.{ogg,mp3}', { eager:true,query:'?url',import:'default' });
const ambience = {
  forest:'', ruins:'cave', swamp:'marsh', frost:'peaks', inferno:'ember', storm:'peaks',
  crystal:'cave', garden:'', shadow:'void', astral:'void', city:'marsh', corruption:'ember',
} as const satisfies Record<Biome,string>;
const accents = { line:'slashA', dash:'slashB', chain:'light_impact', heal:'ui', shield:'guard', bolt:'', area:'impact', field:'wood_impact' } as const satisfies Record<Shape,string>;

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
  const ambient = new Audio();
  const format = ambient.canPlayType('audio/ogg; codecs="vorbis"') ? 'ogg' : 'mp3';
  ambient.src = format==='ogg' ? wind : loops['./art/ambience/marsh.mp3']!;
  ambient.preload = 'none';
  ambient.loop = true;
  let scene = "";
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
        if (e.type==='cast' && e.hostile) effects.play('warning',e.skill==='boss-windup'?.78:e.element==='ice'?.94:1);
        else if (e.type==='hit') effects.play(!e.amount?'guard':!e.element||e.element==='neutral'?'impact':AUDIO_GROUP[e.element]+'_impact',
          e.critical?.8:1.08);
        else if (e.type==='effect' && e.element) {
          const skill = e.skill ? SKILLS[e.skill] : undefined;
          if(e.skill==='basic'&&e.fx==='melee/hammer-smash')effects.play('impact',.73);
          else if(e.skill==='basic'&&e.fx==='melee/claw-swipe')effects.play('slashB',1.31);
          else if (e.skill==='basic') effects.play(e.chain===1?'slashB':'slashA',e.chain===2?.79:e.chain===1?1.18:1);
          else {
            const text=e.skill??e.fx??'';
            const tone=[...text].reduce((sum,letter)=>(sum*31+letter.charCodeAt(0))>>>0,0)%13;
            const group=AUDIO_GROUP[e.element];
            effects.play(group+'_'+(skill?.ultimate?'ultimate':e.element==='storm'?'impact':'cast'), .88+tone*.027);
            const accent=skill?.shape ? accents[skill.shape] : '';
            if (accent==='ui') ui.play('ready',.91+tone*.018);
            else if (accent) effects.play(accent,.9+tone*.021);
          }
        } else if (e.type==='land') effects.play('step',.94);
        else if (e.type==='phase') effects.play('guard',e.skill==='chime'?1.36:e.skill==='bell'?.66:.78);
        else if (e.type==='reward') ui.play('ready');
      }
    },
    scene(biome: Biome) {
      const room = ambience[biome];
      if (scene===room) return;
      scene=room;
      ambient.src=room ? loops[`./art/ambience/${room}.${format}`]!
        : format==='ogg' ? wind : loops['./art/ambience/marsh.mp3']!;
      sync();
    },
    confirm() { ui.play('confirm'); },
    victory() { effects.play('victory'); },
    update() { effects.setVolume(levels.sfx); ui.setVolume(levels.ui); sync(); },
    visibility(active: boolean) {enabled = active;sync();},
    dispose() {ambient.pause();ambient.removeAttribute('src');ambient.load();effects.dispose();ui.dispose();},
  };
}
