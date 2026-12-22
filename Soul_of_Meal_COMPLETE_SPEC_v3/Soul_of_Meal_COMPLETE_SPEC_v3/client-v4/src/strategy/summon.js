import { impactArt } from '../fx/element-art.js';
import { ring } from '../art/marks.ts';
import atlas from '../art/marks.png';
import './summon.css';

// Attached to the actual portrait, so a removed unit or replaced match
// cannot leave a flare floating on another player's lane.
export function summon(avatar, element, limited=false, revived=false) {
  if (!avatar?.isConnected || !Object.hasOwn(impactArt,element)) return;
  avatar.querySelector('.summon-arrival')?.remove();
  const cue=document.createElement('span');
  cue.className='summon-arrival';
  cue.dataset.element=element;
  cue.dataset.intensity=limited?'low':revived?'revive':'full';
  cue.setAttribute('aria-hidden','true');
  const cell=ring[element];
  cue.style.setProperty('--seal-art','url("'+atlas+'")');
  cue.style.setProperty('--seal-x',(cell%4)*100/3+'%');
  cue.style.setProperty('--seal-y',Math.floor(cell/4)*100/3+'%');
  if (!limited) cue.style.setProperty('--burst-art','url("'+impactArt[element]+'")');
  cue.addEventListener('animationend',event=>{
    if (!event.pseudoElement) cue.remove();
  });
  avatar.append(cue);
  // animationend is not dispatched when motion preferences change mid-flight.
  setTimeout(()=>cue.remove(),1050);
}
