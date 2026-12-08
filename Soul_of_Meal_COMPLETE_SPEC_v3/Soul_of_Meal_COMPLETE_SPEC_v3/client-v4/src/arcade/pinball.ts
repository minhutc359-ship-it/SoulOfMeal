import { createSeededRng } from '../core/clock.ts';

type Vec = { x: number; y: number };
type Bumper = Vec & { radius: number; value: number };
type Wall = { a: Vec; b: Vec };
type Ball = Vec & { vx: number; vy: number };
type Side = 'left' | 'right';
type Phase = 'ready' | 'running' | 'ended';

export const BOARD = { w: 240, h: 360, ball: 4.5, launch: { x: 222, y: 329 } };
const MAX_SPEED = 730;
const MAX_TICKS_PER_BALL = 60 * 55;
const WALLS: readonly Wall[] = [
  { a: { x: 13, y: 62 }, b: { x: 13, y: 296 } },
  { a: { x: 232, y: 60 }, b: { x: 232, y: 347 } },
  { a: { x: 206, y: 96 }, b: { x: 206, y: 346 } },
  { a: { x: 13, y: 65 }, b: { x: 55, y: 16 } },
  { a: { x: 55, y: 16 }, b: { x: 175, y: 16 } },
  { a: { x: 175, y: 16 }, b: { x: 232, y: 62 } },
  { a: { x: 13, y: 295 }, b: { x: 66, y: 334 } },
  { a: { x: 206, y: 290 }, b: { x: 155, y: 334 } },
  { a: { x: 30, y: 214 }, b: { x: 65, y: 252 } },
  { a: { x: 188, y: 214 }, b: { x: 154, y: 252 } },
];

function norm(x: number, y: number) {
  const speed = Math.hypot(x, y);
  return speed ? { x: x / speed, y: y / speed } : { x: 0, y: -1 };
}

function nearest(pos: Vec, wall: Wall) {
  const dx = wall.b.x - wall.a.x;
  const dy = wall.b.y - wall.a.y;
  const t = Math.min(1, Math.max(0, ((pos.x - wall.a.x) * dx + (pos.y - wall.a.y) * dy) / (dx * dx + dy * dy)));
  return { x: wall.a.x + dx * t, y: wall.a.y + dy * t };
}

export class Pinball {
  readonly bumpers: Bumper[];
  private readonly held = { left: false, right: false };
  private readonly flipper = { left: 0, right: 0 };
  private readonly hitAt = new Map<number, number>();
  private ball: Ball = { ...BOARD.launch, vx: 0, vy: 0 };
  private tick = 0;
  private ballStarted = 0;
  private lastScore = -1000;
  private phase: Phase = 'ready';
  private chargingAt: number | null = null;
  private balls = 3;
  private points = 0;
  private combo = 0;

  constructor(seed: number) {
    const random = createSeededRng(seed);
    this.bumpers = [
      { x: 63 + Math.round(random() * 9), y: 76, radius: 13, value: 250 },
      { x: 137 + Math.round(random() * 12), y: 86, radius: 15, value: 250 },
      { x: 107, y: 137 + Math.round(random() * 14), radius: 18, value: 300 },
      { x: 55, y: 171, radius: 10, value: 200 },
      { x: 161, y: 174, radius: 10, value: 200 },
      { x: 104, y: 42, radius: 7, value: 400 },
    ];
  }

  snapshot() {
    return structuredClone({ tick: this.tick, ball: this.ball, phase: this.phase, balls: this.balls, score: this.points,
      combo: this.tick - this.lastScore <= 120 ? this.combo : 0, power: this.chargingAt === null ? 0 :
        Math.min(1, (this.tick - this.chargingAt) / 48), walls: WALLS, bumpers: this.bumpers.map((bumper, index) => ({ ...bumper, hitAt: this.hitAt.get(index) ?? -1 })),
      flippers: [this.paddle('left'), this.paddle('right')] });
  }

  flip(side: Side, pressed: boolean) { this.held[side] = pressed; }

  startCharge() {
    if (this.phase !== 'ready' || this.chargingAt !== null) return false;
    this.chargingAt = this.tick;
    return true;
  }

