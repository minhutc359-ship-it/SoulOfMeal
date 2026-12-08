import { createSeededRng } from '../core/clock.ts';
import { checksum, isCount, isRecord } from '../core/contracts.ts';
import { CHALLENGE_BOSSES, CHALLENGE_LEVELS, CHALLENGE_RULES, PHASE_GUARD_TICKS,
  PHASE_THRESHOLDS, challengeHp, challengeTicks, isChallenge } from './challenge-content.ts';
import type { Challenge } from './challenge-content.ts';
import { CHAPTERS, isStoryRegion, STORY_RULES } from './story-content.ts';
import { CAMPAIGN_RULES, encounterFormation, isCampaignRegion } from './formations.ts';
import type { Json } from '../core/contracts.ts';
import { ADVENTURE_RULES, ENCOUNTERS, ENEMIES, FIELD, HEAVY, OBSTACLES, SPIRITS, TIME_LIMIT, isSpirit } from './content.ts';
import type { Ability, Action, Encounter, EnemyKind, Point, Shape, SpiritId, Status } from './content.ts';

const ZERO: Point = { x: 0, y: 0 };
const RIGHT: Point = { x: 1, y: 0 };
const MAX_STAMINA = 100;
const REGEN_DELAY = 21;
const PLAYER_RADIUS = 9;
export const PROJECTILE_SPEED = 8;
export const ENEMY_SHOT_SPEED = 5;
const actions = new Set<string>(['attack', 'heavy', 'skill1', 'skill2', 'ultimate', 'dash', 'parry']);

export type ArenaInput =
  | { type: 'move' | 'aim'; direction: Point }
  | { type: 'action'; action: Action }
  | { type: 'switch'; slot: number };

type Effect = { kind: Status; until: number; strength: number; nextTick: number };
type Cast = { id: string; action: Action; started: number; ends: number; dir: Point; ability: Ability | null };
type Fighter = {
  id: SpiritId; hp: number; maxHp?: number; energy: number; stamina: number; lastSpend: number;
  cooldowns: Partial<Record<Action, number>>; shield: Effect | null;
};
type Tell = { origin: Point; direction: Point; shape: Shape; range: number; resolves: number; parryable: boolean };
type Enemy = {
  id: string; kind: EnemyKind; position: Point; direction: Point; hp: number; phase: number;
  tell: Tell | null; ready: number; statuses: Effect[]; nextReaction: number;
  maxHp?: number; guardUntil?: number; strikes?: number;
};
type Projectile = { id: string; position: Point; direction: Point; remaining: number } &
  ({ source: SpiritId; ability: Ability; action: Action; attack: number } | { source: string; enemyAttack: number });
export type CombatEvent =
  | { type: 'cast'; tick: number; id: string; ability: Ability; point: Point }
  | { type: 'release'; tick: number; id: string; point: Point; dir: Point; ability: Ability }
  | { type: 'projectile'; tick: number; id: string; hostile?: true }
  | { type: 'hit'; tick: number; id: string; target: string; amount: number; crit: boolean; point: Point }
  | { type: 'reaction'; tick: number; point: Point; name: string }
  | { type: 'tell'; tick: number; enemy: string; tell: Tell }
  | { type: 'phase'; tick: number; enemy: string; phase: number }
  | { type: 'defense'; tick: number; action: 'dash' | 'parry'; point: Point }
  | { type: 'switch'; tick: number; id: SpiritId }
  | { type: 'defeat'; tick: number; target: string; point: Point }
  | { type: 'wave'; tick: number; wave: number };
type Outcome = 'won' | 'lost' | 'timeout';
export type CombatLoadout = Record<string, { hp: number; energy: number; attack: number; defense: number; rank: number }>;
export type Replay = {
  challenge?: Challenge;
  loadout?: CombatLoadout;
  version: number; seed: number; encounter: Encounter; party: SpiritId[];
  commands: { tick: number; input: ArenaInput }[]; ticks: number; hash: string;
};

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y;
const plus = (a: Point, b: Point, steps: number): Point => ({ x: a.x + b.x * steps, y: a.y + b.y * steps });

export function direction(vector: Point): Point {
  const magnitude = Math.hypot(vector.x, vector.y);
  return magnitude > 0 && Number.isFinite(magnitude)
    ? { x: vector.x / magnitude, y: vector.y / magnitude } : ZERO;
}

export function insideShape(origin: Point, aim: Point, shape: Shape, range: number, target: Point, radius = 0) {
  const span = distance(origin, target);
  if (shape === 'circle') return span <= range + radius;
  if (shape === 'cone') return span <= range + radius &&
    (span <= radius || dot(direction({ x: target.x - origin.x, y: target.y - origin.y }), aim) >= .42);
  const gap = { x: target.x - origin.x, y: target.y - origin.y };
  const along = dot(gap, aim);
  return along >= -radius && along <= range + radius && Math.abs(gap.x * aim.y - gap.y * aim.x) <= radius + 8;
}

