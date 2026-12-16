import { createSeededRng } from '../core/clock.ts';
import { FISH, PONDS } from './content.ts';
import type { Fish, Pond } from './content.ts';

export function fishFor(seed: number, pond: Pond, bait: boolean): Fish {
  const random = createSeededRng(seed)();
  const list = PONDS[pond].fish;
  const weighted = pond === 'spring' ? Math.max(0, random - (bait ? .20 : 0)) : random;
  if (pond === 'spring') return weighted < .13 ? list[2] : weighted < .39 ? list[1] : list[0];
  return list[weighted < .55 && !bait ? 0 : weighted < .78 ? 1 : 2];
}

export class Fishing {
  private readonly fish: Fish;
  private readonly assisted: boolean;
  private readonly writeBait: boolean;
  private readonly biteAt: number;
  private phase: 'aim' | 'wait' | 'bite' | 'reel' | 'done' = 'aim';
  private tick = 0;
  private stageTick = 0;
  private tension = 36;
  private stamina = 100;
  private holding = false;
  private success = false;
  private castPower = 0;

  constructor(seed: number, pond: Pond, bait: boolean, assisted: boolean) {
    this.fish = fishFor(seed, pond, bait);
    this.assisted = assisted;
    this.writeBait = bait;
    this.biteAt = 45 + seed % 41;
  }

  private get power() {
    if (this.phase !== 'aim') return this.castPower;
    return Math.round(100 * (1 - Math.abs(this.tick % 52 - 26) / 26));
  }

  private get surge() {
    const cycle={river_carp:0,river_loach:78,rock_perch:64,river_prawn:48,moon_koi:95}[this.fish];
    return !this.assisted && this.phase==='reel' && cycle>0 && this.stageTick%cycle>=cycle-(this.fish==='moon_koi'?26:14);
  }

  snapshot() {
    return { surge:this.surge, phase: this.phase, power: this.power, tension: Math.round(this.tension), stamina: Math.round(this.stamina),
      result: this.phase === 'done' && this.success ? this.fish : null };
  }

  cast() {
    if (this.phase !== 'aim') return;
    this.castPower = this.assisted ? 65 : this.power;
    this.stage('wait');
  }

  hook() {
    if (this.phase !== 'bite') return;
    this.tension = 52 - this.castPower * .19;
    this.stage('reel');
  }

  reel(pressed: boolean) {
    this.holding = pressed && this.phase === 'reel';
  }

  private stage(next: typeof this.phase) { this.phase = next; this.stageTick = this.tick; }

  advance(ticks: number) {
    if (!Number.isSafeInteger(ticks) || ticks <= 0) return;
    for (let i = 0; i < ticks && this.phase !== 'done'; i++) {
      this.tick++;
      const elapsed = this.tick - this.stageTick;
      if (this.phase === 'wait' && elapsed >= this.biteAt) this.stage('bite');
      else if (this.phase === 'bite' && elapsed >= (this.assisted ? 150 : this.writeBait ? 48 : 32)) this.stage('done');
      else if (this.phase === 'reel') {
        const fight = FISH[this.fish].fight;
        if (this.assisted) this.tension = this.holding ? 48 : 28;
        else {
          const wobble = Math.sin(this.tick / 11) * .27 * fight + (this.surge?.49:0);
          this.tension = Math.max(0, this.tension + (this.holding ? .84 + fight * .25 : -.76) + wobble);
        }
        if (this.holding && this.tension >= 20 && this.tension <= 78) this.stamina -= this.assisted ? 3 : 1.28 / fight;
        else if (this.tension < 8) this.stamina = Math.min(100, this.stamina + .16);
        if (this.stamina <= 0) {
          this.success = true;
          this.stage('done');
        } else if (this.tension > 100 || elapsed >= 600) this.stage('done');
      }
    }
  }
}
