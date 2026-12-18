export const HEROES = [
  { id:'chr_bunbo_holinh', name:'Bún Bò Hỏa Linh', floor:0 },
  { id:'chr_goicuon_diepnhi', name:'Gỏi Cuốn Diệp Nhi', floor:10 },
  { id:'chr_pho_lamvu', name:'Phở Lam Vũ', floor:20 },
  { id:'chr_banhbao_bachngoc', name:'Bánh Bao Bạch Ngọc', floor:30 },
  { id:'chr_caphe_davu', name:'Cà Phê Dạ Vũ', floor:40 },
] as const;

export function towerSummons() {
  try {
    const data = JSON.parse(localStorage.getItem('soul-of-meal.save.v2') ?? '{}');
    return HEROES.filter(hero => Array.isArray(data?.towerSummonedHeroes)
      && data.towerSummonedHeroes.includes(hero.id)).map(hero=>hero.id);
  } catch { return []; }
}

// PROPOSED. Character identity is independent of learned elements and the equipped seal.
const signatures = [
  {name:'Lửa bếp',desc:'Đòn kết tăng 45% sát thương.',fx:'fire/fire-ring',ultimate:'hellfire',skill:'fireball'},
  {name:'Lá non',desc:'Hồi 7% HP tối đa.',fx:'nature/healing-bloom',ultimate:'world-tree',skill:'earth-spike'},
  {name:'Nước trong',desc:'Hồi 10 Mana, làm chậm mục tiêu 2 giây.',fx:'ice/frost-nova',ultimate:'absolute-zero',skill:'ice-lance'},
  {name:'Vỏ bánh',desc:'Tạo khiên 14% HP trong 4 giây.',fx:'holy/divine-shield',ultimate:'thunder-god',skill:'lightning-bolt'},
  {name:'Dư vị',desc:'Hồi ngay lần né và giảm 2 giây hồi chiêu thường.',fx:'shadow/dark-explosion',ultimate:'eclipse',skill:'shadow-slash'},
] as const;
export function signature(id:string) {
  return signatures[HEROES.findIndex(hero=>hero.id===id)] ?? signatures[0];
}