function blocked(position: Point, radius: number) {
  return OBSTACLES.some(rect => position.x + radius > rect.x && position.x - radius < rect.x + rect.w &&
    position.y + radius > rect.y && position.y - radius < rect.y + rect.h);
}

export function moveInside(position: Point, vector: Point, steps: number, radius: number): Point {
  // Substeps protect thin geometry during dash and keep axis sliding deterministic.
  const count = Math.max(1, Math.ceil(steps / 4));
  let x = position.x;
  let y = position.y;
  for (let i = 0; i < count; i++) {
    const nextX = Math.max(FIELD.x1 + radius, Math.min(FIELD.x2 - radius, x + vector.x * steps / count));
    if (!blocked({ x: nextX, y }, radius)) x = nextX;
    const nextY = Math.max(FIELD.y1 + radius, Math.min(FIELD.y2 - radius, y + vector.y * steps / count));
    if (!blocked({ x, y: nextY }, radius)) y = nextY;
  }
  return { x, y };
}

export function covered(from: Point, to: Point, radius = 0) {
  const steps = Math.ceil(distance(from, to) / 4);
  for (let i = 1; i <= steps; i++) {
    if (blocked({ x: from.x + (to.x - from.x) * i / steps, y: from.y + (to.y - from.y) * i / steps }, radius)) return true;
  }
  return false;
}

export function routedDirection(from: Point, to: Point, radius: number): Point {
  if (!covered(from, to, radius)) return direction({ x: to.x - from.x, y: to.y - from.y });
  const margin = radius + 3;
  const corners = OBSTACLES.flatMap(rect => [rect.x - margin, rect.x + rect.w + margin].flatMap(x =>
    [rect.y - margin, rect.y + rect.h + margin].map(y => ({ x, y }))))
    .filter(point => point.x >= FIELD.x1 + radius && point.x <= FIELD.x2 - radius &&
      point.y >= FIELD.y1 + radius && point.y <= FIELD.y2 - radius);
  let goal = to;
  if (blocked(goal, radius)) {
    // The target may be smaller than the actor. Approach the closest reachable corner.
    goal = [...corners].sort((a, b) => distance(a, to) - distance(b, to))[0] ?? from;
  }
  const nodes = [from, goal, ...corners];
  const cost = nodes.map((_, i) => i === 0 ? 0 : Infinity);
  const first = nodes.map(() => -1);
  const visited = new Set<number>();
  while (visited.size < nodes.length) {
    let current = -1;
    for (let i = 0; i < nodes.length; i++) {
      if (!visited.has(i) && Number.isFinite(cost[i]) && (current < 0 || cost[i]! < cost[current]!)) current = i;
    }
    if (current < 0 || current === 1) break;
    visited.add(current);
    for (let i = 1; i < nodes.length; i++) {
      if (i === current || visited.has(i) || covered(nodes[current]!, nodes[i]!, radius)) continue;
      const next = cost[current]! + distance(nodes[current]!, nodes[i]!);
      if (next < cost[i]!) { cost[i] = next; first[i] = current === 0 ? i : first[current]!; }
    }
  }
  const next = nodes[first[1]!] ?? goal;
  return direction({ x: next.x - from.x, y: next.y - from.y });
}

export class Combat {
  private readonly party: Fighter[];
  private readonly seed: number;
  private readonly encounter: Encounter;
  private readonly rng: () => number;
  private readonly loadout: CombatLoadout;
  private readonly rulesVersion: number;
  private readonly challenge?: Challenge;
  private readonly storyBoss?: (typeof CHAPTERS)[keyof typeof CHAPTERS]['boss'];
  private readonly formation: ReturnType<typeof encounterFormation>;
  readonly timeLimit: number;
  private readonly records: Replay['commands'] = [];
  private readonly events: CombatEvent[] = [];
  private readonly hitIds = new Set<string>();
  private enemies: Enemy[] = [];
  private projectiles: Projectile[] = [];
  private slot = 0;
  private tick = 0;
  private wave = 0;
  private nextWave = 0;
  private nextPackTell = 0;
  private sequence = 0;
  private position: Point = { x: 98, y: 169 };
  private aim = RIGHT;
  private movement = ZERO;
  private cast: Cast | null = null;
  private buffer: { action: Action; expires: number } | null = null;
  private combo = 0;
  private comboUntil = -1;
  private result: Outcome | null = null;
  private damageTaken = 0;
  private defeated = 0;

