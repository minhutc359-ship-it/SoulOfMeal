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
