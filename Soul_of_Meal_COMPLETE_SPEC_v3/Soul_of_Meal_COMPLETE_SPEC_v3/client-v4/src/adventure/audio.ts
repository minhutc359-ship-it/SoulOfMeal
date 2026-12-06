import warning from '../../../client/assets/audio/sfx_boss_warning.ogg';
import impact from '../../../client/assets/audio/sfx_hit.ogg';
import guard from '../../../client/assets/audio/sfx_guard_contact.ogg';
import victory from '../../../client/assets/audio/sfx_victory.ogg';

const sources = { warning, impact, guard, victory };

export function combatAudio(setting: unknown) {
  const buffers = new Map<string, AudioBuffer>();
  const voices = new Set<AudioBufferSourceNode>();
  const previous = new Map<string, number>();
  const volume = typeof setting === 'number' && Number.isFinite(setting) ? Math.max(0, Math.min(1, setting / 100)) : .8;
  let context: AudioContext | undefined;
  let gain: GainNode | undefined;
  let muted = volume === 0;
  let closed = false;

  if (volume && typeof AudioContext === 'function') {
    try {
      context = new AudioContext();
      const audio = context;
      gain = audio.createGain();
      gain.gain.value = volume * .7;
      gain.connect(audio.destination);
      void audio.resume().catch(() => {});
      for (const [id, url] of Object.entries(sources)) {
        void fetch(url).then(response => {
          if (!response.ok) throw new Error('Missing audio cue');
          return response.arrayBuffer();
        }).then(bytes => audio.decodeAudioData(bytes)).then(buffer => {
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
    play(cue: keyof typeof sources) {
      if (muted || !context || !gain || context.state !== 'running' || voices.size >= 5) return;
      const buffer = buffers.get(cue);
      if (!buffer || context.currentTime - (previous.get(cue) ?? -1) < .07) return;
      previous.set(cue, context.currentTime);
      const voice = context.createBufferSource();
      voice.buffer = buffer;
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