  constructor(seed: number, encounter: Encounter, roster: readonly string[], loadout: CombatLoadout = {},
    rulesVersion = isCampaignRegion(encounter) ? CAMPAIGN_RULES : ADVENTURE_RULES, challenge?: Challenge) {
    if (!Number.isSafeInteger(seed) || seed < 0 || !Object.hasOwn(ENCOUNTERS, encounter)) {
      throw new Error('Invalid encounter');
    }
    const story = isStoryRegion(encounter) ? CHAPTERS[encounter] : undefined;
    const validRules = rulesVersion === CAMPAIGN_RULES ? isCampaignRegion(encounter)
      : story ? rulesVersion === STORY_RULES : rulesVersion === ADVENTURE_RULES || rulesVersion === 1;
    if (encounter === 'challenge'
      ? !isChallenge(challenge) || rulesVersion !== CHALLENGE_RULES || Object.keys(loadout).length > 0
      : challenge !== undefined || !validRules) {
      throw new Error('Invalid encounter rules');
    }
    this.challenge = challenge ? { boss: challenge.boss, difficulty: challenge.difficulty } : undefined;
    this.storyBoss = story?.boss;
    this.formation = encounterFormation(encounter, rulesVersion);
    this.timeLimit = challenge ? challengeTicks(challenge) : TIME_LIMIT;
    const ids = [...new Set(roster.filter(isSpirit))].slice(0, 4);
    if (!ids.length) ids.push('chr_bunbo_holinh');
    this.seed = seed;
    this.encounter = encounter;
    this.rng = createSeededRng(seed);
    this.rulesVersion = rulesVersion;
    this.loadout = structuredClone(loadout);
    this.party = ids.map(id => {
      const bonus = this.loadout[id];
      const hp = SPIRITS[id].maxHp + (bonus?.hp ?? 0);
      return { id, hp, ...(bonus?.hp ? { maxHp: hp } : {}), energy: bonus?.energy ?? 0,
        stamina: MAX_STAMINA, lastSpend: -REGEN_DELAY, cooldowns: {}, shield: null };
    });
    this.spawnWave();
  }

  private get active() { return this.party[this.slot]!; }

  snapshot() {
    return structuredClone({ tick: this.tick, wave: this.wave, totalWaves: this.formation.waves.length,
      party: this.party, slot: this.slot, position: this.position, aim: this.aim, movement: this.movement,
      cast: this.cast, enemies: this.enemies, projectiles: this.projectiles, outcome: this.result,
      defeated: this.defeated, damageTaken: this.damageTaken });
  }

  drainEvents() { return this.events.splice(0); }

  dispatch(input: ArenaInput) {
    if (this.result || this.records.length >= 30_000) return false;
    let accepted = false;
    if (input.type === 'move' || input.type === 'aim') {
      const vector = direction(input.direction);
      const previous = input.type === 'move' ? this.movement : this.aim;
      accepted = (vector.x !== previous.x || vector.y !== previous.y) &&
        (input.type === 'move' || vector.x !== 0 || vector.y !== 0);
      if (accepted && input.type === 'move') {
        this.movement = vector;
        if (!this.cast && (vector.x || vector.y)) this.aim = vector;
      }
      if (accepted && input.type === 'aim') this.aim = vector;
    } else if (input.type === 'action' && actions.has(input.action)) {
      accepted = this.use(input.action);
    } else if (input.type === 'switch') {
      accepted = this.switchTo(input.slot);
    }
    if (accepted) this.records.push({ tick: this.tick, input: structuredClone(input) });
    return accepted;
  }

  advance(ticks: number) {
    if (!Number.isSafeInteger(ticks) || ticks < 1) return;
    for (let i = 0; i < ticks && !this.result; i++) this.step();
  }

  replay(): Replay {
    return { seed: this.seed, version: this.rulesVersion,
      ...(this.challenge ? { challenge: { ...this.challenge } } : {}),
      ...(Object.keys(this.loadout).length ? { loadout: structuredClone(this.loadout) } : {}), encounter: this.encounter, party: this.party.map(fighter => fighter.id),
      commands: structuredClone(this.records), ticks: this.tick, hash: checksum(this.snapshot() as unknown as Json) };
  }

