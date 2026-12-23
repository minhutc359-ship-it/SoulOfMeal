// PROPOSED. The active climb stays suspended while the party travels.
// Only the current excursion needs a full combat snapshot.
import {postSigns} from './post.ts';
import type {Mail} from './post.ts';
import {validCounts,validPatrol} from './orders.ts';
import type {Patrol,counts} from './orders.ts';
import { generateFloor, validateFloor, detourFor } from './world.ts';
import type { Floor, Surface, Encounter, Point, Biome } from './world.ts';
import type { TowerBattle, State } from './combat.ts';
import type { Run } from './save.ts';
import { isRecord, isCount } from '../core/contracts.ts';

export const places = ['town','grove','tea','port','forge','snow'] as const;
export type Place = typeof places[number];
import {vaultMap,vaultSigns,validVault,rememberGuards} from './vault.ts';
import type {Vault} from './vault.ts';
export type Stop = Place | number | 'vault';
type District = {name:string;level:number;biome:Biome;route:number[];links:Place[];hint:string};
export const districts:Record<Place,District>={
  town:{name:'Làng Ẩm Thực',level:1,biome:'city',route:[0,0,0,0,0,0,0],links:['grove','port'],hint:'Gặp Lilia, trồng cây, nấu ăn, câu cá hoặc qua cổng lên Tháp.'},
  grove:{name:'Rừng Hạt Dẻ',level:2,biome:'forest',route:[0,-28,-54,-12,-40,-83,-117,-72,-98,-69,-102,-66],links:['town','tea'],hint:'Sóc Hạt Dẻ • men theo tán cây tìm dấu chân'},
  tea:{name:'Trà Viện Vân Sơn',level:3,biome:'garden',route:[0,-35,-65,-105,-82,-122,-159,-128,-170,-207,-184],links:['grove','port','snow'],hint:'Ba chuông trà • nghe lời Diệp Nhi trước khi gõ'},
  port:{name:'Bến Đom Đóm',level:3,biome:'swamp',route:[0,-15,-38,-6,-32,-10,-40,-19,-4,-39,-13,0],links:['town','tea','forge'],hint:'Lam Vũ • giữ lửa qua cầu gió'},
  forge:{name:'Lò Than Đỏ',level:5,biome:'inferno',route:[0,-38,-8,-43,-10,-36,-16,-12],links:['port','snow'],hint:'Nanh Lửa • nhảy qua sóng chấn động'},
  snow:{name:'Đền Hồ Tuyết',level:9,biome:'frost',route:[0,-36,-64,-108,-74,-105,-141,-133],links:['tea','forge'],hint:'Tam Vĩ • tránh nơi băng sắp nở'},
};
export type Roads={
  vault?:Vault; here:Stop|null; scene:State|null; visited:Place[]; dead:string[]; paths:number[];
  mail?:Mail; work?:ReturnType<typeof counts>; patrol?:Patrol;
  townX?:number; hearth?:boolean; step:number; choice:''|'water'|'fire'; bells:number; flame:number; shop:number[];
  pages:number[]; archive:boolean; pearls:Place[]; freed:boolean; jobs:string[];
};
export function freshRoads():Roads{
  return {here:null,scene:null,visited:[],dead:[],paths:[],step:0,choice:'',bells:0,flame:0,shop:[],
    pages:[],archive:false,pearls:[],freed:false,jobs:[]};
}
export function place(k:unknown):k is Place{return typeof k==='string'&&Object.hasOwn(districts,k);}
export function validRoads(r:unknown,floor:number,state:(v:unknown)=>boolean){
  if(!isRecord(r))return false;
  const list=(v:unknown,n:number,check:(k:unknown)=>boolean)=>Array.isArray(v)&&v.length<=n&&v.every(check)&&new Set(v).size===v.length;
  return (r.vault===undefined?r.here!=='vault':validVault(r.vault)) && (r.here===null ? r.scene===null : (place(r.here)||r.here==='vault'||isCount(r.here)&&r.here>0&&r.here<floor)&&state(r.scene))
    && (r.mail===undefined || isRecord(r.mail)&&isCount(r.mail.floor)&&r.mail.floor>0&&isCount(r.mail.sent)&&r.mail.sent<=3&&
      typeof r.mail.carrying==='boolean'&&(!r.mail.carrying||r.mail.sent<3)&&isCount(r.mail.favor)&&r.mail.favor<=r.mail.sent)
    && (r.work===undefined||validCounts(r.work)) && (r.patrol===undefined||validPatrol(r.patrol))
    && (r.townX===undefined || typeof r.townX==='number' && Number.isFinite(r.townX) && r.townX>=0 && r.townX<=4096)
    && (r.hearth===undefined || typeof r.hearth==='boolean' && (!r.hearth||r.step===9&&r.archive===true))
    && list(r.visited,6,place)&&list(r.pearls,6,place)&&list(r.pages,3,k=>[2,4,7].includes(Number(k))&&isCount(k))
    && list(r.dead,64,k=>typeof k==='string'&&/^(grove|port|tea|snow|forge)-[0-9]+$/.test(k))
    && list(r.paths,100,k=>isCount(k)&&k>0&&k<=100&&!!detourFor(k))
    && list(r.jobs,4,k=>k==='tea'||k==='port')
    && isCount(r.step)&&r.step<=9&&isCount(r.bells)&&r.bells<=3&&isCount(r.flame)
    && ['','fire','water'].includes(String(r.choice))&&typeof r.choice==='string'
    && list(r.shop,3,i=>isCount(i)&&i<3)&&typeof r.freed==='boolean'&&typeof r.archive==='boolean';
}
export const region=(r:Roads)=>place(r.here)?r.here:null;
export function mapFor(run: Run){
  const r=run.roads,here=r?.here;
  if(here==='vault')return vaultMap(run.seed,r!.vault!);
  if(typeof here==='number')return generateFloor(run.seed,here,false,run.version>=7?7:6,r?.paths.includes(here)?detourFor(here)??undefined:undefined);
  if(!here)return generateFloor(run.seed,run.floor,run.mode==='hardcore',run.version,run.detour??undefined);
  const d=districts[here],boss=here==='forge'||here==='snow';
  const map=generateFloor(run.seed,d.level,false,6);
  const route:Surface[]=[],surfaces:Surface[]=[],encounters:Encounter[]=[];
  let x=0;
  const arena=d.route.length-2;
  for(const [i,rise] of d.route.entries()){
    const bridge=here==='port'&&i%2===1;
    const width=i===0?435:boss && i===arena?560:here==='town'?(i===6?355:310):bridge?185:245+((i*29)%71);
    const s={id:'road'+i,x,y:228+rise,width,ledge:false,bridge};
    route.push(s);surfaces.push(s);
    if(here!=='town' && i>0 && i<d.route.length-1 && !bridge && !(here==='port'&&i===10) && !(boss&&i===arena)){
      surfaces.push({...s,x:x+52,y:s.y-66,width:width-104,id:'high'+i,ledge:true,bridge:i%3===0});
    }
    x+=width+(i===d.route.length-1?0:here==='town'?8:22+i%3*10);
  }
  const last=route.at(-1)!;
  const roles={town:[],grove:['grunt','grunt','grunt','ranger','grunt'],tea:['ranger','grunt','mage'],
    port:['ranger','ranger','ranger','grunt'],forge:['tank','assassin','boss'],snow:['mage','healer','boss']} as const;
  roles[here].forEach((type,index)=>{
    const hunt=r?.patrol?.camp===here?r.patrol:undefined;
    const id=hunt?'hunt-'+index:here+'-'+index;
    if(hunt?hunt.kills.includes(id):r!.dead.includes(id))return;
    const lane=route[type==='boss'?arena:1+index*2]!;
    encounters.push({id,home:lane.id,type,x:lane.x+Math.round(lane.width*.64),y:lane.y,affixes:hunt&&index===0?['shielded']:[],wave:0,gate:false});
  });
  const result:Floor={...map,district:here,biome:d.biome,name:d.name,type:boss?'boss':here==='town'?'rest':'combat',
    spawn:{x:90,y:228},portal:{id:'portal',type:'portal',surface:last.id,x:last.x+last.width-80,y:last.y},
    surfaces,route,width:x,layout:here==='port'?'bridges':here==='tea'?'terraces':boss?'sanctum':'approach',
    encounters,landmarks:[],variant:0,decor:route.slice(1).map((s,i)=>({x:s.x+46,y:s.y,id:'tree'+i,surface:s.id,variant:(i*5)%6})),
    hazards:here==='forge'||here==='port'?route.slice(2,-2).flatMap((s,i)=>i%2?[]:[{id:'vent'+i,surface:s.id,x:s.x+80,y:s.y,kind:here==='forge'?'embers':'spikes',offset:40*i}]):[]};
  if(!validateFloor(result))throw Error('Invalid district geometry');
  return result;
}
export function lockReason(run:Run,to:Stop|null){
  const r=run.roads??freshRoads();
  if(to==='vault')return r.here==='town'?'':'Về làng để vào Bếp Ngầm.';
  if(to===null)return '';
  if(typeof to==='number')return Number.isSafeInteger(to)&&to>=1&&to<run.floor?'':'Chưa tới tầng này.';
  if(!place(to))return 'Điểm đến không tồn tại.';
  if(to==='forge'&&r.step<6)return 'Đưa lửa qua Bến Đom Đóm.';
  if(to==='snow'&&r.step<7)return 'Đánh bại Nanh Lửa ở Lò Than Đỏ.';
  if(to==='town'||r.visited.includes(to)||districts[to].links.some(id=>r.visited.includes(id)))return '';
  return 'Mở đường từ '+districts[to].links.map(id=>districts[id].name).join(' hoặc ')+'.';
}
export function travelIssue(b:TowerBattle){
  if(!b.roads)return 'Chỉ mở trong Hành trình.';
  if(b.state.end==='lost')return 'Cần hồi sinh.';
  if(b.roads.flame>b.tick)return 'Đang mang lửa. Hãy giao lửa hoặc chờ tắt.';
  if(b.state.end==='cleared'&&b.state.ready)return '';
  if(!b.safeArea()||b.state.end||b.hero.cast||b.state.shots.some(s=>s.hostile&&Math.abs(s.x-b.hero.x)<170))return 'Rời vùng giao tranh trước khi chuyển bản đồ.';
  if(!b.hero.grounded)return 'Hãy đáp xuống mặt đất.';
  return '';
}
export function remember(r:Roads,b:TowerBattle){
  if(r.here==='vault')return rememberGuards(r.vault!,b);
  if(!place(r.here))return;
  if(r.patrol?.camp===r.here){
    const p=r.patrol;
    for(const e of b.enemies)if(e.hp<=0&&e.id.startsWith('hunt-')&&!p.kills.includes(e.id))p.kills.push(e.id);
  }
  for(const e of b.enemies)if(e.hp<=0&&e.id.startsWith(r.here+'-')&&!r.dead.includes(e.id))r.dead.push(e.id);
  if(r.step===1 && count(r,'grove')>=3)r.step=2;
  if(r.step===6 && r.dead.includes('forge-2'))r.step=7;
  if(r.step===7 && r.dead.includes('snow-2'))r.step=8;
  if(r.flame && (r.flame<=b.tick||b.state.end==='lost'))r.flame=0;
}
export const count=(r:Roads,where:Place)=>r.dead.filter(id=>id.startsWith(where+'-')).length;
export type Token=Point&{key:string;title:string;art:string;actor?:string;to?:Stop|null};
// Walking follows the six-stop circuit. Open the atlas for shortcuts.
export function exitRoad(r:Roads){
  if(r.here==='vault')return 'town';
  const z=region(r);
  if(!z)return null;
  if(z==='snow')return 'town';
  return places[places.indexOf(z)+1]!;
}
export function signs(b:TowerBattle):Token[]{
  const r=b.roads;
  if(!r)return [];
  if(r.here==='vault')return vaultSigns(b);
  const map=b.map,nodes:Token[]=[];
  function add(key:string,title:string,art:string,i:number,offset:number,actor?:string,high=false,to?:Stop|null){
    const s=high?map.surfaces.find(s=>s.id==='high'+i)!:map.route[i]!;
    nodes.push({key,title,art,x:s.x+offset,y:s.y,actor,to});
  }
  const z=region(r);
  if(!z){
    const g=map.gallery;
    if(g){
      postSigns(b,nodes);
      for(const path of [g.left,g.right]){
        const s=map.surfaces.find(n=>n.id===path[1])!;
        nodes.push({key:'wind'+(path===g.left?'W':'E'),title:path===g.left?'Gác tây':'Gác đông',art:'wind',x:s.x+s.width*.5,y:s.y});
      }
      if(r.here===null&&!b.state.opened.includes('bloom')){
        const s=map.surfaces.find(n=>n.id===g.flower)!;
        nodes.push({key:'bloom',title:'Sen Huyết',art:'bloom',x:s.x+s.width*.5,y:s.y});
      }
    }
    if(map.floor===1 && r.here===null)add('village','Về làng','portal',0,18,undefined,false,'town');
    if(map.floor>1)add('back','Tầng '+(map.floor-1),'portal',0,21,undefined,false,map.floor-1);
    if(map.floor===1||map.floor%10===1)add('lilia','Lilia','kitchen',0,map.floor===1?101:178,'npc_lilia');
    if([2,4,7].includes(map.floor)&&!r.pages.includes(map.floor)){
      const ledge=map.surfaces.find(s=>s.ledge)??map.route[1]!;
      nodes.push({key:'page',title:'Trang rách',art:'memory',x:ledge.x+ledge.width*.78,y:ledge.y});
    }
    return nodes;
  }
  const left=z==='town'?null:places[places.indexOf(z)-1]!;
  add('road',left?districts[left].name:'Lên Tháp','shrine',0,32,undefined,false,left);
  if(z==='town'){
    add('lilia','Lilia','kitchen',0,143,'npc_lilia');
    add('kitchen','Bếp làng','stove',0,402);
    add('garden','Vườn làng','garden',1,92);
    add('bag','Túi đồ · Rèn','armory',2,238);
    add('restaurant','Quán Vạn Vị','restaurant',3,227);
    add('fishing','Bến cá','fishing',4,224);
    add('spirits','Nhà Vị Linh','hall',5,210);
    add('board','Bảng việc','board',0,268);
    add('cellar','Bếp Ngầm','hollowPot',6,183,undefined,false,'vault');
    add('bed','Nghỉ chân','inn',6,68);
    add('scribe','Dạ Vũ','guild',1,239,'chr_caphe_davu');
    add('shop','Tiệm đồ','market',5,53);
    add('cook','Bạch Ngọc','stall',3,65,'chr_banhbao_bachngoc');
    add('grove','Rừng Hạt Dẻ','tree',2,77,undefined,false,'grove');
    add('port','Bến Đom Đóm','conch',4,68,undefined,false,'port');
  }
  if(z==='grove')add('leaf','Diệp Nhi','tree',0,164,'chr_goicuon_diepnhi');
  if(z==='tea')for(const [i,key] of ['Mây','Gió','Trăng'].entries())add('bell'+i,key,'ward',2+i*3,75,undefined,true);
  if(z==='port'){
    add('boat','Lam Vũ','stall',0,151,'chr_pho_lamvu');
    add('flame','Bếp đò','lamp',10,145);
  }
  if(z==='snow'&&r.step===7)add('peace','Bàn tế','memory',0,165);
  if(z==='forge'||z==='snow')add('guide',z==='forge'?'Bia lò rèn':'Bia tuyết','seal',2,117);
  if(['grove','tea','port'].includes(z)&&!r.pearls.includes(z))add('pearl','Ngọc sương','echo',z==='tea'?4:6,55,undefined,true);
  return nodes;
}
export function nearest(b:TowerBattle){
  const h=b.hero;
  const tokens=signs(b).filter(t=>Math.abs(t.y-h.y)<39&&Math.abs(t.x-h.x)<=55).sort((a,c)=>Math.abs(a.x-h.x)-Math.abs(c.x-h.x));
  // The stairway back to the village yields to Lilia at the first spawn.
  return tokens.find(t=>t.key==='lilia')??tokens[0];
}
