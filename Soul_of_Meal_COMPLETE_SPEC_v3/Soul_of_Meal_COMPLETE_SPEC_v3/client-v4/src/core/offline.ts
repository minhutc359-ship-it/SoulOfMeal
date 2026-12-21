import { enableOfflinePractice, inspectOfflinePractice } from '../../../client/src/core/offlinePractice.js';

type OfflineEnvironment = Pick<typeof globalThis, 'isSecureContext' | 'navigator' | 'location' | 'caches' | 'fetch'>;

let pending = false;
export const downloadingOffline = () => pending;

const env: OfflineEnvironment = {
  isSecureContext,
  navigator,
  location,
  caches: globalThis.caches,
  fetch: (input: RequestInfo | URL, options?: RequestInit) => fetch(input, { ...options, credentials: 'same-origin' }),
};

// The shared JavaScript helpers default to globalThis and use only these five APIs.
const inspect = inspectOfflinePractice as (environment: OfflineEnvironment) => ReturnType<typeof inspectOfflinePractice>;
const install = enableOfflinePractice as (environment: OfflineEnvironment) => ReturnType<typeof enableOfflinePractice>;

export function offlineControls() {
  if (!import.meta.env.PROD || !env.navigator.serviceWorker || !env.caches || !env.isSecureContext) return '';
  return `<div class="offline-setting">
    <button type="button" class="secondary" data-offline-download>Tải chơi ngoại tuyến</button>
    <p data-offline-message role="status" hidden></p>
  </div>`;
}

export function initOffline() {
  if (!import.meta.env.PROD || !env.navigator.serviceWorker || !env.caches || !env.isSecureContext) return;
  void env.navigator.serviceWorker.getRegistration().then(registration => registration?.update()).catch(() => {});
  document.addEventListener('click', async event => {
    const button = event.target instanceof Element && event.target.closest<HTMLButtonElement>('[data-offline-download]');
    if (!button || pending) return;
    const status = button.parentElement!.querySelector<HTMLElement>('[data-offline-message]')!;
    pending = button.disabled = true;
    status.hidden = false;
    status.textContent = 'Đang kiểm tra gói ngoại tuyến…';
    try {
      const state = await inspect(env);
      if (!state.supported) throw Error('Gói chưa sẵn sàng. Hãy kiểm tra kết nối và thử lại.');
      if (!state.ready) status.textContent = `Đang tải gói chơi ${Math.ceil(state.bytes / 1_000_000)} MB…`;
      const previous = (await env.navigator.serviceWorker.getRegistration(state.scope))?.active;
      const result = await install(env);
      if (result?.waiting && !previous) {
        await env.navigator.serviceWorker.ready;
        if (!(await inspect(env)).ready) throw Error('Gói chưa tải đủ. Hãy thử lại khi có mạng.');
      }
      status.textContent = result?.waiting && previous
        ? 'Gói mới đã tải xong. Đóng các tab Soul of Meal rồi mở lại để dùng bản mới.'
        : 'Đã sẵn sàng chơi ngoại tuyến trên thiết bị này. Nhạc nền dùng kết nối mạng.';
    } catch (error) {
      status.textContent = error instanceof Error ? error.message : 'Chưa tải được gói ngoại tuyến.';
    } finally { pending = button.disabled = false; }
  });
}