  private spawnWave() {
    const wave = ++this.wave;
    const placements = this.formation.waves[wave - 1]!;
    const pressure = this.formation.pressure;
    const legacyBossHp = this.challenge ? challengeHp(this.challenge) : this.storyBoss?.hp;
    this.enemies = placements.map((enemy, index) => {
      const spec = ENEMIES[enemy.kind];
      const isBoss = enemy.kind === 'boss';
      const oldHp = isBoss ? legacyBossHp ?? spec.hp : spec.hp;
      const extraHp = pressure === undefined ? 0
        : isBoss ? .06 + pressure * .018 : pressure * .035 + (wave - 1) * .06;
      const hp = Math.round(oldHp * (1 + extraHp));
      const canGuard = isBoss && (legacyBossHp !== undefined || pressure !== undefined);
      const position = { x: enemy.x, y: enemy.y };
      // A new pack enters from its lane even if the player camped on its exact spawn.
      const alternate = { x: position.x, y: position.y < 160 ? 224 : 117 };
      const relocate = pressure !== undefined && distance(position, this.position) < spec.size + 20 &&
        !blocked(alternate, spec.size) && placements.every(other => distance(alternate, other) >= spec.size + ENEMIES[other.kind].size);
      return { id: `wave-${wave}-${index}`, kind: enemy.kind, hp,
        ...(canGuard || pressure !== undefined ? { maxHp: hp } : {}), ...(canGuard ? { strikes: 0 } : {}),
        position: relocate ? alternate : position, direction: { x: -1, y: 0 }, statuses: [],
        phase: 1, tell: null, ready: this.tick + 23 + index * 9, nextReaction: 0 };
    });
    this.events.push({ type: 'wave', tick: this.tick, wave });
  }

  private switchTo(slot: number, forced = false) {
    if (!Number.isInteger(slot) || slot === this.slot || !this.party[slot] ||
      this.party[slot].hp <= 0 || (this.cast && !forced)) return false;
    this.slot = slot;
    this.cast = this.buffer = null;
    this.comboUntil = -1;
    this.events.push({ type: 'switch', tick: this.tick, id: this.active.id });
    return true;
  }

  abilityFor(action: Action): Ability | null {
    const spirit = SPIRITS[this.active.id];
    if (action === 'attack') return spirit.basics[this.tick <= this.comboUntil ? this.combo : 0]!;
    if (action === 'heavy') return HEAVY;
    if (action === 'skill1' || action === 'skill2' || action === 'ultimate') return spirit[action];
    return null;
  }

  private use(action: Action) {
    if (this.cast) {
      const age = this.tick - this.cast.started;
      const recover = this.cast.ability && age >= this.cast.ability.windup + this.cast.ability.active;
      if (action === 'dash' && recover && this.active.stamina >= 25 && !(this.active.cooldowns.dash! > this.tick)) {
        this.cast = this.buffer = null;
      } else {
        if (action !== 'attack' || this.cast.ends - this.tick > 4 || this.buffer) return false;
        this.buffer = { action, expires: this.tick + 4 };
        return true;
      }
    }
    const fighter = this.active;
    const ability = this.abilityFor(action);
    const stamina = action === 'dash' ? 25 : action === 'parry' ? 15 : ability?.stamina ?? 0;
    const energy = ability?.energy ?? 0;
    if (fighter.stamina < stamina || fighter.energy < energy || (fighter.cooldowns[action] ?? 0) > this.tick) return false;
    const cooldown = action === 'dash' ? 15 : action === 'parry' ? 10 : ability?.cooldown ?? 0;
    if (cooldown) fighter.cooldowns[action] = this.tick + cooldown;
    if (stamina) { fighter.stamina -= stamina; fighter.lastSpend = this.tick; }
    fighter.energy -= energy;
    const duration = ability ? ability.windup + ability.active + ability.recovery : action === 'dash' ? 8 : 7;
    const id = `cast-${++this.sequence}`;
    if (action === 'dash' && (this.movement.x || this.movement.y)) this.aim = this.movement;
    this.cast = { id, action, started: this.tick, ends: this.tick + duration, dir: this.aim, ability };
    if (action === 'attack') {
      this.combo = this.tick <= this.comboUntil ? (this.combo + 1) % 3 : 1;
      this.comboUntil = this.tick + duration + 8;
    } else if (action !== 'dash') this.comboUntil = -1;
    if (ability) this.events.push({ type: 'cast', id, tick: this.tick, ability, point: this.position });
    return true;
  }

  private step() {
    this.tick++;
    for (const fighter of this.party) {
      if (this.tick - fighter.lastSpend >= REGEN_DELAY) fighter.stamina = Math.min(MAX_STAMINA, fighter.stamina + .5);
      if (fighter.shield && this.tick >= fighter.shield.until) fighter.shield = null;
    }

    if (this.cast?.action === 'dash') {
      this.position = moveInside(this.position, this.cast.dir, 11, PLAYER_RADIUS);
    } else if (!this.cast && (this.movement.x || this.movement.y)) {
      this.aim = this.movement;
      this.position = moveInside(this.position, this.movement, SPIRITS[this.active.id].speed / 30, PLAYER_RADIUS);
    }
    if (this.cast) this.stepCast(this.cast);
    this.moveProjectiles();
    for (const enemy of this.enemies) if (enemy.hp > 0 && !this.result) this.stepEnemy(enemy);

    if (!this.result && this.enemies.every(enemy => enemy.hp <= 0)) {
      if (this.wave === this.formation.waves.length) this.result = 'won';
      else if (this.nextWave === 0) this.nextWave = this.tick + 45;
      else if (this.tick === this.nextWave) { this.nextWave = 0; this.spawnWave(); }
    }
    if (!this.result && this.tick >= this.timeLimit) this.result = 'timeout';
  }

