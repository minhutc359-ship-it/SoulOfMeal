import {complete,recordWork} from './orders.ts';
import { signs,nearest,exitRoad, validRoads, mapFor, freshRoads, lockReason, remember, travelIssue, place } from './roads.ts';
import type { Roads,Stop } from './roads.ts';
import { validSeal } from './first-feast.ts';
import type { Seal } from './first-feast.ts';
import { addItems, spendItems } from '../core/inventory.ts';
import { memoryId, pages } from './memories.ts';
import { plannedSupper, validKeepsakes } from '../village/supper.ts';
import type { Save } from '../core/save.ts';
import { HEROES, towerSummons } from './heroes.ts';
import { isCount, isJsonObject, isRecord } from '../core/contracts.ts';
import type { JsonObject } from '../core/contracts.ts';
import type { SaveStore } from '../core/save.ts';
import { TowerBattle } from './combat.ts';
import type { State } from './combat.ts';
import { ELEMENTS, ITEMS, RUNES, SKILLS, newBuild, powerOf } from './progression.ts';
import type { Build } from './progression.ts';
import { guestsFromTower } from '../village/invitations.ts';
import { BIOMES, GENERATOR, PHYSICS, detourFor, chestNames, floorSeed, generateFloor, objectNames } from './world.ts';
import type { Biome, Detour, Surface } from './world.ts';

export type Mode = 'adventure' | 'hardcore' | 'daily';
// Only quest rewards earned since this checkpoint need restoring on a wipe.
type Checkpoint = { roadStep?:number; roadPoints?:number; floor: number; build: Build; hero: string };
export type Run = { roads?:Roads; detour?: Detour | null; id: string; seq: number; version: number; seed: number; floor: number; mode: Mode; day: number | null;
  build: Build; state: State | null; life: {hp:number;mana:number} | null; checkpoint: Checkpoint | null;
  reached: number; hero: string; ended: boolean; cleared: boolean };
