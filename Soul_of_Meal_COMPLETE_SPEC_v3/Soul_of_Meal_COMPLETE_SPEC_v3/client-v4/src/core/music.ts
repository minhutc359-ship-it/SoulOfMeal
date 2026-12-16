import { MusicCrossfade } from '../../../client/src/core/musicCrossfade.js';
import tracks from '../../../client/assets/audio/soundtracks.json';

import { handheldTrack, selectSoundMode, soundMode } from './handheld.ts';
import type { SoundMode, Scene } from './handheld.ts';
type Track = { audio: HTMLAudioElement; fadeGain: number; failed: boolean };
const urls = import.meta.glob<string>('../../../client/assets/audio/sound_track/*.mp3', {
  eager: true, query: '?url', import: 'default',
});
const mixer = new MusicCrossfade({ duration: 420 });
const sceneDelayMs = 650;
let scene: Scene = 'login';
let current: Track | undefined;
let startTimer: number | undefined;
let unlocked = false;
let volume = .65;
let muted = false;
let blocked = false;

let accentTimer:number|undefined;
function gain() { return muted ? 0 : volume * (accentTimer===undefined?.62:.33); }
export function focusCue() {
  if(!current || muted || document.hidden)return;
  window.clearTimeout(accentTimer);
  accentTimer=window.setTimeout(()=>{
    accentTimer=undefined;
    if(current)current.audio.volume=gain()*current.fadeGain;
  },660);
  current.audio.volume=gain()*current.fadeGain;
}

function stop() {
  window.clearTimeout(startTimer);
  startTimer = undefined;
  mixer.finish();
  blocked = false;
  if (!current) return;
  const { audio } = current;
  current = undefined;
  audio.pause();
  audio.removeAttribute('src');
  audio.load();
}

function play(track: Track) {
  if (track.failed) return;
  void track.audio.play().then(() => {
    if (current === track) blocked = false;
  }).catch(error => {
    if (current === track) blocked = error?.name === 'NotAllowedError';
  });
}

function schedule(immediate = false) {
  if (!unlocked || document.hidden || !gain()) return;
  if (current) {
    current.audio.volume = gain() * current.fadeGain;
    if (immediate && blocked) play(current);
    return;
  }
  if (!immediate && startTimer !== undefined) return;
  window.clearTimeout(startTimer);
  const start = () => {
    startTimer = undefined;
    const url = handheldTrack(scene) ?? urls[`../../../client/assets/audio/${tracks[scene]}`];
    if (!url || document.hidden || !gain()) return;
    const audio = new Audio();
    audio.preload = 'none';
    audio.loop = true;
    audio.dataset.scene = scene;
    const track = { audio, fadeGain: 1, failed: false };
    audio.addEventListener('error', () => { track.failed = true; }, { once: true });
    audio.src = url;
    current = track;
    mixer.start(undefined, track, gain, () => {});
    play(track);
  };
  if (immediate) start();
  else startTimer = window.setTimeout(start, sceneDelayMs);
}

export function changeScore(mode: SoundMode) {
  if (mode === soundMode()) return;
  selectSoundMode(mode);
  musicScene(scene, true, true);
}

export function musicScene(next: Scene, crossfade = false, refresh = false) {
  if (next === scene && !refresh) return;
  scene = next;
  const url = handheldTrack(scene) ?? urls[`../../../client/assets/audio/${tracks[scene]}`];
  if (crossfade && current && !current.failed && url && !document.hidden && gain()) {
    const old = current;
    const audio = new Audio(url);
    audio.loop = true;
    audio.dataset.scene = scene;
    const track = { audio, fadeGain: 0, failed: false };
    audio.addEventListener('error', () => { track.failed = true; }, { once: true });
    current = track;
    mixer.start(old, track, gain, () => {
      if (old.fadeGain === 0 && old.audio.paused) {
        old.audio.removeAttribute('src');
        old.audio.load();
      }
    });
    play(track);
    return;
  }
  stop();
  schedule();
}

export function setMusicSettings(value: unknown, quiet: boolean) {
  volume = typeof value === 'number' ? Math.max(0, Math.min(100, value)) / 100 : .65;
  muted = quiet;
  if (gain() === 0) stop();
  else schedule();
}

export function resumeMusic(immediate = false) {
  unlocked = true;
  schedule(immediate);
}

function retryBlocked(event: Event) {
  if (!blocked || !current || event.target instanceof Element && event.target.closest('#cutscene-skip, [data-display]')) return;
  if (!document.hidden && gain()) play(current);
}

window.addEventListener('pointerdown', retryBlocked);
window.addEventListener('keydown', retryBlocked);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stop();
  else schedule();
});