  private stepCast(cast: Cast) {
    const elapsed = this.tick - cast.started;
    const ability = cast.ability;
    if (ability && elapsed === ability.windup) {
      this.events.push({ type: 'release', id: cast.id, tick: this.tick, ability, point: this.position, dir: cast.dir });
    }
    if (ability && ability.hits.includes(elapsed)) {
      const source = this.active;
      const maxHp = source.maxHp ?? SPIRITS[source.id].maxHp;
      const attack = SPIRITS[source.id].attack + (this.loadout[source.id]?.attack ?? 0);
      if (ability.heal) source.hp = Math.min(maxHp, source.hp + ability.heal);
      if (ability.status === 'shield') {
        source.shield = { kind: 'shield', until: this.tick + 110, strength: Math.round(maxHp * .30), nextTick: 0 };
      }
      if (ability.shape === 'projectile') {
        const id = `${cast.id}-${elapsed}`;
        this.projectiles.push({ id, position: this.position, direction: cast.dir, remaining: ability.range,
          source: source.id, ability, action: cast.action, attack });
        this.events.push({ type: 'projectile', tick: this.tick, id });
      } else {
        for (const enemy of this.enemies) {
          if (enemy.hp > 0 && insideShape(this.position, cast.dir, ability.shape, ability.range, enemy.position,
            ENEMIES[enemy.kind].size) && !covered(this.position, enemy.position)) {
            this.hit(enemy, `${cast.id}-${elapsed}`, attack, source.id, cast.action, ability);
          }
        }
      }
    }
    if (this.tick >= cast.ends) {
      const buffered = this.buffer;
      this.cast = this.buffer = null;
      if (buffered && this.tick <= buffered.expires) this.use(buffered.action);
    }
  }

  private moveProjectiles() {
    const surviving: Projectile[] = [];
    for (const projectile of this.projectiles) {
      const hostile = 'enemyAttack' in projectile;
      const travel = Math.min(hostile ? ENEMY_SHOT_SPEED : PROJECTILE_SPEED, projectile.remaining);
      const next = plus(projectile.position, projectile.direction, travel);
      if (blocked(next, 0) || covered(projectile.position, next)) continue;
      if (hostile) {
        if (insideShape(projectile.position, projectile.direction, 'line', travel, this.position, PLAYER_RADIUS) &&
          !covered(projectile.position, this.position)) {
          if (!this.defend(true)) this.injurePlayer(projectile.id, projectile.enemyAttack);
          if (this.result) break;
          continue;
        }
      } else {
        const nearby = this.enemies.filter(enemy => enemy.hp > 0 &&
          insideShape(projectile.position, projectile.direction, 'line', travel, enemy.position, ENEMIES[enemy.kind].size));
        nearby.sort((a, b) => distance(a.position, projectile.position) - distance(b.position, projectile.position));
        if (nearby[0] && !covered(projectile.position, nearby[0].position)) {
          this.hit(nearby[0], projectile.id, projectile.attack, projectile.source, projectile.action, projectile.ability);
          continue;
        }
      }
      if (projectile.remaining > travel && next.x >= 0 && next.x <= FIELD.w && next.y >= FIELD.y1 && next.y <= FIELD.y2) {
        surviving.push({ ...projectile, remaining: projectile.remaining - travel, position: next });
      }
    }
    this.projectiles = surviving;
  }

