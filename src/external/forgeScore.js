import { chapterMix, chapterNote } from './chapterMusic.js';
import { storySound } from './storySound.js';
// The three stems of each piece share one sample clock. Keep the original tempo.
export const scores = {
  ritual: { title: 'The Ritual', bpm: 64, trim: 1 },
  furnace: { title: 'The Butcher’s Furnace', bpm: 80, trim: 1 },
  iron: { title: 'Blood and Iron', bpm: 128, trim: 0.69 },
};
export const scoreId = (scene) =>
  scene === 3 ? 'iron' : scene === 1 || scene === 2 ? 'furnace' : 'ritual';
// Chromium strips encoder delay. WebKit's MP3 decoder returns 1,152 extra
// frames, with the first PCM sample at frame 1,105 (LAME + decoder delay).
export const leadIn = (buffer, seconds) => (buffer.duration > seconds + 0.04 ? 1105 / 24000 : 0);
const layers = ['theme', 'drums', 'color'];
const clamp = (x) => Math.max(0, Math.min(1, x));
export function arrangement(scene, risk, alternate = false) {
  if (storySound[scene]) return storySound[scene].mix;
  if (scene === 'market') return [0.68, 0.28, 0.46, 0];
  if (!Number.isInteger(scene)) return [0.94, alternate ? 0.46 : 0.79, alternate ? 0.76 : 1, 0];
  const build = clamp(risk * 1.8);
  const danger = clamp((risk - 0.27) * 2.4);
  const suspense = clamp((risk - 0.7) / 0.22);
  const floor = [0, 0.22, 0.5, 0.74][scene];
  return [
    1 - 0.34 * suspense,
    (floor + (1 - floor) * build) * (1 - 0.86 * suspense) * (alternate ? 0.85 : 1),
    (0.28 + 0.12 * scene + 0.57 * danger) * (alternate ? 1.12 : 1),
    suspense,
  ];
}
const phrases = {
  shield: [0, 0.85],
  block: [2, 1.25],
  summon: [4, 1.85],
  snap: [7, 1.55],
  bank: [10, 1.55],
  jackpot: [12, 2],
  clear: [15, 3],
  boss: [19, 6],
  defeat: [26, 4],
};
export function phraseFor(a) {
  if (!a) return null;
  if (a.snap) return a.shielded ? 'block' : 'snap';
  if (a.jackpotTierGained) return 'jackpot';
  if (a.type === 'bank') return a.points > 0 && !a.settlement ? 'bank' : null;
  return Object.hasOwn(phrases, a.type) ? a.type : null;
}
function approach(param, value, time, seconds) {
  if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(time);
  else param.cancelScheduledValues(time);
  param.setTargetAtTime(value, time, seconds / 4);
}
// Share one 24 kHz decoder across music and effects. Some WebViews allow
// output but cannot allocate an OfflineAudioContext. Use the active graph
// there, without opening another playback session.
export function createScoreDecoder(host, playback) {
  let decoder;
  return async (bytes) => {
    if (decoder === undefined) {
      const Offline = host.OfflineAudioContext || host.webkitOfflineAudioContext;
      try {
        decoder = Offline ? new Offline(1, 1, 24000) : null;
      } catch {
        decoder = null;
      }
    }
    if (decoder) {
      try {
        // decodeAudioData detaches its input, so keep the original for fallback.
        return await decoder.decodeAudioData(bytes.slice(0));
      } catch { /* Try the playback decoder below. */ }
    }
    const active = playback();
    if (!active) throw Error('Playback ended before decode');
    return active.decodeAudioData(bytes);
  };
}