type Record = { memories: string[]; mastery: number; best: number; hardcore: number; daily: number; dailyBest: number; bosses: Biome[]; runs: RecordMap };
type RecordMap = Partial<{ [key in Mode]: Run }>;
const KEY = 'infiniteTower';
const choices = ['adventure','hardcore','daily'] as const;
const empty = (): Record => ({memories:[],mastery:0,best:0,hardcore:0,daily:0,dailyBest:0,bosses:[],runs:{}});
const positive = (n: unknown): n is number => isCount(n) && n>0;
const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
export function dailyKey(now = Date.now()) { return Math.floor((now+7*60*60*1000)/86400000); }
export const dailySeed = (day: number) => floorSeed(0x2501_cafe,day);
function validBuild(value: unknown): value is Build {
  if (!isRecord(value)) return false;
  const {skills,learned,inventory,gear,primary,secondary,attributes,ultimate,meal,awakened,lastFind,pendingAttributes} = value;
  return (value.seal===undefined||validSeal(value.seal)) &&
    (value.blessing===undefined||value.blessing==='lantern'||value.blessing==='moon') &&
    (value.history===undefined||Array.isArray(value.history)&&value.history.length<=8&&value.history.every(v=>typeof v==='string'&&v.length<210)) &&
    (value.supplies===undefined || validKeepsakes(value.supplies)) && positive(value.level) && ['exp','points','gold','ingredients','ascension','mastery'].every(key => isCount(value[key])) &&
    (primary===null || ELEMENTS.some(element => element === primary)) && (secondary===null || ELEMENTS.some(element=>element===secondary && element!==primary)) &&
    Array.isArray(skills) && skills.length<=4 && skills.every(id=>typeof id==='string'&&Object.hasOwn(SKILLS,id)) &&
    Array.isArray(learned) && learned.length<=150 && learned.every(id=>typeof id==='string'&&Object.hasOwn(RUNES,id)) &&
    (ultimate===null || typeof ultimate==='string' && Object.hasOwn(SKILLS,ultimate) && SKILLS[ultimate]!.ultimate) &&
    Array.isArray(inventory) && inventory.length<=48 && inventory.every(id=>typeof id==='string'&&Object.hasOwn(ITEMS,id)) &&
    isRecord(gear) && Object.values(gear).every(id=>typeof id==='string'&&Object.hasOwn(ITEMS,id)) &&
    isRecord(attributes) && ['vitality','force','guard','focus','agility','keen'].every(key=>isCount(attributes[key])) &&
    (meal===null || isCount(meal) && meal<6) && typeof awakened==='boolean' &&
    (pendingAttributes===undefined || Array.isArray(pendingAttributes) && pendingAttributes.every(positive)) &&
    (lastFind===undefined || isRecord(lastFind) && typeof lastFind.kind==='string' &&
      (Object.hasOwn(chestNames,lastFind.kind) || Object.hasOwn(objectNames,lastFind.kind)) &&
      ['floor','gold','ingredients','hp','mana','points'].every(field=>isCount(lastFind[field])) &&
      (lastFind.shield===undefined || isCount(lastFind.shield)) &&
      (lastFind.item===null || typeof lastFind.item==='string' && Object.hasOwn(ITEMS,lastFind.item)) && typeof lastFind.traded==='boolean');
}
function validState(value: unknown): value is State {
  if (!isRecord(value)) return false;
  const {hero,enemies,shots,zones,opened,choices:upgrades,visited,end,ready} = value;
  if(value.warnings!==undefined && (!Array.isArray(value.warnings)||value.warnings.length>3 ||
    !value.warnings.every(w=>isRecord(w)&&finite(w.x)&&finite(w.y)&&isCount(w.hit)&&
      (w.kind==='quake'&&w.radius===200 || w.kind==='bloom'&&w.radius===36 || (w.kind==='bell'||w.kind==='chime')&&w.radius===172))))return false;
  return (value.gustUntil===undefined || isCount(value.gustUntil)) && (value.deliveryEnd===undefined||isCount(value.deliveryEnd)) && isCount(value.tick) && isCount(value.nextId) && isCount(value.wave) && isCount(value.lastClear) && isCount(value.selected) &&
    isRecord(hero) && finite(hero.x) && finite(hero.y) && finite(hero.hp) && finite(hero.mana) && typeof hero.safe==='string' &&
    (hero.tideDash===undefined||isCount(hero.tideDash)) && (hero.riposteUntil===undefined||isCount(hero.riposteUntil)) && (hero.wardReady===undefined||isCount(hero.wardReady)) &&
    isRecord(hero.statuses) && isRecord(hero.cooldowns) && Array.isArray(enemies) && enemies.length<=53 && enemies.every(enemy =>
      isRecord(enemy) && finite(enemy.x) && finite(enemy.y) && finite(enemy.hp) && Array.isArray(enemy.affixes) &&
      (enemy.sparks===undefined||(isCount(enemy.sparks)&&enemy.sparks<=3)) &&
      isRecord(enemy.statuses) && typeof enemy.home==='string') &&
    Array.isArray(shots) && shots.length<=32 && Array.isArray(zones) && zones.length<=7 &&
    Array.isArray(opened) && opened.length<=16 && opened.every(key=>typeof key==='string') && Array.isArray(upgrades) && upgrades.every(positive) && Array.isArray(visited) &&
    ['cleared','lost',null].includes(end as never) && typeof ready==='boolean';
}
function validRun(value: unknown, mode: Mode): value is Run {
  if (!isRecord(value) || value.mode!==mode || value.version!==1 && value.version!==2 && value.version!==3 && value.version!==4 && value.version!==5 && value.version!==6 && value.version!==7 && value.version!==GENERATOR || typeof value.id!=='string' ||
    !isCount(value.seed) || value.seed>0xffff_ffff || !positive(value.floor) || value.floor >= Number.MAX_SAFE_INTEGER ||
    !isCount(value.seq) || !isCount(value.reached) || typeof value.ended!=='boolean' ||
    typeof value.cleared!=='boolean' || !HEROES.some(hero=>hero.id===value.hero) || !validBuild(value.build)) return false;
  const {state,life,checkpoint,day} = value;
  return (value.roads===undefined || mode==='adventure' && validRoads(value.roads,value.floor,validState)) && (value.detour==null || mode==='adventure' && value.version>=3 && value.detour===detourFor(value.floor)) &&
    (state===null || validState(state)) &&
    (life===null || isRecord(life) && finite(life.hp) && life.hp>0 && finite(life.mana)) &&
    (checkpoint===null || isRecord(checkpoint) && positive(checkpoint.floor) && checkpoint.floor<=value.floor &&
      (checkpoint.roadStep===undefined || isCount(checkpoint.roadStep)&&checkpoint.roadStep<=9) &&
      (checkpoint.roadPoints===undefined || isCount(checkpoint.roadPoints)&&checkpoint.roadPoints<=6) &&
      validBuild(checkpoint.build) && HEROES.some(hero=>hero.id===checkpoint.hero)) &&
    (mode==='daily' ? isCount(day) && value.seed===dailySeed(day) : day===null);
}

