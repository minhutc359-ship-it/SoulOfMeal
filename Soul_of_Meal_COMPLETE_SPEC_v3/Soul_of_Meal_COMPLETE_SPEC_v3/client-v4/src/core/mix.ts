import type { Save } from './save.ts';

export const prefsKey = 'soul-of-meal.v4.pending-preferences';
export type Settings = { music: number; sfx: number; reducedMotion: boolean };
export function normalize(input: Save['settings'] = {}): Settings {
  const clamp = (value: unknown, fallback: number) => typeof value === 'number' && Number.isFinite(value)
    ? Math.min(100, Math.max(0, value)) : fallback;
  return { music: clamp(input.music, 70), sfx: clamp(input.sfx, 80), reducedMotion: input.reducedMotion === true };
}
export function pendingMix(): Settings | undefined {
  try {
    const raw = localStorage.getItem(prefsKey);
    if (raw) return normalize(JSON.parse(raw));
  } catch { /* Session defaults. */ }
}