// Decode only the current piece at the files' own sample rate (~27.5 MiB).
// AudioBuffers can be reused after the iOS audio context has been replaced.
export function createScoreCache(host, decode) {
  const pending = new Map(),
    warmed = new Set();
  let current;
  const url = (name) => new URL('score/' + name + '.mp3', host.document.baseURI);
  async function get(name) {
    if (!pending.has(name)) {
      const entry = { controller: new AbortController() };
      entry.request = host.fetch(url(name), { signal: entry.controller.signal }).then(async (response) => {
        if (!response.ok) throw Error('Cannot load ' + name);
        const bytes = await response.arrayBuffer();
        if (pending.get(name) !== entry) throw Error('Score changed during fetch');
        const buffer = await decode(bytes);
        entry.controller = null;
        return buffer;
      });
      pending.set(name, entry);
      entry.request.catch(() => {
        if (pending.get(name) === entry) pending.delete(name);
      });
    }
    return pending.get(name).request;
  }
  function discard(name) {
    pending.get(name).controller?.abort();
    pending.delete(name);
  }
  return {
    get,
    cancelPending() {
      // A restart must not reuse a hung request. Keep finished buffers warm.
      for (const [name, entry] of pending) if (entry.controller) discard(name);
    },
    select(id) {
      if (id === current) return;
      current = id;
      for (const name of pending.keys())
        if (name !== 'responses' && name !== 'chapters' && !name.startsWith(id + '-'))
          discard(name);
    },
    preload(id) {
      // Warm compressed bytes only. The release worker caches the whole game offline.
      if (
        warmed.has(id) ||
        host.navigator.connection?.saveData ||
        host.navigator.serviceWorker?.controller
      )
        return;
      warmed.add(id);
      for (const key of layers)
        host
          .fetch(url(id + '-' + key), { cache: 'force-cache', priority: 'low' })
          .then((r) => r.arrayBuffer())
          .catch(() => {});
    },
  };
}
export function createForgeScore(ctx, bus, cache, tone) {
  const output = ctx.createGain();
  output.connect(bus);
  let playing = null,
    requested = null,
    scene = 'home',
    risk = 0.06,
    disposed = false,
    chapter,
    instruments,
    sprite;
  cache
    .get('chapters')
    .then((buffer) => {
      if (!disposed) instruments = buffer;
    })
    .catch(() => {});
  let nextBeat = 0,
    previousMix = '',
    lastBeat = -1,
    voice;
  let generation = 0;
  cache
    .get('responses')
    .then((buffer) => {
      if (!disposed) sprite = buffer;
    })
    .catch(() => {});
  function retire(piece, at, quick = false) {
    if (!piece) return;
    approach(piece.gain.gain, 0, at, quick ? .18 : 1.25);
    for (const source of piece.sources) source.stop(at + (quick ? .22 : 1.42));
  }
  function mix(at) {
    if (!playing) return;
    const beat = 60 / scores[playing.id].bpm;
    const index = Math.max(0, Math.ceil((at - playing.start) / beat - 1e-6));
    const onBeat = playing.start + index * beat;
    // A second, contrasting orchestration every other minute. Swap focus
    // between percussion and upper voices in four-bar groups.
    const second = Math.floor((onBeat - playing.start + 0.001) / 60) % 2;
    const alternate = second === 1 && Math.floor(index / 16) % 2 === 0;
    const values = chapterMix(arrangement(scene, risk, alternate), chapter);
    const key = values.join(',');
    if (previousMix !== key) {
      playing.channels.forEach((channel, i) => approach(channel.gain, values[i], onBeat, 0.66));
      previousMix = key;
    }
    nextBeat = onBeat;
  }
  function playPart(beat, pulse) {
    if (!instruments || playing.id !== requested) return;
    const note = chapterNote(playing.id, chapter, beat, scene, pulse);
    if (note && nextBeat >= soloUntil) instrument(note, nextBeat, playing.gain);
  }
  function instrument(note, at, destination) {
    const src = ctx.createBufferSource(),
      gain = ctx.createGain();
    src.buffer = instruments;
    src.playbackRate.value = note.rate;
    gain.gain.value = note.volume;
    src.connect(gain);
    gain.connect(destination);
    src.onended = () => {
      src.disconnect();
      gain.disconnect();
    };
    // Duration in source seconds. Fade the tail before the next instrument.
    const end = at + Math.min(3.94 / note.rate, 2.6);
    gain.gain.setTargetAtTime(0, end - 0.21, 0.035);
    src.start(at, leadIn(instruments, 20) + note.offset, 3.94);
    src.stop(end);
  }
  function tick() {
    if (!playing || ctx.currentTime + 0.14 < nextBeat) return;
    mix(ctx.currentTime);
    if (nextBeat === lastBeat || nextBeat > ctx.currentTime + 0.14) return;
    lastBeat = nextBeat;
    const pulse = arrangement(scene, risk)[3];
    playPart(Math.round(((nextBeat - playing.start) * scores[playing.id].bpm) / 60), pulse);
    if (pulse > 0) {
      tone(104, nextBeat, 0.22, pulse * 0.43, 'sine', playing.gain, 53);
      tone(90, nextBeat + 0.16, 0.17, pulse * 0.31, 'sine', playing.gain, 48);
    }
  }
  let soloUntil = 0;
  function cut(next, age) {
    const now = ctx.currentTime;
    // Release the previous victory response and cancel any pending duck or swell.
    if (voice) approach(voice.gain, 0, now, .36);
    soloUntil = 0;
    const story = storySound[next];
    if (!story) {
      approach(output.gain, 1, now, .6);
      return;
    }
    const { ride } = story;
    for (let i = 0; i < ride.length; i++) {
      const [at, gain, duration] = ride[i];
      if (ride[i + 1]?.[0] <= age) continue;
      approach(output.gain, gain, now + Math.max(0, at - age), duration);
    }
    if (next !== 'story:dawn' || age >= 5) return;
    // Answer the clockwork celesta with the village flute on the existing
    // homecoming figure. The regular chapter part rejoins after the swell.
    const start = now - age;
    soloUntil = start + 5;
    const solo = voice = ctx.createGain();
    solo.connect(bus);
    cache.get('chapters').then(buffer => {
      if (disposed || voice !== solo || scene !== next) return;
      instruments = buffer;
      [0, 7, 12, 16, 19].forEach((interval, i) => {
        const at = start + 1 + i * .68;
        if (at < ctx.currentTime) return;
        const rate = 2 ** (interval / 12);
        instrument({ offset: 16, rate, volume: .16 + i*.02 }, at, solo);
        instrument({ offset: 0, rate: rate / 2, volume: .1 + i*.025 }, at, solo);
      });
    }).catch(() => {});
  }
  async function change(next, index = chapter, age = 0) {
    if (next !== scene && (storySound[scene] || storySound[next])) cut(next, age);
    // Fade the title during its exit, even if the gate stems are still
    // decoding. Ordinary map and gate changes keep their long crossfade.
    if (scene === 'title' && Number.isInteger(next)) {
      retire(playing, ctx.currentTime, true);
      playing = null;
    }
    chapter = index;
    scene = next;
    const id = scoreId(next);
    if (requested === id) {
      mix(ctx.currentTime);
      return;
    }
    const token = ++generation;
    requested = id;
    cache.select(id);
    if (playing?.id === id) {
      mix(ctx.currentTime);
      return;
    }
    try {
      const buffers = await Promise.all(layers.map((key) => cache.get(id + '-' + key)));
      if (disposed || token !== generation || playing?.id === id) return;
      const start = ctx.currentTime + 0.05,
        gain = ctx.createGain();
      gain.gain.value = 0;
      gain.connect(output);
      const levels = chapterMix(arrangement(scene, risk), chapter);
      const channels = buffers.map((_, i) => {
        const ch = ctx.createGain();
        ch.gain.value = levels[i];
        ch.connect(gain);
        return ch;
      });
      const sources = buffers.map((buffer, i) => {
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        // Some decoders expose the MP3 priming frames, others trim them.
        const length = i === 2 ? 120 : 60;
        source.loopStart = leadIn(buffer, length);
        source.loopEnd = Math.min(buffer.duration, source.loopStart + length);
        source.connect(channels[i]);
        source.start(start, source.loopStart);
        return source;
      });
      approach(gain.gain, scores[id].trim, start, playing ? 1.18 : 0.24);
      retire(playing, start);
      playing = { id, start, channels, sources, gain };
      previousMix = '';
      mix(start);
      // The first scheduler tick can fall after the opening downbeat.
      if (instruments && chapter !== undefined) tick();
      if (id !== 'iron') cache.preload(id === 'ritual' ? 'furnace' : 'iron');
    } catch (error) {
      if (token === generation && !disposed) {
        requested = null;
        console.warn('Score load failed', error);
      }
    }
  }
  function cue(action) {
    const name = phraseFor(action);
    const t = ctx.currentTime + 0.008;
    if (!name) {
      // Keep tactile transients intelligible without restarting the stems.
      if (action?.type === 'wild' || action?.polarityReversed || action?.type === 'discovery') {
        approach(output.gain, 0.78, t, 0.06);
        output.gain.setTargetAtTime(1, t + 0.24, 0.15);
      }
      return;
    }
    const [offset, length] = phrases[name];
    const drop = name === 'snap' || name === 'defeat';
    const win = name === 'clear' || name === 'boss';
    approach(output.gain, drop ? 0 : win ? 0.23 : 0.62, t, drop ? 0.04 : 0.12);
    output.gain.setTargetAtTime(1, t + (drop ? 0.72 : win ? length - 0.5 : 0.35), 0.31);
    if (!sprite) {
      // Offline or slow first connection: preserve the decision's tonal direction.
      const notes = drop ? [293.66, 220, 155.56, 146.83] : [146.83, 220, 293.66];
      notes.forEach((hz, i) => tone(hz, t + 0.13 * i, 0.48, 0.17, 'triangle', bus));
      return;
    }
    if (voice) approach(voice.gain, 0, t, 0.1);
    const src = ctx.createBufferSource();
    src.buffer = sprite;
    voice = ctx.createGain();
    voice.gain.value = name === 'bank' && action.points < 500 ? 0.35 : 0.78;
    src.connect(voice);
    voice.connect(bus);
    const start = t + (drop ? 0.22 : 0);
    voice.gain.setTargetAtTime(0, start + length - 0.19, 0.045);
    src.start(start, leadIn(sprite, 30) + offset, length);
  }
  return {
    change,
    tick,
    cue,
    setRisk(value) {
      risk = value;
      mix(ctx.currentTime);
    },
    retry() {
      if (!requested) change(scene);
    },
    dispose() {
      disposed = true;
      output.disconnect();
      if (voice) voice.disconnect();
      for (const s of playing?.sources || []) s.stop();
      playing = null;
    },
  };
}
