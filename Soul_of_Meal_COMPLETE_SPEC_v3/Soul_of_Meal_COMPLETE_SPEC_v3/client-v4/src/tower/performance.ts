import { HEROES, signature } from './heroes.ts';
import { AUDIO_GROUP, SKILLS } from './progression.ts';
import { PHASE_GUARD_TICKS } from './combat.ts';
import { HZ } from './world.ts';

const clamp=(n:number)=>Math.max(0,Math.min(1,n));
type Cast = { from:number; hit:number; end:number; skill:string };

// Sample the actual action timeline. Seeking, hit stop and pause need no separate clock.
export function legendFrame(hero:string,cast:Cast,tick:number) {
  const skill=SKILLS[cast.skill];
  if (!skill?.ultimate || tick<cast.from || tick>=Math.min(cast.hit+15,cast.end)) return;
  const actor=HEROES.find(h=>h.id===hero);
  if (!actor) return;
  const theme=AUDIO_GROUP[SKILLS[signature(actor.id).ultimate]!.element];
  const charge=clamp((tick-cast.from)/Math.max(1,cast.hit-cast.from));
  const release=clamp((tick-cast.hit)/Math.max(1,Math.min(15,cast.end-cast.hit)));
  const alpha=clamp((tick-cast.from)/6)*clamp((1-release)*2);
  const enter=(1-charge)**3;
  // Displacement towards the center of the screen and height above the seal.
  const lift=Math.sin(charge*Math.PI);
  switch (theme) {
    case 'fire': return {theme,alpha,charge,release,dx:-27*enter+10*release,dy:18*enter-11*lift-4*release};
    case 'water':return {theme,alpha,charge,release,dx:-8*Math.sin(2*Math.PI*charge),dy:14*enter-12*charge+10*release};
    case 'wood':return {theme,alpha,charge,release,dx:4*lift,dy:28*enter-6*charge};
    case 'light':return {theme,alpha,charge,release,dx:-15*enter+7*lift,dy:-25*lift+7*release};
    case 'shadow':return {theme,alpha,charge,release,dx:-32*enter+24*release,dy:-12*enter+6*release};
  }
}

// The game pans its canvas on phones. Position the portrait inside the visible
// strip, on the side with room for it. Never cover the player's action pose.
export function flank(hx:number,start:number,span:number) {
  const right=hx<start+span/2;
  const margin=Math.min(77,span*.21);
  const x=start+(right?span-margin:margin);
  const scale=margin/77;
  if (Math.abs(hx-x)<32+47*scale) return;
  return {x,scale,sign:right?-1:1};
}

export function guardFrame(phase:number,until:number,tick:number) {
  if (!phase || until<=tick) return;
  const t=clamp(1-(until-tick)/PHASE_GUARD_TICKS);
  return {t,stage:phase+1,seconds:Math.ceil((until-tick)*10/HZ)/10,
    alpha:Math.min(1,(1-t)*5),radius:55+14*(1-(1-t)**3)};
}
