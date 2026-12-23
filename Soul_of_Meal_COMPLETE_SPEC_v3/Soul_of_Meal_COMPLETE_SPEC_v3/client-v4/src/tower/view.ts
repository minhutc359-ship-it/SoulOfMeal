import { signs,exitRoad,districts } from './roads.ts';
import cloudPost from './art/pass/cloud-post.webp';
import market from './art/pass/market.webp';
import hall from './art/pass/hall.webp';
import inn from './art/pass/inn.webp';
import board from './art/pass/board.webp';
import {strike} from './weapon.ts';
import wind from './art/pass/wind.webp';
import bloom from './art/pass/bloom.webp';
import town from './art/roads/town.webp';
import teaGarden from './art/roads/tea.webp';
import blade from './art/roads/blade.webp';
import gate from './art/roads/gate.webp';
import ridge from './art/roads/ridge.webp';
import registry from './art/roads/registry.json';
import { ring, stamp } from '../art/marks.ts';
import { drawSprite, imageAsset, loadSprites } from '../adventure/art.ts';
import type { Sprite } from '../adventure/art.ts';
import { createStrikeFx } from '../fx/strike.js';
import { shieldArt, trails } from '../fx/art.ts';
import { sceneEffects } from '../fx/scene.js';
import { spriteActor } from '../fx/bridge.js';
import { AUDIO_GROUP, BASIC_CHAIN, SKILLS, COLORS, REACTIONS } from './progression.ts';
import frames from './art/signature/frames.json';
import vaultArt from './art/signature/vault.webp';
const sheets=import.meta.glob('./art/signature/chr_*.webp',{eager:true,query:'?url',import:'default'}) as Record<string,string>;
import { signature } from './heroes.ts';
import { flourish, guardSeal } from './flourish.ts';
import { guardFrame, legendFrame, flank } from './performance.ts';
import { impactArt } from '../fx/element-art.js';
import { actorSprite, bossName, ENEMY_FX } from './combat.ts';
import type { Event, TowerBattle } from './combat.ts';
import { ECHO_GIFTS, echoGift, HEIGHT, WIDTH, hazardPhase, landmarkName } from './world.ts';
import type { Biome, Point, Floor } from './world.ts';
import terrain from './art/terrain.webp';
import depths from './art/terrain-depths.webp';
import grove from './art/sprites/grove.webp';
import guardians from './art/sprites/guardians.webp';
import spirits from './art/sprites/spirits.webp';
import atlas from './art/sprites/atlas.json';
import mortar from './art/mortar.webp';
import lotus from './art/lotus.webp';
const heroCuts=import.meta.glob<string>('../../../client/assets/original/cutins/*.webp',{eager:true,query:'?url',import:'default'});
import palace from './art/palace.webp';
import forest from './art/emerald.webp';
import swamp from './art/swamp.webp';
import crystal from './art/crystal.webp';
import city from './art/city.webp';
import corruption from './art/corruption.webp';
import storm from './art/storm-peaks.webp';
import orchard from './art/celestial.webp';
import astral from './art/astral.webp';
import ruins from '../../../client/assets/original/scenes/gacha_banquet.webp';
import shadow from '../../../client/assets/original/scenes/sanctum.webp';
import frost from '../adventure/scenes/snow.webp';
import volcano from '../../../client/assets/original/scenes/caldera.webp';
import portal from '../../../client/assets/original/props/portal.webp';
import chestOpen from '../../../client/assets/original/props/chest_open.webp';
import tree from '../../../client/assets/original/props/tree.webp';
import lamp from '../../../client/assets/original/props/boss_stove.webp';
import stall from '../../../client/assets/original/props/house_merchant.webp';
import hollowPot from '../../../client/assets/original/props/hollow_cauldron.webp';
import conch from '../../../client/assets/original/props/tidal_conch.webp';
import seal from './art/ui/keystone.webp';

import supplies from './art/landmarks/supplies.webp';
import gear from './art/landmarks/gear.webp';
import relic from './art/landmarks/relic.webp';
import herbs from './art/landmarks/herbs.webp';
import well from './art/landmarks/well.webp';
import memory from './art/landmarks/memory.webp';
import guild from '../../../client/assets/original/props/house_guild.webp';
import kitchen from '../../../client/assets/original/props/house_kitchen.webp';
import bridge from './art/traversal/bridge.webp';
import spikesIdle from './art/traversal/spikes_idle.webp';
import spikesActive from './art/traversal/spikes_active.webp';
import vent from './art/traversal/vent.webp';
import ward from './art/traversal/ward.webp';
import pouch from './art/traversal/pouch.webp';
import potion from '../../../client/assets/original/props/empty_bowl_seal.webp';

