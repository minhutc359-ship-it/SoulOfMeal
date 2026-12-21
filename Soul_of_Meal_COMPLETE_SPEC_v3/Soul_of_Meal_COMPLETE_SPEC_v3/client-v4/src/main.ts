import { isRecord } from './core/contracts.ts';
import { browserSaveStore, LEGACY_KEY } from './core/save.ts';
import type { SaveLoad, SaveStore } from './core/save.ts';
import { musicScene, resumeMusic } from './core/music.ts';
import { initOffline } from './core/offline.ts';
import { initDisplay } from './core/display.ts';
import { initRestart } from './home/restart.ts';
import { setupAudio } from './home/settings.ts';
import { claimTask, strategyStamps, tasks, taskState } from './home/missions.ts';
import type { Activity } from './adventure/world-layout.ts';
import './style.css';
import './home/feast.css';

const landscapeForTouch = initDisplay();
const combined = import.meta.env.VITE_STRATEGY_PREVIEW === '1';
initOffline();

function element<T extends HTMLElement = HTMLElement>(id: string) {
  const node = document.getElementById(id);
  if (!node) throw new Error('Missing element ' + id);
  return node as T;
}
const game = element('game');
const title = element('scene-title');
const embers = game.querySelector('.embers');
if (embers) for (let i = 0; i < 19; i++) {
  const glint = document.createElement('i');
  glint.style.cssText = `left:${(i*43+4)%98}%;top:${(i*33+7)%100}%;animation-delay:-${i*.73}s`;
  embers.append(glint);
}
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
const ledger = element<HTMLDialogElement>('mission-dialog');
const missions = element<HTMLButtonElement>('missions');
const doors = [...game.querySelectorAll<HTMLButtonElement>('[data-door]')];
const more = element<HTMLButtonElement>('more-games');
const activities = element<HTMLDialogElement>('activity-list');
const controls = [open, openTower, missions, more, reset, ...doors];
const purse = game.querySelector<HTMLElement>('.purse')!;
const data = document.querySelector<HTMLElement>('#device .data-controls')!;
const number = new Intl.NumberFormat('vi-VN');
let disposeScene: (() => void) | undefined;
let store: SaveStore | undefined;
let current: SaveLoad | undefined;
let busy = false;
const audio = setupAudio(() => store);
type Door = 'adventure' | 'tower' | 'training' | 'challenge' | 'banquet' | Activity;
const board = [
  ['banquet','Tiệc sắc màu','Ghép bộ ba để lấy nguyên liệu nấu canh.', 'kitchen'],
  ['festival','Sân lễ hội','Thủ cổng làng hoặc chơi Pinball Hỏa Linh.', 'festival'],
  ['survival','Sinh tồn','Né quái, lên cấp và chọn kỹ năng.', 'survival'],
  ['challenge','Thử thách Boss','Tập né đòn hoặc lập kỷ lục.', 'arena'],
  ['garden','Vườn làng','Gieo hạt và thu hoạch rau củ.', 'garden'],
  ['fishing','Bến cá','Thả câu ở sông Lam và suối Diệp.', 'dock'],
  ['kitchen','Bếp làng','Nấu món ăn từ nguyên liệu trong túi.', 'kitchen'],
  ['bag','Túi đồ','Rèn đồ, chọn Vị Linh và gói cơm lên Tháp.', 'shop'],
  ['restaurant','Quán Vạn Vị','Dọn món cho khách để kiếm vàng.', 'shop'],
] as const;
for (const [door, label, intro, scene] of board) {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.visit = door;
  button.className = scene;
  button.innerHTML = '<b></b><span></span>';
  button.firstElementChild!.textContent = label;
  button.lastElementChild!.textContent = intro;
  button.addEventListener('click', () => {
    activities.close();
    launch(door);
  });
  element('activity-doors').append(button);
}
const nextQuest=document.createElement('button');
nextQuest.className='lilia-route';
nextQuest.innerHTML='<b></b><span></span>';
element('activity-doors').prepend(nextQuest);
more.addEventListener('click', async () => {
  activities.showModal();
  const snapshot=store?.inspect();
  let next:Door='garden';
  let title='Chiếc bát mất tên',objective='Trồng hành lá và nấm hương để nấu canh cho Lilia.';
  if(snapshot && 'save' in snapshot) {
    try {
      const {guidance}=await import('./village/supper.ts');
      const [name,hint,route]=guidance(snapshot.save);
      title=name;next=route;
      objective=route==='garden'?'Trồng hành lá và nấm hương để nấu canh.':route==='tower' && !snapshot.save.quest.liliaReturned && !snapshot.save.quest.supperGuest?'Lên Tháp với bữa cơm làng.':route==='bag' && !snapshot.save.quest.stoneInvitation?'Xem hành trang và món đã nấu.':hint;
    } catch {objective='Mở Vườn làng để bắt đầu.';}
  }
  nextQuest.firstElementChild!.textContent=title;
  nextQuest.lastElementChild!.textContent=objective;
  nextQuest.onclick=()=>{activities.close();launch(next);};
});

