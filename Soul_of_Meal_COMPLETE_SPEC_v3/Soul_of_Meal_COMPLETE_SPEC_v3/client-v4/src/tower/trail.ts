import {icon} from '../village/art.ts';
import {ECHO_GIFTS,echoGift,TYPES,layoutNames,landmarkName,landmarkAction} from './world.ts';
import type { Landmark,Floor } from './world.ts';
import type { TowerBattle } from './combat.ts';
import { portraits } from '../adventure/art.ts';
import type { SpiritId } from '../adventure/content.ts';
import spikes from './art/traversal/spikes_active.webp';
import vent from './art/traversal/vent.webp';
import echo from './art/echo.webp';

const verses=[
  'Lilia nhận ra vết sứt bên vành bát. Hồi nhỏ cô từng nhường bát lành cho một cậu bé đội mũ nấm.',
  'Dưới đáy bát có hai dấu tay bằng bột. Một của Lilia, một của vị khách bé xíu chưa biết cầm thìa.',
  'Cậu bé để lại một tai nấm trên bậu cửa. Lilia gieo nó ở luống đầu tiên. Từ đó, vườn làng có nấm hương.',
  'Bát canh ngày ấy chỉ có hành và nấm. Lilia nhớ ra mình đã nấu hai phần. Phần thứ hai vẫn chờ người về.',
  '“Đi theo mùi hành nhé.” Câu dặn của Lilia hiện lên trên cổng. Phía bên kia, Nấm Vương khẽ quay đầu.',
];
export const echoCount=(b:TowerBattle)=>b.state.opened.filter(id=>id==='echo0'||id==='echo1').length;
const memories:Record<Floor['biome'],string> = {
  forest:'Bên gốc đa, Nấm Vương tìm lại chiếc thìa Lilia đã khắc tên mình.',
  ruins:'Dưới nền quán cũ có một trang sổ. Dòng cuối viết “Bát thứ hai, đã trả bằng một tai nấm”.',
  swamp:'Lilia thả một lá sen đựng cơm xuống đầm. Sáng ra, chiếc lá trôi về với một lời cảm ơn.',
  frost:'Lúc băng tan, từ chiếc bát vọng ra tiếng hai đứa trẻ thổi phù phù cho canh nguội.',
  inferno:'Mẻ cơm đầu tiên bén lửa. Cậu bé xin phần cháy giòn nhất, còn Lilia bật cười.',
  storm:'Giữa tiếng sấm, cậu nhận ra nhịp gõ ba tiếng của chiếc muôi gọi cả nhà về ăn.',
  crystal:'Mỗi mặt đá hiện một người từng dùng chiếc bát. Mặt nhỏ nhất là gương mặt của cậu.',
  garden:'Gói hạt giống khâu trong tạp dề vẫn còn nguyên. Lilia dành riêng một luống bên cửa bếp.',
  shadow:'Cậu bé thú nhận đã giấu chiếc bát sứt vì sợ bị mắng. Lilia chỉ hỏi “Cậu còn đói không?”',
  astral:'Qua làn hơi, từng ngọn đèn bên đường hiện thành một chấm sáng trên tấm bản đồ về nhà.',
  city:'Tất cả hàng quán đều đã đóng cửa. Riêng quán của Lilia vẫn để sáng đèn ở bàn số hai.',
  corruption:'Hội Vô Vị xóa sạch chữ trên thực đơn. Cậu tự tay viết lại món đầu tiên, Canh nấm hành.',
};
export function recoveredLine(map:Floor) {
  return map.floor<=10?verses[Math.min(4,Math.floor((map.floor-1)/2))]!:memories[map.biome];
}
export function echoHint(b:TowerBattle,mark:Landmark) {
  if(echoCount(b)===2)return recoveredLine(b.map);
  if(echoCount(b)===1)return 'Lấy mảnh còn lại để nhận '+(b.map.floor%7===0?'linh vật':'trang bị')+' và đọc ký ức.';
  const gift=(id:string)=>ECHO_GIFTS[echoGift(b.map,id)].title;
  return 'Chạm trước để chọn một phúc lành. '+gift(mark.id)+' tại đây. Cầu kia · '+gift(mark.id==='echo0'?'echo1':'echo0')+'. Gom cả hai để nhận đồ.';
}

const marks={portal:'lotus_charm',chest:'box',key:'amulet',merchant:'gold',shrine:'essence',rest:'herb_broth',
  herbs:'forest_herb',well:'water',memory:'amulet',pouch:'bag',ward:'armor',potion:'lotus_porridge',echo:'lotus_charm'};
