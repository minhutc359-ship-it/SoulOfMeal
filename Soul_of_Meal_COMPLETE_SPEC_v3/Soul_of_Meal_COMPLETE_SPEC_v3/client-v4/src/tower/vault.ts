import {isRecord} from '../core/contracts.ts';
import {generateFloor,validateFloor} from './world.ts';
import type {Biome,Encounter,Floor,Surface} from './world.ts';
import type {Token} from './roads.ts';
import type {TowerBattle} from './combat.ts';
import {ITEMS} from './progression.ts';

export const rooms=['hall','kiln','tide','heart'] as const;
export type Room=typeof rooms[number];
export type Gem=Exclude<Room,'hall'>;
export type Vault={room:Room;dead:string[];seals:Gem[];inlaid:Gem[]};
export const freshVault=():Vault=>({room:'hall',dead:[],seals:[],inlaid:[]});
export const isRoom=(k:unknown):k is Room=>rooms.some(id=>id===k);
export const jewels={
  kiln:{name:'Hồng ngọc',slot:'weapon',label:'Vũ khí',effect:'Đòn thứ ba của liên kích gây thêm 25% sát thương.',item:'weapon.4'},
  tide:{name:'Ngọc triều',slot:'armor',label:'Giáp',effect:'Né đúng lúc trúng đòn trực tiếp hồi 6 Mana.',item:'armor.4'},
  heart:{name:'Hồn hỏa',slot:'relic',label:'Linh vật',effect:'Hạ một địch bản địa nhận khiên 12% HP trong 3 giây.',item:'relic.special.1.1'}
} as const;
export const roomName={hall:'Sảnh Đèn Đồng',kiln:'Lò Ớt Đỏ',tide:'Hầm Muối',heart:'Đỉnh Vạn Vị'};
export const roomLine={
  hall:'Lilia nghe tiếng muôi gõ dưới sàn bếp. Hãy lấy hai viên ngọc ở Lò Ớt và Hầm Muối để mở Đỉnh Vạn Vị.',
  kiln:'Giữ khoảng cách với Ớt Xung Kích. Nhảy qua đường lao rồi quay lại phản công. Lấy Hồng ngọc trên gác.',
  tide:'Pháp Sư Muối đánh dấu chỗ bạn đứng. Rời vòng sáng trước khi băng mọc. Tìm Ngọc triều trên gác.',
  heart:'Nồi đồng đã giữ lửa cho làng suốt mùa lũ. Nghe chuông để phá khiên, né hai đợt địa chấn rồi chạm vào ruột đỉnh.'
};
export const isGem=(k:unknown):k is Gem=>isRoom(k)&&k!=='hall';
export const unlocked=(v:Vault)=>v.seals.includes('kiln')&&v.seals.includes('tide');
export function rememberGuards(v:Vault,b:TowerBattle){
  for(const e of b.enemies)if(e.hp<=0&&ids.includes(e.id)&&!v.dead.includes(e.id))v.dead.push(e.id);
}
const ids=['kiln-pepper','kiln-guard','tide-mage','tide-guard','heart-keeper'];
export function validVault(v:unknown){
  if(!isRecord(v)||!isRoom(v.room))return false;
  const {dead,seals,inlaid}=v;
  if(!Array.isArray(dead)||!Array.isArray(seals)||!Array.isArray(inlaid))return false;
  if([dead,seals,inlaid].some(a=>new Set(a).size!==a.length))return false;
  return dead.every(id=>ids.includes(id))&&seals.every(id=>isGem(id)&&ids.filter(k=>k.startsWith(id+'-')).every(k=>dead.includes(k)))&&
    inlaid.length<=2&&inlaid.every(id=>seals.includes(id))&&
    (v.room!=='heart'&&!seals.includes('heart')&&!dead.includes('heart-keeper')||seals.includes('kiln')&&seals.includes('tide'));
}
export function equipped(b:TowerBattle,id:Gem){
  return !!b.roads?.vault?.inlaid.includes(id)&&!!b.build.gear[jewels[id].slot];
}
export function inlay(b:TowerBattle,id:Gem){
  const v=b.roads?.vault;
  if(!v?.seals.includes(id)||!b.safeArea()||b.hero.cast||b.hero.hp<=0)return false;
  if(v.inlaid.includes(id))v.inlaid=v.inlaid.filter(k=>k!==id);
  else if(v.inlaid.length===2||!b.build.gear[jewels[id].slot])return false;
  else v.inlaid.push(id);
  return true;
}