export function readTower(value: unknown): Record {
  if (!isRecord(value)) return empty();
  const out = empty();
  for (const name of ['best','hardcore','daily','dailyBest','mastery'] as const) out[name] = isCount(value[name]) ? value[name] : 0;
  const { runs,bosses,memories } = value;
  if(Array.isArray(memories)) out.memories=pages.map(page=>page.id).filter(id=>memories.includes(id));
  if (Array.isArray(bosses)) out.bosses=BIOMES.filter(biome=>bosses.includes(biome));
  if (isRecord(runs)) for (const mode of choices) {
    const current=runs[mode];
    if(validRun(current,mode)) out.runs[mode]=current;
    else if(mode==='adventure' && isRecord(current) && isRecord(current.roads)){
      // If just the excursion snapshot is unreadable, fall back to the frontier.
      const recovered={...current,roads:{...current.roads,scene:null,here:null,flame:0}};
      if(validRun(recovered,mode))out.runs[mode]=recovered;
    }
  }
  return out;
}
const asObject = (data: Record) => {
  if (!isJsonObject(data)) throw new Error('Invalid tower data');
  return data as unknown as JsonObject;
};
export function towerStatus(store: SaveStore) {
  const profile = store.inspect();
  return readTower('save' in profile ? profile.save.modes[KEY] : null);
}
// This runs in the same save transaction as creating or resuming the run.
// Gear changes only in town. A late delivery is allowed once.
function provision(save: Save, run: Run) {
  if(run.mode!=='adventure' || run.build.supplies?.meal) return false;
  const before = powerOf(run.build);
  const planned = plannedSupper(save,run.hero);
  if(run.build.supplies && !planned.meal) return false;
  run.build.supplies = {...(run.build.supplies ?? planned),meal:planned.meal};
  if(planned.meal) {
    delete save.quest.parcel;
    save.quest.liliaSent=true;
  } else delete save.quest.liliaSent;
  if(run.checkpoint) run.checkpoint.build.supplies=structuredClone(run.build.supplies);
  const after=powerOf(run.build);
  const life=run.roads?.scene?.hero??run.state?.hero??run.life;
  if(life && life.hp>0) {
    life.hp=Math.min(after.hp,life.hp+after.hp-before.hp);
    life.mana=Math.min(after.mana,life.mana+after.mana-before.mana);
  }
  return true;
}
export function openRun(store: SaveStore, mode: Mode, seed: number, hero: string, replace: boolean, now = Date.now(), seal:Seal='ward', inVillage=false) {
  const recruited = towerSummons();
  return store.transact(draft => {
    const data = readTower(draft.modes[KEY]);
    const day = dailyKey(now);
    const previous = data.runs[mode];
    if (previous && (mode === 'daily' ? previous.day===day : !replace)) {
      const furnished=provision(draft,previous);
      // Refreshing a browser while indoors resumes on the street.
      if(fitInTown(draft,previous)||furnished){
        previous.seq++;
        draft.modes[KEY]=asObject(data);
        return {changed:true,value:previous};
      }
      return {changed:false,value:previous};
    }
    const selected = HEROES.find(actor=>actor.id===hero && (actor.floor<=data.best || recruited.includes(actor.id))) ?? HEROES[0]!;
    const record: Run = { id:crypto.randomUUID(),seq:0,version:mode==='adventure'?GENERATOR:3,seed:mode==='daily'?dailySeed(day):seed,
      floor:1,mode,day:mode==='daily'?day:null,build:newBuild(),life:null,state:null,checkpoint:null,
      reached:0,hero:selected.id,ended:false,cleared:false };
    if(mode==='adventure' && validSeal(seal)) record.build.seal=seal;
    provision(draft,record);
    if (!validRun(record,mode)) throw new Error('Invalid tower run');
    const initial=inVillage&&mode==='adventure'?travel(record,battleFor(record),'town'):record;
    data.runs[mode] = initial;
    draft.modes[KEY] = asObject(data);
    return {changed:true,value:initial};
  });
}
export function saveRun(store: SaveStore, record: Run) {
  return store.transact(draft => {
    const data = readTower(draft.modes[KEY]);
    const previous = data.runs[record.mode];
    if (previous?.id!==record.id || previous.seq!==record.seq) throw new Error('Tower save changed in another tab');
    if (!validRun(record,record.mode)) throw new Error('Invalid tower checkpoint');
    const next = { ...record, seq:record.seq+1 };
    data.runs[record.mode] = next;
    if(next.mode==='adventure')recordWork(draft,dailyKey(),previous.roads?.work,next.roads?.work);
    if(next.mode==='adventure' && next.build.supplies?.meal && !draft.quest.liliaReturned &&
      ((next.cleared && !previous.cleared) || next.reached>previous.reached)) {
      draft.quest.liliaReturned=true;
      draft.profile.essence+=2;
    }
    if(next.mode==='adventure' && next.roads?.step && !draft.quest.hometownPantry){
      draft.quest.hometownPantry=true;
      addItems(draft,{scallion:1,shiitake:1});
    }
    if(next.mode==='adventure' && next.roads?.step===9 && !draft.quest.shadowFerry){
      draft.quest.shadowFerry=true;
      draft.profile.essence+=3;
      addItems(draft,{red_rice:2,lotus:2,ginger:2});
    }
    const oldPages=data.memories.length;
    if(next.mode==='adventure' && next.version>=3 && next.state?.opened.includes('echo0') && next.state.opened.includes('echo1')) {
      const map=generateFloor(next.seed,next.floor,false,next.version,next.detour??undefined);
      const id=memoryId(map.floor,map.biome);
      if(!data.memories.includes(id) && map.landmarks.some(node=>node.type==='echo')){
        data.memories.push(id);
      }
    }
    if(next.mode==='adventure' && next.reached>=10 && !draft.quest.supperGuest) {
      draft.quest.supperGuest=true;
      addItems(draft,{shiitake:1,scallion:1});
      if(!data.memories.includes('forest')) data.memories.push('forest');
    }
    if(next.mode==='adventure'){
      for(const invitation of guestsFromTower){
        if(next.reached<invitation.floor || draft.quest[invitation.invited])continue;
        draft.quest[invitation.invited]=true;
        addItems(draft,invitation.floor===20?{red_rice:1,ginger:1}:{red_rice:1,lotus:1});
      }
    }
    if(oldPages<3 && data.memories.length>=3) addItems(draft,{moon_koi:1,lotus:1});
    const oldBest = data.best;
    data.best = Math.max(oldBest,next.reached);
    if (next.cleared && next.floor>=110 && next.floor%10===0) {
      const biome=generateFloor(next.seed,next.floor,next.mode==='hardcore',next.version).biome;
      if (!data.bosses.includes(biome)) data.bosses.push(biome);
    }
    if (next.mode === 'hardcore') {
      const before = Math.floor(data.hardcore/10);
      data.hardcore = Math.max(data.hardcore,next.reached);
      draft.profile.essence += Math.floor(data.hardcore/10)-before;
    }
    data.mastery = Math.max(data.mastery,next.build.mastery);
    if (next.mode === 'daily' && next.day !== null && next.day>=data.daily) {
      data.dailyBest = Math.max(next.day===data.daily?data.dailyBest:0,next.reached);
      data.daily = next.day;
    }
    if (data.best > oldBest) {
      draft.profile.essence += Math.floor(data.best/10)-Math.floor(oldBest/10);
      for (const hero of HEROES) if (hero.floor>oldBest && hero.floor<=data.best && !draft.collection.includes(hero.id)) draft.collection.push(hero.id);
    }
    draft.modes[KEY] = asObject(data);
    return {changed:true,value:next};
  });
}
// A player's feet can straddle adjacent stones. Match move() even if the center
// falls between two surface rectangles while the character is grounded.
function streetAt(route:Surface[],x:number){
  return route.find(s=>x+PHYSICS.half>s.x&&x-PHYSICS.half<s.x+s.width);
}
export function battleFor(run: Run) {
  const map=mapFor(run);
  const visit=run.roads?.here!=null;
  const state=visit?run.roads!.scene:run.state;
  const b=new TowerBattle(map,structuredClone(run.build),run.mode==='hardcore',state ? structuredClone(state) : undefined,run.life ?? undefined,run.hero);
  if(run.mode==='adventure' && run.id!=='practice'){
    b.roads=run.roads?structuredClone({...run.roads,scene:null}):freshRoads();
    if(b.roads.here==='town'){
      b.state.opened=b.roads.shop.map(i=>'buy:'+i);
      // V4.7 had raised terraces. Land a visitor on the new street below.
      const h=b.hero;
      if(h.grounded && h.y!==228){
        const street=streetAt(map.route,h.x);
        if(street)Object.assign(h,{y:street.y,safe:street.id,grounded:street.id});
      }
    }
    if(typeof b.roads.here==='number'&&!state){
      b.state.enemies=[];b.state.end='cleared';b.state.ready=true;
      b.state.opened=[]; // Clear maps never pay out twice.
    }
    if(typeof b.roads.here==='number')map.landmarks=[];
  }
  return b;
}
export function reachFloor(run: Run, battle: TowerBattle): Run {
  if(battle.roads){
    remember(battle.roads,battle);
    run={...run,roads:structuredClone(battle.roads)};
    if(battle.roads.here!==null){
      run.roads!.scene=structuredClone(battle.state);
      return {...run,build:structuredClone(battle.build)};
    }
  }
  const won = battle.state.ready && battle.state.end==='cleared';
  return { ...run, build:structuredClone(battle.build), state:structuredClone(battle.state), life:null,
    reached:won?Math.max(run.reached,run.floor):run.reached, cleared:won,
    ended: battle.state.ready && battle.state.end==='lost' };
}
function roadPoints(r?:Roads){
  return r?Number(r.step>=4)+Number(r.jobs.includes('port'))+2*Number(r.archive)+2*Number(r.step===9):0;
}
export function nextFloor(run: Run, battle: TowerBattle, detour:Detour|null=null): Run {
  if(run.roads?.here!=null||battle.roads?.here!=null)throw Error('Return to the active ascent first');
  if(battle.roads){
    run={...run,roads:structuredClone(battle.roads)};
    if(run.floor<100){
      run.roads!.paths=run.roads!.paths.filter(n=>n!==run.floor+1);
      if(detour)run.roads!.paths.push(run.floor+1);
    }
  }
  if(detour && (run.mode!=='adventure'||detour!==detourFor(run.floor+1))) throw new Error('Invalid path');
  if (!battle.state.ready || battle.state.end!=='cleared' || !battle.near(battle.map.portal)) throw new Error('Portal is not ready');
  const floor = run.floor+1, build = structuredClone(battle.build);
  build.pendingAttributes=[...battle.state.choices];
  if(run.mode==='adventure' && !build.seal) build.seal='ward';
  if(run.floor%10===0) delete build.blessing;
  if (floor===2) build.points+=2;
  if (floor>30 && floor%2===0) build.points++;
  if (floor%50===0) build.ascension++;
  if (floor===100) build.awakened=true;
  if (floor>100) build.mastery++;
  const stats = powerOf(build);
  const restored = run.floor%10===0;
  const checkpoint = restored && run.mode==='adventure' ? {floor,build:structuredClone(build),hero:run.hero,roadStep:run.roads?.step??0,roadPoints:roadPoints(run.roads)} : run.checkpoint;
  const life = {hp:restored ? stats.hp : Math.min(stats.hp,battle.hero.hp+12+(run.roads?.hearth?12:0)),mana:Math.min(stats.mana,battle.hero.mana+13+(run.roads?.hearth?8:0))};
  return { ...run, detour, version:run.mode==='adventure'?GENERATOR:3, floor,build,life,state:null,checkpoint,cleared:false,reached:Math.max(run.reached,run.floor) };
}
export function restoreCheckpoint(run: Run): Run {
  if (run.roads?.here!=null || run.mode!=='adventure' || !run.ended) throw new Error('Checkpoint unavailable');
  const checkpoint = run.checkpoint;
  const build=checkpoint ? structuredClone(checkpoint.build) : newBuild();
  build.seal??=run.build.seal??'ward';
  if(!checkpoint && run.build.supplies) build.supplies=structuredClone(run.build.supplies);
  const r=run.roads;
  if(r){
    const step=checkpoint?.roadStep??0;
    if(step<3 && r.choice) build.attributes[r.choice==='fire'?'force':'vitality']++;
    build.points+=Math.max(0,roadPoints(r)-(checkpoint?.roadPoints??0));
    if(step<9 && r.step===9){
      const gift=r.freed?'relic.special.3.1':'relic.special.0.1';
      if(!build.inventory.includes(gift)&&build.inventory.length<48)build.inventory.push(gift);
    }
  }
  return { ...run,detour:null,version:GENERATOR,floor:checkpoint?.floor??1,build,hero:checkpoint?.hero??run.hero,
    life:null,state:null,cleared:false,ended:false };
}