  launch() {
    if (this.phase !== 'ready' || this.chargingAt === null) return false;
    const held = this.tick - this.chargingAt;
    this.chargingAt = null;
    this.ball = { ...BOARD.launch, vx: -4, vy: -(570 + Math.min(48, held) * 4) };
    this.phase = 'running';
    this.ballStarted = this.tick;
    return true;
  }

  cancelCharge() { this.chargingAt = null; }

  advance(ticks: number) {
    if (!Number.isSafeInteger(ticks) || ticks <= 0) return;
    for (let i = 0; i < ticks && this.phase !== 'ended'; i++) this.step();
  }

  private paddle(side: Side) {
    const left = side === 'left';
    const origin = { x: left ? 63 : 155, y: 327 };
    const angle = .28 - this.flipper[side] * .98;
    return { a: origin, b: { x: origin.x + (left ? 1 : -1) * 36 * Math.cos(angle),
      y: origin.y + 36 * Math.sin(angle) }, pressed: this.held[side] };
  }

  private rebound(point: Vec, radius: number, restitution: number, boost = 0) {
    const ball = this.ball;
    const dx = ball.x - point.x;
    const dy = ball.y - point.y;
    if (dx * dx + dy * dy >= radius * radius) return false;
    const normal = norm(dx, dy);
    ball.x = point.x + normal.x * (radius + .01);
    ball.y = point.y + normal.y * (radius + .01);
    const approach = ball.vx * normal.x + ball.vy * normal.y;
    if (approach >= 0 && boost === 0) return false;
    const rebound = Math.max(0, -approach) * (1 + restitution) + boost;
    ball.vx += normal.x * rebound;
    ball.vy += normal.y * rebound;
    return true;
  }

  private step() {
    this.tick++;
    const sides = ['left', 'right'] as const;
    const previousPaddles = sides.map(side => this.paddle(side));
    for (const side of sides) {
      this.flipper[side] = Math.max(0, Math.min(1, this.flipper[side] + (this.held[side] ? .32 : -.23)));
    }
    if (this.phase !== 'running') return;
    const ball = this.ball;
    ball.vy += 480 / 60;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > MAX_SPEED) { ball.vx *= MAX_SPEED / speed; ball.vy *= MAX_SPEED / speed; }
    const divisions = Math.ceil(MAX_SPEED / 60 / 1.4);
    const paddles = sides.map(side => this.paddle(side));
    const kicked = [false, false];
    for (let i = 0; i < divisions; i++) {
      ball.x += ball.vx / (60 * divisions);
      ball.y += ball.vy / (60 * divisions);
      for (const wall of WALLS) this.rebound(nearest(ball, wall), BOARD.ball + 1, .78);
      for (const [index, bumper] of this.bumpers.entries()) {
        const recent = this.tick - (this.hitAt.get(index) ?? -100) < 12;
        if (this.rebound(bumper, bumper.radius + BOARD.ball, .92, recent ? 0 : 115) && !recent) {
          this.hitAt.set(index, this.tick);
          this.combo = this.tick - this.lastScore <= 120 ? Math.min(5, this.combo + 1) : 1;
          this.lastScore = this.tick;
          this.points += this.combo * bumper.value;
        }
      }
      for (const [index, paddle] of paddles.entries()) {
        const point = nearest(ball, paddle);
        const lift = previousPaddles[index]!.b.y - paddle.b.y;
        const along = Math.hypot(point.x - paddle.a.x, point.y - paddle.a.y) / 36;
        const boost = !kicked[index] && ball.y < point.y ? Math.max(0, lift) * along * 25 : 0;
        if (this.rebound(point, BOARD.ball + 3, .68, boost) && boost > 0) kicked[index] = true;
      }
    }
    if (ball.y > BOARD.h + 7 || this.tick - this.ballStarted >= MAX_TICKS_PER_BALL) {
      this.balls--;
      this.phase = this.balls === 0 ? 'ended' : 'ready';
      this.hitAt.clear();
      this.lastScore = -1000;
      this.ball = { ...BOARD.launch, vx: 0, vy: 0 };
    }
  }
}