const notes:Record<Landmark['type'],string>={
  portal:'Hoàn thành mục tiêu và chạm cổng để lên tầng.',
  chest:'Mở một lần. Nếu trùng hoặc đầy kho, đồ tự đổi thành vàng.',
  key:'Cần lấy ấn này để mở cổng trên tầng khám phá.',
  merchant:'Dùng vàng trong Tháp đổi trang bị tại quầy của Lilia.',
  shrine:'Thêm 1 điểm Linh Ấn và hồi tối đa 20 HP.',
  rest:'Hồi đầy HP, Mana và có thể nấu món bằng nguyên liệu trong Tháp.',
  herbs:'Thu 3 nguyên liệu để nấu ở lửa trại.',
  well:'Hồi 35% HP và 60% Mana tối đa.',
  memory:'Thêm 1 điểm để học trên bảng Linh Ấn.',
  pouch:'Nhận vàng dùng trong lượt leo này.',
  ward:'Tạo khiên bằng 26% HP tối đa trong 8 giây.',
  potion:'Hồi 24% HP tối đa.',
  echo:'Mỗi mảnh cho 1 nguyên liệu.',
};
export function directions(b:TowerBattle,mark:Landmark) {
  const delta=mark.x-b.hero.x;
  return b.near(mark)?'Trong tầm':(Math.abs(delta)<32?'Cùng vị trí':(delta>0?'Phải ':'Trái ')+Math.ceil(Math.abs(delta)/8)+' m')
    +(mark.y<b.hero.y-18?' · trên cao':mark.y>b.hero.y+18?' · bên dưới':'');
}
export function trail(b:TowerBattle,choice:string,scene:string,pinned:string){
  const map=b.map;
  const points=[...map.landmarks,map.portal].sort((a,b)=>a.x-b.x);
  const mark=points.find(n=>n.id===choice)??points.find(n=>!b.state.opened.includes(n.id))??map.portal;
  const minY=Math.min(...map.surfaces.map(s=>s.y));
  const depth=Math.max(100,...map.surfaces.map(s=>s.y-minY));
  const x=(n:number)=>4+92*n/map.width;
  const y=(n:number)=>24+64*(n-minY)/depth;
  const progress=b.state.opened.includes(mark.id);
  const distance=directions(b,mark);
  const echoes=map.landmarks.some(n=>n.type==='echo');
  return `<div class="trail" data-region="${map.biome}"><div class="trail-title"><b>Tầng ${map.floor} · ${map.name} · ${layoutNames[map.layout]}</b>
      <span>${b.objective.complete?'Đã hoàn thành':TYPES[map.type]}${echoes?' · Ký ức '+echoCount(b)+'/2':''}</span></div>
    <div class="trail-scroll" style="--scene:url('${scene}')"><div class="trail-pan" style="min-width:${Math.ceil(map.width*.45)}px">
      ${map.surfaces.map(s=>`<div class="trail-tile" data-platform="${s.ledge?'high':'low'}" data-seen="${b.state.visited.includes(s.id)}" style="left:${x(s.x)}%;top:${y(s.y)}%;width:${92*s.width/map.width}%"></div>`).join('')}
      ${map.hazards.map(h=>`<img class="trail-hazard" alt="${h.kind==='spikes'?'Gai bật':'Khe lửa'}" src="${h.kind==='spikes'?spikes:vent}" style="left:${x(h.x)}%;top:${y(h.y)}%">`).join('')}
      ${points.map(point=>`<button type="button" data-point="${point.id}" data-done="${b.state.opened.includes(point.id)}" aria-pressed="${point===mark}" aria-label="${landmarkName(point)}" style="left:${x(point.x)}%;top:${y(point.y)}%">${point.type==='echo'?'<img alt="" src="'+echo+'">':icon(marks[point.type])}</button>`).join('')}
      <img class="trail-you" src="${portraits[b.heroSprite as SpiritId]}" alt="Vị trí của bạn" style="left:${x(b.hero.x)}%;top:${Math.min(89,Math.max(15,y(b.hero.y)))}%">
    </div></div>
    <div class="trail-read"><div><strong>${landmarkName(mark)} · ${progress?'Đã ghé':distance}</strong>
    <p>${mark.type==='echo'?echoHint(b,mark)+(echoCount(b)===0?' '+notes.echo:''):notes[mark.type]}</p></div>
    ${progress?'':`<button type="button" data-pin="${mark.id}">${pinned===mark.id?'Bỏ ghim':'Ghim đường'}</button>`}
    <button type="button" class="secondary" data-tower="continue">${b.near(mark)&&!progress?'Trở lại · '+landmarkAction(mark):'Tiếp tục leo'}</button></div>
    </div>`;
}
