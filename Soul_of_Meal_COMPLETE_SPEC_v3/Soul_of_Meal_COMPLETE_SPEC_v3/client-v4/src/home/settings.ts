import { normalize, pendingMix, prefsKey } from '../core/mix.ts';
import type { Settings } from '../core/mix.ts';
import { changeScore, musicScene, resumeMusic, setMusicSettings } from '../core/music.ts';
import { menuTone, musicMuted, muteKey, soundMode, tracks } from '../core/handheld.ts';
import type { Scene, SoundMode } from '../core/handheld.ts';
import type { Save, SaveStore } from '../core/save.ts';
import { offlineControls } from '../core/offline.ts';

const scenes = ['Màn hình chính', 'Làng', 'Rừng', 'Hành trình', 'Giao chiến', 'Boss', 'TCG', 'Auto Chess'];

const ui = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
export function setupAudio(getStore: () => SaveStore | undefined) {
  const dialog = ui<HTMLDialogElement>('sound-dialog');
  const track = ui<HTMLSelectElement>('sound-scene');
  const toggle = ui('music-toggle');
  const bgm = ui<HTMLInputElement>('bgm');
  const sfx = ui<HTMLInputElement>('sfx');
  const motion = ui<HTMLInputElement>('less-motion');
  const info = ui('sound-info');
  const status = ui('sound-message');
  const options = [...dialog.querySelectorAll<HTMLButtonElement>('[data-score]')];
  const modes = Object.entries(tracks);
  const preview = ui('play-track');
  let quiet = musicMuted();
  let mix = normalize();
  let pending = pendingMix();
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    pending = pendingMix() ?? pending;
    quiet = musicMuted();
  });
  let previewing = false;

  function refresh() {
    options.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.score === soundMode())));
    const handheld = soundMode() === 'handheld';
    info.textContent = handheld ? 'Tám bản nhạc mới với tiếng sáo, chuông, dây gảy và hiệu ứng điện tử.'
      : 'Nhạc nền và hiệu ứng gốc của Soul of Meal.';
    track.replaceChildren(...modes.map(([key, name], i) => new Option(handheld ? scenes[i] + ' · ' + name : scenes[i], key)));
    ui('sound-settings').querySelector('span')!.textContent = handheld ? 'RPG cầm tay' : 'Âm thanh';
  }
  function apply() {
    setMusicSettings(mix.music, quiet);
    const silent = quiet || !mix.music;
    toggle.setAttribute('aria-pressed', String(silent));
    toggle.title = silent ? 'Bật nhạc' : 'Tắt nhạc';
    toggle.setAttribute('aria-label', toggle.title);
    bgm.value = String(mix.music);
    sfx.value = String(mix.sfx);
    motion.checked = mix.reducedMotion;
    ui('game').toggleAttribute('data-reduced', mix.reducedMotion);
    for (const slider of [bgm, sfx]) slider.nextElementSibling!.textContent = slider.value + '%';
    preview.textContent = previewing && !silent ? 'Dừng nghe thử' : 'Nghe thử';
  }
  function warn() {
    status.hidden = false;
    status.textContent = 'Chưa ghi được cài đặt. Hãy kiểm tra dung lượng thiết bị.';
  }
  function mute(value: boolean) {
    quiet = value;
    try { localStorage.setItem(muteKey, String(value)); } catch { warn(); }
    apply();
    if (!quiet) resumeMusic(true);
  }
  async function write(store: SaveStore, change: Settings) {
    await store.transact(draft => {
      Object.assign(draft.settings, change);
      return { changed: true, value: null };
    });
    if (pending === change) {
      pending = undefined;
      try { localStorage.removeItem(prefsKey); } catch { /* Session only. */ }
    }
  }
  function persist() {
    pending = { ...mix };
    try { localStorage.setItem(prefsKey, JSON.stringify(pending)); } catch { warn(); }
    try {
      const store = getStore();
      if (store?.inspect().kind === 'ready') void write(store, pending).catch(warn);
    } catch { warn(); }
  }
  function playSample() {
    if (!mix.music) { mix.music = 55; persist(); }
    previewing = true;
    musicScene(track.value as Scene, true);
    mute(false);
  }
  function toggleMute() {
    const enable = quiet || !mix.music;
    if (!mix.music) { mix.music = 55; persist(); }
    mute(!enable);
  }
  options.forEach(button => button.addEventListener('click', () => {
    const scene = track.value;
    changeScore(button.dataset.score as SoundMode);
    refresh();
    track.value = scene;
    playSample();
  }));
  refresh();
  track.addEventListener('change', playSample);
  preview.addEventListener('click', () => {
    if (previewing && !quiet && mix.music) {
      previewing = false;
      setMusicSettings(mix.music, true);
      preview.textContent = 'Nghe thử';
    }
    else playSample();
  });
  toggle.addEventListener('click', toggleMute);
  for (const slider of [bgm, sfx]) {
    slider.addEventListener('input', () => {
      if (slider === bgm) {
        mix.music = Number(bgm.value);
        if (mix.music) mute(false);
      } else mix.sfx = Number(sfx.value);
      apply();
    });
    slider.addEventListener('change', () => {
      persist();
      if (slider === sfx) menuTone('reward', mix.sfx);
    });
  }
  motion.addEventListener('change', () => {
    mix.reducedMotion = motion.checked;
    apply();
    persist();
  });
  dialog.querySelector('.data-controls')!.insertAdjacentHTML('beforeend', offlineControls());
  ui('sound-settings').addEventListener('click', () => {
    status.hidden = true;
    apply();
    dialog.showModal();
  });
  dialog.addEventListener('close', () => {
    previewing = false;
    musicScene('login', true);
    apply();
  });
  document.addEventListener('click', event => {
    if (event.target instanceof Element && event.target.closest('#game button, #sound-dialog button, #world-dialog button, #world-menu, #world-map, #world-interact')) {
      menuTone('confirm', mix.sfx);
    }
  });
  return {
    sync(save?: Save) { mix = pending ?? normalize(save?.settings); apply(); },
    async flush(store: SaveStore) { if (pending) await write(store, pending); },
    music: { muted: () => quiet, toggle: toggleMute },
    reward: () => menuTone('reward', mix.sfx),
  };
}