function message(text = '') {
  feedback.textContent = text;
  feedback.hidden = !text;
}
function stamps() {
  try { return strategyStamps(JSON.parse(localStorage.getItem(LEGACY_KEY) ?? 'null')); }
  catch { return strategyStamps(null); }
}
const visibleTasks = tasks.filter(task => combined || !['tcg','chess'].includes(task.id));
function showTitle(moveFocus = false) {
  musicScene('login');
  message();
  try {
    store ??= browserSaveStore();
    current = store.inspect();
  } catch {
    current = undefined;
    message('Trình duyệt chưa cho phép truy cập dữ liệu lưu. Hãy kiểm tra cài đặt lưu trữ rồi thử lại.');
  }
  const save = current && 'save' in current ? current.save : undefined;
  audio.sync(save);
  const kind = current?.kind;
  const needsRepair = !kind || kind === 'damaged';
  element('title-actions').hidden = needsRepair;
  controls.forEach(button => button.disabled = button !== reset && needsRepair);
  const label = kind === 'empty' ? 'Bắt đầu' : kind === 'legacy' ? 'Nhập hồ sơ V3.2' : 'Tiếp tục';
  element('journey-action').textContent = label;
  open.setAttribute('aria-label', label);
  open.setAttribute('aria-description', 'Hồi ức Vị Linh · Sáu chương truyện');
  const tower = save?.modes.infiniteTower;
  const run = isRecord(tower) && isRecord(tower.runs) ? tower.runs.adventure : null;
  const checkpoint = isRecord(run) && isRecord(run.checkpoint) ? run.checkpoint.floor : null;
  const floor = isRecord(run) ? run.ended ? checkpoint ?? 1 : run.floor : null;
  element('tower-action').textContent = isRecord(run) && Number.isSafeInteger(floor)
    ? (run.ended ? 'Về mốc' : isRecord(run.roads) && run.roads.here==='town' ? 'Trong làng' : 'Tiếp tục') + ' · Tầng ' + floor : 'Làng Ẩm Thực · Tầng 1';
  retry.hidden = Boolean(kind);
  exportButton.hidden = !kind || kind === 'empty';
  (needsRepair ? element('repair') : data).prepend(exportButton);
  reset.hidden = kind !== 'damaged';
  detail.textContent = kind === 'damaged'
    ? 'Hồ sơ trên thiết bị bị lỗi. Bạn có thể tải bản sao trước khi tạo lại.'
    : kind === 'backup' ? 'Có thể khôi phục hồ sơ V4 từ bản sao gần nhất.'
    : kind === 'legacy' ? 'Đã tìm thấy hồ sơ V3.2 trên thiết bị này.' : '';
  detail.hidden = !detail.textContent;
  purse.hidden = !save;
  if (save) {
    element('balance').textContent = number.format(save.profile.gold);
    element('balance').title = 'Vàng';
    element('essence').textContent = number.format(save.profile.essence);
    element('essence').title = 'Tinh hoa';
  }
  const completed = stamps();
  missions.toggleAttribute('data-reward', !!save && visibleTasks.some(t => taskState(save, t, completed) === 'ready'));
  if (moveFocus) title.focus();
}

