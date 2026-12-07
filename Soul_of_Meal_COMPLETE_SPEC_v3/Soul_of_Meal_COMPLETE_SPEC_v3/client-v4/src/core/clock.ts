const MAX_CATCH_UP = 5;

export class FixedClock {
  private carried = 0;
  private readonly tickMs: number;

  constructor(ticksPerSecond = 30) {
    if (!Number.isFinite(ticksPerSecond) || ticksPerSecond <= 0) throw new RangeError('Invalid tick frequency');
    this.tickMs = 1000 / ticksPerSecond;
  }

  advance(elapsedMs: number, step: (ticks: number) => void) {
    if (!Number.isFinite(elapsedMs) || elapsedMs < 0) return 0;
    this.carried += Math.min(elapsedMs, this.tickMs * MAX_CATCH_UP);
    const ticks = Math.floor(this.carried / this.tickMs + 1e-9);
    if (ticks) {
      this.carried = Math.max(0, this.carried - ticks * this.tickMs);
      step(ticks);
    }
    return this.carried / this.tickMs;
  }

  reset() { this.carried = 0; }
}

export function createSeededRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

export function localDay(date = new Date()) {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
}
