import type { Floor, FloorLayout, FloorType } from './world.ts';

// PROPOSED. Each route has its own objective. Old saves retain their original map.
type Episode = { type: FloorType; name: string; hint: string; layout?: FloorLayout; seals?: number };
export const river: Episode[] = [
  {type:'rest',name:'Dấu tay trên đá',hint:'Chạm lửa trại để nghỉ. Trên bia đá thiếu một cái tên. Diệp Nhi nghe tiếng chày ở phía đông.'},
  {type:'explore',name:'Hai nửa con dấu',layout:'steps',seals:2,hint:'Nhặt cả hai dấu tay trên đường chính. Theo tên dấu dưới mục tiêu hoặc ghim trên bản đồ.'},
  {type:'elite',name:'Người giữ bia',layout:'watch',hint:'Tìm vệ binh có khiên trên đảo đầu. Phá khiên và hạ nó để qua cổng.'},
  {type:'survival',name:'Ba hồi giã gạo',layout:'courts',hint:'Mỗi hồi là một nhóm địch ở sân kế tiếp. Nhặt phúc trên cao trước khi tiến lên.'},
  {type:'merchant',name:'Quầy đổi gạo',hint:'Lilia tìm thấy hạt gạo đỏ trong vết nứt. Ghé quầy, chọn đồ hoặc giữ vàng.'},
  {type:'explore',name:'Tên người thợ',layout:'bridges',seals:3,hint:'Ghép ba nét khắc. Từ nét cuối, tới cổng trong 18 giây để được thêm 1 điểm Linh Ấn.'},
  {type:'treasure',name:'Hòm của thợ đá',layout:'cavern',hint:'Trong hòm có một linh vật. Tìm cả hai mảnh ký ức để biết người thợ đã ngồi ở bàn nào.'},
  {type:'challenge',name:'Sân tập Thạch Ấn',layout:'steps',hint:'Nhảy qua bẫy khi mặt đá sáng. Hạ hết quân và giữ nguyên HP để thêm 24 vàng.'},
  {type:'rest',name:'Bát cơm để nguội',hint:'Người thợ nhường phần gạo cuối cho trẻ trong làng. Nghỉ chân rồi chuẩn bị nhảy theo nhịp chày.'},
  {type:'boss',name:'Chiếc cối thề',hint:'Vệ Linh đập cối làm rung nền đá. Nhảy khi vòng sáng khép lại. Pha cuối có hai nhịp.'},
  {type:'rest',name:'Bến đò mất dấu',hint:'Mở thư của Lam Vũ. Có tiếng gọi từ những căn nhà chỉ còn mái nổi giữa đầm.'},
  {type:'explore',name:'Đèn gọi đò',layout:'lotus',seals:2,hint:'Thắp sáng hai đèn trên lá sen, rồi sang bờ bên kia. Không cần hạ toàn bộ địch.'},
  {type:'elite',name:'Kẻ cắt dây neo',layout:'levee',hint:'Hạ sát thủ có khả năng dịch chuyển trên đảo đầu. Chú ý phía sau khi hắn biến mất.'},
  {type:'survival',name:'Ba chuyến đò',layout:'lotus',hint:'Bảo vệ ba chuyến đò liên tiếp. Ưu tiên hạ kẻ hồi máu trước khi đánh lính khiên.'},
  {type:'shrine',name:'Tiếng hát trên đầm',hint:'Đến đàn nhận điểm Linh Ấn. Từ đây có thể học hệ phụ để tạo phản ứng nguyên tố.'},
  {type:'explore',name:'Đưa cơm qua lũ',layout:'levee',seals:3,hint:'Gom ba phần cơm rồi đến cổng trong 18 giây để lấy thêm 1 điểm Linh Ấn. Trễ vẫn qua tầng.'},
  {type:'treasure',name:'Bếp chìm',layout:'gorge',hint:'Mở rương linh vật. Ghé giếng ở đầu đường nếu thiếu HP hoặc Mana.'},
  {type:'challenge',name:'Sương dâng',layout:'lotus',hint:'Quan sát chu kỳ bẫy khi vượt từng lá sen. Không mất HP để thêm 24 vàng.'},
  {type:'rest',name:'Lời mời bên nước',hint:'Hồi đầy ở lửa trại. Đổi Dấu bếp và để dành lần né khi hoa độc nở.'},
  {type:'boss',name:'Bữa cơm mùa lũ',hint:'Thiềm Vương đánh dấu chỗ bạn đứng. Rời hoa độc trước khi nở. Pha cuối có thêm hai hoa ở hai bên.'},
];
export function riverScene(map: Floor) {
  return !map.district && map.version>=5 && !map.detour ? river[map.floor-11] : undefined;
}
export const fragments: Record<number,string> = {12:'Dấu tay',16:'Nét khắc',22:'Đèn đò',26:'Phần cơm'};
export const finales:Record<number,{title:string;ending:string;gift:string}> = {
  20:{title:'Chương II · Chiếc cối thề',ending:'“Tên ông là Mộc.” Diệp Nhi đặt tay lên vết lõm bé xíu. Chày ngừng giã. Giữa hai hàng tên, nét khắc của người thợ nhường cơm cho lũ trẻ sáng lên. Từ đáy cối vọng lại tiếng mái chèo.',
    gift:'Lần đầu nhận gạo đỏ và gừng. Nấu Cơm gừng cho Diệp Nhi để mở quà của thợ đá.'},
  30:{title:'Chương III · Bữa cơm mùa lũ',ending:'Lam Vũ đặt bát đầu tiên lên lá sen. Từ căn nhà cuối đầm, một chiếc đèn đáp lại. Thiềm Vương hạ tay. “Còn một nhà chờ cơm.” Lối lên núi tuyết hiện ra sau màn sương.',
    gift:'Lần đầu nhận hạt sen và gạo đỏ. Nấu Cháo hạt sen cho Lam Vũ để chuẩn bị vượt tuyết.'},
};
