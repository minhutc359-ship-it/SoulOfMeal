import { firstObstacleHit } from '../../../client/src/modes/worldCollision.js';
import type { Point } from './content.ts';

export type Obstacle = { type: 'rect'; x: number; y: number; width: number; height: number }
  | { type: 'polygon'; points: number[][] };
export type WalkBounds = { left: number; top: number; right: number; bottom: number };
const footRadius = 5;
const gridStep = 9;
export const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export function navigation(bounds: WalkBounds, obstacles: Obstacle[]) {
  const clamp = (p: Point) => ({
    x: Math.max(bounds.left, Math.min(bounds.right, p.x)),
    y: Math.max(bounds.top, Math.min(bounds.bottom, p.y)),
  });
  const hit = (a: Point, b: Point) => firstObstacleHit(obstacles, a, b.x - a.x, b.y - a.y, footRadius);
  const clear = (a: Point, b: Point) => hit(a, b) === 1;
  const walkable = (p: Point) => gap(clamp(p), p) === 0 && clear(p, p);
  function move(a: Point, dx: number, dy: number) {
    const b = clamp({ x: a.x + dx, y: a.y + dy });
    if (clear(a, b)) return b;
    const x = a.x + (b.x - a.x) * hit(a, { x: b.x, y: a.y });
    const y = a.y + (b.y - a.y) * hit({ x, y: a.y }, { x, y: b.y });
    return { x, y };
  }

  const cells = new Map<number, Point>();
  const columns = Math.ceil((bounds.right - bounds.left) / gridStep) + 1;
  for (let row = 0; bounds.top + row * gridStep <= bounds.bottom; row++) {
    for (let col = 0; col < columns; col++) {
      const p = { x: bounds.left + col * gridStep, y: bounds.top + row * gridStep };
      if (walkable(p)) cells.set(row * columns + col, p);
    }
  }
  const offsets = [-columns - 1, -columns, 1 - columns, -1, 1, columns - 1, columns, columns + 1];

  function route(a: Point, requested: Point): Point[] {
    const b = clamp(requested);
    if (walkable(b) && clear(a, b)) return [b];

    const queue: number[] = [];
    const parent = new Map<number, number | null>();
    for (const [id, p] of cells) {
      if (gap(a, p) <= 2 * gridStep && clear(a, p)) {
        queue.push(id);
        parent.set(id, null);
      }
    }

    let best: number | undefined;
    let bestGap = Infinity;
    const exact = walkable(b);
    for (let i = 0; i < queue.length; i++) {
      const id = queue[i]!;
      const p = cells.get(id)!;
      const distance = gap(p, b);
      if (distance < bestGap) { best = id; bestGap = distance; }
      if (exact && distance <= 2 * gridStep && clear(p, b)) {
        return finish(id, b);
      }
      for (const offset of offsets) {
        const child = id + offset;
        const q = cells.get(child);
        if (!q || parent.has(child) || gap(p, q) > 1.5 * gridStep || !clear(p, q)) continue;
        parent.set(child, id);
        queue.push(child);
      }
    }
    return best === undefined ? [] : finish(best);

    function finish(id: number, end?: Point) {
      const path: Point[] = end ? [end] : [];
      for (let cell: number | null = id; cell !== null; cell = parent.get(cell)!) path.push(cells.get(cell)!);
      path.reverse();
      const result: Point[] = [];
      let start = a;
      while (path.length) {
        let next = path.length - 1;
        while (next > 0 && !clear(start, path[next]!)) next--;
        start = path[next]!;
        result.push(start);
        path.splice(0, next + 1);
      }
      return result;
    }
  }
  return { route, move, walkable };
}
