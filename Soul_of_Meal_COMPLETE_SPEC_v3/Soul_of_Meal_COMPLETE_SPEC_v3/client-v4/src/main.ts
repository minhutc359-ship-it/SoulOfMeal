import { browserSaveStore } from './core/save.ts';
import type { SaveLoad, SaveStore } from './core/save.ts';
import { musicScene, resumeMusic, setMusicSettings } from './core/music.ts';
import { initOffline, offlineControls } from './core/offline.ts';
import { initDisplay } from './core/display.ts';
import './style.css';

const landscapeForTouch = initDisplay();
const adventureQA = import.meta.env.DEV && new URL(location.href).searchParams.get('qa') === 'adventure';
initOffline();

function element<T extends HTMLElement>(id: string) {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing element: ${id}`);
  return node as T;
}

const game = element('game');
const title = element('scene-title');
const detail = element('scene-detail');
const feedback = element('feedback');
const open = element<HTMLButtonElement>('open-save');
const openTower = element<HTMLButtonElement>('open-tower');
const exportButton = element<HTMLButtonElement>('export-save');
const reset = element<HTMLButtonElement>('reset-save');
const retry = element<HTMLButtonElement>('retry-save');
const dialog = element<HTMLDialogElement>('reset-dialog');
const adventure = element('adventure-screen');
const tower = element('tower-screen');
element('title-actions').insertAdjacentHTML('afterend', offlineControls());
let disposeScene: (() => void) | undefined;

let store: SaveStore | undefined;
let current: SaveLoad | undefined;
let busy = false;
const muteKey = 'soul-of-meal.v4.music-muted';
let quiet = false;
try { quiet = localStorage.getItem(muteKey) === 'true'; } catch { /* Device storage may be unavailable. */ }
const musicToggle = element<HTMLButtonElement>('music-toggle');

function updateMusicButton() {
  musicToggle.setAttribute('aria-pressed', String(quiet));
  musicToggle.textContent = quiet ? 'Bật nhạc' : 'Tắt nhạc';
}

function message(text = '') {
  feedback.textContent = text;
  feedback.hidden = !text;
}

function showTitle(moveFocus = false) {
  musicScene('login');
  title.textContent = 'Vạn Vị Chi Giới';
  message();
  try {
    store ??= browserSaveStore();
    current = store.inspect();
  } catch {
    current = undefined;
    message('Trình duyệt chưa cho phép truy cập dữ liệu lưu. Hãy kiểm tra cài đặt lưu trữ rồi thử lại.');
  }
  setMusicSettings(current && 'save' in current ? current.save.settings.music : 70, quiet);
  updateMusicButton();
  const kind = current?.kind;
  open.hidden = !adventureQA || !kind || kind === 'damaged';
  open.disabled = false;
  openTower.disabled = !kind || kind === 'damaged';
  open.textContent = kind === 'empty' ? 'Bắt đầu' : kind === 'legacy' ? 'Nhập hồ sơ V3.2' : 'Tiếp tục';
  retry.hidden = Boolean(kind);
  exportButton.hidden = !kind || kind === 'empty';
  reset.hidden = kind !== 'damaged';
  openTower.textContent = !adventureQA && kind === 'legacy' ? 'Nhập hồ sơ và vào Tháp' : 'Tháp Linh Hồn';
  detail.textContent = kind === 'damaged'
    ? 'Hồ sơ trên thiết bị bị lỗi. Bạn có thể tải bản sao trước khi tạo lại.'
    : kind === 'backup' ? 'Có thể khôi phục hồ sơ V4 từ bản sao gần nhất.'
    : kind === 'legacy' ? 'Đã tìm thấy hồ sơ V3.2 trên thiết bị này.'
    : 'Mỗi món ăn đều mang một linh hồn.';
  if (moveFocus) title.focus();
}

async function openSave(action: 'continue' | 'new' | 'reset', next: 'adventure' | 'tower' = 'tower') {
  if (!store || !current || busy) return;
  const kind = current.kind;
  busy = true;
  open.disabled = reset.disabled = openTower.disabled = true;
  try {
    const save = await store.open(action);
    const notice = action === 'continue' && kind === 'legacy'
      ? 'Đã nhập hồ sơ. Các trận V3.2 đang dở nằm trong bản sao lưu.'
      : action === 'continue' && kind === 'backup' ? 'Đã khôi phục từ bản sao lưu.' : '';
    setMusicSettings(save.settings.music, quiet);
    const displayMusic = { muted: () => quiet, toggle: toggleMusic };
    if (!adventureQA || next === 'tower') {
      const { mountTower } = await import('./tower/entry.ts');
      game.hidden = true;
      tower.hidden = false;
      disposeScene = mountTower(tower, store, returnToTitle, displayMusic);
    } else {
      const { mountAdventure } = await import('./adventure/entry.ts');
      game.hidden = true;
      adventure.hidden = false;
      disposeScene = mountAdventure(adventure, store, returnToTitle, displayMusic, notice);
    }
    resumeMusic();
  } catch {
    returnToTitle();
    message('Chưa mở được hành trình. Hãy kiểm tra dung lượng lưu rồi thử lại.');
  } finally {
    busy = false;
    open.disabled = reset.disabled = openTower.disabled = false;
  }
}

open.addEventListener('click', () => void openSave(current?.kind === 'empty' ? 'new' : 'continue', 'adventure'));
openTower.addEventListener('click', () => {
  landscapeForTouch();
  void openSave(current?.kind === 'empty' ? 'new' : 'continue', 'tower');
});
reset.addEventListener('click', () => {
  dialog.returnValue = '';
  dialog.showModal();
});
dialog.addEventListener('close', () => { if (dialog.returnValue === 'reset') void openSave('reset', adventureQA ? 'adventure' : 'tower'); });
retry.addEventListener('click', () => showTitle());
exportButton.addEventListener('click', () => {
  if (!store) return;
  try {
    const url = URL.createObjectURL(new Blob([store.exportData()], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'soul-of-meal-sao-luu.json';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    message('Chưa tải được bản sao lưu. Hãy thử lại.');
  }
});
showTitle();

function returnToTitle() {
  disposeScene?.();
  disposeScene = undefined;
  adventure.hidden = tower.hidden = true;
  game.hidden = false;
  showTitle(true);
}

function toggleMusic() {
  quiet = !quiet;
  try { localStorage.setItem(muteKey, String(quiet)); } catch { /* Session mute still applies. */ }
  updateMusicButton();
  const currentSave = store?.inspect();
  setMusicSettings(currentSave && 'save' in currentSave ? currentSave.save.settings.music : 70, quiet);
  if (!quiet) resumeMusic(true);
}
musicToggle.addEventListener('click', toggleMusic);

if (import.meta.env.VITE_STRATEGY_PREVIEW === '1') {
  document.querySelectorAll<HTMLAnchorElement>('[data-strategy-door]').forEach(link => { link.hidden = false; });
}
