import {strike} from './weapon.ts';
import {sale,spoils} from './forge.ts';
import {counts,quarry} from './orders.ts';
import { createSeededRng } from '../core/clock.ts';
import { equipped } from './vault.ts';
import { castValue,castTicks,BASIC, BASIC_CHAIN, ITEMS, REACTIONS, SKILLS, gainExperience, loot, powerOf } from './progression.ts';
import type { Build, Element, Find, Skill } from './progression.ts';
import { ECHO_GIFTS, echoGift, HEIGHT, PHYSICS, RECOVERY_Y, WIDTH, floorSeed, hazardPhase, move, scaling } from './world.ts';
import type { Affix, Body, Encounter, Floor, Landmark, Point, Surface } from './world.ts';

import { deliveryTicks, matchingGear, sceneFor } from './first-feast.ts';
import { signature } from './heroes.ts';
import { riverScene } from './river.ts';

export type Warning=Point & {hit:number;radius:number;kind:'quake'|'bloom'|'bell'|'chime'};
const FALL_TICKS = 25;
const GEL = 30;
export const PHASE_GUARD_TICKS = 38;
const MAX_SHOTS = 32;
const MAX_FIELDS = 7;
const RANGE = 245;
const sign = (x: number): -1 | 1 => x < 0 ? -1 : 1;
const bounded = (x: number, max: number, min = 0) => Math.max(min, Math.min(x, max));
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
type Affinity = Skill['element'];
type Attack = { skill: string; from: number; hit: number; end: number; direction: -1 | 1; target: number; phase: number; chain?: number };
type Status = { burn: number; slow: number; stun: number; weak: number; damage: number; last: Element | null; marked: number; fusion: number };
const status = (): Status => ({ burn: 0, slow: 0, stun: 0, weak: 0, damage: 0, last: null, marked: 0, fusion: 0 });
type Hero = Body & { tideDash?:number; riposteUntil?: number; wardReady?: number; hp: number; mana: number; shield: number; shieldUntil: number; facing: -1 | 1; dashEnd: number;
  dashReady: number; immune: number; hurt: number; dead: number | null; cast: Attack | null; jumps: number; combo: number; comboEnd: number; chainStep?: number; chainUntil?: number;
  statuses: Status; cooldowns: Record<string, number>; safe: string; revived: boolean };
export type Enemy = Encounter & Body & { sparks?: number; hp: number; maxHp: number; face: -1 | 1; hurt: number; dead: number | null;
  cast: Attack | null; ready: number; phase: number; phaseGuard: number; count: number; shield: number; statuses: Status; element: Affinity };
export type Shot = { id: number; x: number; y: number; vx: number; life: number; damage: number; skill: string;
  hostile: boolean; element: Affinity; source: string };
type Zone = Point & { id: number; skill: string; next: number; pulses: number };
type Input = { motion: -1 | 0 | 1; jump: boolean; dash: boolean; attack?: string };
export type End = 'cleared' | 'lost';
export type State = { gustUntil?:number; warnings?: Warning[]; deliveryEnd?: number; tick: number; hero: Hero; enemies: Enemy[]; shots: Shot[]; zones: Zone[]; opened: string[];
  wave: number; end: End | null; ready: boolean; lastClear: number; choices: number[]; selected: number; nextId: number; visited: string[] };
export type Event = { type: 'cast' | 'effect' | 'hit' | 'defeat' | 'reward' | 'wave' | 'phase' | 'jump' | 'land' | 'portal';
  x: number; y: number; fx?: string; element?: Affinity; direction?: -1 | 1; amount?: number; critical?: boolean; label?: string;
  source?: string; skill?: string; hostile?: boolean; size?: number; seconds?: number; chain?: number;
  // Transient presentation metadata, never written to State.
  projectile?: boolean; contactX?: number; grounded?: boolean; periodic?: boolean };

const enemyStats = {
  grunt: { hp: 27, atk: 8, speed: 1.05, reach: 34, windup: 24, recovery: 68, ranged: false },
  ranger: { hp: 24, atk: 9, speed: .85, reach: 145, windup: 37, recovery: 93, ranged: true },
  tank: { hp: 79, atk: 13, speed: .65, reach: 47, windup: 40, recovery: 72, ranged: false },
  assassin: { hp: 37, atk: 16, speed: 1.59, reach: 59, windup: 23, recovery: 71, ranged: false },
  mage: { hp: 44, atk: 16, speed: .7, reach: 150, windup: 45, recovery: 99, ranged: true },
  healer: { hp: 49, atk: 11, speed: .8, reach: 112, windup: 32, recovery: 103, ranged: true },
  boss: { hp: 210, atk: 18, speed: .95, reach: 85, windup: 47, recovery: 66, ranged: false },
};
export const ELEMENT_HIT: Record<Affinity, string> = { neutral:'impacts/hit-spark', fire:'fire/flame-pillar', ice:'ice/ice-shatter',
  storm:'lightning/zap-hit', wood:'nature/spore-burst', shadow:'shadow/dark-explosion' };
const ELEMENT_SHOT: Record<Affinity, string> = { neutral:'melee/claw-swipe', fire:'fire/fireball', ice:'ice/ice-lance',
  storm:'lightning/plasma-ball', wood:'nature/boulder', shadow:'shadow/void-orb' };
const ENEMY_EFFECTS: Record<Affinity, readonly [string,string,string]> = {
  neutral:['melee/hammer-smash','impacts/ground-slam','explosions/dirt-explosion'],
  fire:['fire/fire-breath','fire/fire-ring','fire/meteor'], ice:['ice/frost-breath','ice/ice-spikes','ice/blizzard-vortex'],
  storm:['lightning/spark-arc','lightning/lightning-strike','lightning/thunderclap'],
  wood:['nature/vine-whip','nature/spore-burst','nature/earth-spike'],
  shadow:['shadow/shadow-tendrils','shadow/hex-sigil','shadow/dark-explosion'],
};
const BOSSES = {
  forest:{name:'Nấm Vương', sprite:'mushroom', element:'wood', rangedEvery:3, fx:['nature/vine-whip','nature/root-snare','nature/earth-spike']},
  ruins:{name:'Vệ Linh Thạch Ấn', sprite:'boss_tower_mortar', element:'neutral', rangedEvery:4, fx:['melee/hammer-smash','impacts/ground-slam','nature/quake']},
  swamp:{name:'Thiềm Vương Liên Trì', sprite:'boss_tower_lotus', element:'wood', rangedEvery:2, fx:['nature/acid-splash','nature/toxic-puddle','nature/poison-cloud']},
  frost:{name:'Băng Linh', sprite:'frost', element:'ice', rangedEvery:3, fx:['ice/frost-breath','ice/ice-spikes','ice/blizzard-vortex']},
  inferno:{name:'Bếp Trưởng Hỏa Diệm', sprite:'forge', element:'fire', rangedEvery:4, fx:['fire/fire-breath','fire/fire-ring','fire/meteor']},
  storm:{name:'Lôi Thần Vạn Vị', sprite:'thunder', element:'storm', rangedEvery:2, fx:['lightning/spark-arc','lightning/lightning-strike','lightning/thunderclap']},
  crystal:{name:'Tinh Thạch Đăng Vệ', sprite:'boss_tower_crystal', element:'ice', rangedEvery:4, fx:['ice/ice-shatter','ice/ice-crystal','ice/icicle-fall']},
  garden:{name:'Bạch Hạc Trấn Viên', sprite:'boss_tower_crane', element:'wood', rangedEvery:2, fx:['nature/leaf-storm','nature/tornado','nature/thorns']},
  shadow:{name:'Vạc Vô Vị', sprite:'hollow', element:'shadow', rangedEvery:3, fx:['shadow/shadow-tendrils','shadow/hex-sigil','shadow/dark-explosion']},
  astral:{name:'Thực Tinh Linh', sprite:'boss_tower_astral', element:'shadow', rangedEvery:2, fx:['arcane/arcane-orb','arcane/star-fall','shadow/black-hole']},
  city:{name:'Oni Vạc Đồng', sprite:'boss_tower_cauldron', element:'fire', rangedEvery:5, fx:['melee/hammer-smash','fire/flame-pillar','fire/fire-tornado']},
  corruption:{name:'Điểu Linh Đoạn Mạch', sprite:'boss_tower_sparrow', element:'storm', rangedEvery:2, fx:['lightning/zap-hit','shadow/void-orb','shadow/eclipse']},
} as const satisfies Record<Floor['biome'],{name:string;sprite:string;element:Affinity;rangedEvery:number;fx:readonly [string,string,string]}>;
export const ENEMY_FX = [...new Set([...Object.values(ENEMY_EFFECTS).flat(), ...Object.values(ELEMENT_SHOT), ...Object.values(ELEMENT_HIT),
  ...Object.values(BOSSES).flatMap(boss=>boss.fx)])];