  private hit(enemy: Enemy, attackId: string, attack: number, source: SpiritId, action: Action, ability: Ability) {
    const hitId = `${attackId}:${enemy.id}`;
    if (this.hitIds.has(hitId)) return;
    this.hitIds.add(hitId);
    const crit = this.rng() < .12;
    const marked = enemy.statuses.some(status => status.kind === 'curse');
    const rankScale = action === 'skill1' || action === 'skill2' || action === 'ultimate'
      ? 1 + ((this.loadout[source]?.rank ?? 1) - 1) * .075 : 1;
    const damage = Math.max(1, Math.floor(attack * ability.power / 10000 * 100 * rankScale /
      (100 + ENEMIES[enemy.kind].defense) * (crit ? 1.5 : 1) * (marked ? 1.12 : 1)));
    if (!this.damage(enemy, hitId, damage, crit)) return;
    const fighter = this.party.find(member => member.id === source)!;
    if (action === 'attack') fighter.energy = Math.min(100, fighter.energy + 8);
    if (enemy.hp > 0 && this.tick >= (enemy.guardUntil ?? 0) && ability.status && ability.status !== 'shield') this.status(enemy, source, ability.status, hitId);
    if (action === 'heavy' && enemy.tell?.parryable && enemy.kind !== 'boss') {
      enemy.tell = null;
      enemy.ready = this.tick + 16;
    }
  }

  private status(enemy: Enemy, source: SpiritId, kind: Status, hitId: string) {
    const element = SPIRITS[source].element;
    const reactions: [Status, boolean, string, number][] = [
      ['wet', element === 'fire', 'Hóa hơi', 11],
      ['burn', element === 'water', 'Hóa hơi', 11],
      ['wet', element === 'wood', 'Nảy mầm', 8],
      ['root', element === 'fire', 'Thiêu đốt', 10],
      ['curse', element === 'light', 'Nhật thực', 14],
    ];
    const reaction = this.tick >= enemy.nextReaction
      ? reactions.find(([consume, compatible]) => compatible && enemy.statuses.some(status => status.kind === consume))
      : undefined;
    if (reaction) {
      enemy.statuses = enemy.statuses.filter(status => status.kind !== reaction[0]);
      enemy.nextReaction = this.tick + 30;
      this.events.push({ type: 'reaction', point: enemy.position, tick: this.tick, name: reaction[2] });
      this.damage(enemy, `${hitId}:reaction`, reaction[3], false);
    }
    if (!enemy.hp || this.tick < (enemy.guardUntil ?? 0)) return;
    const previous = enemy.statuses.find(status => status.kind === kind);
    const duration = kind === 'root' ? (enemy.kind === 'boss' ? 8 : 26) : 90;
    const effect: Effect = { kind, until: this.tick + duration, nextTick: previous?.nextTick ?? this.tick + 30,
      strength: kind === 'burn' ? Math.min(3, (previous?.strength ?? 0) + 1) : 1 };
    enemy.statuses = [...enemy.statuses.filter(status => status.kind !== kind), effect];
  }

  private damage(enemy: Enemy, id: string, amount: number, crit: boolean) {
    if (!enemy.hp) return false;
    const guarded = this.tick < (enemy.guardUntil ?? 0);
    const threshold = enemy.kind === 'boss' && enemy.maxHp && PHASE_THRESHOLDS[enemy.phase - 1];
    const floor = threshold ? Math.ceil(enemy.maxHp! * threshold) : 0;
    const inflicted = guarded ? 0 : Math.min(enemy.hp - floor, amount);
    enemy.hp -= inflicted;
    this.events.push({ type: 'hit', target: enemy.id, id, tick: this.tick, amount: inflicted, crit: inflicted > 0 && crit,
      point: enemy.position });
    if (!enemy.hp) {
      this.defeated++;
      enemy.tell = null;
      this.events.push({ type: 'defeat', tick: this.tick, target: enemy.id, point: enemy.position });
    } else if (floor && enemy.hp === floor && inflicted) {
      enemy.phase++;
      enemy.guardUntil = this.tick + PHASE_GUARD_TICKS;
      enemy.ready = enemy.guardUntil;
      enemy.tell = null;
      enemy.strikes = 0;
      enemy.statuses = [];
      this.events.push({ type: 'phase', tick: this.tick, enemy: enemy.id, phase: enemy.phase });
    }
    return inflicted > 0;
  }

