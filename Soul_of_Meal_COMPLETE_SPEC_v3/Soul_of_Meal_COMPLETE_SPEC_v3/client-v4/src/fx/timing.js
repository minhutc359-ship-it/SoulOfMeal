export function describeAct(module) {
  const act = module.act;
  if (!act) return null;
  const poses = (act.poses ?? []).map(([time]) => time).filter(Number.isFinite);
  const hits = (act.hits ?? []).filter(hit => Number.isFinite(hit.t));
  return {
    windupSeconds: -Math.min(0, ...poses),
    recoverySeconds: Math.max(0, Math.max(0, ...poses) - Math.max(0, ...hits.map(hit => hit.t))),
    contacts: hits.map(hit => ({
      previewSeconds: hit.t,
      hitstopFrames: hit.stop > 0 ? Math.min(4, Math.max(2, Math.round(hit.stop * 60))) : 0,
    })),
  };
}

// The simulation supplies every marker and emits its own hit events. This only translates
// optional upstream presentation data into a plan for the existing animation clock.
export function retimeAct(module, { startTick, releaseTick, endTick, hitTicks }) {
  const ticks = [startTick, releaseTick, ...hitTicks, endTick];
  if (ticks.some((tick, index) => !Number.isSafeInteger(tick) || tick < 0 || (index > 0 && tick < ticks[index - 1])) ||
      endTick <= releaseTick) throw new Error('Invalid simulation timeline');
  const metadata = describeAct(module);
  return {
    windupTicks: releaseTick - startTick,
    durationScale: Math.min(4, Math.max(.25, (endTick - releaseTick) / 30 / module.meta.duration)),
    contacts: hitTicks.map((tick, index) => ({ tick, hitstopFrames: metadata?.contacts[index]?.hitstopFrames ?? 0 })),
  };
}
