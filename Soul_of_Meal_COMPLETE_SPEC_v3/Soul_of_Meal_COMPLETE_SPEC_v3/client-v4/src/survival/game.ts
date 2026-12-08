import { createSeededRng } from '../core/clock.ts';
import { isCount } from '../core/contracts.ts';
import type { Point, SpiritId } from '../adventure/content.ts';
import { BOSS_TICK, BOUNDS, DASH_COOLDOWN, ENEMY_CAP, ENEMY_TYPES, FIGHTERS, MAX_RANK, ORB_CAP,
  ORB_LIFETIME, SKILLS, SURVIVAL_TICKS, survivalBasicReach, UPGRADES, UPGRADE_IDS, xpForLevel } from './content.ts';
import type { EnemyType, Skill, Upgrade } from './content.ts';

const square = (x: number, y: number) => x * x + y * y;
const distance2 = (a: Point, b: Point) => square(a.x - b.x, a.y - b.y);
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

type Enemy = Point & { kind: EnemyType; hp: number; maxHp: number; facing: number; heading: Point; slowedUntil: number; hitUntil: number };
type Orb = Point & { xp: number; expires: number };
type Mark = Point & { kind: Skill | 'hit' | 'level' | 'orb'; fromX: number; fromY: number; radius: number; serial: number; until: number };
type Outcome = 'won' | 'lost' | 'boss-escaped';

export class Survival {
  readonly fighter: SpiritId;
  readonly player = { x: 235, y: 154, hp: 0, maxHp: 0, facing: 1, heading: { x: 1, y: 0 }, moving: false, invulnerableUntil: 0, dashUntil: 0, dashReady: 0 };
  readonly roster: Enemy[] = Array.from({ length: ENEMY_CAP }, () => ({
    kind: 'mushroom', x: 0, y: 0, hp: 0, maxHp: 0, facing: 1, heading: { x: 1, y: 0 }, slowedUntil: 0, hitUntil: 0,
  }));
  readonly orbs: Orb[] = Array.from({ length: ORB_CAP }, () => ({ xp: 0, x: 0, y: 0, expires: 0 }));
  readonly marks: Mark[] = Array.from({ length: 16 }, () => ({
    kind: 'hit', x: 0, y: 0, radius: 0, fromX: 0, fromY: 0, serial: 0, until: 0,
  }));
  readonly ranks = Object.fromEntries(UPGRADE_IDS.map(id => [id, id === 'bolt' ? 1 : 0])) as Record<Upgrade, number>;
  readonly hazard = { x: 0, y: 0, resolve: 0, radius: 0, flash: 0 };
  readonly reached = { enemies: 0, orbs: 0 };
  tick = 0;
  kills = 0;
  elites = 0;
  xp = 0;
  level = 1;
  choices: Upgrade[] = [];
  outcome: Outcome | null = null;
  bossDefeated = false;

  private readonly spec;
  private readonly spawnRng;
  private readonly upgradeRng;
  private readonly ready: Record<Skill, number> = { bolt: 0, blades: 0, pulse: 0, meteor: 0, vortex: 0 };
  private movement = { x: 0, y: 0 };
  private dashVector = { x: 1, y: 0 };
  private nextGroup = 2;
  private nextElite = 36 * 30;
  private nextHazard = BOSS_TICK + 60;
  private nextEnemy = 1;
  private nextOrb = 0;
  private markSerial = 0;

  constructor(seed: number, fighter: SpiritId) {
    if (!isCount(seed) || seed > 0xffff_ffff || !Object.hasOwn(FIGHTERS, fighter)) throw new Error('Invalid survival setup');
    this.fighter = fighter;
    this.spec = FIGHTERS[fighter];
    this.player.hp = this.player.maxHp = this.spec.hp;
    this.spawnRng = createSeededRng(seed);
    this.upgradeRng = createSeededRng(seed ^ 0x9e37_79b9);
  }

  get wave() { return Math.min(5, 1 + Math.floor(this.tick / 1800)); }
  get xpGoal() { return xpForLevel(this.level); }
  get boss() { return this.roster[0]!; }

  steer(point: Point) {
    const length = Math.hypot(point.x, point.y);
    this.movement = length && Number.isFinite(length) ? { x: point.x / length, y: point.y / length } : { x: 0, y: 0 };
  }

  dash() {
    const player = this.player;
    if (this.outcome || this.choices.length || this.tick < player.dashReady) return false;
    this.dashVector = this.movement.x || this.movement.y ? { ...this.movement } : { x: player.facing, y: 0 };
    player.dashUntil = this.tick + 6;
    player.dashReady = this.tick + DASH_COOLDOWN;
    return true;
  }

  choose(upgrade: Upgrade) {
    if (this.outcome || !this.choices.includes(upgrade)) return false;
    this.ranks[upgrade]++;
    this.xp -= this.xpGoal;
    this.level++;
    this.choices = [];
    const player = this.player;
    if (upgrade === 'vitality') player.maxHp += 32;
    player.hp = Math.min(player.maxHp, player.hp + (upgrade === 'vitality' ? 40 : 12));
    this.mark('level', player, 21, 26);
    this.offerUpgrades();
    return true;
  }

