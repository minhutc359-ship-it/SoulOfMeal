import { covered } from './combat.ts';
import type { Combat, CombatLoadout } from './combat.ts';
import { ENEMIES } from './content.ts';
import type { Ability, Point, SpiritId } from './content.ts';

type View = ReturnType<Combat['snapshot']>;
export function closestTarget(view: View, ability: Ability) {
  if (ability.shape === 'circle') return;
  let best: Point | undefined;
  let shortest = Infinity;
  const p = view.position;
  for (const enemy of view.enemies) {
    if (enemy.hp <= 0) continue;
    const offset = { x: enemy.position.x - p.x, y: enemy.position.y - p.y };
    const distance = Math.hypot(offset.x, offset.y);
    if (distance < shortest && distance <= ability.range + ENEMIES[enemy.kind].size && !covered(p, enemy.position)) {
      shortest = distance;
      best = offset;
    }
  }
  return best;
}

// Only ordinary input commands enter the simulation. Old replays need no new flag.
export function assistAttack(match: Combat) {
  const view = match.snapshot();
  if (view.cast || view.outcome || view.movement.x || view.movement.y) return false;
  const direction = closestTarget(view, match.abilityFor('attack')!);
  if (!direction) return false;
  match.dispatch({ type: 'aim', direction });
  return match.dispatch({ type: 'action', action: 'attack' });
}

// PROPOSED training-only starting energy. No food, equipment or currency is consumed.
export function practiceLoadout(ids: SpiritId[]): CombatLoadout {
  return Object.fromEntries(ids.map(id => [id, { hp: 0, attack: 0, defense: 0, rank: 1, energy: 100 }]));
}
