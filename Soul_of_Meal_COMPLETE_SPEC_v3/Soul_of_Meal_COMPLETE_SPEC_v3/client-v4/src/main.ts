import { browserSaveStore } from './core/save.ts';
import type { Save, SaveLoad, SaveStore } from './core/save.ts';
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

let store: SaveStore | undefined;
let current: SaveLoad | undefined;
let busy = false;

function message(text = '') {
  feedback.textContent = text;
  feedback.hidden = !text;
}

function showTitle(moveFocus = false) {
  game.dataset.scene = 'title';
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
  game.dataset.scene = 'village';
  title.textContent = 'Làng Khởi Vị';
  detail.textContent = save.profile.name;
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
