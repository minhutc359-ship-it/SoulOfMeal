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

const elemental = {
  fire: { hit: ['fire/spirit-flame', .27], critical: ['fire/flame-pillar', .27] },
  water: { hit: ['water/splash', .26], critical: ['water/geyser', .29] },
  wood: { hit: ['nature/spore-burst', .29], critical: ['nature/earth-spike', .29] },
  light: { hit: ['holy/feather-burst', .28], critical: ['holy/smite', .32] },
  shadow: { hit: ['shadow/shadow-flames', .27], critical: ['shadow/dark-explosion', .31] },
};

export function cardCues(host, { width, height, reduced, signal }) {
  if (reduced || signal.aborted) return;
  const canvas = fxOverlay(host, width, height);
  canvas.dataset.cardEffects = '';
  const field = animateOverlay(canvas, [...Object.values(cues), ...Object.values(elemental).flatMap(Object.values)].map(([id]) => id), { reduced, signal });
  signal.addEventListener('abort', () => canvas.remove(), { once: true });
  const play = (kind, x = .5, y = .66, element) => {
    const cue = elemental[element]?.[kind] ?? cues[kind];
    if (!cue) return;
    const [id, durationScale] = cue;
    field?.play(id, { x: x * width, y: y * height }, { durationScale, seconds: .65, layer: kind === 'trap' ? 'front' : 'both' });
  };
  return Object.assign(play, { pending: () => Boolean(field?.pending) });
}
