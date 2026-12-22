import type {Floor,Surface} from './world.ts';
export type Gallery={sky?:{lift:string;path:string[];title:string};title:string;left:string[];right:string[];walk:string[];crown:string[];flower:string};
const center=(s:Surface)=>s.x+s.width/2;

// Keep the seed's road, then connect two different points to an upper return route.
// The last two ledges allow the portal to face either way, or sit above the middle.
export function raiseGallery(map:Floor){
  if(map.version<7||['rest','merchant','shrine','boss'].includes(map.type))return;
  const {route,surfaces,seed}=map;
  const variant=(map.floor-1+(seed>>>15)%3)%3;
  let start=Math.max(1,route.length-3-((seed>>>10)%3));
  while(start>0&&surfaces.some(s=>s.id==='loft'+start))start--;
  const a=route[start]!,last=route.at(-1)!;
  const first=surfaces.find(s=>s.ledge&&s.x>=a.x&&s.x+s.width<=a.x+a.width)??a;
  const lo=Math.round(center(first)),hi=Math.round(center(last));
  const y=Math.min(...surfaces.filter(s=>s.x>=a.x).map(s=>s.y))-136;
  const put=(id:string,cx:number,sy:number,width:number,bridge=false)=>{
    const s={id,x:Math.round(cx-width/2),y:sy,width,ledge:true,bridge};
    surfaces.push(s);return s;
  };
  const stair=(base:Surface,tag:string,cx:number,sign:number)=>{
    const line=[base.id],steps=Math.ceil((base.y-y)/70);
    for(let i=1;i<steps;i++){
      const s=put(tag+i,cx+sign*(i%2?24:-20),Math.round(base.y+(y-base.y)*i/steps),116);
      line.push(s.id);
    }
    return line;
  };
  const left=stair(first,'west-',lo,1),right=stair(last,'east-',hi,-1);
  const count=Math.max(3,Math.round((hi-lo)/183)+1);
  const pitch=(hi-lo)/(count-1),walk:string[]=[],crown:string[]=[];
  const deck:Surface[]=[];
  for(let i=0;i<count;i++){
    const bias=i>0&&i<count-1&&variant===1?(i%2?19:-10):0;
    const s=put('gallery-'+i,lo+i*pitch,y+bias,Math.round(pitch-30),i%2===1);
    deck.push(s);walk.push(s.id);
  }
  left.push(walk[0]!);right.push(walk.at(-1)!);
  const mid=Math.floor(count/2);
  const ranks=variant===0?[0,1]:variant===1?[mid,mid+1]:[count-2,count-1];
  for(const index of ranks){
    const base=deck[index]!;
    crown.push(put('crown-'+index,center(base),y-65,base.width-12).id);
  }
  const gate=surfaces.find(s=>s.id===crown[variant===2?1:0])!;
  Object.assign(map.portal,{surface:gate.id,x:Math.round(center(gate)),y:gate.y});
  map.gallery={left,right,walk,crown,flower:variant===0?walk.at(-1)!:walk[0]!,
    title:['Cầu Nguyệt Khuyết','Gác Chuông Đôi','Đường Mây Ngược'][variant]!};
  if(map.version>=8){
    // A separate, optional skyline. Falling through a gap returns to the old road.
    const lift=surfaces.find(s=>s.id===crown[variant===2?0:1])!;
    const x=center(lift),dir=x>map.width/2?-1:1;
    const index=(seed>>>8)%3;
    const profile=[[0,-42,-76,-42,-88],[0,26,-22,14,-32],[0,-46,-6,-46,-6]][index]!;
    const path=profile.map((dy,i)=>put('sky-'+i,x+dir*i*161,y-320+dy,i%2?106:142,i%2===1).id);
    map.gallery.sky={lift:lift.id,path,title:['Bậc gió','Đò mây','Mái chợ'][index]!};
  }
  if(map.type==='combat'&&map.floor>1&&map.encounters.length>=3){
    const s=deck[mid]!;
    Object.assign(map.encounters.at(-1)!,{home:s.id,x:Math.round(center(s)),y:s.y});
  }
}
export function galleryHint(map:Floor,hero:{x:number;y:number}){
  const g=map.gallery;
  if(!g)return '';
  const dx=map.portal.x-hero.x;
  if(hero.y<=map.portal.y+90)return Math.abs(dx)<50?'↑ Nhảy lên cổng':dx<0?'← Men theo gác':'Men theo gác →';
  const a=center(map.surfaces.find(s=>s.id===g.left[0])!),b=center(map.route.at(-1)!);
  const d=Math.abs(hero.x-a)<Math.abs(hero.x-b)?a-hero.x:b-hero.x;
  return Math.abs(d)<59?'↑ Nhảy theo bậc đá':(d<0?'← ':'→ ')+'Lối lên gác · '+Math.ceil(Math.abs(d)/10)+' m';
}