// Travel is a single save transaction. It cannot call the floor completion path.
import {freshVault,unlocked} from './vault.ts';
import type {Room} from './vault.ts';

export function crossVault(run:Run,b:TowerBattle,room:Room):Run{
  const v=b.roads?.vault;
  if(!v||run.mode!=='adventure'||run.roads?.here!=='vault'||b.roads?.here!=='vault'||travelIssue(b)||
     (nearest(b)?.key!==room&&!(room==='hall'&&nearest(b)?.key==='returnHall'))||(v.room==='hall')===(room==='hall')||room==='heart'&&!unlocked(v))
    throw Error('Vault passage unavailable');
  const out=reachFloor(run,b);
  out.roads!.vault!.room=room;
  out.roads!.scene=null;
  const next=battleFor(out);
  next.state.choices=[...b.state.choices];
  next.hero.hp=Math.min(next.stats.hp,b.hero.hp);
  next.hero.mana=Math.min(next.stats.mana,b.hero.mana);
  // Return beside the doorway used, facing the next destination.
  if(room==='hall'){
    const gate=signs(next).find(t=>t.key===v.room)!;
    const stone=next.map.route.find(s=>s.x<=gate.x&&gate.x<s.x+s.width)!;
    Object.assign(next.hero,{x:gate.x,y:gate.y,safe:stone.id,grounded:stone.id});
  }
  return reachFloor(out,next);
}