const affixElements: Partial<Record<Affix, Affinity>> = { burning:'fire', frozen:'ice', electrified:'storm', toxic:'wood', corrupted:'shadow' };
export function bossName(floor: Floor) { return floor.district==='forge'?'Nanh Lửa':floor.district==='snow'?'Tam Vĩ':BOSSES[floor.biome].name; }
export function actorSprite(enemy: Pick<Encounter, 'type'>, floor: Floor) {
  if(floor.version>=6){
    if(enemy.type==='boss'){
      if(floor.district==='forge')return 'road_boar';
      if(floor.district==='snow')return 'road_fox';
      if(floor.biome==='forest')return 'road_king';
      if(floor.biome==='ruins')return 'road_stone';
      if(floor.biome==='swamp')return 'road_frog';
    }
    if(enemy.type==='grunt')return 'road_squirrel';
    if(enemy.type==='ranger'||enemy.type==='mage')return 'road_tea';
    if(enemy.type==='healer')return 'road_rice';
  }
  if (enemy.type === 'boss') return BOSSES[floor.biome].sprite;
  if (enemy.type === 'ranger') return ['shadow','crystal','astral','corruption'].includes(floor.biome) ? 'mob_tower_bat' : 'pepper';
  return { grunt:'mushroom', tank:'mob_tower_pot', assassin:'mob_tower_chili', mage:'mob_tower_tea', healer:'mob_tower_rice' }[enemy.type];
}
export const FIGHTER = 'chr_bunbo_holinh';
const enemyElement = (enemy: Encounter, floor: Floor): Affinity =>
  enemy.affixes.map(affix => affixElements[affix]).find(Boolean) ??
  (enemy.type === 'boss' || enemy.type === 'mage' ? BOSSES[floor.biome].element : enemy.type === 'ranger' ? 'fire' : 'neutral');

function spawnEnemy(encounter: Encounter, floor: Floor, hardcore: boolean): Enemy {
  const hp = Math.max(1, Math.round(enemyStats[encounter.type].hp * scaling(floor.floor).hp
    * (floor.version<6 ? 1 : encounter.type==='boss'?1.32:encounter.affixes.length?1.44:floor.floor===1?1.18:1.30)
    * (encounter.affixes.length ? 1.35 : 1) * (hardcore ? 1.18 : 1)));
  return {...encounter, hp, maxHp: hp, vx:0, vy:0, grounded:encounter.home, cast:null, ready:0, hurt:0, dead:null, phase:0,
    face:-1,phaseGuard:0, shield:encounter.affixes.includes('shielded') ? Math.round(hp * .32) : 0, count:0, statuses:status(), element:enemyElement(encounter,floor)};
}

export class TowerBattle {
  roads?:import('./roads.ts').Roads;
  readonly map: Floor;
  readonly build: Build;
  readonly state: State;
  private power: ReturnType<typeof powerOf>;
  private events: Event[] = [];
  private input: Input = { motion:0,jump:false,dash:false };
  private buffer: { skill: string; until: number } | null = null;
  private jumpUntil = -1;
  private groundUntil = -1;
  private surfaces: Map<string, Surface>;
  private hpMultiplier: number;
  readonly hardcore: boolean;
  readonly heroSprite: string;
  constructor(map: Floor, build: Build, hardcore: boolean, saved?: State, life?: { hp: number; mana: number }, heroSprite = FIGHTER) {
    this.map = map;
    this.heroSprite = heroSprite;
    this.hardcore = hardcore;
    this.build = build;
    this.power = powerOf(build);
    this.surfaces = new Map(map.surfaces.map(item => [item.id,item]));
    this.hpMultiplier = scaling(map.floor).attack * (map.version>=6&&map.floor>1?1.09:1) * (hardcore ? 1.16 : 1);
    const ground = map.route[0]!.id;
    this.state = saved ?? { tick:0, hero: {...map.spawn, vx:0, vy:0, grounded:ground, safe:ground, facing:1, jumps:0,
      hp: Math.min(life?.hp ?? this.power.hp,this.power.hp), mana: Math.min(life?.mana ?? this.power.mana,this.power.mana),
      shield:0,shieldUntil:0,dashEnd:0,dashReady:0,immune:0,hurt:0,dead:null,cast:null,combo:0,comboEnd:0,statuses:status(),
      cooldowns:{},revived:false},
      enemies:map.encounters.map(actor => spawnEnemy(actor,map,hardcore)), shots:[], zones:[], opened:[], wave:0,end:null,ready:false,
      lastClear:0,choices:[...(build.pendingAttributes ?? [])],selected:build.level,nextId:1,visited:[ground] };
    if (!saved && map.type==='boss' && build.blessing==='moon') {
      this.hero.shield=Math.ceil(this.power.hp*.30);
      this.hero.shieldUntil=60*25;
    }
  }

