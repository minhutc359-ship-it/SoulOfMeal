import { SPIRITS } from '../adventure/content.ts';
import type { SpiritId } from '../adventure/content.ts';

export const SURVIVAL_RULES = 1;
export const SURVIVAL_TICKS = 5 * 60 * 30;
export const BOSS_TICK = 260 * 30;
export const ENEMY_CAP = 112;
export const ORB_CAP = 144;
export const ORB_LIFETIME = 90 * 30;
export const DASH_COOLDOWN = 55;
export const MAX_RANK = 3;
export const BOUNDS = { left: 22, right: 458, top: 68, bottom: 251 };

type FighterStats = { hp: number; speed: number; damage: number; reach?: number; magnet?: number; perk: string };
export const FIGHTERS = {
  chr_bunbo_holinh: { hp: 182, speed: 104, damage: 29, perk: 'Đòn chính gây sát thương cao.' },
  chr_pho_lamvu: { hp: 155, speed: 108, damage: 26, reach: 24, perk: 'Viên Gia Vị bắn xa hơn.' },
  chr_goicuon_diepnhi: { hp: 166, speed: 115, damage: 25, magnet: 10, perk: 'Thu tinh thể từ xa hơn.' },
  chr_banhbao_bachngoc: { hp: 226, speed: 98, damage: 26, perk: 'Máu khởi điểm cao.' },
  chr_caphe_davu: { hp: 159, speed: 123, damage: 25, perk: 'Di chuyển nhanh hơn.' },
} as Record<SpiritId, FighterStats>;

for (const id of Object.keys(SPIRITS) as SpiritId[]) {
  if (FIGHTERS[id]) continue;
  const spirit = SPIRITS[id];
  FIGHTERS[id] = { hp: spirit.maxHp + 14, damage: spirit.attack, speed: spirit.speed, perk: 'Chiến đấu theo hệ Vị Linh.' };
}

export function survivalBasicReach(id: SpiritId, rank: number) {
  const basic = SPIRITS[id].basics[0]!;
  return (basic.shape === 'projectile' ? basic.range + (FIGHTERS[id].reach ?? 0) : basic.range + 21) + 8 * Math.max(0, rank - 1);
}

export const UPGRADES = {
  bolt: { name: 'Viên Gia Vị', kind: 'skill', description: 'Đòn tự động theo hệ và tầm của Vị Linh. Cấp cao đánh thêm mục tiêu.', color: '#ffe1a1', cooldown: 25 },
  blades: { name: 'Vòng Hỏa Đao', kind: 'skill', description: 'Quét một vòng sát thương quanh Vị Linh.', color: '#ffab80', cooldown: 41 },
  pulse: { name: 'Sóng Canh Nóng', kind: 'skill', description: 'Đánh lan quanh kẻ địch gần nhất.', color: '#91e5fa', cooldown: 50 },
  meteor: { name: 'Mưa Tiêu Lửa', kind: 'skill', description: 'Dội sát thương lớn vào một cụm quái.', color: '#ff8967', cooldown: 76 },
  vortex: { name: 'Vực Cà Phê', kind: 'skill', description: 'Gây sát thương và làm chậm quái trúng đòn.', color: '#d9b7ff', cooldown: 69 },
  strength: { name: 'Đậm Vị', kind: 'passive', description: 'Tăng 20% sát thương mỗi cấp.', color: '#f6bd84' },
  haste: { name: 'Lửa Hồng', kind: 'passive', description: 'Giảm 14% thời gian hồi chiêu mỗi cấp.', color: '#ffd576' },
  vitality: { name: 'Nồi Nước Dùng', kind: 'passive', description: 'Tăng 32 máu tối đa và hồi thêm 40 máu mỗi cấp.', color: '#afd99f' },
  stride: { name: 'Bước Lá Non', kind: 'passive', description: 'Tăng 9% tốc độ di chuyển mỗi cấp.', color: '#97e8bc' },
  magnet: { name: 'Hương Thơm', kind: 'passive', description: 'Tăng 14 khoảng cách hút tinh thể mỗi cấp.', color: '#a8c7ff' },
} as const;

export type Upgrade = keyof typeof UPGRADES;
export type Skill = { [K in Upgrade]: typeof UPGRADES[K]['kind'] extends 'skill' ? K : never }[Upgrade];
export const SKILLS: readonly Skill[] = ['bolt', 'blades', 'pulse', 'meteor', 'vortex'];
export const UPGRADE_IDS = Object.keys(UPGRADES) as Upgrade[];

export const ENEMY_TYPES = {
  mushroom: { hp: 21, speed: 36, damage: 9, xp: 12, size: 8, sprite: 'mushroom' },
  pepper: { hp: 27, speed: 52, damage: 11, xp: 15, size: 8, sprite: 'pepper' },
  elite: { hp: 115, speed: 41, damage: 17, xp: 43, size: 12, sprite: 'pepper' },
  boss: { hp: 790, speed: 47, damage: 24, xp: 90, size: 19, sprite: 'mushroom' },
} as const;

export type EnemyType = keyof typeof ENEMY_TYPES;

export function xpForLevel(level: number) {
  return Math.min(410, 34 + (level - 1) * 13);
}
