import { BASIC_CHAIN, ITEMS } from './progression.ts';
import type { Skill } from './progression.ts';

type Move=Skill & {clip:typeof BASIC_CHAIN[number]['clip']};
const [a,b,c]=BASIC_CHAIN;
// PROPOSED. Existing weapon IDs keep their rolled attributes and forge tier.
// The animation, contact tick, range and recovery all read the same move.
const schools=[
  {title:'Trọng chùy',detail:'Vung chậm. Đòn cuối đập vòng quanh, trúng cả quái phía sau.',
    moves:[{...b,power:1.13,windup:14,duration:31},{...a,power:1.15,windup:13,duration:31},
      {...c,shape:'area',power:1.52,reach:79,windup:19,duration:39,cooldown:68,fx:'melee/hammer-smash'}]},
  {title:'Trường thương',detail:'Đâm thẳng tầm xa. Đòn cuối đánh xuyên cả hàng phía trước.',
    moves:[{...a,reach:87,power:.87},{...b,reach:94,power:.81},
      {...c,clip:'attack_b',power:1.14,reach:118,fx:'melee/spear-sweep'}]},
  {title:'Song đao',detail:'Ba nhát nhanh ở cự ly gần. Đòn cuối hồi 4 Mana khi trúng.',
    moves:[{...a,windup:6,duration:18,cooldown:19,power:.68,reach:49},
      {...b,windup:6,duration:18,cooldown:19,power:.68,reach:52},
      {...c,clip:'attack_a',windup:8,duration:23,cooldown:43,power:.93,reach:58,fx:'melee/claw-swipe'}]}
] satisfies {title:string;detail:string;moves:Move[]}[];
export function school(id?:string){
  if(!id||ITEMS[id]?.slot!=='weapon')return;
  return schools[Number(id.split('.')[1])%schools.length];
}
export function strike(id?:string,index=0):Move{
  return school(id)?.moves[index]??BASIC_CHAIN[index]??a;
}