  get roadSkill(){
    const id=signature(this.heroSprite).skill;
    return this.roads?.step && !this.build.skills.includes(id) && this.build.skills.length<4?id:null;
  }
  get stats() { return this.power; }
  get hero() { return this.state.hero; }
  get tick() { return this.state.tick; }
  get enemies() { return this.state.enemies; }
  get activeEnemies() { return this.enemies.filter(unit => unit.wave <= this.state.wave); }
  get objective() {
    if (riverScene(this.map)?.seals) {
      const keys=this.map.landmarks.filter(mark=>mark.type==='key');
      const done=keys.filter(mark=>this.state.opened.includes(mark.id)).length;
      return {done,total:keys.length,complete:done===keys.length};
    }
    if (this.state.end === 'cleared') return { complete: true, done: 1, total: 1 };
    const item = this.map.type === 'explore' ? 'key' : this.map.type === 'treasure' ? 'chest' :
      ['merchant','shrine','rest'].includes(this.map.type) ? this.map.type : null;
    if (item) return { complete:this.state.opened.includes(item), done:Number(this.state.opened.includes(item)),total:1 };
    const group = this.enemies.filter(unit => unit.gate);
    const done = group.filter(unit => unit.hp <= 0).length;
    return { complete:done === group.length, done,total:group.length };
  }
  refreshPower(equipping = false) {
    const prev = this.power;
    this.power = powerOf(this.build);
    // Preserve resource fractions on gear changes, even at 1 HP. Level gains still add capacity.
    if (equipping) {
      this.hero.hp = bounded(this.hero.hp * (this.power.hp / prev.hp), this.power.hp);
      this.hero.mana = bounded(this.hero.mana * (this.power.mana / prev.mana), this.power.mana);
      return;
    }
    if (this.hero.hp > 0) this.hero.hp = bounded(this.hero.hp + this.power.hp - prev.hp, this.power.hp, 1);
    this.hero.mana = bounded(this.hero.mana + this.power.mana-prev.mana, this.power.mana);
  }
  drain() { return this.events.splice(0); }
  emit(type: Event['type'], p: Point, cue: Omit<Partial<Event>,'type'|'x'|'y'> = {}) {
    if (this.events.length < 96) this.events.push({ type, x:p.x, y:p.y, ...cue });
  }
  inputState(input: Input) {
    if (input.attack) this.buffer = { skill:input.attack, until:this.tick + 14 };
    if (input.jump) this.jumpUntil = this.tick + 9;
    this.input = { motion:input.motion, jump:false, dash:this.input.dash || input.dash };
  }
  clearInput() { this.input = { motion:0,jump:false,dash:false }; this.buffer = null; this.jumpUntil = -1; this.groundUntil = -1; }
  near(point: Point) { return distance(point,this.hero) <= 54; }
  safeArea() {
    return !this.activeEnemies.some(unit => unit.hp > 0 && Math.abs(unit.x-this.hero.x) < 150);
  }
  landmark() {
    return this.map.landmarks.reduce<Landmark | undefined>((closest,node) => {
      const active = ['merchant','rest','chest'].includes(node.type) || !this.state.opened.includes(node.id);
      if (active && this.near(node) && (!closest || distance(node,this.hero)<distance(closest,this.hero))) return node;
      return closest;
    },undefined);
  }
  interact(object = this.landmark()): Find | undefined {
    if (!object || !this.hero.hp || this.state.end && !this.state.ready || !this.near(object)
      || !this.map.landmarks.includes(object) || this.state.opened.includes(object.id)) return;
    this.state.opened.push(object.id);
    const { gold,ingredients,points } = this.build;
    const { hp,mana,shield } = this.hero;
    let item: string | null = null, traded = false;
    if (object.type==='key' && [6,16,26].includes(this.map.floor) && this.objective.complete && sceneFor(this.map)) this.state.deliveryEnd=this.tick+deliveryTicks;
    if (object.type==='chest') {
      const kind = object.chest ?? 'gear';
      this.build.gold += (kind==='supplies'?26:16) + Math.floor(Math.sqrt(this.map.floor)*4);
      this.build.ingredients += kind==='supplies'?4:2;
      if (kind!=='supplies') {
        item = loot(this.map.seed,this.map.floor,11,kind==='relic');
        traded = !this.give(item);
      }
    }
    if (object.type==='rest' || object.type==='well') {
      this.hero.hp = object.type==='rest' ? this.power.hp : bounded(hp+Math.ceil(this.power.hp*.35),this.power.hp);
      this.hero.mana = object.type==='rest' ? this.power.mana : bounded(mana+Math.ceil(this.power.mana*.6),this.power.mana);
    }
    if (object.type==='shrine') {
      this.build.points++;
      this.hero.hp = bounded(hp+20,this.power.hp);
    }
    if (object.type==='herbs') this.build.ingredients+=3;
    if (object.type==='memory') this.build.points++;
    let blessing:ReturnType<typeof echoGift>|undefined;
    if (object.type==='echo') {
      this.build.ingredients++;
      if(this.state.opened.includes('echo0') && this.state.opened.includes('echo1')) {
        const detour=this.map.detour;
        if(detour && this.map.version>=4) this.build.blessing=detour;
        if(detour==='moon')this.build.points++;
        if(detour==='lantern')this.build.gold+=24;
        item=loot(this.map.seed,this.map.floor,31,detour==='lantern'||this.map.floor%7===0);
        traded=!this.give(item);
      } else {
        blessing=echoGift(this.map,object.id);
        const rate=ECHO_GIFTS[blessing].fraction;
        if(blessing==='mana')this.hero.mana=bounded(mana+Math.ceil(rate*this.power.mana),this.power.mana);
        if(blessing==='health')this.hero.hp=bounded(hp+Math.ceil(rate*this.power.hp),this.power.hp);
        if(blessing==='guard'){
          this.hero.shield=Math.max(shield,Math.ceil(rate*this.power.hp));
          this.hero.shieldUntil=Math.max(this.hero.shieldUntil,this.tick+480);
        }
      }
    }
    if(this.roads){
      const work=this.roads.work??=counts();
      if(item&&!traded)work.satchel++;
      if(object.type==='herbs')work.herb+=3;
    }
    if (object.type==='pouch') this.build.gold += 12 + Math.floor(Math.sqrt(this.map.floor)*3);
    if (object.type==='potion') this.hero.hp = bounded(hp+Math.ceil(this.power.hp*.24),this.power.hp);
    if (object.type==='ward') {
      this.hero.shield = Math.max(shield,Math.ceil(this.power.hp*.26));
      this.hero.shieldUntil = Math.max(this.hero.shieldUntil,this.tick+480);
    }
    const receipt: Find = {kind:object.chest ?? object.type,floor:this.map.floor,item,traded,gold:this.build.gold-gold,
      ingredients:this.build.ingredients-ingredients,hp:Math.ceil(this.hero.hp-hp),mana:Math.ceil(this.hero.mana-mana),points:this.build.points-points,shield:this.hero.shield-shield};
    if (object.type!=='merchant' && object.type!=='key') this.build.lastFind=receipt;
    this.emit('reward',object,{fx:blessing==='guard'?'holy/divine-shield':blessing==='health'?'holy/heal':
      blessing==='mana'?'arcane/rune-circle':object.type==='chest'?'pickups/chest-open':object.type==='key'?'pickups/key-glint':
      ['rest','well','shrine','potion'].includes(object.type)?'holy/heal':object.type==='ward'?'holy/divine-shield':object.type==='memory'?'arcane/rune-circle':'pickups/collect-burst'});
    return receipt;
  }
  give(id: string) {
    const item=ITEMS[id];
    if (!item) return false;
    if (this.build.inventory.includes(id) || this.build.inventory.length >= 48) {
      this.build.gold += sale(item);
      return false;
    }
    this.build.inventory.push(id);
    return true;
  }
  advance(ticks: number) {
    for (let i = 0; i < ticks; i++) {
      if (!this.state.ready) this.step();
      else if (this.state.end === 'cleared') {
        this.state.tick++;
        this.control();
      }
    }
  }
  settled() {
    if (!this.state.end) return false;
    const hero = this.hero;
    return !hero.cast && this.tick >= hero.dashEnd && this.tick > (hero.dead ?? -100) + FALL_TICKS &&
      !this.activeEnemies.some(unit => unit.cast || unit.dead !== null && this.tick - unit.dead < FALL_TICKS)
      && !this.state.shots.length && !this.state.zones.length;
  }
  private step() {
    const s = this.state;
    const h = this.hero;
    s.tick++;
    if (s.end) {
      this.advanceEnding();
      return;
    }
    if (h.shield && this.tick >= h.shieldUntil) h.shield = 0;
    if (h.combo && this.tick > h.comboEnd) h.combo = 0;
    if (this.tick % 15 === 0) h.mana = bounded(h.mana + .66,this.power.mana);
    if (this.tick % 60 === 0) {
      h.hp = bounded(h.hp+this.power.regen+(this.build.meal===3?.95:0),this.power.hp);
      if (h.statuses.burn > this.tick) this.hurtHero(h.statuses.damage, 'fire',false,false);
      for (const enemy of this.activeEnemies) if (enemy.hp > 0) {
        if (enemy.statuses.burn > this.tick) this.hurtEnemy(enemy,enemy.statuses.damage, 'neutral', false, false);
        if (enemy.affixes.includes('regenerator') && this.tick - enemy.hurt > 25) enemy.hp = bounded(enemy.hp+Math.ceil(enemy.maxHp*.014),enemy.maxHp);
      }
    }
    if (h.hp > 0) {
      this.control();
      this.traps();
      this.resolveWarnings();
      for (const enemy of this.activeEnemies) if (enemy.hp > 0 && h.hp > 0) this.enemy(enemy);
      this.projectiles(true);
      this.fields(true);
    }
    if (h.hp <= 0) this.finish('lost');
    else if (!this.map.district && this.objective.complete) {
      const immediate = !['explore','treasure','merchant','shrine','rest'].includes(this.map.type);
      if (immediate || this.near(this.map.portal)) this.finish('cleared');
    }
    if (s.end) return;
    if (this.map.detour==='lantern' && this.tick%5===0) this.reinforceBridges();
    if (this.map.type === 'survival' && s.wave < 2 && !this.enemies.some(unit => unit.wave <= s.wave && unit.hp > 0)) {
      if (!s.lastClear) s.lastClear = this.tick;
      if (this.tick - s.lastClear >= 45) {
        s.wave++;
        s.lastClear = 0;
        this.emit('wave',h,{ fx:'spawn/summon-rise',label:`Đợt ${s.wave+1}/3` });
      }
    }
  }
  private reinforceBridges() {
    const occupied=new Set<string>();
    const reserves=new Map<string,number>();
    for(const unit of this.enemies){
      if(unit.wave>0) reserves.set(unit.home,Math.min(reserves.get(unit.home)??Infinity,unit.wave));
      else if(unit.hp>0 || unit.dead!==null && this.tick-unit.dead<FALL_TICKS) occupied.add(unit.home);
    }
    if(!reserves.size)return;
    for(const unit of this.enemies) {
      if(occupied.has(unit.home)||unit.wave!==reserves.get(unit.home)) continue;
      unit.wave=0;
      unit.ready=this.tick+40;
      this.emit('wave',unit,{fx:'spawn/summon-rise',label:'Tiếp viện'});
    }
  }
  private finish(end: End) {
    this.state.end = end;
    delete this.state.warnings;
    if (end==='cleared' && this.state.deliveryEnd && this.tick<=this.state.deliveryEnd) {
      this.build.points++;
      this.emit('reward',this.hero,{fx:'ui/achievement',label:'Kịp bữa · +1 Linh Ấn'});
    }
    if (end==='cleared' && this.map.type==='challenge' && !this.state.opened.includes('damaged')) {
      this.build.gold += 24;
      this.emit('reward',this.hero,{fx:'ui/achievement',label:'Không trúng đòn · +24 vàng'});
    }
    this.clearInput();
    for (const enemy of this.activeEnemies) {
      if (enemy.cast && enemy.cast.hit > this.tick) enemy.cast = null;
    }
    if (end === 'lost' && this.hero.cast && this.hero.cast.hit > this.tick) this.hero.cast = null;
  }
  private traps() {
    const h=this.hero;
    for (const trap of this.map.hazards) {
      const horizontal=Math.abs(h.x-trap.x);
      if (horizontal>260 || Math.abs(h.y-trap.y)>150) continue;
      const phase=hazardPhase(trap,this.tick);
      const before=hazardPhase(trap,this.tick-1);
      if (phase==='warn' && before!==phase) this.emit('cast',trap,{hostile:true,fx:'ui/exclamation'});
      const fire=trap.kind==='embers';
      if (phase!=='active') continue;
      if (fire && before!==phase) this.emit('effect',trap,{fx:'fire/flame-pillar',element:'fire',hostile:true,size:34,seconds:.7});
      const height=fire?34:19;
      if (horizontal<=23 && h.y>=trap.y-height && h.y<=trap.y+8) {
        this.hurtHero(Math.min(this.power.hp*.16,(fire?13:11)*this.hpMultiplier),fire?'fire':'neutral');
      }
    }
  }
  private advanceEnding() {
    const h = this.hero;
    if (h.cast && this.tick >= h.cast.end) h.cast = null;
    for (const enemy of this.activeEnemies) if (enemy.cast && this.tick >= enemy.cast.end) enemy.cast = null;
    this.projectiles(false);
    this.fields(false);
    if (!h.grounded && h.hp > 0 && h.y < RECOVERY_Y) move(h, this.map.surfaces, 0, false);
  }
  private control() {
    const h = this.hero;
    const { motion,dash } = this.input;
    this.input.dash = false;
    const was = h.grounded;
    if (was) this.groundUntil = this.tick + 6;
    const casting = h.cast && this.tick < h.cast.end;
    const canMove = h.statuses.stun <= this.tick;
    const canJump = canMove && this.jumpUntil >= this.tick;
    const groundJump = canJump && (was !== null || this.groundUntil >= this.tick);
    const aerial=this.map.floor>=15 || (this.roads?.step??0)>=3;
    const airJump = canJump && !groundJump && aerial && h.jumps < 2;
    if (motion && h.dashEnd <= this.tick) h.facing = motion;
    if (canMove && dash && this.tick >= h.dashReady && (!casting || this.tick >= h.cast!.hit + 5)
      && (was || aerial)) {
      h.cast = null;
      h.dashEnd = this.tick + 11;
      h.immune = this.tick + 13;
      h.dashReady = this.tick + 95;
      this.emit('effect',h,{fx:'arcane/blink-out',direction:h.facing});
    }
    if (groundJump || airJump) {
      this.jumpUntil = this.groundUntil = -1;
      h.jumps = groundJump ? 1 : 2;
      if (!was) h.vy = -PHYSICS.jump * (groundJump ? 1 : .88);
      this.emit('jump',h,{fx:'spawn/poof'});
    }
    const stride = motion * PHYSICS.speed * this.power.move * (h.statuses.slow > this.tick ? .62 : 1);
    const velocity = h.dashEnd > this.tick ? h.facing * 6.4 : !canMove ? 0
      : casting && h.cast!.skill!=='basic' && was && !groundJump ? stride * .72 : stride;
    move(h,this.map.surfaces,velocity,groundJump);
    h.x = bounded(h.x,this.map.width-8,8);
    if (h.grounded) {
      h.jumps = 0;
      if (!was && !groundJump) this.emit('land',h);
      if (this.map.route.some(surface => surface.id === h.grounded)) h.safe = h.grounded;
      if (!this.state.visited.includes(h.grounded)) this.state.visited.push(h.grounded);
    }
    const rescue=this.surfaces.get(h.safe) ?? this.map.route[0]!;
    const voidLine=this.map.version===1?RECOVERY_Y:Math.min(RECOVERY_Y,rescue.y+122);
    if (h.y>voidLine) {
      if(this.roads?.flame){this.roads.flame=0;this.emit('effect',h,{label:'Lửa đã tắt',fx:'spawn/poof'});}
      if (!this.state.end) this.hurtHero(Math.ceil(this.power.hp*.15),'neutral',true);
      Object.assign(h,{ x:rescue.x+rescue.width*.5,y:rescue.y,vx:0,vy:0,grounded:rescue.id,cast:null });
      this.jumpUntil = this.groundUntil = -1;
      h.immune = this.tick + 70;
    }
    if (h.cast?.hit === this.tick) this.release(h.cast.skill==='basic' ? strike(this.build.gear.weapon,h.cast.chain) : SKILLS[h.cast.skill] ?? BASIC,h.cast);
    if (h.cast && this.tick >= h.cast.end) h.cast = null;
    if (this.buffer && this.buffer.until < this.tick) this.buffer = null;
    if (this.buffer && !h.cast && h.dashEnd <= this.tick && h.statuses.stun <= this.tick) {
      const request = this.buffer.skill;
      this.buffer = null;
      const selected = request===this.roadSkill || this.build.skills.includes(request) || this.build.ultimate === request ? SKILLS[request] : request === BASIC.id ? BASIC : undefined;
      if (selected && !this.state.end) this.cast(selected);
    }
  }
  private cast(skill: Skill) {
    const h = this.hero;
    if (h.mana < skill.mana || (h.cooldowns[skill.id] ?? 0) > this.tick) return;
    let chain: number | undefined;
    if (skill.id===BASIC.id) {
      chain=(h.chainUntil ?? 0)>=this.tick ? (h.chainStep ?? 0) : 0;
      skill=strike(this.build.gear.weapon,chain);
      h.chainStep=chain===2?0:chain+1;
      h.chainUntil=this.tick+54;
    } else {
      h.chainStep=0;
      h.chainUntil=0;
    }
    h.mana -= skill.mana;
    h.cooldowns[skill.id] = this.tick + castTicks(skill,this.build,this.power);
    const target = this.activeEnemies.filter(unit => unit.hp > 0 && Math.abs(unit.y-h.y) < 66 &&
      distance(h,unit) <= skill.reach && (unit.x-h.x)*h.facing >= -7).sort((a,b) => distance(h,a)-distance(h,b))[0];
    h.cast = { skill:skill.id,from:this.tick,hit:this.tick+skill.windup,end:this.tick+skill.duration,
      direction:h.facing,target:target?.x ?? h.x + h.facing*Math.min(95,Math.max(0,skill.reach-20)),phase:0,
      ...(chain===undefined?{}:{chain}) };
    this.emit('cast',h,{skill:skill.id,element:skill.element,chain});
  }
  private release(skill: Skill, action: Attack) {
    const hero = this.hero;
    const point = skill.shape === 'field' || ['meteor','lightning-bolt','ice-prison'].includes(skill.id)
      ? {x:action.target,y:hero.y} : hero;
    this.emit('effect',point,{ fx:skill.fx, element:skill.element, direction:action.direction, skill:skill.id, size:skill.reach,
      source:this.heroSprite,chain:action.chain, seconds:skill.shape === 'field' ? .95 : .5 });
    let power=castValue(skill,this.build,this.power);
    if(action.chain===2&&equipped(this,'kiln'))power=Math.round(power*1.25);
    if (skill.shape === 'heal') { hero.hp=bounded(hero.hp+power,this.power.hp);return; }
    if (skill.shape === 'shield') {
      hero.shield = Math.max(hero.shield,power);
      hero.shieldUntil = this.tick + 210;
      if (skill.id==='overcharge')hero.cooldowns.basic=this.tick;
      return;
    }
    if (skill.shape === 'bolt') {
      this.addShot({ x:hero.x, id:this.state.nextId++,vx:action.direction*5.6,y:hero.y-23,life:Math.ceil(skill.reach/5.6),
        damage:power,skill:skill.id,hostile:false,element:skill.element,source:this.heroSprite });
      return;
    }
    if (skill.id==='frost-nova' && this.power.relic===1 && this.state.zones.length<MAX_FIELDS) {
      this.state.zones.push({id:this.state.nextId++,skill:skill.id,x:point.x,y:point.y,next:this.tick+28,pulses:1});
    }
    if (skill.shape === 'field' && this.state.zones.length < MAX_FIELDS) {
      this.state.zones.push({id:this.state.nextId++,skill:skill.id,x:point.x,y:point.y,next:this.tick+22,pulses:2});
    }
    const enemies = this.targets(point,skill,action.direction);
    if(action.chain===2 && skill.fx==='melee/claw-swipe' && enemies.length){
      hero.mana=bounded(hero.mana+4,this.power.mana);
      this.emit('reward',hero,{label:'+4 Mana'});
    }
    enemies.forEach((enemy,index) => this.hurtEnemy(enemy,power*(skill.shape === 'chain' ? 1-.16*index : 1),skill.element));
    if (skill.shape === 'dash') {
      if (enemies.length && skill.element==='storm' && this.power.key?.element==='storm' && this.power.key.index===0) {
        hero.dashReady=Math.max(this.tick,hero.dashReady-38);
      }
      hero.dashEnd = this.tick + Math.min(14,Math.round(skill.reach/6.4));
      hero.immune = hero.dashEnd;
    }
    if (enemies.length && skill.element==='shadow' && this.power.key?.element==='shadow' && this.power.key.index===2) {
      hero.mana=bounded(hero.mana+3,this.power.mana);
    }
    if (skill.id === 'soul-drain') hero.hp = bounded(hero.hp + 6*enemies.length,this.power.hp);
    const chance = this.build.gear.relic ? ITEMS[this.build.gear.relic]?.value ?? 0 : 0;
    if (this.power.relic === 5 && skill.element !== 'neutral' && enemies.length &&
      createSeededRng(floorSeed(this.map.seed,this.tick+11))() < .17 + chance*.025) {
      for (const enemy of enemies) this.hurtEnemy(enemy,power*.55,skill.element,false,false);
    }
  }
  private targets(point: Point, skill: Skill, direction: -1 | 1) {
    const aimed = skill.shape === 'line' || skill.shape === 'dash' || skill.shape === 'chain';
    let targets = this.activeEnemies.filter(enemy => enemy.hp > 0 && distance(point,enemy) <= skill.reach &&
      (!aimed || Math.abs(enemy.y-point.y) < 44 && (enemy.x-point.x)*direction >= -9) && this.visibleLine(point,enemy));
    if (skill.shape === 'chain') {
      targets = targets.sort((a,b) => distance(point,a)-distance(point,b));
      const first = targets[0];
      targets = first ? [first,...this.activeEnemies.filter(enemy => enemy!==first && enemy.hp>0 && distance(first,enemy)<79 && this.visibleLine(first,enemy))
        .sort((a,b) => distance(first,a)-distance(first,b)).slice(0,2+(this.power.relic===2 ? 1+Math.floor(this.power.relicRank/3) : 0)
          +(this.power.key?.element==='storm'&&this.power.key.index===1 ? 1 : 0))] : [];
    }
    return targets;
  }
  private visibleLine(a: Point,b: Point) {
    const y = Math.min(a.y,b.y)-20;
    return !this.map.route.some(tile => tile.y < y && tile.x > Math.min(a.x,b.x)+7 && tile.x < Math.max(a.x,b.x)-7);
  }
  private addShot(shot: Shot) { if (this.state.shots.length < MAX_SHOTS) this.state.shots.push(shot); }
  private projectiles(damage: boolean) {
    const active: Shot[] = [];
    for (const shot of this.state.shots) {
      const previous = shot.x;
      shot.x += shot.vx;
      const crosses = (x: number, radius: number) => x >= Math.min(previous,shot.x)-radius && x <= Math.max(previous,shot.x)+radius;
      if (--shot.life <= 0 || shot.x < 0 || shot.x > this.map.width || this.map.route.some(surface =>
        shot.y >= surface.y && crosses(shot.vx > 0 ? surface.x : surface.x+surface.width,0))) continue;
      if (damage) {
        if (shot.hostile && this.hero.hp > 0 && crosses(this.hero.x,12) && Math.abs(this.hero.y-22-shot.y) < 25) {
          this.hurtHero(shot.damage,shot.element); continue;
        }
        if (!shot.hostile) {
          const enemy = this.activeEnemies.find(unit => unit.hp > 0 && crosses(unit.x,15) && Math.abs(unit.y-22-shot.y)<25);
          if (enemy) { this.hurtEnemy(enemy,shot.damage,shot.element); continue; }
        }
      }
      active.push(shot);
    }
    this.state.shots = active;
  }
  private fields(damage: boolean) {
    this.state.zones = this.state.zones.filter(zone => {
      if (zone.next > this.tick) return true;
      const skill = SKILLS[zone.skill]!;
      if (damage && skill.id==='frost-nova') this.emit('effect',zone,{fx:skill.fx,element:skill.element});
      if (damage) for (const enemy of this.targets(zone,skill,1)) {
        if (skill.id === 'black-hole' || skill.id === 'inferno-vortex') this.shove(enemy,sign(zone.x-enemy.x)*12);
        this.hurtEnemy(enemy,this.power.attack*skill.power*.78,skill.element);
      }
      return --zone.pulses > 0 && (zone.next += 22) > 0;
    });
  }
  private enemy(unit: Enemy) {
    const h = this.hero;
    const stats = enemyStats[unit.type];
    const gap = h.x-unit.x;
    if (unit.cast) {
      if (unit.cast.hit === this.tick) this.enemyRelease(unit,unit.cast);
      if (this.tick >= unit.cast.end) unit.cast = null;
      return;
    }
    if (Math.abs(gap) > RANGE || unit.statuses.stun > this.tick) return;
    unit.face = sign(gap);
    const other = this.activeEnemies.filter(enemy => enemy !== unit && enemy.cast && enemy.cast.hit >= this.tick).length;
    const boss = unit.type === 'boss';
    const special=unit.id==='kiln-pepper'?'rush':unit.id==='tide-mage'?'salt':null;
    if(special&&unit.count%2===0&&this.tick>=unit.ready&&!other&&Math.abs(gap)<175&&Math.abs(h.y-unit.y)<41&&this.visibleLine(unit,h)){
      const base=this.surfaces.get(unit.home)!;
      const target=special==='rush'?bounded(h.x+unit.face*26,base.x+base.width-12,base.x+12):h.x;
      unit.cast={skill:special,from:this.tick,hit:this.tick+42,end:this.tick+65,direction:unit.face,target,phase:0};
      this.emit('cast',unit,{hostile:true,fx:'ui/exclamation',element:unit.element});
      return;
    }
    const ranged = stats.ranged || boss && unit.phase > 0 && unit.count % BOSSES[this.map.biome].rangedEvery === 1;
    const reach = boss ? unit.phase === 2 ? 180 : 140 : stats.reach;
    const range = ranged ? reach : Math.min(reach, boss ? 105 : stats.reach);
    if (this.tick >= unit.ready && Math.abs(gap) <= range && Math.abs(h.y-unit.y) < (boss ? 76 : 41)
      && (boss || other < (this.map.floor < 15 ? 1 : 2)) && this.visibleLine(unit,h)) {
      const windup = stats.windup - (unit.affixes.includes('berserker') && unit.hp < unit.maxHp*.4 ? 6 : 0);
      if(boss && ranged && (riverScene(this.map)||this.map.district)) {
        const hit=this.tick+windup;
        if(this.map.floor===20||this.map.district==='forge'||this.map.district==='vault'&&unit.phase===2){
          this.state.warnings=[{kind:'quake',x:unit.x,y:unit.y,radius:200,hit}];
          if(unit.phase===2)this.state.warnings.push({kind:'quake',x:unit.x,y:unit.y,radius:200,hit:hit+50});
        } else {
          const offsets=unit.phase===2?[0,-104,104]:[0];
          this.state.warnings=offsets.map(dx=>({kind:'bloom',x:h.x+dx,y:unit.y,radius:36,hit}));
        }
      }
      unit.cast = {skill:ranged?'ranged':'melee',from:this.tick,hit:this.tick+windup,end:this.tick+windup+16,
        direction:unit.face,target:h.x,phase:unit.phase};
      this.emit('cast',unit,{hostile:true,fx:'ui/exclamation',element:unit.element,...(boss?{skill:'boss-windup'}:{})});
      return;
    }
    const home = this.surfaces.get(unit.home)!;
    const margin = 12;
    const desire = ranged && Math.abs(gap) < 47 ? -unit.face : unit.face;
    const speed = stats.speed * (unit.statuses.slow > this.tick ? .47 : 1) * (unit.affixes.includes('berserker') && unit.hp < unit.maxHp*.4 ? 1.3 : 1);
    const perched = Math.abs(h.y-unit.y) >= 44;
    const advance = !perched && Math.abs(gap) > (ranged ? range*.75 : stats.reach*.71) || ranged && Math.abs(gap)<47;
    const separated = this.activeEnemies.some(enemy => enemy !== unit && enemy.hp>0 && enemy.home===unit.home &&
      Math.abs(enemy.x - (unit.x+desire*12))<(this.map.detour?32:16) && distance(enemy,h)<distance(unit,h));
    const patrolling = Math.abs(gap) > 170 && !boss ? Math.sin((this.tick+unit.x)/78) : 0;
    const next = unit.x + (advance && !separated ? desire*speed : patrolling*.62);
    const x = bounded(next,home.x+home.width-margin,home.x+margin);
    unit.vx = x-unit.x;
    unit.x = x;
    if (unit.affixes.includes('teleporter') && this.tick % 175 === 0 && Math.abs(gap) < 135) {
      this.emit('effect',unit,{fx:'arcane/blink-out'});
      unit.x = bounded(h.x-unit.face*51,home.x+home.width-margin,home.x+margin);
      this.emit('effect',unit,{fx:'arcane/blink-in'});
    }
    if ((unit.affixes.includes('summoner') || boss && unit.phase >= 1) && this.tick % 310 === 0 && this.enemies.length < this.map.encounters.length+5) {
      const id = 'summon'+this.state.nextId++;
      const minion = spawnEnemy({id, type:'grunt',x:bounded(unit.x-unit.face*45,home.x+home.width-margin,home.x+margin),y:unit.y,
        home:unit.home,gate:false,wave:unit.wave,affixes:[]},this.map,this.hardcore);
      this.enemies.push(minion);
      this.emit('effect',minion,{fx:'spawn/summon-rise'});
    }
  }
  // Phase 2 sweeps the ground. Phase 3 hits airborne targets instead.
  private resolveBell(w:Warning){
    const h=this.hero,low=w.kind==='bell';
    this.emit('effect',{x:w.x,y:w.y-(low?0:52)},{fx:low?'impacts/ground-slam':'lightning/thunderclap',
      hostile:true,size:w.radius,seconds:.42});
    const boss=this.enemies.find(e=>e.type==='boss'&&e.hp>0);
    if(!boss || Math.abs(h.x-w.x)>w.radius || Math.abs(h.y-w.y)>120)return;
    if(Boolean(h.grounded)===low && h.dashEnd<=this.tick){
      this.hurtHero(enemyStats.boss.atk*this.hpMultiplier*1.1,'neutral');
      return;
    }
    boss.shield=0;
    boss.ready=Math.max(boss.ready,this.tick+56);
    const m=this.roads?.mail;
    if(m){
      h.mana=bounded(h.mana+4*(m.sent-m.favor),this.power.mana);
      if(m.favor){
        h.shield=Math.max(h.shield,5*m.favor);
        h.shieldUntil=Math.max(h.shieldUntil,this.tick+150);
      }
    }
    this.emit('reward',boss,{fx:'impacts/parry',label:'Vỡ khiên · Phản công!'});
  }
  private resolveWarnings() {
    const s=this.state;
    if(!s.warnings?.length)return;
    if(!this.enemies.some(e=>e.type==='boss' && e.hp>0)){delete s.warnings;return;}
    for(const w of s.warnings){
      if(w.kind==='bell'||w.kind==='chime'){
        if(w.hit===this.tick)this.resolveBell(w);
        continue;
      }
      const quake=w.kind==='quake';
      if(w.hit===this.tick){
        const frost=this.map.district==='snow';
        this.emit('effect',w,{hostile:true,fx:quake?'nature/quake':frost?'ice/ice-spikes':'nature/toxic-puddle',
          element:quake?'neutral':frost?'ice':'wood',size:w.radius,seconds:quake?.45:1.4});
      }
      // Contact is evaluated once per pulse, independent of rendering or frame rate.
      const elapsed=this.tick-w.hit;
      if(elapsed<0 || elapsed%40!==0 || Math.abs(this.hero.x-w.x)>w.radius)continue;
      if(quake && (!this.hero.grounded || Math.abs(this.hero.y-w.y)>32))continue;
      if(!quake && Math.abs(this.hero.y-w.y)>42)continue;
      this.hurtHero(enemyStats.boss.atk*this.hpMultiplier*(quake?1.25:.63),quake?'neutral':this.map.district==='snow'?'ice':'wood',false,elapsed===0);
    }
    s.warnings=s.warnings.filter(w=>this.tick<w.hit+(w.kind==='bloom'?80:0));
  }
  private enemyRelease(unit: Enemy, action: Attack) {
    const stats = enemyStats[unit.type];
    const boss = unit.type === 'boss';
    unit.count++;
    unit.ready = this.tick+stats.recovery;
    if(boss && action.skill==='ranged' && (riverScene(this.map)||this.map.district)) return;
    const damage = stats.atk * this.hpMultiplier * (1+action.phase*.18);
    if(action.skill==='rush'||action.skill==='salt'){
      const h=this.hero,rush=action.skill==='rush',x=action.target;
      const hit=rush?h.x>=Math.min(unit.x,x)-22&&h.x<=Math.max(unit.x,x)+22&&Math.abs(h.y-unit.y)<32:
        Math.abs(h.x-x)<=40&&Math.abs(h.y-unit.y)<56;
      if(rush)unit.x=x;
      const element=rush?'fire':'ice';
      this.emit('effect',{x,y:unit.y},{hostile:true,fx:rush?'fire/fire-ring':'ice/frost-nova',element});
      if(hit)this.hurtHero(damage*1.5,element);
      return;
    }
    const theme = BOSSES[this.map.biome];
    const effect = (boss && unit.element === theme.element ? theme.fx : ENEMY_EFFECTS[unit.element])[action.phase]!;
    if (boss && this.map.floor===10 && sceneFor(this.map) && action.skill==='ranged') {
      // Sweep low enough to jump over. In phase three a second, slower wave trails it.
      this.emit('effect',unit,{fx:'nature/spore-burst',element:'wood',hostile:true});
      for(const speed of action.phase===2?[3.7,1.55]:[3.7]){
        this.addShot({id:this.state.nextId++,x:unit.x+action.direction*12,y:unit.y-10,vx:speed*action.direction,
          life:Math.ceil(225/speed),damage,skill:'spore',hostile:true,element:'wood',source:unit.id});
      }
      return;
    }
    if (action.skill === 'ranged') {
      const fx = ELEMENT_SHOT[unit.element];
      this.emit('effect',unit,{fx,element:unit.element,direction:action.direction,hostile:true,source:actorSprite(unit,this.map), projectile:true, seconds:.42});
      this.addShot({id:this.state.nextId++,x:unit.x+action.direction*14,y:unit.y-22,vx:4.1*action.direction,
        life:43,damage,skill:'enemy',hostile:true,element:unit.element,source:unit.id});
      if (unit.type === 'healer') {
        const ally = this.activeEnemies.find(other => other !== unit && other.hp>0 && other.hp<other.maxHp && distance(other,unit)<95);
        if (ally) { ally.hp=bounded(ally.hp+Math.ceil(ally.maxHp*.22),ally.maxHp);this.emit('effect',ally,{fx:'nature/healing-bloom'}); }
      }
      return;
    }
    const rangedZone = boss && action.phase > 0;
    const point = rangedZone ? { x:action.target,y:unit.y } : unit;
    const reach = rangedZone ? action.phase===2 ? 62 : 48 : boss ? 95 : stats.reach+11;
    this.emit('effect',point,{fx:effect,element:unit.element,direction:action.direction,hostile:true,source:actorSprite(unit,this.map),size:reach});
    if (Math.abs(this.hero.x-point.x) <= reach && Math.abs(this.hero.y-point.y)<52 &&
      (rangedZone || (this.hero.x-unit.x)*action.direction >= -12) && this.visibleLine(point,this.hero)) {
      const hit = this.hurtHero(damage,unit.element);
      if (hit && unit.affixes.includes('vampiric')) unit.hp = bounded(unit.hp+Math.ceil(hit*.27),unit.maxHp);
    }
  }
  private hurtHero(damage: number, element: Affinity, forced = false, direct=true) {
    const h = this.hero;
    if (!h.hp) return 0;
    if (!forced && this.tick < h.immune) {
      if(direct && h.dashEnd>this.tick && h.tideDash!==h.dashEnd && equipped(this,'tide')){
        h.tideDash=h.dashEnd;
        h.mana=bounded(h.mana+6,this.power.mana);
        this.emit('reward',h,{label:'Ngọc triều +6',fx:'impacts/parry'});
      }
      if (direct && this.build.seal==='riposte' && h.dashEnd>this.tick && (h.riposteUntil??0)<=this.tick) {
        h.riposteUntil=this.tick+180;
        if(matchingGear(this.build))h.mana=bounded(h.mana+6,this.power.mana);
        this.emit('reward',h,{label:'Phản công ×2',fx:'impacts/parry'});
      }
      if (this.power.relic === 7) for (const key of Object.keys(h.cooldowns)) h.cooldowns[key] = Math.max(this.tick,h.cooldowns[key]! - 22 - this.power.relicRank*3);
      return 0;
    }
    const reduction = this.build.meal === 1 && element === 'ice' ? .75 : 1;
    const raw = Math.max(1, Math.round(damage*100/(100+this.power.defense)*reduction));
    const shield = Math.min(h.shield,raw);
    h.shield -= shield;
    const amount = raw-shield;
    if (amount && this.map.type==='challenge' && !this.state.opened.includes('damaged')) this.state.opened.push('damaged');
    h.hp = bounded(h.hp-amount,this.power.hp);
    h.hurt = this.tick;
    if (amount) {h.chainStep=0;h.chainUntil=0;}
    h.immune = this.tick + GEL;
    if (!forced && amount && element === 'wood') {h.statuses.burn = this.tick+125;h.statuses.damage = Math.max(1,Math.floor(amount*.2));}
    if (amount && element === 'ice') h.statuses.slow = this.tick+70;
    if (amount && element === 'storm') h.statuses.stun = this.tick+14;
    if (amount && element === 'shadow') h.mana = bounded(h.mana-3,this.power.mana);
    this.emit('hit',h,{amount,element,hostile:true,grounded:!!h.grounded,periodic:!direct,fx:amount ? ELEMENT_HIT[element] : 'impacts/parry'});
    if (!h.hp && !h.revived && (this.power.relic === 0 || this.power.key?.element === 'fire' && this.power.key.index === 2)) {
      h.revived = true;
      h.hp = Math.round(this.power.hp*(.42+(this.power.relic===0?this.power.relicRank*.035:0)));
      h.immune = this.tick+90;
      this.emit('effect',h,{fx:'spawn/respawn-beam'});
    } else if (!h.hp) {
      h.dead = this.tick;
      h.cast = null;
      this.emit('defeat',h,{fx:'spawn/soul-rise',hostile:true});
    }
    return amount;
  }
  private shove(enemy: Enemy, delta: number) {
    const home = this.surfaces.get(enemy.home)!;
    enemy.x = bounded(enemy.x+delta,home.x+home.width-12,home.x+12);
  }
  private hurtEnemy(enemy: Enemy, power: number, element: Affinity, canCrit = true, mark = true) {
    if (!enemy.hp) return;
    if (enemy.type==='boss' && enemy.phaseGuard>this.tick) {
      this.emit('hit',enemy,{amount:0,element,fx:'impacts/parry'});
      return;
    }
    const rng = createSeededRng(floorSeed(this.map.seed ^ this.state.nextId++, this.tick));
    const critical = canCrit && rng() < this.power.crit;
    const resistance = this.map.floor >= 31 && enemy.element === element && element !== 'neutral' ? .70 : 1;
    const defense = enemy.type === 'tank' ? .79 : 1;
    const key=this.power.key;
    const synergy=key?.element==='ice'&&key.index===1&&element==='ice'&&enemy.statuses.slow>this.tick ? 1.25
      : key?.element==='shadow'&&key.index===0&&element==='shadow'&&enemy.hp<enemy.maxHp*.35 ? 1.33 : 1;
    const hero=this.hero;
    if(mark && this.build.seal==='riposte' && (hero.riposteUntil??0)>this.tick){
      power*=2;
      hero.riposteUntil=0;
      this.emit('effect',enemy,{fx:'impacts/crit-hit',label:'Phản công'});
    }
    if(mark && this.build.seal==='ember') {
      if(element==='neutral') enemy.sparks=Math.min(3,(enemy.sparks??0)+1);
      else if(enemy.sparks) {
        power*=1+enemy.sparks*(matchingGear(this.build)?.30:.25);
        enemy.sparks=0;
        this.emit('effect',enemy,{fx:'fire/fire-ring',label:'Bùng lửa',element:'fire'});
      }
    }
    if(mark && this.build.seal==='ward' && element==='neutral' && hero.cast?.chain===2 && (hero.wardReady??0)<=this.tick) {
      hero.wardReady=this.tick+240;
      hero.shield=Math.max(hero.shield,Math.ceil(this.power.hp*(matchingGear(this.build)?.15:.10)));
      hero.shieldUntil=Math.max(hero.shieldUntil,this.tick+180);
      this.emit('reward',hero,{fx:'holy/divine-shield',label:'Hộ thân'});
    }
    if(this.map.version>=5 && mark && element==='neutral' && hero.cast?.chain===2 &&
      (hero.cooldowns.signature??0)<=this.tick){
      const talent=signature(this.heroSprite);
      hero.cooldowns.signature=this.tick+360;
      switch(this.heroSprite){
        case 'chr_goicuon_diepnhi': hero.hp=bounded(hero.hp+Math.ceil(this.power.hp*.07),this.power.hp);break;
        case 'chr_pho_lamvu':
          hero.mana=bounded(hero.mana+10,this.power.mana);
          enemy.statuses.slow=Math.max(enemy.statuses.slow,this.tick+120);break;
        case 'chr_banhbao_bachngoc':
          hero.shield=Math.max(hero.shield,Math.ceil(this.power.hp*.14));
          hero.shieldUntil=Math.max(hero.shieldUntil,this.tick+240);break;
        case 'chr_caphe_davu':
          hero.dashReady=this.tick;
          for(const id of this.build.skills)hero.cooldowns[id]=Math.max(this.tick,(hero.cooldowns[id]??0)-120);
          break;
        default: power*=1.45;
      }
      this.emit('reward',hero,{label:talent.name,fx:talent.fx,seconds:.48});
    }
    if(enemy.type==='boss' && this.build.blessing==='lantern') power*=1.15;
    const raw = Math.max(1,Math.round(power*synergy*(critical ? this.power.critDamage : 1)*defense*resistance*
      (enemy.statuses.weak>this.tick ? this.power.relic === 4 ? 1.39+this.power.relicRank*.027 : 1.22 : 1)));
    const blocked = Math.min(enemy.shield,raw);
    enemy.shield -= blocked;
    const checkpoint = enemy.type==='boss' && enemy.phase<2
      ? Math.ceil(enemy.maxHp*(enemy.phase===0?.70:.35)) : 0;
    const amount = Math.max(0,Math.min(raw-blocked,enemy.hp-checkpoint));
    enemy.hp = bounded(enemy.hp-amount,enemy.maxHp);
    enemy.hurt = this.tick;
    // Damage numbers follow knockback, the contact effect stays at collision.
    const contactX = enemy.x;
    if (amount && enemy.type !== 'boss') this.shove(enemy,sign(enemy.x-this.hero.x)*(critical ? 13 : 6));
    if (amount) {
      this.hero.hp = bounded(this.hero.hp+amount*(this.power.lifesteal+(this.build.meal===4?.08:0)),this.power.hp);
      this.hero.combo++;
      this.hero.comboEnd = this.tick+135;
    }
    this.emit('hit',enemy,{amount,element,critical,contactX,grounded:!!enemy.grounded,periodic:!mark,fx:amount ? critical ? 'impacts/crit-hit' : ELEMENT_HIT[element] : 'impacts/parry'});
    if (!enemy.hp) {
      this.kill(enemy);
      if (mark && element==='fire' && key?.element==='fire' && key.index===1) {
        this.emit('effect',enemy,{fx:'fire/fire-ring',element,size:52});
        for (const other of this.activeEnemies) {
          if (other.hp>0&&distance(enemy,other)<52) this.hurtEnemy(other,amount*.32,'fire',false,false);
        }
      }
      return;
    }
    if (enemy.type==='boss' && checkpoint && enemy.hp<=checkpoint) {
      enemy.phase++;
      if (sceneFor(this.map)) enemy.count=1;
      delete this.state.warnings;
      enemy.phaseGuard=this.tick+PHASE_GUARD_TICKS;
      enemy.ready=this.tick+49;
      if(this.map.district==='vault'||this.map.version>=8 && !this.hardcore && !this.map.district){
        this.state.warnings=[{kind:enemy.phase===1?'bell':'chime',x:enemy.x,y:enemy.y,radius:172,hit:enemy.phaseGuard}];
      }
      enemy.cast=null;
      enemy.shield += Math.ceil(enemy.maxHp*.05);
      this.emit('phase',enemy,{skill:this.state.warnings?.[0]?.kind,fx:'arcane/magic-circle-cast',label:this.map.district==='vault'?(enemy.phase===1?'Chuông trầm · Nhảy!':'Chuông cao · Đáp đất!'):this.map.district?(this.map.district==='forge'?'Nhảy qua chấn động':'Tránh hoa băng'):riverScene(this.map)?(this.map.floor===20?'Chày đá · Nhảy!':'Hoa độc · Tìm khe trống!'):sceneFor(this.map)?(enemy.phase===1?'Bào tử rơi':'Sóng kép'):`Pha ${enemy.phase+1}`});
    }
    if (mark && amount && element !== 'neutral') this.applyElement(enemy,element,amount);
  }
  private applyElement(enemy: Enemy, element: Element, amount: number) {
    const mark = enemy.statuses;
    if (element === 'fire' || element === 'wood') {
      mark.burn = this.tick+(element === 'fire' ? 172 : 242)+(this.power.key?.element === 'fire' ? 54 : 0);
      mark.damage = Math.max(1,Math.round(amount*(element === 'fire' ? .13
        : this.power.key?.element==='wood'&&this.power.key.index===0 ? .18 : .10)));
    } else if (element === 'ice') {
      mark.slow = this.tick+125+(this.power.key?.element==='ice'&&this.power.key.index===0 ? 65 : 0);
      if (this.power.key?.element==='ice'&&this.power.key.index===2) {
        this.hero.shield=Math.max(this.hero.shield,Math.ceil(this.power.hp*.11));this.hero.shieldUntil=this.tick+100;
      }
    }
    else if (element === 'storm') mark.stun = this.tick+(enemy.type==='boss'?7:19);
    else mark.weak = this.tick+185;
    if (mark.last && mark.last !== element && mark.marked > this.tick && mark.fusion <= this.tick && this.build.secondary) {
      const previous = mark.last;
      const reaction = REACTIONS.find(rule => rule.pair.some(member => member===previous) && rule.pair.some(member => member===element));
      if (reaction) {
        mark.fusion = this.tick+270;
        for (const fx of reaction.fx) this.emit('effect',enemy,{fx,element,label:fx===reaction.fx[0]?reaction.name:undefined});
        if (reaction.mode==='weak') mark.weak = this.tick+215;
        if (reaction.mode==='control') mark.slow = this.tick+225;
        if (reaction.mode==='burn') { mark.burn = this.tick+280; mark.damage=Math.round(amount*.31); }
        if (reaction.mode==='drain') this.hero.hp = bounded(this.hero.hp+amount*.33,this.power.hp);
        const multiplier = reaction.mode==='execute' && enemy.hp<enemy.maxHp*.25 ? 1.24 : .47;
        this.hurtEnemy(enemy,amount*multiplier,'neutral',false,false);
      }
    }
    mark.last = element; mark.marked = this.tick + 180;
  }
  private kill(enemy: Enemy) {
    enemy.dead = this.tick;
    enemy.cast = null;
    const old = this.build.level;
    const elite = enemy.affixes.length > 0;
    const exp = enemy.type==='boss'?80:elite?42:12+Math.floor(Math.sqrt(this.map.floor)*4);
    gainExperience(this.build,Math.floor(exp*(this.hardcore?1.18:1)),this.map.floor);
    if (this.map.floor >= 2) for (let lv=old+1;lv<=this.build.level;lv++) this.state.choices.push(lv);
    const gold=this.build.gold;
    if(!enemy.id.startsWith('summon')){
      const prize=spoils(this.map,enemy,enemy.id.startsWith('hunt-')?this.roads?.patrol?.round:0);
      this.build.gold+=prize.gold;
      this.build.ingredients+=prize.ingredients;
      const kept=prize.item&&this.give(prize.item);
      const boss=enemy.type==='boss';
      if(this.roads){
        const work=this.roads.work??=counts();
        work.kill++;work.herb+=prize.ingredients;
        if(boss)work.boss++;else if(elite)work.elite++;
        if(kept)work.satchel++;
      }
      const name=boss?bossName(this.map):(elite?'Tinh anh · ':'')+quarry[enemy.type];
      const coins=this.build.gold-gold;
      const extra=prize.item?' · '+ITEMS[prize.item]!.name+(kept?'':' (quy đổi)'):'';
      const text='+'+coins+' vàng'+(prize.ingredients?' · +'+prize.ingredients+' nguyên liệu':'')+extra;
      this.build.history=[(this.map.district?this.map.name:'Tầng '+this.map.floor)+' · '+name+' · '+text+' · +'+Math.floor(exp*(this.hardcore?1.18:1))+' EXP',
        ...this.build.history??[]].slice(0,8);
      this.emit('reward',enemy,{fx:kept?'pickups/collect-burst':'ui/coin-collect',label:kept?ITEMS[prize.item!]!.name:'+'+coins+' vàng'+(prize.ingredients?' · +'+prize.ingredients+' NL':'')});
    }
    if (this.power.relic === 3) this.hero.hp = bounded(this.hero.hp+5+this.power.relicRank,this.power.hp);
    if (this.power.key?.element==='wood'&&this.power.key.index===1) {
      this.hero.shield = Math.max(this.hero.shield,Math.ceil(this.power.hp*.14));
      this.hero.shieldUntil = this.tick+145;
    }
    this.refreshPower();
    if(!enemy.id.startsWith('summon')&&equipped(this,'heart')){
      this.hero.shield=Math.max(this.hero.shield,Math.ceil(.12*this.power.hp));
      this.hero.shieldUntil=Math.max(this.hero.shieldUntil,this.tick+180);
    }
    this.emit('defeat',enemy,{fx:'spawn/poof',element:enemy.element});
    if (enemy.affixes.includes('explosive')) {
      this.emit('effect',enemy,{fx:'fire/fire-ring',element:'fire',hostile:true});
      if (distance(enemy,this.hero)<44) this.hurtHero(9*this.hpMultiplier,'fire');
    }
    if (old !== this.build.level) this.emit('reward',this.hero,{fx:'ui/level-up',label:'Cấp '+this.build.level});
  }
  camera() {
    const h=this.hero;
    const support=this.surfaces.get(h.grounded ?? h.safe) ?? this.map.route[0]!;
    const lookAhead=h.facing*WIDTH*.08;
    return {
      x:bounded(h.x-WIDTH*.5+lookAhead,this.map.width-WIDTH),
      y:bounded(h.y-HEIGHT*.75,64,support.y-HEIGHT+52),
    };
  }
}