const layouts:Record<Room,{heights:number[];biome:Biome;level:number}>={
  hall:{heights:[0,-32,0,-32,0],biome:'city',level:2},
  kiln:{heights:[0,-32,-70,-109,-66,-30],biome:'inferno',level:3},
  tide:{heights:[0,24,-8,29,-9,-52,-95],biome:'crystal',level:3},
  heart:{heights:[0,-35,-35,-15],biome:'ruins',level:5}
};
export function vaultMap(seed:number,v:Vault):Floor{
  const room=v.room,{heights,biome,level}=layouts[room];
  const route:Surface[]=[],surfaces:Surface[]=[],encounters:Encounter[]=[];
  let x=0;
  for(const [i,y] of heights.entries()){
    const width=room==='heart'&&i===2?650:room==='hall'?206:i===0?278:room==='tide'&&i%2?174:288;
    const base={id:'stone'+i,x,y:208+y,width,ledge:false,bridge:room==='tide'&&i%2===1};
    route.push(base);surfaces.push(base);
    if((room==='kiln'||room==='tide')&&i>0&&i<heights.length-1&&!base.bridge){
      surfaces.push({id:'shelf'+i,x:x+46,y:base.y-66,width:width-92,ledge:true});
    }
    x+=width+(i===heights.length-1?0:room==='hall'?12:30);
  }
  const add=(i:number,id:string,type:Encounter['type'],affixes:Encounter['affixes'])=>{
    if(v.dead.includes(id))return;
    const s=route[i]!;
    encounters.push({id,type,home:s.id,x:s.x+Math.floor(s.width*.62),y:s.y,affixes,gate:false,wave:0});
  };
  if(room==='kiln'){add(1,'kiln-guard','grunt',[]);add(3,'kiln-pepper','assassin',['burning']);}
  if(room==='tide'){add(2,'tide-guard','ranger',[]);add(4,'tide-mage','mage',['frozen']);}
  if(room==='heart')add(2,'heart-keeper','boss',[]);
  const last=route.at(-1)!;
  const map:Floor={...generateFloor(seed,level,false,6),district:'vault',name:roomName[room],biome,
    type:room==='heart'?'boss':room==='hall'?'rest':'combat',layout:room==='heart'?'sanctum':'terraces',
    spawn:{x:134,y:208},portal:{id:'portal',type:'portal',surface:last.id,x:last.x+last.width-55,y:last.y},
    route,surfaces,encounters,width:x,landmarks:[],variant:0,
    decor:route.slice(1,-1).map((s,i)=>({id:'pot'+i,x:s.x+48,y:s.y,surface:s.id,variant:room==='tide'?4:0})),
    hazards:room==='kiln'?[{id:'kiln-flame',surface:'stone2',x:route[2]!.x+103,y:route[2]!.y,offset:30,kind:'embers'}]:[]};
  if(!validateFloor(map))throw Error('Vault path broken');
  return map;
}
export function vaultSigns(b:TowerBattle){
  const v=b.roads!.vault!,room=v.room;
  const nodes:Token[]=[];
  const put=(id:string,key:string,title:string,art:string,dx=0)=>{
    const s=b.map.surfaces.find(a=>a.id===id)!;
    nodes.push({key,title,art,x:s.x+s.width/2+dx,y:s.y});
  };
  if(room==='hall'){
    put('stone0','leave','Về làng','portal',-62);
    put('stone1','kiln',v.seals.includes('kiln')?'Lò Ớt ✓':'Lò Ớt Đỏ','kitchen');
    put('stone2','story','Lời nhắn','memory');
    put('stone3','tide',v.seals.includes('tide')?'Hầm Muối ✓':'Hầm Muối','conch');
    put('stone4','heart',unlocked(v)?roomName.heart:'Thiếu ấn','shrine',-30);
  }else{
    put('stone0','hall','Về sảnh','portal',-88);
    if(!v.seals.includes(room)){
      put(room==='heart'?'stone2':'shelf4','claim',b.enemies.some(e=>e.hp>0)?'Đang khóa':jewels[room].name,'relic',room==='heart'?245:0);
    }
    put(b.map.route.at(-1)!.id,'returnHall','Về sảnh','portal',10);
  }
  return nodes;
}
export function claimStone(b:TowerBattle,token:Token){
  const v=b.roads?.vault;
  if(!v||b.roads?.here!=='vault'||v.room==='hall'||token.key!=='claim'||b.hero.hp<=0)return '';
  const id=v.room;
  if(v.seals.includes(id)||!vaultSigns(b).some(t=>t.key==='claim'&&Math.abs(t.y-b.hero.y)<39&&Math.abs(t.x-b.hero.x)<=55))return '';
  if(b.enemies.some(e=>e.hp>0))return 'Hãy hạ hết lính canh trong phòng trước.';
  rememberGuards(v,b);
  if(ids.some(k=>k.startsWith(id+'-')&&!v.dead.includes(k)))return '';
  v.seals.push(id);
  const gem=jewels[id],kept=b.give(gem.item);
  return gem.name+' · '+(kept?ITEMS[gem.item]!.name:'Đồ đổi thành vàng')+' · Mở Trang bị để khảm.';
}
