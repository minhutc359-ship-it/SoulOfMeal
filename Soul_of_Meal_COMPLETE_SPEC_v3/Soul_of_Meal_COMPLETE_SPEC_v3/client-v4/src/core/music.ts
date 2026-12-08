import { MusicCrossfade } from '../../../client/src/core/musicCrossfade.js';
import tracks from '../../../client/assets/audio/soundtracks.json';

type Scene = keyof typeof tracks;
type Track = { audio: HTMLAudioElement; fadeGain: number; failed: boolean };
const urls = import.meta.glob<string>('../../../client/assets/audio/sound_track/*.mp3', {
  eager: true, query: '?url', import: 'default',
});
const mixer = new MusicCrossfade();
let scene: Scene = 'login';
let current: Track | undefined;
let unlocked = false;
let volume = .65;
let muted = false;

function gain() { return muted ? 0 : volume * .62; }

export function musicScene(next: Scene) {
  if (next !== scene) {
    scene = next;
    if (unlocked) play();
  }
}

function play() {
  const url = urls[`../../../client/assets/audio/${tracks[scene]}`];
  if (!url) return;
  if (current?.audio.dataset.scene !== scene) {
    const previous = current;
    const audio = new Audio(url);
    audio.loop = true;
    audio.dataset.scene = scene;
    const track = { audio, fadeGain: 1, failed: false };
    audio.addEventListener('error', () => { track.failed = true; }, { once: true });
    current = track;
    audio.volume = gain();
    if (previous && gain() && !document.hidden) mixer.start(previous, track, gain, () => {});
    else {
      mixer.finish();
      previous?.audio.pause();
    }
  }
  if (document.hidden || !gain()) {
    mixer.finish();
    current.audio.pause();
    return;
  }
  current.audio.volume = gain() * current.fadeGain;
  if (current.audio.paused && !current.failed) void current.audio.play().catch(() => {});
}

export function setMusicSettings(value: unknown, quiet: boolean) {
  volume = typeof value === 'number' ? Math.max(0, Math.min(100, value)) / 100 : .65;
  muted = quiet;
  if (unlocked) play();
}

export function resumeMusic() {
  unlocked = true;
  play();
}

document.addEventListener('visibilitychange', () => { if (unlocked) play(); });
