import { riverScene } from './river.ts';
import type { Floor, FloorType } from './world.ts';
import type { Build } from './progression.ts';

// PROPOSED. Chapters are part of the map version, never reroll the active floor.
export const chapter: {type:FloorType; name:string; hint:string}[] = [
  {type:'combat', name:'Bếp lửa lạc đường', hint:'Mở rương trước khi qua cổng. Chạm Túi đồ để thử món đầu tiên.'},
  {type:'explore', name:'Chiếc chìa bằng gạo', hint:'Lấy ấn rồi tới cổng. Chạm bản đồ để ghim ấn, có thể tránh địch.'},
  {type:'shrine', name:'Dưới tán đa', hint:'Lilia để lại dấu tay trên đàn. Nhận phúc rồi chọn hệ trong Linh Ấn.'},
  {type:'combat', name:'Cầu gai', hint:'Qua cầu khi gai rút. Hạ lính bắn xa trước khi chúng dồn bạn ra mép.'},
  {type:'elite', name:'Kẻ giữ muôi', hint:'Chỉ cần hạ tinh anh. Mở Linh Ấn để học chiêu đầu và phá khiên.'},
  {type:'explore', name:'Gói hành còn ấm', hint:'Mang ấn về cổng trong 18 giây sau khi nhặt để có thêm 1 điểm Linh Ấn.'},
  {type:'treasure', name:'Rương dưới mái hiên', hint:'Tìm rương. Hai mảnh ký ức giấu trên cao còn tặng một linh vật.'},
  {type:'challenge', name:'Bếp trong sương', hint:'Hạ kẻ hồi máu trước. Vượt tầng không mất HP nhận thêm 24 vàng Tháp.'},
  {type:'rest', name:'Đêm trước bữa cơm', hint:'Ghé lửa trại để hồi đầy, nấu món và đổi Dấu bếp trước khi gặp Nấm Vương.'},
  {type:'boss', name:'Ba tiếng gõ', hint:'Nấm Vương canh chiếc muôi. Nhảy qua sóng nấm, rời vòng sáng khi bào tử rơi.'},
];
export function sceneFor(map:Floor) {
  if(map.district)return undefined;
  return riverScene(map) ?? (map.version>=4 && !map.detour ? chapter[map.floor-1] : undefined);
}
export const seals = {
  ember:{name:'Thiêu đốt',icon:'spice_blade',effect:'Đánh thường tích đến 3 đốm lửa trên từng địch. Chiêu nguyên tố kích nổ, thêm 25% sát thương mỗi đốm.',pair:'Dao gia vị tăng lên 30% mỗi đốm.'},
  riposte:{name:'Phản công',icon:'boots',effect:'Né trúng thời điểm đòn chạm người. Trong 3 giây, cú đánh trúng kế tiếp mạnh gấp đôi.',pair:'Trang bị giày để hồi 6 Mana khi né chuẩn.'},
  ward:{name:'Hộ thân',icon:'jade_apron',effect:'Đòn thường thứ ba trúng địch tạo khiên 10% HP trong 3 giây. Hồi sau 4 giây.',pair:'Tạp dề ngọc tăng khiên lên 15% HP.'},
} as const;
export type Seal=keyof typeof seals;
export const validSeal=(id:unknown):id is Seal=>typeof id==='string'&&Object.hasOwn(seals,id);
export function matchingGear(build:Build) {
  const kit=build.supplies?.equipment;
  return build.seal==='ember'?kit?.includes('spice_blade'):build.seal==='ward'?kit?.includes('jade_apron'):!!build.gear.boots;
}
export const deliveryTicks=18*60;
export const chapterClear='Lilia nhận chiếc muôi gỗ. “Tớ đâu quên phần của cậu.” Nấm Vương gõ ba tiếng, rồi tự kéo ghế bên bếp. Từ hôm ấy, cậu mở đường xuống Suối Diệp cho người làng.';
