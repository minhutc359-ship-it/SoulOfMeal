import { animateOverlay, fxOverlay } from './scene.js';

const cues = {
  open: ['arcane/magic-circle-cast', .34],
  reveal: ['holy/feather-burst', .43],
  rare: ['pickups/loot-beam', .44],
  legendary: ['ui/achievement', .45],
  summon: ['spawn/summon-rise', .30],
  trap: ['shadow/hex-sigil', .31],
  hit: ['impacts/hit-spark', .60],
  critical: ['impacts/crit-hit', .48],
  guard: ['impacts/parry', .48],
  heal: ['holy/heal-aoe', .32],
  defeat: ['spawn/poof', .43],
};

export function cardCues(host, { width, height, reduced, signal }) {
  if (reduced || signal.aborted) return;
  const canvas = fxOverlay(host, width, height);
  canvas.dataset.cardEffects = '';
  const field = animateOverlay(canvas, Object.values(cues).map(([id]) => id), { reduced, signal });
  signal.addEventListener('abort', () => canvas.remove(), { once: true });
  return (kind, x = .5, y = .66) => {
    const cue = cues[kind];
    if (!cue) return;
    const [id, durationScale] = cue;
    field?.play(id, { x: x * width, y: y * height }, { durationScale, seconds: .65, layer: kind === 'trap' ? 'front' : 'both' });
  };
}
