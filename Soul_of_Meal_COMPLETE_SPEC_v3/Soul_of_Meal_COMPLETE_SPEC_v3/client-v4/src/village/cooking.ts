import { createSeededRng } from '../core/clock.ts';
import { SEASONINGS } from './content.ts';
import type { Quality } from './content.ts';

export class Cooking {
  readonly order: readonly number[];
  private readonly seed: number;
  private readonly assisted: boolean;
  private phase: 'prep' | 'heat' | 'season' | 'done' = 'prep';
  private tick = 0;
  private cutScores: number[] = [];
  private heat = 46;
  private heatTicks = 0;
  private hotTicks = 0;
  private seasoning = 0;
  private correct = 0;

  constructor(seed: number, assisted: boolean) {
    this.seed = seed;
    this.assisted = assisted;
    const rng = createSeededRng(seed);
    this.order = [0, 1, 2, 3].map(id => ({ id, draw: rng() })).sort((a, b) => a.draw - b.draw)
      .slice(0, 3).map(value => value.id);
  }

  private get knife() {
    const cycle = (this.tick + this.seed % 37) % 42;
    return Math.round(100 * (1 - Math.abs(cycle - 21) / 21));
  }

  snapshot() {
    const accuracy = ([...this.cutScores].reduce((sum, score) => sum + score, 0) / 3 +
      this.hotTicks / 105 + this.correct / 3) / 3;
    const quality: Quality = accuracy >= .86 ? 2 : accuracy >= .60 ? 1 : 0;
    return { prepScore:Math.round(this.cutScores.reduce((sum,s)=>sum+s,0)*100/3),heatScore:Math.round(this.hotTicks*100/105),
      seasoningScore:this.correct,phase: this.phase, knife: this.knife, cuts: this.cutScores.length, heat: Math.round(this.heat),
      heatTime: Math.max(0, (105 - this.heatTicks) / 30), seasoning: this.seasoning,
      recipeOrder: this.order.map(index => SEASONINGS[index]!), quality };
  }

  cut() {
    if (this.phase !== 'prep') return;
    this.cutScores.push(this.assisted ? .82 : Math.max(.12, 1 - Math.abs(50 - this.knife) / 42));
    if (this.cutScores.length === 3) this.phase = 'heat';
  }

  adjustHeat(amount: -1 | 1) {
    if (this.phase === 'heat') this.heat = Math.min(100, Math.max(0, this.heat + amount * 13));
  }

  season(index: number) {
    if (this.phase !== 'season' || !Number.isInteger(index) || index < 0 || index >= SEASONINGS.length) return;
    if (this.order[this.seasoning] === index) this.correct++;
    if (++this.seasoning === this.order.length) this.phase = 'done';
  }

  advance(ticks: number) {
    if (!Number.isSafeInteger(ticks) || ticks <= 0 || this.phase === 'done') return;
    this.tick += ticks;
    if (this.phase !== 'heat') return;
    for (let i = 0; i < ticks && this.heatTicks < 105; i++) {
      this.heatTicks++;
      this.heat = this.assisted ? 52 : Math.max(0, this.heat - .33);
      if (this.heat >= 40 && this.heat <= 65) this.hotTicks++;
    }
    if (this.heatTicks === 105) this.phase = 'season';
  }
}
