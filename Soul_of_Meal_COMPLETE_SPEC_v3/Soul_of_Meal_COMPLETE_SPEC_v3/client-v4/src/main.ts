import { browserSaveStore } from './core/save.ts';
import type { Save, SaveLoad, SaveStore } from './core/save.ts';
import { musicScene, resumeMusic, setMusicSettings } from './core/music.ts';
import { spiritSplash } from './collection/data.ts';
import './style.css';

function element<T extends HTMLElement>(id: string) {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing element: ${id}`);
  return node as T;
}

const game = element('game');
const title = element('scene-title');
const detail = element('scene-detail');
const profile = element<HTMLDListElement>('profile');
const feedback = element('feedback');
const open = element<HTMLButtonElement>('open-save');
const exportButton = element<HTMLButtonElement>('export-save');
const reset = element<HTMLButtonElement>('reset-save');
const retry = element<HTMLButtonElement>('retry-save');
const dialog = element<HTMLDialogElement>('reset-dialog');
const titleActions = element('title-actions');
const hubActions = element('hub-actions');
const adventure = element('adventure-screen');
let disposeScene: (() => void) | undefined;

let store: SaveStore | undefined;
let current: SaveLoad | undefined;
let busy = false;
let quiet = false;
window.addEventListener('pointerdown', resumeMusic, { once: true });
window.addEventListener('keydown', resumeMusic, { once: true });

function message(text = '') {
  feedback.textContent = text;
  feedback.hidden = !text;
}

function showTitle(moveFocus = false) {
  musicScene('login');
  game.dataset.scene = 'title';
  element('hub-lead').hidden = true;
  title.textContent = 'Vạn Vị Chi Giới';
  titleActions.hidden = false;
  hubActions.hidden = true;
  profile.hidden = true;
  message();
  try {
    store ??= browserSaveStore();
    current = store.inspect();
  } catch {
    current = undefined;
    message('Trình duyệt chưa cho phép truy cập dữ liệu lưu. Hãy kiểm tra cài đặt lưu trữ rồi thử lại.');
  }
  const kind = current?.kind;
  open.hidden = !kind || kind === 'damaged';
  open.disabled = false;
  open.textContent = kind === 'empty' ? 'Bắt đầu' : kind === 'legacy' ? 'Nhập hồ sơ V3.2' : 'Tiếp tục';
  retry.hidden = Boolean(kind);
  exportButton.hidden = !kind || kind === 'empty';
  reset.hidden = kind !== 'damaged';
  detail.textContent = kind === 'damaged'
    ? 'Hồ sơ trên thiết bị bị lỗi. Bạn có thể tải bản sao trước khi tạo lại.'
    : kind === 'backup' ? 'Có thể khôi phục hồ sơ V4 từ bản sao gần nhất.'
    : kind === 'legacy' ? 'Đã tìm thấy hồ sơ V3.2 trên thiết bị này.'
    : 'Mỗi món ăn đều mang một linh hồn.';
  if (moveFocus) title.focus();
}

function showHub(save: Save, notice: string) {
  musicScene('village');
  setMusicSettings(save.settings.music, quiet);
  const hero = element<HTMLImageElement>('hub-lead');
  const art = spiritSplash(save.collection[0] ?? 'chr_bunbo_holinh');
  if (art) hero.src = art;
  hero.hidden = !art;
  game.dataset.scene = 'village';
  title.textContent = 'Làng Khởi Vị';
  detail.textContent = save.profile.name;
  element('enter-village').querySelector('span')!.textContent = save.quest.forestMemory === 'completed'
    ? 'Tiếp tục hành trình' : 'Vào làng';
  titleActions.hidden = true;
  hubActions.hidden = false;
  profile.hidden = false;
  const entries: [string, number][] = [
    ['Cấp', save.profile.level], ['Vàng', save.profile.gold],
    ['Tinh hoa', save.profile.essence], ['Vị Linh', save.collection.length],
  ];
  const format = new Intl.NumberFormat('vi-VN');
  profile.replaceChildren(...entries.map(([label, value]) => {
    const group = document.createElement('div');
    const term = document.createElement('dt');
    const description = document.createElement('dd');
    term.textContent = label;
    description.textContent = format.format(value);
    group.append(term, description);
    return group;
  }));
  message(notice);
  title.focus();
}

async function openSave(action: 'continue' | 'new' | 'reset') {
  if (!store || !current || busy) return;
  const kind = current.kind;
  busy = true;
  open.disabled = reset.disabled = true;
  try {
    const save = await store.open(action);
    const notice = action === 'continue' && kind === 'legacy'
      ? 'Đã nhập hồ sơ. Các trận V3.2 đang dở nằm trong bản sao lưu.'
      : action === 'continue' && kind === 'backup' ? 'Đã khôi phục từ bản sao lưu.' : '';
    showHub(save, notice);
    resumeMusic();
  } catch {
    showTitle();
    message('Chưa lưu được hồ sơ. Hãy kiểm tra dung lượng trình duyệt rồi thử lại.');
  } finally {
    busy = false;
    open.disabled = reset.disabled = false;
  }
}

open.addEventListener('click', () => void openSave(current?.kind === 'empty' ? 'new' : 'continue'));
reset.addEventListener('click', () => {
  dialog.returnValue = '';
  dialog.showModal();
});
dialog.addEventListener('close', () => { if (dialog.returnValue === 'reset') void openSave('reset'); });
retry.addEventListener('click', () => showTitle());
element('back-to-title').addEventListener('click', () => showTitle(true));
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

async function enterMode(mode: 'village' | 'practice' | 'festival' | 'life' | 'challenge' | 'survival' | 'collection' | 'summon') {
  if (!store || busy) return;
  const saves = store;
  busy = true;
  message('Đang tải khu vực…');
  function returnToHub(save: Save) {
    disposeScene?.();
    disposeScene = undefined;
    adventure.hidden = true;
    game.hidden = false;
    showHub(save, '');
  }
  try {
    if (mode === 'collection' || mode === 'summon') {
      const { mountCollection } = await import('./collection/entry.ts');
      game.hidden = true;
      adventure.hidden = false;
      disposeScene = mountCollection(adventure, saves, mode === 'summon' ? 'summon' : 'spirits', returnToHub);
    } else if (mode === 'festival') {
      const { mountArcade } = await import('./arcade/entry.ts');
      game.hidden = true;
      adventure.hidden = false;
      disposeScene = mountArcade(adventure, saves, returnToHub);
    } else if (mode === 'life') {
      const { mountVillage } = await import('./village/entry.ts');
      game.hidden = true;
      adventure.hidden = false;
      disposeScene = mountVillage(adventure, saves, returnToHub);
    } else if (mode === 'survival') {
      const { mountSurvival } = await import('./survival/entry.ts');
      musicScene('adventure_battle');
      game.hidden = true;
      adventure.hidden = false;
      disposeScene = mountSurvival(adventure, saves, returnToHub);
    } else {
      const { mountAdventure } = await import('./adventure/entry.ts');
      game.hidden = true;
      adventure.hidden = false;
      disposeScene = mountAdventure(adventure, saves, mode === 'practice' ? 'training' : mode, returnToHub);
    }
  } catch {
    adventure.hidden = true;
    game.hidden = false;
    message('Chưa tải được khu vực. Hãy thử mở lại.');
  } finally { busy = false; }
}

element('enter-village').addEventListener('click', () => void enterMode('village'));
element('enter-practice').addEventListener('click', () => void enterMode('practice'));
element('enter-festival').addEventListener('click', () => void enterMode('festival'));

element('enter-village-life').addEventListener('click', () => void enterMode('life'));
element('enter-boss').addEventListener('click', () => void enterMode('challenge'));
element('enter-survival').addEventListener('click', () => void enterMode('survival'));


element('enter-library').addEventListener('click', async () => {
  if (busy) return;
  busy = true;
  try {
    const { openFxGallery } = await import('./fx/gallery.js');
    openFxGallery();
  } catch {
    message('Chưa mở được thư viện hiệu ứng. Hãy thử lại.');
  } finally { busy = false; }
});


element('enter-collection').addEventListener('click', () => void enterMode('collection'));
element('enter-summon').addEventListener('click', () => void enterMode('summon'));
element('music-toggle').addEventListener('click', event => {
  quiet = !quiet;
  const button = event.currentTarget as HTMLButtonElement;
  button.setAttribute('aria-pressed', String(quiet));
  button.textContent = quiet ? 'Bật nhạc' : 'Tắt nhạc';
  const currentSave = store?.inspect();
  setMusicSettings(currentSave && 'save' in currentSave ? currentSave.save.settings.music : 70, quiet);
  if (!quiet) resumeMusic();
});
