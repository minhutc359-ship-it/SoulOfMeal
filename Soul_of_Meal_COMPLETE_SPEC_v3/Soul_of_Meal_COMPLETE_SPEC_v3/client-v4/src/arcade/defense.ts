import { createSeededRng } from '../core/clock.ts';

export const LANES = 5;
export const COLUMNS = 8;
export const WAVE_COUNT = 5;
export const DEFENDERS = {
  bao: { name: 'Bánh Bao', role: 'Chắn đường', cost: 30, hp: 140, power: 10, cadence: 16, range: .85 },
  pho: { name: 'Phở', role: 'Bắn xa', cost: 40, hp: 53, power: 25, cadence: 22, range: 7 },
  bun: { name: 'Bún Bò', role: 'Sát thương vùng', cost: 45, hp: 75, power: 34, cadence: 30, range: 4 },
  goi: { name: 'Gỏi Cuốn', role: 'Hồi máu', cost: 30, hp: 55, power: 18, cadence: 25, range: 1.5 },
  ca: { name: 'Cà Phê', role: 'Làm chậm', cost: 33, hp: 47, power: 12, cadence: 23, range: 5 },
};
export type Defender = keyof typeof DEFENDERS;
const FOES = {
  fungus: { hp: 49, speed: .7, power: 8 },
  pepper: { hp: 36, speed: 1.3, power: 6 },
  husk: { hp: 125, speed: .6, power: 14 },
  boss: { hp: 310, speed: .43, power: 17 },
};
type Foe = keyof typeof FOES;
type Unit = { key: string; kind: Defender; lane: number; column: number; hp: number; level: number; ready: number; invested: number };
type Enemy = { id: number; kind: Foe; lane: number; x: number; hp: number; slow: number; ready: number };
type Shot = { kind: Defender; lane: number; x: number; damage: number; reach: number };
type DefenseCue = { kind: Defender | 'gate'; lane: number; x: number };
type Spawn = { tick: number; lane: number; kind: Foe };

export const maxUnitHp = (kind: Defender, level: number) => DEFENDERS[kind].hp + (level - 1) * 25;
export const upgradeCost = (level: number) => 15 + level * 10;

export class Defense {
  private roster: Unit[] = [];
  private enemies: Enemy[] = [];
  private shots: Shot[] = [];
  private cues: DefenseCue[] = [];
  private readonly wavePlan: Spawn[][];
  private readonly placement = new Map<Defender, number>();
  private tick = 0;
  private nextWave = 150;
  private waveStarted = 0;
  private spawnIndex = 0;
  private wave = 0;
  private completed = 0;
  private gate = 5;
  private broth = 160;
  private sequence = 0;
  private result: 'won' | 'lost' | null = null;

  constructor(seed: number, difficulty: 'normal' | 'challenge' = 'normal') {
    const random = createSeededRng(seed);
    this.wavePlan = Array.from({ length: WAVE_COUNT }, (_, wave) => {
      const start = Math.floor(random() * LANES);
      return Array.from({ length: 5 + wave * 2 + (difficulty === 'challenge' ? 2 : 0) }, (_, index) => ({
        tick: index * Math.max(12, 28 - wave * 3),
        lane: (start + index) % LANES,
        kind: wave === 4 && index === 5 ? 'boss' : wave > 1 && index % 5 === 2 ? 'husk' : index % 3 === 1 ? 'pepper' : 'fungus',
      }));
    });
  }

  snapshot() {
    return structuredClone({ tick: this.tick, wave: this.wave, completed: this.completed, gate: this.gate,
      broth: this.broth, untilWave: this.nextWave ? Math.max(0, this.nextWave - this.tick) : 0,
      units: this.roster, enemies: this.enemies, shots: this.shots, outcome: this.result });
  }

  takeCues() {
    const cues = this.cues;
    this.cues = [];
    return cues;
  }

  private cue(event: DefenseCue) {
    if (this.cues.length >= 48) this.cues.shift();
    this.cues.push(event);
  }

  unitAt(lane: number, column: number) { return this.roster.find(unit => unit.lane === lane && unit.column === column); }

  place(kind: Defender, lane: number, column: number) {
    const profile = DEFENDERS[kind];
    if (!Object.hasOwn(DEFENDERS, kind) || this.result || !Number.isInteger(lane) || !Number.isInteger(column) ||
      lane < 0 || lane >= LANES || column < 0 || column >= COLUMNS || this.broth < profile.cost ||
      this.unitAt(lane, column) || (this.placement.get(kind) ?? 0) > this.tick ||
      this.enemies.some(enemy => enemy.lane === lane && Math.abs(enemy.x - column - .5) < .42)) return false;
    this.broth -= profile.cost;
    this.placement.set(kind, this.tick + 12);
    this.roster.push({ key: `slot-${lane}-${column}`, kind, lane, column, hp: profile.hp,
      level: 1, ready: this.tick, invested: profile.cost });
    return true;
  }