  private stepEnemy(enemy: Enemy) {
    for (const status of enemy.statuses) {
      if (status.kind === 'burn' && status.nextTick === this.tick && this.tick <= status.until) {
        status.nextTick += 30;
        this.damage(enemy, `burn-${enemy.id}-${this.tick}`, status.strength * 3, false);
      }
    }
    if (!enemy.hp || this.tick < (enemy.guardUntil ?? 0)) return;
    enemy.statuses = enemy.statuses.filter(status => this.tick < status.until);
    const spec = ENEMIES[enemy.kind];
    const pressure = this.formation.pressure;
    const thresholds = [.7, .3];
    const story = enemy.kind === 'boss' ? this.storyBoss : undefined;
    if (!enemy.maxHp && enemy.kind === 'boss' && enemy.phase < 3 && enemy.hp <= thresholds[enemy.phase - 1]! * spec.hp) {
      enemy.phase++;
      this.events.push({ type: 'phase', tick: this.tick, enemy: enemy.id, phase: enemy.phase });
    }
    if (enemy.tell) {
      if (this.tick === enemy.tell.resolves) this.enemyStrike(enemy, enemy.tell);
      return;
    }
    const toward = direction({ x: this.position.x - enemy.position.x, y: this.position.y - enemy.position.y });
    enemy.direction = toward;
    const gap = distance(this.position, enemy.position);
    const kit = this.challenge ? CHALLENGE_BOSSES[this.challenge.boss] : undefined;
    const novaNext = kit && enemy.phase === 3 && (enemy.strikes ?? 0) % 2 === 0;
    // The final story phase alternates its signature attack with the opening move.
    const moveIndex = story && enemy.phase === 3 && (enemy.strikes ?? 0) % 2 ? 0 : enemy.phase - 1;
    const storyMove = story?.moves[moveIndex];
    const storyRange = storyMove?.shape === 'circle' && !storyMove.target ? storyMove.range - 8 : story?.reach;
    const attackRange = storyRange ?? (novaNext ? kit.novaRange - 8 : (kit?.strikeRange ?? spec.range));
    if (gap <= attackRange && !covered(enemy.position, this.position)) {
      if (this.tick < enemy.ready || this.tick < this.nextPackTell) return;
      if (pressure !== undefined) this.nextPackTell = this.tick + 12;
      const circle = enemy.kind === 'boss' && enemy.phase >= 2;
      const tell: Tell = {
        origin: circle ? { ...this.position } : { ...enemy.position }, direction: toward,
        shape: circle ? 'circle' : enemy.kind === 'pepper' ? 'line' : 'cone',
        range: circle ? (enemy.phase === 3 ? 45 : 34) : spec.range + 6,
        resolves: this.tick + (enemy.kind === 'boss' ? 25 : enemy.kind === 'pepper' && pressure !== undefined ? 22 : 19),
        parryable: !circle,
      };
      if (story && storyMove) {
        enemy.strikes = (enemy.strikes ?? 0) + 1;
        enemy.tell = {
          origin: { ...(storyMove.target === 'player' ? this.position : enemy.position) }, direction: toward,
          shape: storyMove.shape, range: storyMove.range, parryable: storyMove.parryable,
          resolves: this.tick + story.windup + (storyMove.shape === 'circle' ? 5 : 0),
        };
      } else enemy.tell = this.challenge ? this.challengeTell(enemy, toward, this.challenge) : tell;
      this.events.push({ type: 'tell', tick: this.tick, enemy: enemy.id, tell: enemy.tell });
      return;
    }
    if (enemy.statuses.some(status => status.kind === 'root')) return;
    const speed = ((story?.speed ?? kit?.speed ?? spec.speed) + (enemy.phase - 1) * 6 + (pressure ?? 0) * 2) / 30;
    let route = routedDirection(enemy.position, this.position, spec.size);
    if (pressure !== undefined && enemy.kind === 'mushroom') {
      // Keep a pack spread along clear lanes. Leave obstacle routing to the existing pathfinder.
      const neighbor = this.enemies.find(other => other !== enemy && other.hp > 0 &&
        distance(other.position, enemy.position) < spec.size + ENEMIES[other.kind].size);
      if (neighbor && !covered(enemy.position, this.position, spec.size)) {
        const away = direction({ x: enemy.position.x - neighbor.position.x, y: enemy.position.y - neighbor.position.y });
        route = direction({ x: route.x + away.x * .45, y: route.y + away.y * .45 });
      }
    }
    enemy.position = moveInside(enemy.position, route, speed, spec.size);
  }

  private challengeTell(enemy: Enemy, toward: Point, choice: Challenge): Tell {
    const kit = CHALLENGE_BOSSES[choice.boss];
    const level = CHALLENGE_LEVELS[choice.difficulty];
    const strikes = enemy.strikes ?? 0;
    enemy.strikes = strikes + 1;
    const bloom = enemy.phase === 2;
    const nova = enemy.phase === 3 && strikes % 2 === 0;
    return {
      origin: { ...(bloom ? this.position : enemy.position) }, direction: toward,
      shape: bloom || nova ? 'circle' : kit.strikeShape,
      range: bloom ? kit.bloomRange : nova ? kit.novaRange : kit.strikeRange + 8,
      resolves: this.tick + level.windup + (nova ? 4 : 0),
      parryable: !bloom && !nova,
    };
  }

