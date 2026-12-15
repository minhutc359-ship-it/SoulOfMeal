// Audio preferences live on the device, independently of either save format.
const soundKey = 'soul-of-meal.v4.sound-mode';
export const muteKey = 'soul-of-meal.v4.music-muted';
export const tracks = {
  login: 'Đèn lồng đêm hội', village: 'Chợ sớm Khởi Vị', forest: 'Lời thì thầm của lá',
  adventure: 'Qua miền hương vị', adventure_battle: 'Bếp lửa giao tranh',
  epic_boss_battle: 'Vạc đồng thức giấc', tcg: 'Ván bài dưới trăng', chess: 'Khai cuộc hoàng kim',
};
export type Scene = keyof typeof tracks;
export type SoundMode = 'classic' | 'handheld';
const assets = import.meta.glob<string>('../music/*.mp3', { eager: true, query: '?url', import: 'default' });

function read(key: string) {
  try { return localStorage.getItem(key); } catch { return null; }
}
let selected: SoundMode = read(soundKey) === 'handheld' ? 'handheld' : 'classic';
export const musicMuted = () => read(muteKey) === 'true';
export const soundMode = () => selected;
export const handheldTrack = (scene: Scene) => selected === 'handheld' ? assets['../music/' + scene + '.mp3'] : undefined;

export function selectSoundMode(mode: SoundMode) {
  selected = mode;
  try { localStorage.setItem(soundKey, mode); } catch { /* The session still has sound. */ }
}

// A few short pulse/triangle voices supplement the original element impact recordings.
// Frequencies are in Hz. Attacks and releases are ramped to avoid clicks.
const cues: Record<string, number[]> = {
  confirm: [660, 990], ready: [784, 988, 1318], step: [147], warning: [440, 311, 440],
  guard: [1175, 880], victory: [523, 659, 784, 1047, 1318, 1568], impact: [185, 110],
  slashA: [392, 587], slashB: [494, 740], reward: [659, 784, 988, 1318], cancel: [660, 440],
};
const roots: Record<string, number> = { fire: 330, water: 523, light: 659, wood: 392, shadow: 247 };
export function tone(ctx: AudioContext, bus: AudioNode, id: string, rate = 1, level = 1) {
  const [el, phase] = id.replace(/^sfx_(element_)?/, '').split('_');
  const root = roots[el!];
  const notes = root ? (phase === 'ultimate' ? [1, 1.5, 2, 2.5, 3] : phase === 'impact' ? [1, .67] : [1, 1.5])
    .map(n => n * root) : cues[id] ?? cues[id.replace(/^sfx_(ui_)?/, '')];
  if (!notes || ctx.state !== 'running' || document.hidden) return;
  const now = ctx.currentTime;
  const step = notes.length >= 4 ? .085 : .042;
  notes.forEach((pitch, i) => {
    const start = now + i * step;
    const osc = ctx.createOscillator();
    const envelope = ctx.createGain();
    osc.type = i % 2 ? 'triangle' : 'sine';
    osc.frequency.value = pitch * rate;
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(.087 * level, start + .006);
    envelope.gain.exponentialRampToValueAtTime(.0001, start + step * 2.8);
    osc.connect(envelope);
    envelope.connect(bus);
    osc.start(start);
    osc.stop(start + step * 3);
    osc.onended = () => { osc.disconnect(); envelope.disconnect(); };
  });
}

let context: AudioContext | undefined;
let lastCue = -Infinity;
export function menuTone(id: string, volume: number) {
  if (soundMode() !== 'handheld' || volume <= 0 || typeof AudioContext !== 'function') return;
  const now = performance.now();
  if (now - lastCue < 80) return;
  lastCue = now;
  try {
    const ctx = context ??= new AudioContext();
    const play = () => tone(ctx, ctx.destination, id, 1, volume / 100);
    if (ctx.state === 'running') play();
    else void ctx.resume().then(play).catch(() => {});
  } catch { /* Music and game input remain available. */ }
}
