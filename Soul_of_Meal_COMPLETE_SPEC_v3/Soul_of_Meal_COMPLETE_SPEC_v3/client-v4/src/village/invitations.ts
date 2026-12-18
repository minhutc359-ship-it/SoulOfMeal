import type { Save } from '../core/save.ts';
import { RECIPES, mealId } from './content.ts';

// PROPOSED. Free one-time invitations. Explicit delivery, never consume reserved stock.
export const guestsFromTower = [
  {floor:20,person:'Diệp Nhi',actor:'chr_goicuon_diepnhi',recipe:'ginger_rice',
    invited:'stoneInvitation',done:'stoneSupper',title:'Phần cơm của bác Mộc',
    line:'Bác Mộc vẫn để dành một chỗ bên cối. Cùng mình mang cơm gừng đến đó nhé.',
    benefit:'Mỗi luống gạo đỏ thu thêm 1 phần.'},
  {floor:30,person:'Lam Vũ',actor:'chr_pho_lamvu',recipe:'lotus_porridge',
    invited:'lotusInvitation',done:'lotusSupper',title:'Đèn cuối bến',
    line:'Chiếc thuyền cuối sắp về. Mình cần một bát cháo hạt sen còn nóng cho người chèo đò.',
    benefit:'Dùng mồi sen miễn phí khi câu cá.'},
] as const;
export type GuestDish = typeof guestsFromTower[number]['recipe'];
export function waitingForSupper(save:Save){
  return guestsFromTower.filter(order=>save.quest[order.invited] && !save.quest[order.done]);
}
export function guestAdvice(save:Save){
  const guest=waitingForSupper(save)[0];
  if(!guest)return;
  const dish=RECIPES[guest.recipe];
  const ready=([0,1,2] as const).some(q=>save.inventory.stacks[mealId(guest.recipe,q)]);
  const ingredients=Object.entries(dish.ingredients).every(([key,count])=>(save.inventory.stacks[key]??0)>=count);
  const step=ready?'Chọn '+dish.name+' trong Túi đồ để mời '+guest.person+'.':ingredients?'Nấu '+dish.name+' tại Bếp làng.':'Nhận nguyên liệu trong hòm hoặc trồng thêm ở vườn.';
  return [guest.title,guest.line+' '+step+' '+guest.benefit,ready?'bag':ingredients?'kitchen':'garden'] as const;
}
