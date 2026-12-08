export function strategyDisplay() {
  const touch = matchMedia('(pointer: coarse)');
  const landscape = matchMedia('(orientation: landscape)');
  let changing = false;
  let tried = false;

  function sync() {
    const hint = document.querySelector('[data-strategy-rotate-hint]');
    if (hint) hint.hidden = !touch.matches || landscape.matches;
    const button = document.querySelector('[data-strategy-landscape]');
    const label = document.fullscreenElement ? 'Thoát toàn màn hình' : 'Toàn màn hình ngang';
    button?.setAttribute('aria-label', label);
    button?.setAttribute('title', label);
    button?.setAttribute('aria-pressed', String(Boolean(document.fullscreenElement)));
  }

  async function enter(force = false) {
    if (changing || (!force && (tried || !touch.matches || landscape.matches))) return;
    tried = changing = true;
    try {
      if (force && document.fullscreenElement) {
        if (touch.matches) screen.orientation?.unlock?.();
        await document.exitFullscreen();
        return;
      }
      if (!document.fullscreenElement && document.fullscreenEnabled && (force || !matchMedia('(display-mode: standalone)').matches)) {
        await document.documentElement.requestFullscreen();
      }
      if (touch.matches) await screen.orientation?.lock?.('landscape');
    } catch {
      // Rotation can be restricted by the browser or device. Keep the responsive field usable.
    } finally {
      changing = false;
      sync();
    }
  }

  landscape.addEventListener('change', sync);
  touch.addEventListener('change', sync);
  document.addEventListener('fullscreenchange', sync);
  return { enter, sync };
}