export function travel(run:Run,b:TowerBattle,to:Stop|null,edge=false):Run{
  const rescue=b.state.end==='lost' && b.state.ready && b.roads?.here!=null && to==='town';
  if(!b.roads || run.mode!=='adventure' || !rescue && travelIssue(b) || lockReason(run,to) || to===b.roads.here)
    throw Error('Travel unavailable');
  const out=reachFloor(run,b);
  const r=out.roads!;
  const from=r.here??run.floor;
  if(from==='town'&&b.hero.grounded)r.townX=b.hero.x;
  r.here=to;r.scene=null;r.flame=0;
  if(to==='vault'){r.vault??=freshVault();r.vault.room='hall';}
  if(place(to)&&!r.visited.includes(to))r.visited.push(to);
  const next=battleFor(out);
  next.state.choices=[...b.state.choices];
  next.hero.hp=rescue?next.stats.hp:Math.max(1,Math.min(next.stats.hp,b.hero.hp));
  next.hero.mana=rescue?next.stats.mana:Math.min(next.stats.mana,b.hero.mana);
  if(to==='town'&&!rescue&&!(edge&&from==='grove'&&r.townX!==undefined&&Math.abs(r.townX-next.map.portal.x)<65)){
    // A physical entrance meets its matching gate. The atlas returns to the last doorstep.
    const gate=edge?signs(next).find(t=>t.to===(typeof from==='number'?null:from)):null;
    const x=gate?.x??r.townX;
    if(x!==undefined){
      const street=streetAt(next.map.route,x);
      if(street)Object.assign(next.hero,{x,y:street.y,safe:street.id,grounded:street.id});
    }
  }else if(edge && (typeof from==='number' && typeof to==='number' && from>to ||
      place(from) && place(to) && exitRoad(r)===from)){

    const gate=next.map.portal;
    Object.assign(next.hero,{x:gate.x-34,y:gate.y,safe:gate.surface,grounded:gate.surface,facing:-1});
  }
  return reachFloor(out,next);
}

