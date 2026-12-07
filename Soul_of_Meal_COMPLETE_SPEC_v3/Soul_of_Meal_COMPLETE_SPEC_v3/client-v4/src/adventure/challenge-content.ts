import { isRecord } from '../core/contracts.ts';

export const CHALLENGE_RULES = 3;

export const CHALLENGE_BOSSES = {
  mushroom: {
    name: 'Nấm Vương', sprite: 'mushroom', arena: 'forest', hp: 330, attack: 21, speed: 70,
    strikeShape: 'cone', strikeRange: 76, bloomRange: 37, novaRange: 75,
    tells: ['Đỡ cú quét', 'Rời vòng bào tử', 'Né vòng nổ quanh Nấm Vương'],
  },
  pepper: {
    name: 'Tiêu Vương', sprite: 'pepper', arena: 'arena', hp: 286, attack: 19, speed: 83,
    strikeShape: 'line', strikeRange: 132, bloomRange: 42, novaRange: 67,
    tells: ['Né ngang tia tiêu', 'Rời vùng mưa tiêu', 'Tránh vòng lửa và tia bắn tiếp theo'],
  },
} as const;

export const CHALLENGE_LEVELS = {
  normal: { name: 'Thường', seconds: 100, hp: 100, attack: 100, windup: 27, recovery: 27, points: 1000, gold: 32 },
  veteran: { name: 'Tinh anh', seconds: 80, hp: 130, attack: 125, windup: 23, recovery: 22, points: 1600, gold: 48 },
  master: { name: 'Bậc thầy', seconds: 65, hp: 165, attack: 150, windup: 19, recovery: 17, points: 2300, gold: 64 },
} as const;

export const PHASE_THRESHOLDS = [.7, .34] as const;
export const PHASE_GUARD_TICKS = 30;

export type BossId = keyof typeof CHALLENGE_BOSSES;
export type Difficulty = keyof typeof CHALLENGE_LEVELS;
export type Challenge = { boss: BossId; difficulty: Difficulty };

export function isChallenge(value: unknown): value is Challenge {
  return isRecord(value) && typeof value.boss === 'string' && Object.hasOwn(CHALLENGE_BOSSES, value.boss)
    && typeof value.difficulty === 'string' && Object.hasOwn(CHALLENGE_LEVELS, value.difficulty);
}

export function challengeHp(choice: Challenge) {
  return Math.ceil(CHALLENGE_BOSSES[choice.boss].hp * CHALLENGE_LEVELS[choice.difficulty].hp / 100);
}

export function challengeTicks(choice: Challenge) {
  return CHALLENGE_LEVELS[choice.difficulty].seconds * 30;
}

export function challengeScore(choice: Challenge, tick: number, damage: number) {
  const remaining = Math.floor((challengeTicks(choice) - tick) / 30);
  return Math.max(1, CHALLENGE_LEVELS[choice.difficulty].points + remaining * 10 - damage * 4);
}
