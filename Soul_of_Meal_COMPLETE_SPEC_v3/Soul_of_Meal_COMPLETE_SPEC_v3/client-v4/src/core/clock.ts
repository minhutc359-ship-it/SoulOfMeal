const TICK_MS = 1000 / 30;
const MAX_CATCH_UP = 5;

export class FixedClock {
  private carried = 0;

  advance(elapsedMs: number, step: (ticks: number) => void) {
    if (!Number.isFinite(elapsedMs) || elapsedMs < 0) return 0;
    this.carried += Math.min(elapsedMs, TICK_MS * MAX_CATCH_UP);
    const ticks = Math.floor(this.carried / TICK_MS + 1e-9);
    if (ticks) {
      this.carried = Math.max(0, this.carried - ticks * TICK_MS);
      step(ticks);
    }
    return this.carried / TICK_MS;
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