import lanterns from './art/lanterns.webp';
import moonfields from './art/moonfields.webp';
import terraces from './art/terraces.webp';
import deepwood from './art/deepwood.webp';
import echo from './art/echo.webp';
const ENVIRONMENTS: Record<Biome, { bg: string; band: number; ground?: string; ambient: string[]; tint: string }> = {
  forest:{bg:forest,band:0,ambient:['weather/fireflies','weather/falling-leaves','critters/butterfly','critters/bird'],tint:'#0a2d1784'},
  ruins:{bg:ruins,band:1,ambient:['weather/fog','critters/wisp','critters/bat','fire/torch'],tint:'#30213985'},
  frost:{bg:frost,band:2,ambient:['weather/snow','weather/aurora','critters/wisp','critters/bird'],tint:'#16243a7d'},
  inferno:{bg:volcano,band:3,ambient:['weather/fog','fire/brazier','critters/bat','fire/campfire'],tint:'#4a1c1b8c'},
  storm:{bg:storm,band:1,ambient:['weather/rain','weather/clouds','critters/wisp','critters/bat'],tint:'#11233d85'},
  garden:{bg:orchard,band:0,ambient:['weather/cherry-blossoms','weather/god-rays','critters/butterfly','critters/bird'],tint:'#15432a82'},
  shadow:{bg:shadow,band:1,ambient:['weather/fog','critters/flying-skull','critters/eyeball','critters/bat'],tint:'#2e16458f'},
  swamp:{bg:swamp,ground:depths,band:0,ambient:['weather/fog','weather/fireflies','critters/frog','critters/fish-school'],tint:'#14352443'},
  crystal:{bg:crystal,ground:depths,band:1,ambient:['weather/aurora','pickups/crystal-shard','critters/wisp','critters/bat'],tint:'#28134247'},
  city:{bg:city,ground:depths,band:2,ambient:['weather/fog','fire/candle','critters/ghost','critters/bird'],tint:'#291b2945'},
  astral:{bg:astral,ground:depths,band:1,ambient:['weather/shooting-stars','pickups/xp-orb','critters/wisp','critters/jellyfish'],tint:'#0d205147'},
  corruption:{bg:corruption,ground:depths,band:3,ambient:['weather/storm','weather/fog','critters/eyeball','critters/flying-skull'],tint:'#31152f47'},
};
const UTILITY = ['melee/sword-slash','holy/heal','impacts/crit-hit','impacts/parry','ui/exclamation','spawn/soul-rise','spawn/poof',
  'spawn/respawn-beam','spawn/summon-rise','pickups/collect-burst','arcane/rune-circle','arcane/magic-circle-cast','ui/level-up','ui/coin-collect','pickups/key-glint','pickups/chest-open','fire/fire-ring',
  'arcane/blink-in','arcane/blink-out','arcane/portal','ui/achievement','holy/divine-shield','nature/healing-bloom','transitions/diamond-wipe'];
export function warmTowerArt(biome: Biome) {
  return imageAsset(ENVIRONMENTS[biome].bg);
}
import villageSprites from './art/village/registry.json';
import pho from './art/village/pho.webp';
import goicuon from './art/village/goicuon.webp';
import banhbao from './art/village/banhbao.webp';
import caphe from './art/village/caphe.webp';
import stove from './art/village/stove.webp';
import garden from './art/village/garden.webp';
import fishing from './art/village/fishing.webp';
import restaurant from './art/village/restaurant.webp';
import armory from './art/village/armory.webp';
import shrine from './art/village/shrine.webp';

const spritePages = { pho, goicuon, banhbao, caphe, grove, guardians, spirits, blade, gate, ridge };
type TowerSprite = (typeof atlas)[keyof typeof atlas];
const towerSprites: Readonly<Partial<Record<string, TowerSprite>>> = atlas;

async function loadTowerSprites(battle: TowerBattle, heroId: string) {
  const hd:Readonly<Partial<Record<string,{page:string;frames:Record<string,{x:number;y:number;w:number;h:number}>;clips:Record<string,{fps:number;loop:boolean;directions:Record<string,{frames:string[];anchor_normalized:number[]}>}>}>>>={...registry,...villageSprites};
  const ids = [...new Set([heroId,...signs(battle).map(t=>t.actor).filter((id):id is string=>!!id),'npc_lilia',actorSprite({type:'grunt'},battle.map),
    ...battle.enemies.map(enemy=>actorSprite(enemy,battle.map))])];
  const sprites = await loadSprites(ids.filter(id=>!towerSprites[id]&&!hd[id]));
  for (const id of ids) {
    const entry = hd[id]??towerSprites[id];
    if (!entry) continue;
    const sprite: Sprite = { image:await imageAsset(spritePages[entry.page as keyof typeof spritePages]),atlas:entry };
    sprites.set(id,sprite);
  }
  return sprites;
}
const SKILL_IDS = new Set([...UTILITY,...BASIC_CHAIN.map(step=>step.fx),...ENEMY_FX,...Object.values(SKILLS).map(skill=>skill.fx),...REACTIONS.flatMap(item=>item.fx)]);
// Center, roof, sill and target height in world units, ignoring transparent margins.
const facades:Partial<Record<string,[number,number,number,number]>>={
  stove:[174,8,319,104],garden:[175,60,320,92],fishing:[176,31,333,101],
  restaurant:[178,0,333,110],armory:[177,10,329,106],shrine:[176,0,331,87],
  market:[179,50,325,96],hall:[176,8,324,108],inn:[176,29,323,101],
  board:[185,26,310,66],wind:[177,8,316,39],bloom:[164,42,310,38]
};
const villageProps={stove,garden,fishing,restaurant,armory,shrine,market,hall,inn,board,wind,bloom};
const landscapeProps = { ...villageProps, echo, portal, chestOpen, tree, lamp, stall, seal, hollowPot, conch, supplies, gear, relic, herbs, well, memory, guild, kitchen, bridge,spikesIdle,spikesActive,vent,ward,pouch,potion };
const groveDecor = ['tree','ward','herbs','tree','conch','tree'] as const;
const stoneDecor = ['memory','guild','conch','ward','hollowPot','lamp'] as const;
const coldDecor = ['conch','tree','memory','conch','hollowPot','ward'] as const;
const warmDecor = ['lamp','hollowPot','memory','kitchen','conch','lamp'] as const;
const shotArt = { fire:trails.fire,ice:trails.water,storm:trails.light,wood:trails.wood,shadow:trails.shadow,neutral:trails.light };
const zoneFx = new Set(['fire/fire-ring','fire/meteor','fire/flame-pillar','ice/ice-spikes','ice/frost-nova','ice/ice-shatter',
  'nature/earth-spike','lightning/lightning-strike','lightning/thunderclap','shadow/dark-explosion','holy/heal','spawn/poof','ui/level-up']);
type Float = Point & { text: string; tone: string; remaining: number };