// Only the village can fit new equipment during a run. Remove and re-equip
// without healing: preserve current values and clamp when maximums decrease.
function fitInTown(save:Save,run:Run) {
  const r=run.roads;
  if(run.mode!=='adventure'||r?.here!=='town'||!r.scene)return false;
  const plan=plannedSupper(save,run.hero),prior=run.build.supplies;
  if(prior?.rank===plan.rank&&prior.equipment.length===plan.equipment.length&&
    prior.equipment.every(id=>plan.equipment.includes(id)))return false;
  run.build.supplies={...plan,meal:prior?.meal??null};
  if(run.checkpoint)run.checkpoint.build.supplies=structuredClone(run.build.supplies);
  const stats=powerOf(run.build),h=r.scene.hero;
  h.hp=Math.min(h.hp,stats.hp);
  h.mana=Math.min(h.mana,stats.mana);
  return true;
}
export function leaveHouse(store:SaveStore, run:Run) {
  return store.transact(save=>{
    const data=readTower(save.modes[KEY]),current=data.runs.adventure;
    if(!current||current.id!==run.id||current.seq!==run.seq||current.roads?.here!=='town'||!current.roads.scene)
      throw Error('Village session changed');
    provision(save,current);
    fitInTown(save,current);
    current.seq++;
    save.modes[KEY]=asObject(data);
    return {changed:true,value:current};
  });
}

