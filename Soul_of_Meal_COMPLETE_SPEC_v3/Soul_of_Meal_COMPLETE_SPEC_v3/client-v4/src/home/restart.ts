import { clearGameCache, hasGuestData, restartLocal, watchRestart } from '../core/restart.ts';
import { BACKUP_KEY, LEGACY_KEY, OLDEST_GUEST_KEY, RESTART_KEY, SAVE_KEY, withSaveLock } from '../core/save.ts';
import { downloadingOffline } from '../core/offline.ts';
import './restart.css';

export function initRestart(combined: boolean, download: () => boolean, isBusy: () => boolean) {
  const dialog = document.querySelector<HTMLDialogElement>('#restart-dialog')!;
  const get = <T extends HTMLElement = HTMLElement>(id: string) => dialog.querySelector<T>('#restart-' + id)!;
  const choose = get('choose'), confirm = get('confirm'), status = get('status');
  const accept = get<HTMLButtonElement>('accept'), backup = get<HTMLButtonElement>('export');
  const full = dialog.querySelector<HTMLButtonElement>('#choose-restart')!;
  const cacheOnly = dialog.querySelector<HTMLButtonElement>('#choose-cache')!;
  const guest = get<HTMLInputElement>('guest'), cache = get<HTMLInputElement>('cache');
  let epoch: string | null, pending = false, startOver = false;

  watchRestart(() => location.reload());
  function say(message: string) {
    status.hidden = !message;
    status.textContent = message;
  }
  function present() {
    if (pending || dialog.open || isBusy()) return;
    choose.hidden = false;
    confirm.hidden = true;
    say('');
    get('title').textContent = 'Đặt lại game';
    dialog.setAttribute('aria-describedby', 'restart-desc');
    guest.checked = false;
    cache.checked = navigator.onLine;
    cacheOnly.disabled = !navigator.onLine;
    full.disabled = false;
    try {
      epoch = localStorage.getItem(RESTART_KEY);
      get('guest-row').hidden = !hasGuestData(localStorage);
      backup.hidden = ![SAVE_KEY, BACKUP_KEY, LEGACY_KEY, OLDEST_GUEST_KEY].some(key => localStorage.getItem(key) !== null);
      if (!navigator.onLine) say('Đang ngoại tuyến. Bạn vẫn có thể chơi lại và giữ gói đã tải.');
    } catch {
      backup.hidden = full.disabled = true;
      say('Trình duyệt đang chặn truy cập hồ sơ trên thiết bị.');
    }
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  document.addEventListener('click', event => {
    if (event.target instanceof Element && event.target.closest('[data-open-restart]')) present();
  });
  dialog.querySelectorAll('[data-dismiss]').forEach(button =>
    button.addEventListener('click', () => { if (!pending) dialog.close(); }));
  dialog.addEventListener('cancel', event => { if (pending) event.preventDefault(); });
  backup.onclick = () => say(download()
    ? 'Đã yêu cầu tải bản sao JSON. Kiểm tra tệp trước khi xóa.'
    : 'Chưa tải được bản sao lưu. Hãy kiểm tra quyền lưu tệp.');

  function offlineHint() {
    get('offline').textContent = !navigator.onLine
      ? 'Đang ngoại tuyến. Game sẽ giữ gói đã tải.'
      : !startOver || cache.checked
        ? 'Bạn cần kết nối để tải lại gói nếu muốn chơi ngoại tuyến.'
        : 'Gói ngoại tuyến sẽ được giữ lại.';
  }
  function ask(all: boolean) {
    startOver = all;
    choose.hidden = true;
    confirm.hidden = false;
    guest.checked = false;
    get('guest-row').hidden ||= !all;
    get('cache-row').hidden = !all || !navigator.onLine;
    cache.checked = navigator.onLine;
    get('title').textContent = all ? 'Chơi lại từ đầu?' : 'Xóa cache?';
    get('warning').textContent = all
      ? 'Xóa toàn bộ tiến độ V4, bản dự phòng và cài đặt trên trình duyệt này. Bạn sẽ trở về màn hình chính. Không thể hoàn tác.'
      : 'Chỉ gỡ dữ liệu ngoại tuyến của game. Hành trình, vật phẩm và hồ sơ khách vẫn được giữ nguyên.';
    accept.textContent = all ? 'Xóa và chơi lại' : 'Xóa cache';
    offlineHint();
    say('');
    dialog.setAttribute('aria-describedby', 'restart-warning');
    get('cancel').focus({preventScroll:true});
    dialog.scrollTop = 0;
  }
  full.onclick = () => ask(true);
  cacheOnly.onclick = () => ask(false);
  cache.onchange = offlineHint;
  accept.onclick = async () => {
    if (pending || confirm.hidden) return;
    const clean = !startOver || cache.checked;
    if (clean && downloadingOffline()) return say('Gói đang tải. Hãy đợi tải xong rồi thử lại.');
    if (clean && !navigator.onLine) return say('Đã mất kết nối. Hãy hủy và mở lại để giữ gói ngoại tuyến.');
    pending = true;
    const buttons = dialog.querySelectorAll('button, input');
    for (const control of buttons) control.setAttribute('disabled', '');
    let cacheDone = false, restarting = false;
    try {
      if (clean) {
        say('Đang dọn cache của game…');
        const count = await clearGameCache(location.href, combined, {
          caches: globalThis.caches, workers: navigator.serviceWorker,
        });
        cacheDone = true;
        if (!startOver) {
          confirm.hidden = true;
          get('title').textContent = 'Đã kiểm tra cache';
          say(count ? 'Đã xóa cache. Tiến độ của bạn vẫn còn nguyên.' : 'Không có cache ngoại tuyến của game để xóa.');
          dialog.setAttribute('aria-describedby', 'restart-status');
          return;
        }
      }
      say('Đang tạo lại hành trình…');
      await withSaveLock(() => restartLocal(localStorage, guest.checked, epoch));
      say('Đã đặt lại. Đang về màn hình chính…');
      location.reload();
      restarting = true;
    } catch {
      say(clean && !cacheDone
        ? 'Chưa dọn xong cache. Tiến độ vẫn được giữ. Đóng các tab game khác rồi thử lại.'
        : 'Chưa đặt lại được hồ sơ. Kiểm tra quyền lưu trữ rồi thử lại.');
    } finally {
      if (!restarting) {
        pending = false;
        for (const control of buttons) control.removeAttribute('disabled');
        if (confirm.hidden) dialog.querySelector<HTMLButtonElement>('[data-dismiss]')!.focus();
      }
    }
  };
}