export async function towerView(canvas: HTMLCanvasElement, battle: TowerBattle, heroId: string, options: {
  signal: AbortSignal; reduced: boolean; ambience: number; effects: boolean;
}) {
  const { signal, reduced } = options;
  // Physics, HUD and particles stay in 480 x 270 world units.
  const scale=options.effects && window.innerWidth>=1080 ? 3 : 2;
  canvas.width=WIDTH*scale;canvas.height=HEIGHT*scale;
  const context = canvas.getContext('2d', { alpha: false })!;
  context.setTransform(scale,0,0,scale,0,0);
  const base=ENVIRONMENTS[battle.map.biome];
  const env = battle.map.detour==='lantern'?{...base,ambient:['weather/cherry-blossoms','weather/fog','fire/torch','fire/candle']}:
    battle.map.detour==='moon'?{...base,ambient:['weather/fireflies','weather/shooting-stars','critters/wisp','critters/frog']}:base;
  const panorama=landscape(battle.map);
  const cutUrl=heroCuts['../../../client/assets/original/cutins/'+heroId+'.webp'];
  const enhanced=options.effects && !reduced;
  const signatureElement=SKILLS[signature(heroId).ultimate]!.element;
  const theme=AUDIO_GROUP[signatureElement];
  const pageUrl=sheets['./art/signature/'+heroId+'.webp'];
  const poses=frames[heroId as keyof typeof frames];
  const [sky, tile, shield, sprites, props, bolts, cut, burst, postSky, page] = await Promise.all([
    imageAsset(panorama),imageAsset(env.ground ?? terrain),imageAsset(shieldArt),loadTowerSprites(battle,heroId),
    Promise.all(Object.entries(landscapeProps).map(async ([id,url]) => [id,await imageAsset(url)] as const)),
    Promise.all(Object.entries(shotArt).map(async ([id,url]) => [id,await imageAsset(url)] as const)),
    enhanced && cutUrl ? imageAsset(cutUrl).catch(()=>null) : null,
    enhanced && cutUrl ? imageAsset(impactArt[theme]).catch(()=>undefined) : undefined,
    battle.map.gallery?.sky&&battle.roads?imageAsset(cloudPost).catch(()=>null):null,
    !reduced&&pageUrl?imageAsset(pageUrl).catch(()=>null):null,
  ]);
  if (signal.aborted) throw new Error('Tower view was closed');
  const images = new Map(props);
  const textures = new Map(bolts);
  const signatureTrail = textures.get(signatureElement);
  const strikes = createStrikeFx({
    context, textures, shield, width:WIDTH, height:HEIGHT, enabled:enhanced, compact:scale===2,
    mark:(element:keyof typeof shotArt,x:number,y:number,w:number,h:number) =>
      stamp(context,ring[AUDIO_GROUP[element]],x,y,w,h),
  });
  signal.addEventListener('abort',strikes.dispose,{once:true});
  const combat = sceneEffects({width:WIDTH,height:HEIGHT},SKILL_IDS,{signal,reduced:!enhanced});
  const ambiance = sceneEffects({width:WIDTH,height:HEIGHT},env.ambient,{signal,reduced:!enhanced || !options.ambience,weatherHz:scale===2 ? 30 : 60});
  const masks = new Map<string, ReturnType<typeof spriteActor>>();
  if (combat) {
    const frame = document.createElement('canvas');
    frame.width = frame.height = 68;
    const paint = frame.getContext('2d', {willReadFrequently:true})!;
    for (const [id,sprite] of sprites) {
      paint.clearRect(0,0,68,68);
      paint.imageSmoothingEnabled = false;
      drawSprite(paint,sprite,'idle',0,34,63,1,67);
      masks.set(id,spriteActor(paint.getImageData(0,0,68,68),{x:34,y:63}));
    }
  }
  await Promise.all([combat?.ready, ambiance?.ready]);
  if (signal.aborted) throw new Error('Tower view was closed');
  const camera = battle.camera();
  // All world-anchored effects use the same rounded camera and shake as the sprites.
  let sx = Math.round(camera.x), sy = Math.round(camera.y);
  let portraitWidth=0, lastOffset=-1;
  const sizeField=()=>{
    portraitWidth=window.innerWidth<window.innerHeight?canvas.offsetWidth:0;lastOffset=-1;
    if(!portraitWidth)canvas.style.removeProperty('--pan');
  };
  window.addEventListener('resize',sizeField,{signal});sizeField();
  const floaters: Float[] = [];
  let flash = 0;
  let time = 0;
  let nextAmbient = 0;
  let portalCue = false;
  let weatherBottom = HEIGHT;
  const shade = context.createLinearGradient(0,0,0,HEIGHT);
  shade.addColorStop(0,'#17162272');
  shade.addColorStop(.42,'#0c221018');
  shade.addColorStop(1,'#0b09198c');

  function drawProp(id: keyof typeof landscapeProps, x: number, y: number, width: number, opacity = 1) {
    const image = images.get(id)!;
    const bounds=facades[id];
    if(bounds){
      const [axis,roof,sill,tall]=bounds;
      const factor=tall/(sill-roof);
      context.drawImage(image,Math.round(x-axis*factor),Math.round(y-sill*factor+1),image.width*factor,image.height*factor);
      return;
    }
    const height = width*image.height/image.width;
    context.globalAlpha = opacity;
    context.drawImage(image,Math.round(x-width/2),Math.round(y-height),width,height);
    context.globalAlpha = 1;
  }
  function frameText(text: string, x: number, y: number, size = 9, color = '#ffe8b5') {
    context.font = `700 ${size}px system-ui`;
    context.textAlign = 'center';
    context.lineWidth = 2.6;
    context.strokeStyle = '#101412';
    context.fillStyle = color;
    context.strokeText(text,x,y);
    context.fillText(text,x,y);
  }
  function bar(x: number,y: number,ratio: number,width: number,color:string) {
    context.fillStyle = '#121711dd';
    context.fillRect(x-width/2,y,width,4);
    context.fillStyle = color;
    context.fillRect(x-width/2+1,y+1,Math.max(0,width-2)*ratio,2);
  }
  return {
    villageTarget(clientX:number,clientY:number){
      if(battle.map.district!=='town')return;
      const bounds=canvas.getBoundingClientRect();
      const x=camera.x+(clientX-bounds.left)*WIDTH/bounds.width;
      const y=camera.y+(clientY-bounds.top)*HEIGHT/bounds.height;
      return signs(battle).filter(t=>Math.abs(t.x-x)<=56 && y>=t.y-121 && y<=t.y+10)
        .sort((a,c)=>Math.abs(a.x-x)-Math.abs(c.x-x))[0];
    },
    miniMap(canvas:HTMLCanvasElement,pinned:string) {
      const ctx=canvas.getContext('2d')!,m=battle.map;
      const scale=(canvas.width-36)/m.width;
      const min=Math.min(...m.surfaces.map(s=>s.y));
      const span=Math.max(65,...m.surfaces.map(s=>s.y-min));
      const x=(v:number)=>18+v*scale;
      const y=(v:number)=>38+Math.max(0,v-min)*52/span;
      ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.globalAlpha=.35;
      ctx.drawImage(sky,0,0,canvas.width,canvas.height);
      for(const s of m.surfaces){
        ctx.globalAlpha=battle.state.visited.includes(s.id)?1:.68;
        if(s.bridge)ctx.drawImage(images.get('bridge')!,x(s.x),y(s.y),s.width*scale,10);
        else ctx.drawImage(tile,0,env.band*96,384,s.ledge?25:96,x(s.x),y(s.y),s.width*scale,s.ledge?7:14);
      }
      ctx.globalAlpha=1;
      for(const h of m.hazards) if(!battle.state.end && hazardPhase(h,battle.tick)!=='idle')
        ctx.drawImage(images.get(h.kind==='embers'?'vent':'spikesActive')!,x(h.x)-9,y(h.y)-13,18,13);
      const seen=new Set<string>();
      for(const e of battle.activeEnemies){
        if(e.hp<=0||!m.district&&!e.gate||seen.has(e.home)) continue;
        seen.add(e.home);
        drawSprite(ctx,sprites.get(actorSprite(e,m))!,'idle',0,x(e.x),y(e.y),e.face,24);
      }
      for(const t of signs(battle)){
        const size=pinned==='road:'+t.key?39:24;
        if(t.actor)drawSprite(ctx,sprites.get(t.actor)!,'idle',0,x(t.x),y(t.y),1,size+10);
        else ctx.drawImage(images.get(t.art as keyof typeof landscapeProps)!,x(t.x)-size/2,y(t.y)-size,size,size);
      }
      for(const n of m.district==='vault'?[]:[...m.landmarks,m.portal]){
        if(battle.state.opened.includes(n.id)) continue;
        const art=n.type==='chest'?n.chest??'gear':n.type==='merchant'?'stall':n.type==='key'?'seal':
          n.type==='rest'?'lamp':n.type==='shrine'?'memory':n.type;
        const size=n.id===pinned?38:n.type==='portal'?32:23;
        ctx.globalAlpha=n.type==='portal'&&!m.district&&!battle.state.ready?.52:1;
        ctx.drawImage(images.get(art)!,x(n.x)-size/2,y(n.y)-size,size,size);
      }
      ctx.globalAlpha=1;
      drawSprite(ctx,sprites.get(heroId)!,'idle',0,x(battle.hero.x),Math.min(101,y(battle.hero.y)),battle.hero.facing,42);
    },
    events(events: Event[]) {
      for (const event of events) {
        strikes.contact(event,battle.tick);
        if (event.fx) {
          const id = event.source ?? heroId;
          const foot = event.type === 'jump' || event.type === 'defeat' || event.type === 'reward' || zoneFx.has(event.fx);
          const offset = foot ? 0 : 21;
          const anchor = () => ({x:(event.contactX ?? event.x)-sx,y:event.y-sy-offset});
          // The simulated shot owns flight. Never launch a second, time-based projectile.
          const bolt = event.projectile || (event.skill && SKILLS[event.skill]?.shape==='bolt');
          if (!bolt) combat?.play(event.fx,anchor,{ id:undefined, seconds:event.seconds??.55, durationScale:event.type==='hit'?.30:.37,
            reach:event.size??55,radius:event.size??45, flip:event.direction===-1, actor:masks.get(id), critical:event.hostile,
            seed:(battle.map.seed+Math.round(event.x*7)+battle.tick)>>>0 });
        }
        const damage = event.type==='hit' ? event.amount===0?'Chặn':event.amount===undefined?'':`${event.critical?'✦ ':''}${event.amount}`:'';
        const label = event.label ?? damage;
        if (label && floaters.length<20) floaters.push({...event,text:label,remaining:event.type==='reward'?1.12:.55,tone:event.type==='reward'?'#fff097':event.hostile?'#ffaf92':COLORS[event.element??'neutral']});
        if (enhanced && event.type==='hit' && !event.periodic && event.amount) flash = Math.max(flash,event.critical ? .18 : .077);
      }
    },
    render(delta: number, paused: boolean) {
      const dt = paused ? 0 : Math.min(.067,delta);
      time += dt;
      flash = Math.max(0,flash-dt);
      const ideal = battle.camera();
      const weight = paused ? 0 : reduced ? 1 : 1-Math.exp(-Math.max(.016,dt)*9);
      camera.x += (ideal.x-camera.x)*weight;
      camera.y += (ideal.y-camera.y)*weight;
      const shift = reduced ? 0 : Math.sin(time*75)*flash*9;
      sx = Math.round(camera.x + shift);
      sy = Math.round(camera.y);
      strikes.begin(dt,battle.state.shots);
      if(portraitWidth){
        const offset=Math.round(Math.max(0,Math.min(portraitWidth-window.innerWidth,
          (battle.hero.x-sx)/WIDTH*portraitWidth-window.innerWidth*.5)));
        if(offset!==lastOffset){canvas.style.setProperty('--pan',-offset+'px');lastOffset=offset;}
      }
      const sxBudget = Math.floor(sky.width*((panorama===town||panorama===teaGarden||panorama===lanterns||panorama===moonfields||panorama===palace||panorama===mortar||panorama===lotus) ? .50 : .22));
      const sxArt = Math.round(sxBudget*Math.min(1,Math.max(0,camera.x/Math.max(1,battle.map.width-WIDTH))));
      context.imageSmoothingEnabled = true;
      const skyY=Math.floor(sky.height*Math.min(.16,Math.max(.02,.075+camera.y*.00027)));
      context.drawImage(sky,sxArt,skyY,sky.width-sxBudget,Math.floor(sky.height*.78),0,0,WIDTH,HEIGHT);
      context.fillStyle = panorama===town||panorama===teaGarden?'#24163412':panorama===env.bg?env.tint:'#160e233e';
      context.fillRect(0,0,WIDTH,HEIGHT);
      if (battle.map.variant!==0) {
        context.fillStyle = panorama===town?'#0000':['#0000','#334c5530','#461a3c32','#98541622'][battle.map.variant]!;
        context.fillRect(0,0,WIDTH,HEIGHT);
      }
      const altitude=battle.map.portal.y-sy-HEIGHT*.75;
      if(postSky&&altitude>100){
        context.save();
        context.globalAlpha=Math.min(1,(altitude-100)/100);
        const shift=Math.max(0,Math.min(1,camera.x/battle.map.width))*.10;
        context.drawImage(postSky,postSky.width*shift,0,postSky.width*.90,postSky.height,0,0,WIDTH,HEIGHT);
        context.restore();
      }
      context.fillStyle = shade;
      context.fillRect(0,0,WIDTH,HEIGHT);
      context.imageSmoothingEnabled = true;
      if (!paused && time >= nextAmbient && ambiance) {
        nextAmbient = time+3.8;
        const phase = Math.round(time/3.8) % env.ambient.length;
        const effect = env.ambient[phase]!;
        const fog = effect==='weather/fog';
        const position = {x:WIDTH*(.28 + .36*Math.abs(Math.sin(time*.37))),y:HEIGHT*(fog?.52:phase<2?.66:.46)};
        const hasFloor = effect==='weather/fireflies'||effect==='weather/falling-leaves';
        weatherBottom = hasFloor ? position.y-30 : HEIGHT;
        ambiance.play(effect,position,{seconds:phase<2?2.9:1.6,durationScale:phase<2?.84:.75,ambient:true,
          layer:fog?'back':'front', seed:(battle.map.seed+Math.floor(time))>>>0,flashReduction:true});
      }
      ambiance?.tick(dt);
      if (ambiance?.count) {
        context.globalAlpha = .32;
        ambiance.draw(context,'back');
        context.globalAlpha = 1;
      }
      if (battle.state.ready&&battle.state.end==='cleared'&&!portalCue) {
        portalCue=true;
        combat?.play('arcane/portal',()=>({x:battle.map.portal.x-sx,y:battle.map.portal.y-sy-26}),
          {seconds:30,durationScale:.65,ambient:true});
      }
      combat?.tick(dt);
      combat?.draw(context,'back');
      const tokens=signs(battle);
      for (const decoration of battle.map.decor) {
        if(battle.map.district==='town'||tokens.some(t=>Math.abs(t.x-decoration.x)<88)||
          battle.map.landmarks.some(n=>Math.abs(n.x-decoration.x)<69)||
          battle.map.hazards.some(n=>Math.abs(n.x-decoration.x)<48))continue;
        if (decoration.x<sx-100 || decoration.x>sx+WIDTH+100) continue;
        const biome=battle.map.biome;
        const choices=battle.map.detour==='lantern'?warmDecor:battle.map.detour==='moon'||['forest','garden','swamp'].includes(biome)?groveDecor
          : ['crystal','frost','astral'].includes(biome)?coldDecor
            : ['city','ruins','corruption'].includes(biome)?stoneDecor:warmDecor;
        const prop=choices[decoration.variant]!;
        if(prop==='guild'||prop==='kitchen'||prop==='ward'||prop==='herbs'||prop==='memory'||prop==='lamp')continue;
        const broad=prop==='tree';
        drawProp(prop,decoration.x-sx,decoration.y-sy,broad?51+decoration.variant*3:25+decoration.variant*2,.6);
      }
      for (const surface of battle.map.surfaces) {
        const join=battle.map.district==='town'&&surface!==battle.map.route.at(-1)?8:0;
        const left = Math.floor(surface.x-sx), right = Math.ceil(surface.x+surface.width+join-sx);
        if (left>=WIDTH || right<=0) continue;
        const top = Math.round(surface.y-sy);
        if(surface.id.startsWith('sky-')&&top>-40&&top<HEIGHT+63){
          if(surface.id==='sky-2')drawProp('tree',left+22,top,70,.83);
          if(surface.bridge)drawProp('lamp',left+12,top,28);
          if(surface.id==='sky-4')drawProp('stall',left+29,top,52,.95);
        }
        if (surface.bridge) {
          const art=images.get('bridge')!;
          context.drawImage(art,left,top,right-left,Math.max(18,Math.round((right-left)*art.height/art.width)));
          continue;
        }
        const tall = surface.ledge ? 17 : Math.min(128,Math.max(76,HEIGHT-top));
        const visibleX = Math.max(0,left);
        const drawn = Math.min(WIDTH,right)-visibleX;
        const h = surface.ledge ? 25 : 96;
        context.drawImage(tile,Math.round((visibleX-left)/(surface.width+join)*384),env.band*96,
          Math.max(1,Math.round(drawn/(surface.width+join)*384)),h,visibleX,top,drawn,tall);
      }
      for (const hazard of battle.map.hazards) {
        const x=hazard.x-sx,y=hazard.y-sy;
        if (x<-38 || x>WIDTH+38 || y<-38 || y>HEIGHT+25) continue;
        const phase=battle.state.end==='cleared'?'idle':hazardPhase(hazard,battle.tick);
        const art=hazard.kind==='embers'?'vent':phase==='active'?'spikesActive':'spikesIdle';
        drawProp(art,x,y+3,hazard.kind==='embers'?38:47,phase==='idle'?.83:1);
        if (phase!=='idle' && Math.abs(hazard.x-battle.hero.x)<118 && Math.abs(hazard.y-battle.hero.y)<64) {
          frameText(phase==='warn'?'Sắp kích hoạt':hazard.kind==='embers'?'Lửa':'Gai',x,y-32,8,'#ffd889');
        }
      }
      const nearby=battle.landmark();
      for(const token of tokens){
        const x=token.x-sx,y=token.y-sy;
        if(x<-96||x>WIDTH+96)continue;
        const npc=token.actor,near=battle.near(token);
        const art=token.art as keyof typeof landscapeProps;
        const building=Object.hasOwn(villageProps,art);
        if(building){
          // Let the flower show beside the character while the harvest action is available.
          drawProp(art,near&&art==='bloom'?x+(battle.hero.x<token.x?36:-36):x,y,112);
        }else if(npc){
          if(battle.map.district!=='town'&&battle.map.floor!==1)drawProp(art,x+32,y,112,.86);
          drawSprite(context,sprites.get(npc)!,'idle',time*30,x,y,battle.hero.x<token.x?-1:1,npc==='npc_lilia'?71:79);
        }else drawProp(art,x,y,art==='portal'?48:art==='lamp'?41:32);
        const smallPost=art==='wind'||art==='bloom';
        const textY=y-(near&&(smallPost||art==='portal'||token.key==='parcel')?88:building?(facades[art]![3]+8):npc?74:art==='portal'?58:44);
        if(x<0||x>WIDTH)continue;
        frameText(token.title,Math.max(33,Math.min(WIDTH-33,x)),textY,near?9:8,near?'#ffffb0':'#ffde89');
        const r=battle.roads;
        const quest=!!npc && (r?.here!=='town'||
          token.key==='lilia'&&(!r.step||r.step===8||r.step===9&&r.archive&&!r.hearth)||
          token.key==='scribe'&&!r.archive || token.key==='cook'&&r.jobs.length<2);
        if(quest||near)frameText(quest?'!':'◆',x,textY-11+(reduced?0:2*Math.sin(time*4)),12,'#ffce41');
      }
      for (const node of battle.map.district==='vault'?[]:[...battle.map.landmarks,battle.map.portal]) {
        const x=node.x-sx,y=node.y-sy;
        if (x<-60||x>WIDTH+60) continue;
        const opened = battle.state.opened.includes(node.id);
        if (opened && (['herbs','key','pouch','potion','echo'].includes(node.type))) continue;
        if (node.type==='merchant') {
          drawProp('market',x,y,115,.94);
          drawSprite(context,sprites.get('npc_lilia')!,'idle',time*30,x-14,y,1,59);
        } else {
          const art = node.type==='chest' ? opened?'chestOpen':node.chest ?? 'gear'
            : node.type==='key'?'seal':node.type==='rest'?'lamp':node.type==='shrine'?'memory':node.type;
          const width = { echo:24,portal:58,chest:36,key:26,shrine:43,rest:48,herbs:23,well:45,memory:34,pouch:24,ward:25,potion:19 }[node.type];
          drawProp(art,x,y-(node.type==='echo'?9+(reduced?0:Math.sin(time*3)*3):0),width,node.type==='portal'&&!battle.map.district&&!battle.state.ready?.54:opened?.67:1);
        }
        if (node===nearby || node.type==='portal' && battle.near(node)) {
          const name = node.type==='portal' ? battle.map.district&&battle.roads?districts[exitRoad(battle.roads)!].name:battle.state.ready?'Lên tầng':'Cổng đang khóa' : node.type==='echo'?
            battle.state.opened.some(id=>id==='echo0'||id==='echo1')?'Ghép ký ức':ECHO_GIFTS[echoGift(battle.map,node.id)].title
            : landmarkName(node);
          frameText(name,x,y-(node.type==='merchant'?104:node.type==='well'?47:42),9);
        }
      }
      strikes.ground(sx,sy);
      let danger = Boolean(battle.state.warnings?.length);
      const enemies=battle.activeEnemies;
      for (const enemy of enemies) {
        const x=enemy.x-sx,y=enemy.y-sy;
        if (x < -100 || x > WIDTH+100) continue;
        const age = enemy.dead===null?0:battle.tick-enemy.dead;
        if (enemy.dead!==null && age>=25) continue;
        const id = actorSprite(enemy,battle.map);
        const size = enemyHeight(enemy.type,enemy.affixes.length,id);
        const cast = enemy.cast;
        const guard = enemy.type==='boss' && enemy.hp ? guardFrame(enemy.phase,enemy.phaseGuard,battle.tick) : undefined;
        if (guard) {
          danger=true;
          if (enhanced) guardSeal(context,guard,ring[AUDIO_GROUP[enemy.element]],x,y);
        }
        const hit = enemy.hurt>0 && battle.tick-enemy.hurt<10;
        const clip = !enemy.hp?'defeat':cast?cast.skill==='ranged'?'skill_01':'attack_a':hit?'hit':
          enemy.vx && !battle.state.end?'walk':'idle';
        const drawAge = cast ? retimedAge(cast,battle.tick) : !enemy.hp?age : hit?battle.tick-enemy.hurt:time*49;
        context.globalAlpha = !enemy.hp?Math.min(1,(25-age)/12):1;
        const bob=!reduced&&enemy.hp&&!cast&&id.startsWith('road_')?(id==='road_tea'?3+Math.sin(time*4)*3:enemy.vx?Math.abs(Math.sin(time*11))*3:0):0;
        drawSprite(context,sprites.get(id)!,clip,reduced?0:drawAge,x,y-bob,enemy.face,size,
          cast?cast.end-cast.from:!enemy.hp?25:undefined);
        context.globalAlpha = 1;
        if (enemy.hp) {
          const warnY=y-size*.83;
          bar(x,warnY,enemy.hp/enemy.maxHp,enemy.type==='boss'?57:23,'#ef996c');
          if (enemy.sparks && battle.build.seal==='ember') frameText('Lửa ×'+enemy.sparks,x+28,warnY+10,8,'#ffb26b');
          if (cast && battle.tick<cast.hit) {
            // Charging sparks stay at the caster. The danger zone is painted last.
            const progress = (battle.tick-cast.from)/Math.max(1,cast.hit-cast.from);
            if (cast.skill==='ranged') strikes.charge(enemy.element,x+enemy.face*14,y-22,enemy.face,progress,enemy.type==='boss');
            danger = true;
          } else if (enemy.type==='boss' && !battle.state.end && !guard) frameText(`${bossName(battle.map)} · ${enemy.phase+1}`,x,warnY-6);
          else if(enemy.type==='healer') frameText('Hồi máu',x,warnY-6,8,'#a8ffb6');
          else if (enemy.affixes.length) frameText(enemy.affixes.map(affix=>AFFIX_LABELS[affix]).join(' · '),x,warnY-6,8,'#ffd477');
          if (enemy.shield||enemy.phaseGuard>battle.tick) context.drawImage(shield,x-24,y-49,48,48);
        }
      }
      const h = battle.hero, hx=h.x-sx, hy=h.y-sy;
      const cast = h.dashEnd<=battle.tick ? h.cast : null;
      const dead = h.dead!==null;
      const hurt = h.hurt>0 && battle.tick-h.hurt<9;
      const pose = dead?'defeat':cast?cast.skill==='basic'?strike(battle.build.gear.weapon,cast.chain).clip:SKILLS[cast.skill]?.ultimate?'ultimate_01':'skill_01'
        : h.dashEnd>battle.tick || !h.grounded?'run':hurt?'hit':Math.abs(h.vx)>.1?'run':'idle';
      const age = dead?battle.tick-h.dead!:cast?retimedAge(cast,battle.tick):hurt?battle.tick-h.hurt:time*47;
      if (cast && !dead && cast.skill !== 'basic') {
        const skill=SKILLS[cast.skill];
        if (skill) {
          const windup = (battle.tick-cast.from)/Math.max(1,cast.hit-cast.from);
          const amount = reduced ? 1 : Math.max(.1, Math.min(1,windup,(cast.end-battle.tick)/8));
          strikes.charge(skill.element,hx+cast.direction*16,hy-29,cast.direction,windup,skill.ultimate);
          const size = (skill.ultimate?110:68)*(.72+.28*amount);
          context.save();
          context.translate(hx,hy-2);
          context.scale(1,.35);
          context.rotate(reduced?0:windup*1.7);
          context.globalAlpha=amount;
          stamp(context,ring[AUDIO_GROUP[skill.element]],0,0,size);
          context.restore();
        }
      }
      const airborne=!h.grounded && !cast && !dead && !hurt;
      // Advance the pose towards contact and recover to the simulated root.
      const hitPose=cast?.skill==='basic'&&battle.build.gear.weapon&&!reduced?
        Math.max(0,1-Math.abs(battle.tick-cast.hit)/7):0;
      const profile=cast?strike(battle.build.gear.weapon,cast.chain):null;
      const lunge=hitPose*(profile?.reach??0)*.13*(cast?.direction??1);
      const lift=profile?.shape==='area'&&cast?.skill==='basic'&&!reduced&&battle.tick<cast.hit?Math.sin(Math.PI*(battle.tick-cast.from)/(cast.hit-cast.from))*9:0;
      if(page&&poses&&cast&&!dead&&(cast.skill===signature(heroId).skill||SKILLS[cast.skill]?.ultimate)){
        // Pose 3 makes contact on the simulation hit, independent of haste or render rate.
        const before=battle.tick<cast.hit;
        const span=before?cast.hit-cast.from:cast.end-cast.hit;
        const elapsed=battle.tick-(before?cast.from:cast.hit);
        const index=(before?0:3)+Math.min(2,Math.max(0,Math.floor(3*elapsed/Math.max(1,span))));
        const rect=poses.frames[index]!,size=94;
        context.save();
        context.translate(hx,hy);
        context.scale(cast.direction,1);
        context.drawImage(page,rect[0]!,rect[1]!,rect[2]!,rect[3]!,-size*poses.anchor[0]!,-size*poses.anchor[1]!,size,size);
        context.restore();
      }else drawSprite(context,sprites.get(heroId)!,airborne?h.vy<0?'jump':'fall':pose,reduced?0:age,hx+lunge,hy-lift,cast?.direction??h.facing,83,dead?25:cast?cast.end-cast.from:undefined);
      if(battle.roads?.flame && battle.roads.flame>battle.tick)drawProp('lamp',hx,hy-70,18);
      if (h.shield>0) context.drawImage(shield,hx-24,hy-55,48,48);
      if (h.combo>=3 && h.comboEnd>battle.tick) frameText(`${h.combo} liên kích`,hx,hy-62,9,'#ffd783');
      if((h.riposteUntil??0)>battle.tick && battle.build.seal==='riposte') frameText('Phản công ×2',hx,hy-64,9,'#ffdd85');
      if (ambiance?.count) {
        context.save();
        context.beginPath();
        context.rect(0,0,WIDTH,weatherBottom);
        context.clip();
        ambiance.draw(context,'front');
        context.restore();
      }
      combat?.draw(context,'front');
      strikes.burst(sx,sy);
      if (!danger && cut && cast && signatureTrail) {
        const pose=legendFrame(heroId,cast,battle.tick);
        const span=portraitWidth ? Math.min(WIDTH,WIDTH*window.innerWidth/portraitWidth) : WIDTH;
        const place=flank(hx,portraitWidth ? lastOffset*WIDTH/portraitWidth : 0,span);
        if (pose && place) {
          const skill=SKILLS[cast.skill]!;
          flourish(context,pose,place,cut,signatureTrail,burst);
          context.save();
          context.globalAlpha=pose.alpha;
          frameText(skill.name,place.x,111+68*place.scale,10,COLORS[skill.element]);
          context.restore();
        }
      }
      strikes.missiles(battle.state.shots,sx,sy,battle.tick);
      for (let i=floaters.length-1;i>=0;i--) {
        const f=floaters[i]!;
        f.remaining-=dt;
        if (f.remaining<=0) {floaters.splice(i,1);continue;}
        frameText(f.text,f.x-sx,f.y-sy-41-(reduced?0:15*(.55-f.remaining)),8,f.tone);
      }
      // These warnings must remain visible through weather, blasts and cut-ins.
      if (!danger) return;
      for(const w of battle.state.warnings??[]){
        const wait=w.hit-battle.tick;
        const x=w.x-sx,y=w.y-sy-(w.kind==='chime'?52:0);
        context.save();
        context.globalAlpha=wait<=0?.8:Math.max(.45,1-wait/90);
        stamp(context,wait>0?ring.danger:battle.map.district==='snow'?ring.water:ring.wood,x,y,2*w.radius,w.kind==='quake'?19:26);
        if(wait>0){
          stamp(context,8,x,y-17,13);
          if(!reduced)stamp(context,ring.danger,x,y,2*w.radius*Math.min(1,wait/47),15);
        }
        context.restore();
        if((w.kind==='bell'||w.kind==='chime')&&wait>0){
          const label=w.kind==='bell'?'Chuông trầm · Nhảy!':'Chuông cao · Đáp đất!';
          frameText(label,Math.min(WIDTH-77,Math.max(77,hx)),Math.max(14,hy-82),10,'#fff2a4');
        }
        if(w.kind==='quake' && wait>0)frameText('Nhảy · '+(wait/60).toFixed(1)+' s',x,y-29,9,'#ffdf89');
      }
      for (const enemy of enemies) {
        const cast=enemy.cast;
        if(enemy.hp && enemy.type==='boss') {
          const guard=guardFrame(enemy.phase,enemy.phaseGuard,battle.tick);
          if (guard) {
            const duration=guard.seconds.toFixed(1).replace('.',',');
            frameText('Pha '+guard.stage+' · Miễn sát thương '+duration+' s',enemy.x-sx,
              Math.max(14,enemy.y-sy-110),10,'#ffe8a3');
          }
        }
        if (!enemy.hp || !cast || battle.tick>=cast.hit) continue;
        const x=enemy.x-sx,y=enemy.y-sy;
        const warnY=y-enemyHeight(enemy.type,enemy.affixes.length,actorSprite(enemy,battle.map))*.83;
        if(cast.skill==='rush'||cast.skill==='salt'){
          const tx=cast.target-sx,rush=cast.skill==='rush';
          stamp(context,ring.danger,rush?(x+tx)/2:tx,y,rush?Math.abs(x-tx)+44:80,18);
          frameText(rush?'Nhảy!':'Rời vòng!',tx,y-60,10,'#ffdf89');
          continue;
        }
        const threat = cast.phase>0 && cast.skill==='melee' ? cast.target-sx : x;
        const charge = reduced ? 1 : Math.max(.25, 1-(cast.hit-battle.tick)/22);
        context.save();
        context.globalAlpha=.52+charge*.45;
        if(!battle.state.warnings?.length || enemy.type!=='boss' || cast.skill!=='ranged') stamp(context,ring.danger,threat,y,enemy.type==='boss'?(cast.phase===2?124:96):52,18);
        stamp(context,8,x,warnY-13,16+charge*6);
        context.restore();
        if(enemy.type==='boss') {
          const wave=battle.map.version>=4 && battle.map.floor===10 && cast.skill==='ranged';
          const pattern=cast.skill==='ranged' && battle.state.warnings?.[0]?.kind;
          const hint=pattern==='quake'?'Chày đá · Nhảy!':pattern==='bloom'?'Tránh đầm độc!':wave?(cast.phase===2?'Sóng kép · Nhảy!':'Sóng nấm · Nhảy!'):cast.skill==='ranged'?'Né đạn!':cast.phase?'Rời vòng sáng!':'Lùi lại!';
          frameText(hint,x,warnY-24,9,'#ffdf89');
        }

        if (cast.phase>0 && cast.skill==='melee') frameText('Né!',cast.target-sx,y-9,10,'#ffd583');
      }
    },
    get pending() { return Boolean(combat?.pending) || floaters.length>0; },
    dispose() {strikes.dispose();combat?.dispose();ambiance?.dispose();},
  };
}
function enemyHeight(type:string,affixes:number,id:string) {
  return type==='boss'?125:affixes?77:id==='mob_tower_bat'?70:66;
}
function retimedAge(action: {from:number;hit:number;end:number}, tick: number) {
  const duration=action.end-action.from;
  const contact=duration*.51;
  return tick<=action.hit ? Math.max(0,(tick-action.from)/(action.hit-action.from))*contact
    : contact+((tick-action.hit)/(action.end-action.hit))*(duration-contact);
}
const AFFIX_LABELS = {
  burning:'Cháy', frozen:'Giá lạnh', electrified:'Nhiễm điện', toxic:'Độc', vampiric:'Hút máu', shielded:'Khiên',
  berserker:'Cuồng nộ', teleporter:'Dịch chuyển', summoner:'Triệu hồi', explosive:'Phát nổ', regenerator:'Hồi phục', corrupted:'Biến dị',
};

