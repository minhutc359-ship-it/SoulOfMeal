// Run from client-v4 after npm run build:v421, or pass the path to the unpacked game.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {effects as catalog} from '../../Soul_of_Meal_COMPLETE_SPEC_v3/Soul_of_Meal_COMPLETE_SPEC_v3/client-v4/src/fx/catalog.generated.js';
const dir=resolve(process.argv[2]||'dist'),read=name=>readFileSync(resolve(dir,name));
const raw=read('offline-manifest.json').toString(),manifest=JSON.parse(raw);
assert(read('offline-worker.js').toString().includes('const OFFLINE_PACKAGE = '+raw.trim()+';'));
assert.equal(manifest.entries.reduce((sum,e)=>{
  const buf=read(e.url);
  assert.equal(buf.length,e.bytes,e.url);
  assert.equal(e.integrity,'sha256-'+createHash('sha256').update(buf).digest('base64'),e.url);
  return sum+buf.length;
},0),manifest.bytes);
const original=readFileSync(new URL('./field.mjs',import.meta.url),'utf8');
assert.equal(read('assets/field-v421.js').toString(),original);
assert(!read('assets/entry-40WRRFGc.js').toString().includes('A>=Q&&me'));
const byId=new Map(catalog.map(f=>[f.id,f]));
assert.equal(byId.size,244);
const drawn=[],errors=[];
class Bridge{
  spawn(_,mod,opts){this.mod=mod;this.origin=opts.anchor();return true;}
  dispose(){}
  update(){}
  draw(ctx,layer,cam,{drawX:x,drawY:y,scale}){
    if(layer==='back')drawn.push([this.mod.id,x+this.origin.x*scale,y+this.origin.y*scale]);
  }
}
const load=async ids=>new Map(ids.map(id=>{
  if(!byId.has(id))errors.push(id);
  return [id,byId.get(id)];
}));
const window=new EventTarget(),localStorage={getItem(){return null;}};
// Isolate the DOM and the vendor renderer. Exercise the release's own projection and event code.
const src=original.split('const groups=')[0].replace(/^import .*$/m,'').replaceAll('export ','');
const api=Function('Bridge','catalog','load','window','localStorage',src+
  '\nreturn {createField,landscape,habitats,bindEvent,battleIds,roleOf,glints,status,focus,buffs,loops,extras,responses};'
)(Bridge,catalog,load,window,localStorage);
const surface={id:'s',x:0,y:228,width:435},map={biome:'forest',seed:147,district:'grove',
  hazards:[],landmarks:[],route:[surface],surfaces:[surface],portal:{x:2000,y:228}};
const actor={id:'test',hp:20,x:252,y:228,statuses:{},cast:null};
const battle={hero:actor,map,activeEnemies:[],enemies:[],state:{opened:[]},tick:1};
const ctrl=new AbortController(),ctx={save(){},restore(){}},field=api.createField({
  ctx,battle,heroId:'hero',masks:new Map(),signal:ctrl.signal,skills:{shot:{shape:'bolt'}},signs:()=>[],zones:new Set()
});
await field.ready;
function frame(x,y){
  drawn.length=0;
  field.begin(.016,x,y,{});
  field.draw('ground');field.draw('body');field.draw('front');
  return drawn.find(row=>row[0]==='fire/campfire');
}
const base=frame(0,0),sky=drawn.find(row=>row[0]==='weather/fireflies');
assert(base&&sky);
actor.y=143;actor.statuses.burn=5;
const jump=frame(93,11);
assert.equal(jump[1]+93,base[1]);assert.equal(jump[2]+11,base[2]);
assert.deepEqual(sky,drawn.find(row=>row[0]==='weather/fireflies'));
assert.deepEqual(drawn.find(row=>row[0]==='status/burning'),['status/burning',159,132]);
battle.tick=6;frame(93,11);
assert(!drawn.some(row=>row[0]==='status/burning'));
assert.equal(frame(1000,0),undefined);
assert.deepEqual(frame(0,0),base);
const camera={x:0,y:0},cue={actorId:'@hero',x:20,y:30,type:'effect',fx:'holy/heal'};
const follow=api.bindEvent(battle,cue,()=>camera,new Set());
const fixed=api.bindEvent(battle,{...cue,type:'hit',contactX:27,fx:'impacts/hit-spark'},()=>camera,new Set());
actor.x=188;camera.x=13;camera.y=7;
assert.deepEqual(follow(),{x:175,y:136});
assert.deepEqual(fixed(),{x:14,y:2});
const plays=[],combat={play:(id)=>plays.push(id)};
field.event({...cue,skill:'shot'},combat,()=>camera);
field.event({...cue,projectile:true},combat,()=>camera);
assert.deepEqual(plays,[]);
field.event({...cue,type:'land'},combat,()=>camera);
assert.deepEqual(plays,['impacts/heavy-landing']);
ctrl.abort();assert.equal(frame(0,0),undefined);
assert.deepEqual(errors,[]);
const uses=new Map(catalog.map(f=>[f.id,new Set()]));
function mark(id,role){
  assert(byId.has(id),id);
  uses.get(id).add(role);
}
for(const [region,layout] of Object.entries(api.habitats)){
  const [sky,...items]=layout.split(' ');
  mark('weather/'+sky,region+' sky');
  for(const id of items){mark(id,region+' terrain');assert(byId.get(id).loop,id);}
}
for(const id of [...Object.values(api.glints).map(x=>'pickups/'+x),'water/drip'])mark(id,'landmark');
for(const id of [...Object.values(api.status),...Object.values(api.focus),...api.buffs,...api.loops])mark(id,'persistent cue');
for(const id of [...api.extras,...api.responses])mark(id,'combat or reward');
for(const id of api.battleIds([]))assert(byId.has(id),id);
for(const f of catalog)if(api.roleOf(f.id))mark(f.id,'equip '+api.roleOf(f.id));
if(process.argv.includes('--list'))for(const [id,roles] of uses)console.log(id,[...roles].join(', ')||'preview / pre-existing behavior');
const counts=[...uses.values()];
console.log('V4.21 OK',manifest.entries.length,'offline entries,',counts.filter(e=>e.size).length,
  'IDs mapped by this release,',catalog.filter(f=>api.roleOf(f.id)).length,'equippable,',catalog.length,'in viewer.');
