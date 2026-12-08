// Start the hold on the first clean frame, then count foreground presentation time.
export class ResultPause {
  elapsed = 0;
  clearFrame = false;

  ready(milliseconds, actionPending) {
    if (actionPending || !this.clearFrame) {
      this.clearFrame = !actionPending;
      this.elapsed = 0;
    } else {
      this.elapsed += Math.max(0, Math.min(100, milliseconds));
    }
    return this.elapsed >= 1000;
  }
}
