import { soundMode, tone } from '../core/handheld.ts';
import warning from '../../../client/assets/audio/sfx_boss_warning.ogg';
import impact from '../../../client/assets/audio/sfx_hit.ogg';
import guard from '../../../client/assets/audio/sfx_guard_contact.ogg';
import victory from '../../../client/assets/audio/sfx_victory.ogg';
import fallback from '../../../client/assets/audio/compatibility.bin?url';
import { loadCompatibilityAudio } from '../../../client/src/core/mp3AudioBank.js';

import type { Action, Element } from './content.ts';

const clips = import.meta.glob<string>('../../../client/assets/audio/sfx_element_*.ogg', {
  eager: true, query: '?url', import: 'default',
});
const sources: Record<string, { url: string; filename: string }> = {
  warning: { url: warning, filename: 'sfx_boss_warning.ogg' },
  impact: { url: impact, filename: 'sfx_hit.ogg' },
  guard: { url: guard, filename: 'sfx_guard_contact.ogg' },
  victory: { url: victory, filename: 'sfx_victory.ogg' },
};
for (const [key, url] of Object.entries(clips)) {
  const filename = key.split('/').at(-1)!;
  sources[filename.replace('sfx_element_', '').replace('.ogg', '')] = { url, filename };
}
let mp3: ReturnType<typeof loadCompatibilityAudio> | undefined;

async function loadCue(source: { url: string; filename: string }, useMp3: boolean) {
  if (useMp3) {
    const bank = await (mp3 ??= loadCompatibilityAudio(fallback).catch(error => {
      mp3 = undefined;
      throw error;
    }));
    const clip = bank.clip(source.filename);
    if (clip) return clip;
  }
  const response = await fetch(source.url);
  if (!response.ok) throw new Error('Missing audio cue');
  return response.arrayBuffer();
}

export function skillCue(element: Element, action: Action) {
  const cue = action === 'ultimate' ? 'ultimate' : action === 'skill2' || action === 'heavy' ? 'impact' : 'cast';
  return `${element}_${cue}`;
}

export function combatAudio(setting: unknown, extra: Record<string, { url: string; filename: string }> = {}, baseCues = true) {
  const buffers = new Map<string, AudioBuffer>();
  const voices = new Set<AudioBufferSourceNode>();
  const previous = new Map<string, number>();
  let volume = typeof setting === 'number' && Number.isFinite(setting) ? Math.max(0, Math.min(1, setting / 100)) : .8;
  let context: AudioContext | undefined;
  let gain: GainNode | undefined;
  let muted = volume === 0;
  let closed = false;

  if ((volume || Object.keys(extra).length) && typeof AudioContext === 'function') {
    try {
      context = new AudioContext();
      const audio = context;
      gain = audio.createGain();
      gain.gain.value = volume * .7;
      gain.connect(audio.destination);
      void audio.resume().catch(() => {});
      const useMp3 = !new Audio().canPlayType('audio/ogg; codecs="vorbis"');
      for (const [id, source] of Object.entries({ ...(baseCues ? sources : {}), ...extra })) {
        void loadCue(source, useMp3).then(bytes => audio.decodeAudioData(bytes)).then(buffer => {
          if (!closed) buffers.set(id, buffer);
        }).catch(() => {});
      }
    } catch {
      context = undefined;
    }
  }

  return {
    get muted() { return muted; },
    toggle() {
      muted = !muted;
      if (gain) gain.gain.value = muted ? 0 : volume * .7;
      if (!muted) void context?.resume().catch(() => {});
    },
    setVolume(value: number) {
      volume = Math.max(0, Math.min(100, value)) / 100;
      muted = volume === 0;
      if (gain) gain.gain.value = volume * .7;
    },
    play(cue: string, rate = 1) {
      if (muted || !context || !gain || context.state !== 'running' || voices.size >= 5) return;
      const buffer = buffers.get(cue);
      if (context.currentTime - (previous.get(cue) ?? -1) < .07) return;
      previous.set(cue, context.currentTime);
      if (soundMode() === 'handheld') tone(context, gain, cue, rate);
      if (!buffer) return;
      const voice = context.createBufferSource();
      voice.buffer = buffer;
      voice.playbackRate.value = rate;
      voice.connect(gain);
      voices.add(voice);
      voice.addEventListener('ended', () => { voice.disconnect(); voices.delete(voice); }, { once: true });
      voice.start();
    },
    stop() { for (const voice of voices) voice.stop(); },
    dispose() {
      closed = true;
      buffers.clear();
      if (context && context.state !== 'closed') void context.close().catch(() => {});
    },
  };
}