export function landscape(map:Floor) {
  if(map.district==='vault')return map.biome==='city'||map.biome==='ruins'?vaultArt:ENVIRONMENTS[map.biome].bg;
  if(map.district==='town'||map.version===6 && map.floor===1)return town;
  if(map.gallery&&map.floor===1)return forest;
  if(map.district==='tea'||map.version>=6 && map.floor===3&&!map.detour&&!map.district)return teaGarden;
  if(map.district==='port')return lotus;
  if(map.district==='grove')return deepwood;
  if(map.floor===10 && map.version>=4) return palace;
  if(map.version>=5 && !map.detour && map.floor>=11 && map.floor<=30 && (map.floor%10===0 || ['steps','courts','lotus','levee'].includes(map.layout)))
    return map.floor<=20?mortar:lotus;
  if(map.detour==='lantern')return lanterns;
  if(map.detour==='moon')return moonfields;
  const {floor,layout,version}=map;
  const alternate=version>=3 && (floor<=10 || map.biome==='garden'||map.biome==='forest');
  return alternate && (floor===1 || floor===2 || layout==='terraces'||layout==='skyline')?terraces
    :alternate && (floor===5 || floor===8 || layout==='gorge'||layout==='cavern')?deepwood:ENVIRONMENTS[map.biome].bg;
}