  upgrade(lane: number, column: number) {
    const unit = this.unitAt(lane, column);
    if (this.result || !unit || unit.level === 3 || this.broth < upgradeCost(unit.level)) return false;
    const cost = upgradeCost(unit.level);
    this.broth -= cost;
    unit.invested += cost;
    unit.level++;
    unit.hp += 25;
    return true;
  }

  sell(lane: number, column: number) {
    const unit = this.unitAt(lane, column);
    if (this.result || !unit) return false;
    this.broth += Math.floor(unit.invested / 2);
    this.roster = this.roster.filter(item => item !== unit);
    return true;
  }

  advance(ticks: number) {
    if (!Number.isSafeInteger(ticks) || ticks < 1) return;
    for (let i = 0; i < ticks && !this.result; i++) this.step();
  }

  private step() {
    this.tick++;
    if (this.tick % 15 === 0) this.broth = Math.min(999, this.broth + 4);
    if (this.nextWave && this.tick >= this.nextWave) {
      this.wave++;
      this.waveStarted = this.tick;
      this.spawnIndex = this.nextWave = 0;
    }
    if (!this.wave) return;
    const wave = this.wavePlan[this.wave - 1]!;
    while (wave[this.spawnIndex] && wave[this.spawnIndex]!.tick <= this.tick - this.waveStarted) {
      const spawn = wave[this.spawnIndex++]!;
      this.enemies.push({ id: ++this.sequence, kind: spawn.kind, lane: spawn.lane, x: COLUMNS + .1,
        hp: FOES[spawn.kind].hp, slow: 0, ready: 0 });
    }
    for (const unit of this.roster) this.fire(unit);
    const traveling: Shot[] = [];
    for (const shot of this.shots) {
      const end = shot.x + .31;
      const target = this.enemies.filter(enemy => enemy.hp > 0 && enemy.lane === shot.lane &&
        enemy.x >= shot.x - .15 && enemy.x <= end + .15).sort((a,b) => a.x - b.x)[0];
      if (target) {
        target.hp -= shot.damage;
        this.cue({ kind: shot.kind, lane: target.lane, x: target.x });
        if (shot.kind === 'ca') target.slow = this.tick + 65;
        if (shot.kind === 'bun') {
          for (const nearby of this.enemies) {
            if (nearby !== target && nearby.hp > 0 && nearby.lane === shot.lane &&
                Math.abs(nearby.x - target.x) < 1.05) nearby.hp -= Math.floor(shot.damage / 2);
          }
        }
      } else if (end < shot.reach) traveling.push({ ...shot, x: end });
    }
    this.shots = traveling;
    const live: Enemy[] = [];
    for (const enemy of this.enemies) {
      if (enemy.hp <= 0) continue;
      const spec = FOES[enemy.kind];
      const step = spec.speed / 30 * (enemy.slow > this.tick ? .55 : 1);
      const blocker = this.roster.filter(unit => unit.lane === enemy.lane && unit.hp > 0 &&
        unit.column + .5 <= enemy.x + .06 && unit.column + .9 >= enemy.x - step)
        .sort((a,b) => b.column - a.column)[0];
      if (!blocker) enemy.x -= step;
      else if (this.tick >= enemy.ready) { blocker.hp -= spec.power; enemy.ready = this.tick + 19; }
      if (enemy.x <= 0) {
        this.gate = Math.max(0, this.gate - 1);
        this.cue({ kind: 'gate', lane: enemy.lane, x: .25 });
      }
      else live.push(enemy);
    }
    this.enemies = live;
    this.roster = this.roster.filter(unit => unit.hp > 0);
    if (this.gate === 0) { this.result = 'lost'; return; }
    if (this.spawnIndex === wave.length && this.enemies.length === 0 && this.nextWave === 0) {
      this.completed = this.wave;
      if (this.wave === WAVE_COUNT) this.result = 'won';
      else this.nextWave = this.tick + 105;
    }
  }

  private fire(unit: Unit) {
    if (this.tick < unit.ready) return;
    const spec = DEFENDERS[unit.kind];
    const strength = spec.power + (unit.level - 1) * 8;
    if (unit.kind === 'goi') {
      const patient = this.roster.find(other => Math.abs(other.lane - unit.lane) <= 1 &&
        Math.abs(other.column - unit.column) <= 1 && other.hp < maxUnitHp(other.kind, other.level));
      if (!patient) return;
      patient.hp = Math.min(maxUnitHp(patient.kind, patient.level), patient.hp + strength);
      this.cue({ kind: 'goi', lane: patient.lane, x: patient.column + .5 });
    } else {
      const x = unit.column + .5;
      const enemy = this.enemies.filter(other => other.hp > 0 && other.lane === unit.lane &&
        other.x >= x && other.x - x < spec.range).sort((a,b) => a.x - b.x)[0];
      if (!enemy) return;
      if (unit.kind === 'bao') {
        enemy.hp -= strength;
        this.cue({ kind: 'bao', lane: enemy.lane, x: enemy.x });
      }
      else this.shots.push({ kind: unit.kind, lane: unit.lane, x, damage: strength, reach: Math.min(COLUMNS + 1, x + spec.range) });
    }
    unit.ready = this.tick + spec.cadence;
  }
}