async function openSave(next: Door, resetProfile = false) {
  if (!store || !current || busy) return;
  const kind = current.kind;
  busy = true;
  controls.forEach(button => button.disabled = true);
  game.setAttribute('aria-busy','true');
  resumeMusic();
  try {
    const save = await store.open(resetProfile ? 'reset' : kind === 'empty' ? 'new' : 'continue');
    audio.sync(save);
    await audio.flush(store);
    const notice = !resetProfile && kind === 'legacy'
      ? 'Đã nhập hồ sơ. Các trận V3.2 đang dở nằm trong bản sao lưu.'
      : !resetProfile && kind === 'backup' ? 'Đã khôi phục từ bản sao lưu.' : '';
    if (next === 'banquet') {
      const { mountKitchen } = await import('./banquet/entry.ts');
      musicScene('village');
      game.hidden = true;
      adventure.hidden = false;
      disposeScene = mountKitchen(adventure, store, returnToTitle);
    } else if (next === 'tower') {
      const { mountTower } = await import('./tower/entry.ts');
      game.hidden = true;
      tower.hidden = false;
      disposeScene = mountTower(tower, store, returnToTitle, audio.music, () => { returnToTitle(); launch('bag'); });
    } else {
      const { mountAdventure } = await import('./adventure/entry.ts');
      game.hidden = true;
      adventure.hidden = false;
      disposeScene = mountAdventure(adventure, store, returnToTitle, audio.music, notice, next, () => { returnToTitle(); launch('tower'); });
    }
  } catch {
    returnToTitle();
    message('Chưa mở được hành trình. Hãy kiểm tra kết nối và dung lượng lưu rồi thử lại.');
  } finally {
    busy = false;
    game.removeAttribute('aria-busy');
    if (game.hidden) controls.forEach(button => button.disabled = false);
  }
}

function launch(door: Door) {
  if (door === 'tower') landscapeForTouch();
  void openSave(door);
}
open.addEventListener('click', () => launch('adventure'));
openTower.addEventListener('click', () => launch('tower'));
doors.forEach(button => button.addEventListener('click', () => launch(button.dataset.door as Door)));
reset.addEventListener('click', () => {
  dialog.returnValue = '';
  dialog.showModal();
});
dialog.addEventListener('close', () => { if (dialog.returnValue === 'reset') void openSave('adventure', true); });
retry.addEventListener('click', () => showTitle());
function downloadSave() {
  if (!store) return false;
  try {
    const url = URL.createObjectURL(new Blob([store.exportData()], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'soul-of-meal-sao-luu.json';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}
exportButton.addEventListener('click', () => {
  if (!downloadSave()) message('Chưa tải được bản sao lưu. Hãy thử lại.');
});
initRestart(combined, downloadSave, () => busy);

function missionList() {
  const save = current && 'save' in current ? current.save : undefined;
  const completed = stamps();
  const rows = element('mission-rows');
  rows.replaceChildren();
  for (const task of visibleTasks) {
    const state = save ? taskState(save, task, completed) : 'open';
    const row = document.createElement('div');
    row.dataset.state = state;
    row.innerHTML = '<div><b></b><p></p></div><button type="button"></button>';
    row.querySelector('b')!.textContent = task.name;
    row.querySelector('p')!.textContent = task.goal;
    const button = row.querySelector('button')!;
    button.textContent = state === 'claimed' ? 'Đã nhận' : state === 'ready' ? 'Nhận ' + task.gold + ' vàng' : 'Đi ngay';
    button.disabled = state === 'claimed';
    button.addEventListener('click', async () => {
      if (state === 'open') {
        ledger.close();
        if (task.door === 'chess' || task.door === 'tcg') location.href = './strategy/client/index.html?mode=' + task.door;
        else launch(task.door);
        return;
      }
      if (!store || busy || state !== 'ready') return;
      busy = button.disabled = true;
      const info = element('mission-feedback');
      try {
        if (current?.kind === 'legacy' || current?.kind === 'backup') await store.open('continue');
        const earned = await claimTask(store, task.id, stamps);
        if (earned) audio.reward();
        info.textContent = earned ? task.name + ' · +' + earned + ' vàng' : 'Nhiệm vụ đã được cập nhật.';
        showTitle();
        missionList();
      } catch { info.textContent = 'Chưa lưu được phần thưởng. Vui lòng thử lại.'; button.disabled = false; }
      finally { busy = false; }
    });
    rows.append(row);
  }
}
missions.addEventListener('click', () => {
  showTitle();
  missionList();
  element('mission-feedback').textContent = '';
  ledger.showModal();
});
function returnToTitle() {
  disposeScene?.();
  disposeScene = undefined;
  adventure.hidden = tower.hidden = true;
  game.hidden = false;
  showTitle(true);
}

if (combined) {
  game.dataset.combined = 'true';
  game.querySelectorAll<HTMLAnchorElement>('[data-strategy-door]').forEach(link => { link.hidden = false; });
}
window.addEventListener('pageshow', event => { if (event.persisted && !game.hidden) showTitle(); });
showTitle();