  advance(ticks: number) {
    if (!isCount(ticks)) return;
    for (let index = 0; index < ticks && !this.outcome && !this.choices.length; index++) this.step();
  }

  result() {
    const time = Math.floor(this.tick / 30);
    const score = time * 2 + this.kills * 8 + this.elites * 24 + (this.bossDefeated ? 250 : 0)
      + (this.outcome === 'won' ? 400 : 0);
    return { result: this.outcome, ticks: this.tick, kills: this.kills, elites: this.elites, level: this.level,
      score, bossDefeated: this.bossDefeated, fighter: this.fighter };
  }

  private step() {
    this.tick++;
    this.movePlayer();
    this.spawn();
    this.cast();
    this.moveEnemies();
    this.stepHazard();
    if (this.player.hp <= 0) this.outcome = 'lost';
    else if (this.tick >= SURVIVAL_TICKS) this.outcome = this.bossDefeated ? 'won' : 'boss-escaped';
    if (!this.outcome) this.collect();
  }

  private movePlayer() {
    const player = this.player;
    const dashing = this.tick <= player.dashUntil;
    const vector = dashing ? this.dashVector : this.movement;
    const pace = dashing ? 12 : this.spec.speed * (1 + this.ranks.stride * .09) / 30;
    player.x = clamp(player.x + vector.x * pace, BOUNDS.left, BOUNDS.right);
    player.y = clamp(player.y + vector.y * pace, BOUNDS.top, BOUNDS.bottom);
    player.moving = Boolean(vector.x || vector.y);
    if (vector.x || vector.y) player.heading = vector;
    if (vector.x) player.facing = vector.x > 0 ? 1 : -1;
  }

  private spawn() {
    if (this.tick >= this.nextGroup) {
      this.nextGroup = this.tick + [70, 60, 48, 41, 34][this.wave - 1]!;
      for (let i = 0; i <= this.wave; i++) this.addEnemy(this.spawnRng() < this.wave * .10 ? 'pepper' : 'mushroom');
    }
    if (this.tick >= this.nextElite && this.tick < BOSS_TICK) {
      this.addEnemy('elite');
      this.nextElite = this.tick + 900;
    }
    if (this.tick === BOSS_TICK) this.addEnemy('boss');
  }

  private addEnemy(kind: EnemyType) {
    let index = 0;
    if (kind !== 'boss') {
      for (let i = 0; i < ENEMY_CAP - 1; i++) {
        const cursor = this.nextEnemy;
        this.nextEnemy = cursor === ENEMY_CAP - 1 ? 1 : cursor + 1;
        if (!this.roster[cursor]!.hp) { index = cursor; break; }
      }
      if (!index) return;
    }
    // Enter toward the far half of the field so the spawn never materializes on top of the player.
    const player = this.player;
    const across = this.spawnRng() < .53;
    const x = across ? (player.x < 240 ? BOUNDS.right : BOUNDS.left) : BOUNDS.left + this.spawnRng() * 436;
    const y = across ? BOUNDS.top + this.spawnRng() * 183 : (player.y < 159 ? BOUNDS.bottom : BOUNDS.top);
    const enemy = this.roster[index]!;
    enemy.kind = kind;
    enemy.hp = enemy.maxHp = ENEMY_TYPES[kind].hp + (kind === 'boss' ? 0 : (this.wave - 1) * 6);
    enemy.x = x;
    enemy.y = y;
    enemy.hitUntil = enemy.slowedUntil = 0;
    enemy.facing = x > player.x ? -1 : 1;
    enemy.heading = { x: player.x - x, y: player.y - y };
  }

  private nearest(origin: Point, range: number, ignored?: Enemy) {
    let chosen: Enemy | undefined;
    let distance = range * range;
    for (const enemy of this.roster) {
      if (!enemy.hp || enemy === ignored) continue;
      const gap = distance2(origin, enemy);
      if (gap < distance) { distance = gap; chosen = enemy; }
    }
    return chosen;
  }

  private cast() {
    const player = this.player;
    const strength = 1 + .20 * this.ranks.strength;
    for (const skill of SKILLS) {
      const rank = this.ranks[skill];
      if (!rank || this.tick < this.ready[skill]) continue;
      const range = skill === 'bolt' ? survivalBasicReach(this.fighter, rank)
        : skill === 'blades' ? 42 + rank * 7 : 121 + rank * 8;
      const target = this.nearest(player, range);
      if (!target) continue;
      this.ready[skill] = this.tick + Math.ceil(UPGRADES[skill].cooldown * (1 - .14 * this.ranks.haste));
      if (skill === 'bolt') {
        const amount = Math.round((this.spec.damage + (rank - 1) * 12) * strength);
        this.mark(skill, target, 6, 7);
        // Acquire a second target before the first hit retires the primary slot.
        const extra = rank >= 2 ? this.nearest(player, range, target) : undefined;
        this.damage(target, amount);
        if (extra) { this.mark(skill, extra, 6, 7); this.damage(extra, rank === 3 ? amount : Math.ceil(amount * .68)); }
        continue;
      }
      const radius = (skill === 'blades' ? 41 : skill === 'meteor' ? 31 : 25) + rank * 7;
      const power = (skill === 'meteor' ? 46 : skill === 'blades' ? 27 : 22) + rank * 10;
      const center = skill === 'blades' ? player : target;
      this.mark(skill, center, radius, skill === 'vortex' ? 24 : 14);
      for (const enemy of this.roster) {
        if (!enemy.hp || distance2(center, enemy) > radius ** 2) continue;
        if (skill === 'vortex') enemy.slowedUntil = this.tick + 45;
        this.damage(enemy, Math.round(power * strength));
      }
    }
  }