  private enemyStrike(enemy: Enemy, tell: Tell) {
    enemy.tell = null;
    const level = this.challenge ? CHALLENGE_LEVELS[this.challenge.difficulty] : undefined;
    const pressure = this.formation.pressure;
    const boss = enemy.kind === 'boss';
    enemy.ready = this.tick + (level?.recovery ?? (boss ? 29 - Math.floor((pressure ?? 0) / 2) : 38));
    const baseAttack = this.challenge ? CHALLENGE_BOSSES[this.challenge.boss].attack
      : boss && this.storyBoss ? this.storyBoss.attack : ENEMIES[enemy.kind].attack;
    const attack = (baseAttack + (enemy.phase - 1) * 5) * (level?.attack ?? 100 + (pressure ?? 0) * 3);
    const id = `${enemy.id}:${this.tick}`;
    if (pressure !== undefined && enemy.kind === 'pepper') {
      this.projectiles.push({ id, position: tell.origin, direction: tell.direction, remaining: tell.range,
        source: enemy.id, enemyAttack: attack });
      this.events.push({ type: 'projectile', tick: this.tick, id, hostile: true });
      return;
    }
    if (!insideShape(tell.origin, tell.direction, tell.shape, tell.range, this.position, PLAYER_RADIUS) ||
      (tell.shape !== 'circle' && covered(tell.origin, this.position))) return;
    const defense = this.defend(tell.parryable);
    if (defense === 'parry') enemy.ready = this.tick + 12;
    if (!defense) this.injurePlayer(id, attack);
  }

  private defend(parryable: boolean) {
    if (!this.cast) return;
    const age = this.tick - this.cast.started;
    const action = this.cast.action;
    if ((action === 'dash' && age <= 5) || (action === 'parry' && parryable && age <= 4)) {
      this.events.push({ type: 'defense', tick: this.tick, action, point: this.position });
      return action;
    }
  }

  private injurePlayer(id: string, attack: number) {
    const fighter = this.active;
    const defense = SPIRITS[fighter.id].defense + (this.loadout[fighter.id]?.defense ?? 0);
    let amount = Math.max(1, Math.floor(attack / (100 + defense)));
    if (fighter.shield) {
      const absorbed = Math.min(amount, fighter.shield.strength);
      fighter.shield.strength -= absorbed;
      amount -= absorbed;
      if (fighter.shield.strength <= 0) fighter.shield = null;
    }
    const inflicted = Math.min(fighter.hp, amount);
    fighter.hp -= inflicted;
    this.damageTaken += inflicted;
    fighter.energy = Math.min(100, fighter.energy + 3);
    this.events.push({ type: 'hit', target: fighter.id, id,
      tick: this.tick, amount: inflicted, crit: false, point: this.position });
    if (fighter.hp > 0) return;
    this.events.push({ type: 'defeat', tick: this.tick, target: fighter.id, point: this.position });
    const next = this.party.findIndex(member => member.hp > 0);
    if (next < 0) this.result = 'lost';
    else this.switchTo(next, true);
  }
}

export function combatPlayback(log: Replay) {
  const loadout = log.version === 1 ? {} : log.loadout ?? {};
  if (!Array.isArray(log.party) || !Array.isArray(log.commands) || log.commands.length > 30_000 ||
      !isRecord(loadout) || !Object.entries(loadout).every(([id, item]) => isSpirit(id) && log.party.includes(id) &&
      isRecord(item) && [item.hp, item.energy, item.attack, item.defense, item.rank].every(isCount) &&
      item.hp <= 100 && item.energy <= 100 && item.attack <= 35 && item.defense <= 40 && item.rank >= 1 && item.rank <= 5)) {
    throw new Error('Invalid combat loadout or command log');
  }
  const battle = new Combat(log.seed, log.encounter, log.party, loadout, log.version, log.challenge);
  if (!isCount(log.ticks) || log.ticks > battle.timeLimit || !log.commands.every((command, i) =>
      isCount(command.tick) && command.tick <= log.ticks && (i === 0 || command.tick >= log.commands[i - 1]!.tick))) {
    throw new Error('Invalid command order or replay duration');
  }
  let tick = 0;
  let index = 0;
  let done = false;

  return {
    battle,
    get done() { return done; },
    advance(ticks: number) {
      if (done || !isCount(ticks)) return;
      const end = Math.min(tick + ticks, log.ticks);
      while (index < log.commands.length && log.commands[index]!.tick <= end) {
        const command = log.commands[index++]!;
        battle.advance(command.tick - tick);
        if (!battle.dispatch(command.input)) throw new Error('Rejected replay command');
        tick = command.tick;
      }
      battle.advance(end - tick);
      tick = end;
      if (tick === log.ticks) {
        if (battle.replay().hash !== log.hash) throw new Error('Replay result mismatch');
        done = true;
      }
    },
  };
}

export function replayCombat(log: Replay) {
  const playback = combatPlayback(log);
  playback.advance(log.ticks);
  return playback.battle;
}
