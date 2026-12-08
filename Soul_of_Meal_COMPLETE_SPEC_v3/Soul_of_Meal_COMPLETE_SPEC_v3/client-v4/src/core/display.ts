type Rotation = ScreenOrientation & {
  lock?: (orientation: 'landscape') => Promise<void>;
  unlock?: () => void;
};

const landscape = matchMedia('(orientation: landscape)');
const touch = matchMedia('(pointer: coarse)');
let requested = false;
let ownsFullscreen = false;

function label() {
  return requested || document.fullscreenElement ? 'Thoát toàn màn hình' : 'Toàn màn hình ngang';
}

export function displayButton(visibleLabel = false) {
  const pressed = Boolean(requested || document.fullscreenElement);
  return `<button type="button" data-display aria-label="${label()}" aria-pressed="${pressed}" title="${label()}">
    <span class="display-icon" aria-hidden="true">⛶</span>${visibleLabel ? '<span data-display-label>' + label() + '</span>' : ''}
  </button>`;
}

export function initDisplay() {
  const notice = document.querySelector<HTMLElement>('#display-notice')!;
  let changing = false;
  let dismissal: number | undefined;

  function report(message = '', persistent = false) {
    window.clearTimeout(dismissal);
    notice.hidden = !message;
    notice.textContent = message;
    if (message && !persistent) dismissal = window.setTimeout(() => report(), 4200);
  }

  function sync() {
    const name = label();
    const active = Boolean(requested || document.fullscreenElement);
    document.querySelectorAll('[data-display]').forEach(button => {
      button.setAttribute('aria-label', name);
      button.setAttribute('title', name);
      button.setAttribute('aria-pressed', String(active));
      const text = button.querySelector('[data-display-label]');
      if (text) text.textContent = name;
    });
  }

  function clear() {
    requested = ownsFullscreen = false;
    (screen.orientation as Rotation | undefined)?.unlock?.();
    report();
    sync();
  }

  function onRotation() {
    if (!requested || !touch.matches) return;
    if (landscape.matches) report();
    else report('Xoay ngang thiết bị để chơi toàn màn hình ngang.', true);
  }

  async function toggle() {
    if (changing) return;
    changing = true;
    try {
      if (requested || document.fullscreenElement) {
        if (document.fullscreenElement) await document.exitFullscreen();
        clear();
        return;
      }
      requested = true;
      sync();
      try {
        if (document.fullscreenEnabled) {
          await document.documentElement.requestFullscreen();
          ownsFullscreen = true;
        }
      } catch {
        // Optional browser capability. Responsive landscape remains playable.
      }
      if ((document.fullscreenElement || matchMedia('(display-mode: standalone)').matches) && touch.matches) {
        await (screen.orientation as Rotation | undefined)?.lock?.('landscape').catch(() => {});
      }
      if (touch.matches && !landscape.matches) onRotation();
      else if (!document.fullscreenElement && !matchMedia('(display-mode: standalone)').matches) {
        report(touch.matches ? 'Đang chơi ngang. Mở ứng dụng từ màn hình chính để ẩn thanh trình duyệt.' : 'Trình duyệt đang giới hạn chế độ toàn màn hình.');
      } else report();
    } catch {
      clear();
      report('Chưa thay đổi được chế độ hiển thị.');
    } finally {
      changing = false;
    }
  }

  document.addEventListener('fullscreenchange', () => {
    if (ownsFullscreen && !document.fullscreenElement) clear();
    else sync();
  });
  landscape.addEventListener('change', onRotation);
  document.addEventListener('click', event => {
    if (event.target instanceof Element && event.target.closest('[data-display]')) void toggle();
  });
  return () => {
    if (touch.matches && !requested && !document.fullscreenElement) void toggle();
  };
}