  private mark(kind: Mark['kind'], point: Point, radius: number, lifetime: number) {
    const mark = this.marks[this.markSerial % this.marks.length]!;
    mark.serial = ++this.markSerial;
    mark.kind = kind;
    mark.x = point.x;
    mark.y = point.y;
    mark.fromX = this.player.x;
    mark.fromY = this.player.y;
    mark.radius = radius;
    mark.until = this.tick + lifetime;
  }

  private damage(enemy: Enemy, amount: number) {
    enemy.hp = Math.max(0, enemy.hp - amount);
    enemy.hitUntil = this.tick + 4;
    if (enemy.hp) return;
    this.kills++;
    if (enemy.kind === 'elite') this.elites++;
    if (enemy.kind === 'boss') { this.bossDefeated = true; this.hazard.resolve = 0; }
    let index = this.nextOrb;
    for (let offset = 0; offset < ORB_CAP; offset++) {
      const candidate = (this.nextOrb + offset) % ORB_CAP;
      if (!this.orbs[candidate]!.xp) { index = candidate; break; }
    }
    const orb = this.orbs[index]!;
    this.nextOrb = (index + 1) % ORB_CAP;
    orb.x = enemy.x;
    orb.y = enemy.y;
    orb.xp = ENEMY_TYPES[enemy.kind].xp;
    orb.expires = this.tick + ORB_LIFETIME;
  }

  private moveEnemies() {
    const player = this.player;
    let enemies = 0;
    for (const enemy of this.roster) {
      if (!enemy.hp) continue;
      enemies++;
      const spec = ENEMY_TYPES[enemy.kind];
      const dx = player.x - enemy.x;
      const dy = player.y - enemy.y;
      const gap = Math.hypot(dx, dy);
      enemy.heading.x = dx;
      enemy.heading.y = dy;
      if (gap < spec.size + 8) { this.hurt(spec.damage + this.wave - 1); continue; }
      const speed = (spec.speed + (this.wave - 1) * 3) * (this.tick < enemy.slowedUntil ? .48 : 1) / 30;
      enemy.x += dx * speed / gap;
      enemy.y += dy * speed / gap;
      if (dx) enemy.facing = dx > 0 ? 1 : -1;
    }
    this.reached.enemies = Math.max(this.reached.enemies, enemies);
  }

  private hurt(amount: number) {
    const player = this.player;
    if (this.tick <= player.dashUntil || this.tick < player.invulnerableUntil || player.hp <= 0) return;
    player.hp = Math.max(0, player.hp - amount);
    player.invulnerableUntil = this.tick + 17;
    this.mark('hit', player, 12, 12);
  }

  private stepHazard() {
    if (!this.boss.hp) return;
    const hazard = this.hazard;
    if (hazard.resolve === this.tick) {
      if (distance2(hazard, this.player) <= hazard.radius ** 2) this.hurt(33);
      hazard.flash = this.tick + 11;
      hazard.resolve = 0;
    }
    if (this.tick < this.nextHazard) return;
    this.nextHazard = this.tick + 80;
    hazard.x = this.player.x;
    hazard.y = this.player.y;
    hazard.radius = this.boss.hp < this.boss.maxHp / 2 ? 42 : 33;
    hazard.resolve = this.tick + 28;
  }

  private collect() {
    let orbs = 0;
    const magnet = 33 + (this.spec.magnet ?? 0) + this.ranks.magnet * 14;
    for (const orb of this.orbs) {
      if (!orb.xp) continue;
      if (orb.expires <= this.tick) { orb.xp = 0; continue; }
      orbs++;
      const dx = this.player.x - orb.x;
      const dy = this.player.y - orb.y;
      const gap = Math.hypot(dx, dy);
      if (gap <= 11) {
        this.xp += orb.xp;
        orb.xp = 0;
        this.mark('orb', this.player, 10, 9);
      } else if (gap <= magnet) {
        orb.x += dx / gap * 6;
        orb.y += dy / gap * 6;
      }
    }
    this.reached.orbs = Math.max(this.reached.orbs, orbs);
    if (this.xp >= this.xpGoal) this.offerUpgrades();
  }

  private offerUpgrades() {
    if (this.xp < this.xpGoal) return;
    const available = UPGRADE_IDS.filter(id => this.ranks[id] < MAX_RANK);
    if (available.length < 3) { this.xp = Math.min(this.xp, this.xpGoal); return; }
    this.choices = Array.from({ length: 3 }, () => available.splice(Math.floor(this.upgradeRng() * available.length), 1)[0]!);
  }
}