// Consume one bowl and light the hearth together. A stale tab cannot charge twice.
export function serveHearth(store:SaveStore, run:Run){
  return store.transact(save=>{
    const data=readTower(save.modes[KEY]),current=data.runs.adventure;
    const r=current?.roads;
    if(!current||current.id!==run.id||current.seq!==run.seq||r?.here!=='town'||r.step!==9||
       !r.archive||r.hearth||!r.scene||r.scene.hero.hp<=0||nearest(battleFor(current))?.key!=='lilia')
      throw Error('Hearth unavailable');
    const bowl=['lotus_porridge','lotus_porridge_q1','lotus_porridge_q2'].find(k=>save.inventory.stacks[k]);
    if(!bowl||!spendItems(save,{[bowl]:1}))return {changed:false,value:null};
    r.hearth=true;
    if(!save.quest.hearthFeast){
      save.quest.hearthFeast=true;
      save.profile.essence+=3;
    }
    current.seq++;
    save.modes[KEY]=asObject(data);
    return {changed:true,value:current};
  });
}

export function claimOrder(store:SaveStore,run:Run,id:string,day:number){
  return store.transact(save=>{
    const data=readTower(save.modes[KEY]),current=data.runs.adventure;
    if(!current||current.id!==run.id||current.seq!==run.seq||!current.roads||current.ended||day!==dailyKey())
      throw Error('Quest or session changed');
    const task=complete(save,day,id);
    if(!task)throw Error('Order unavailable');
    current.build.gold+=task.gold;
    current.seq++;
    save.modes[KEY]=asObject(data);
    return {changed:true,value:current};
  });
}
