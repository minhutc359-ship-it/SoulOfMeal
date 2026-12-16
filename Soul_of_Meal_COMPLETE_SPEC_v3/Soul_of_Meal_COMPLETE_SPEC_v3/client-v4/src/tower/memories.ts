import { CYCLE } from './world.ts';
import type { Floor } from './world.ts';

const verses=[
  'Lilia nhận ra vết sứt bên vành bát. Hồi nhỏ cô từng nhường bát lành cho một cậu bé đội mũ nấm.',
  'Dưới đáy bát có hai dấu tay bằng bột. Một của Lilia, một của vị khách bé xíu chưa biết cầm thìa.',
  'Cậu bé để lại một tai nấm trên bậu cửa. Lilia gieo nó ở luống đầu tiên. Từ đó, vườn làng có nấm hương.',
  'Bát canh ngày ấy chỉ có hành và nấm. Lilia nhớ ra mình đã nấu hai phần. Phần thứ hai vẫn chờ người về.',
  '“Đi theo mùi hành nhé.” Câu dặn của Lilia hiện lên trên cổng. Phía bên kia, Nấm Vương khẽ quay đầu.',
];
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

export const pages=[
  ...verses.map((text,i)=>({id:'bowl'+i,title:['Vành bát','Đôi tay nhỏ','Mầm nấm','Hai phần canh','Mùi hành'][i]!,text})),
  ...CYCLE.map(({name,biome})=>({id:biome,title:name,text:memories[biome]})),
];
export function memoryId(floor:number,biome:Floor['biome']) {
  return floor<=10?'bowl'+Math.floor((floor-1)/2):biome;
}
export function recoveredLine(map:Floor) {
  return pages.find(page=>page.id===memoryId(map.floor,map.biome))!.text;
}
