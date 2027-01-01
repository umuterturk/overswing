import clips from './foleyIndex.js';
import { storySound } from './storySound.js';
import { leadIn } from './forgeScore.js';
import { LAST_FLAME } from './overswingJourneyContent.js';

// Each family starts on a different D-minor scale degree. Motif contours
// identify individual relics. Rare and epic seals add an upper answer.
const scale = [
  146.83, 174.61, 196, 220, 261.63, 293.66, 349.23, 392, 440, 523.25, 587.33, 698.46, 784, 880,
];
const roots = { risk: 0, control: 2, bank: 5, recovery: 1, royal: 3, alchemy: 4 };
const contours = [
  [0, 2, 5],
  [0, 5, 3],
  [0, 3, 2, 5],
  [0, 1, 5, 3],
  [0, 3, 5, 7, 5],
];
const counts = {};
export const relicThemes = Object.fromEntries(
  LAST_FLAME.relics.map(({ id, category }) => {
    const index = counts[category] || 0;
    counts[category] = index + 1;
    return [id, contours[index].map((step) => scale[roots[category] + step])];
  }),
);

// Separate decoded cache from the music stems so scene changes can't evict
// sound effects. No audio graph is created before the first gesture.
export function createFoley(ctx, bus, cache) {
  let bank,
    burn,
    rooms,
    room,
    disposed = false,
    chapter = 0,
    gate,
    risk = 0;
  let nextFlip = 0,
    loadingBank = false,
    loadingRooms = false;
  let duckUntil = 0;
  const shots = new Set();
  function fade(param, to, at, seconds) {
    if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(at);
    else param.cancelScheduledValues(at);
    param.setTargetAtTime(to, at, seconds / 4);
  }
  function stopRoom() {
    if (!room) return;
    const now = ctx.currentTime;
    fade(room.gain.gain, 0, now, 0.32);
    room.src.stop(now + 0.38);
    room = null;
  }
  // One shot per scene. A new scene, even the same scene after a skip,
  // must invalidate any pending decode and cancel scheduled sources.
  let story;
  function changeStory(scene, age) {
    if (story) {
      if (story.src) {
        fade(story.gain.gain, 0, ctx.currentTime, .055);
        story.src.stop(ctx.currentTime + .075);
      }
      story = null;
    }
    const cue = storySound[scene];
    if (!cue) return;
    const [offset, length, at] = cue.clip;
    const when = ctx.currentTime + at - age - Math.min(.08, ctx.outputLatency || 0);
    if (when + length <= ctx.currentTime) return;
    const cut = story = {};
    cache.get('story').then(buffer => {
      const late = Math.max(0, ctx.currentTime - when);
      if (cut !== story || late >= length) return;
      const src = cut.src = ctx.createBufferSource();
      const gain = cut.gain = ctx.createGain();
      gain.gain.value = late ? 0 : .84;
      if (late) fade(gain.gain, .84, ctx.currentTime, .05);
      src.buffer = buffer;
      src.connect(gain);
      gain.connect(bus);
      src.onended = () => {
        src.disconnect();
        gain.disconnect();
        if (story === cut) story = null;
      };
      src.start(Math.max(when, ctx.currentTime), leadIn(buffer, 34) + offset + late, length - late);
    }).catch(() => {});
  }
  function level() {
    if (storySound[gate]) return gate === 'story:dawn' ? .077 : .23;
    return (0.125 + 0.025 * gate) * (1 - 0.4 * risk);
  }
  function change(scene, index = 0, age = 0) {
    if (disposed) return;
    if (scene !== gate) changeStory(scene, age);
    gate = scene;
    chapter = index;
    if (!bank && !loadingBank) {
      loadingBank = true;
      cache
        .get('foley')
        .then((buffer) => {
          if (!disposed) bank = buffer;
        })
        .catch(() => {})
        .finally(() => {
          loadingBank = false;
        });
    }
    if (!Number.isInteger(gate) && !storySound[gate]) {
      stopRoom();
      return;
    }
    // Warm the short mono flame when the board opens. A late decode must
    // never replay an ignition after the card has already disappeared.
    if (Number.isInteger(gate) && !burn) {
      cache.get('burn').then(buffer => {
        if (!disposed) burn = buffer;
      }).catch(() => {});
    }
    if (!rooms) {
      if (!loadingRooms) {
        loadingRooms = true;
        cache
          .get('rooms')
          .then((buffer) => {
            if (disposed) return;
            rooms = buffer;
            change(gate, chapter);
          })
          .catch(() => {})
          .finally(() => {
            loadingRooms = false;
          });
      }
      return;
    }
    if (room?.chapter === chapter) {
      fade(room.gain.gain, level(), ctx.currentTime, 0.45);
      return;
    }
    stopRoom();
    const src = ctx.createBufferSource(),
      gain = ctx.createGain();
    src.buffer = rooms;
    src.loop = true;
    src.loopStart = leadIn(rooms, 60) + 12 * chapter;
    src.loopEnd = src.loopStart + 12;
    gain.gain.value = 0;
    src.connect(gain);
    gain.connect(bus);
    src.onended = () => {
      src.disconnect();
      gain.disconnect();
    };
    src.start(ctx.currentTime, src.loopStart);
    fade(gain.gain, level(), ctx.currentTime, 0.9);
    room = { src, gain, chapter };
  }
  // A single mono sprite for the six campaign gates. Skip stale decodes.
  const curses = ['four','press','bell','hunger','chains','clock'];
  function curse(id, short) {
    const index = curses.indexOf(id);
    if (index < 0 || disposed) return;
    const start = ctx.currentTime;
    cache.get('curses').then(buffer => {
      const elapsed = ctx.currentTime - start;
      if (disposed || elapsed > .45) return;
      const length = (short ? .8 : 2.3) - elapsed;
      const offset = index * 2.4 + elapsed + leadIn(buffer,14.4);
      playClip(buffer, ctx.currentTime, offset, length, short ? .65 : .92, short);
    }).catch(() => {});
  }
  function hit(id, at, volume = 1) {
    if (disposed) return false;
    if (id === 'burn') {
      return !!burn && playClip(burn, at, leadIn(burn, .9), .9, volume);
    }
    if (!bank) return false;
    if (id === 'flip') id += '' + (nextFlip++ % 3);
    const clip = clips[id];
    if (!Array.isArray(clip)) return false;
    const [offset, length] = clip;
    return playClip(bank, at, leadIn(bank, clips.seconds) + offset, length, volume);
  }
  function playClip(buffer, at, offset, length, volume, short=false) {
    const src = ctx.createBufferSource(), gain = ctx.createGain();
    src.buffer = buffer;
    if (short) fade(gain.gain, 0, at + length - .18, .16);
    gain.gain.value = volume;
    src.connect(gain);
    gain.connect(bus);
    const voice = { src, gain };
    src.onended = () => {
      src.disconnect();
      gain.disconnect();
      shots.delete(voice);
    };
    if (shots.size >= 10) {
      const oldest = shots.values().next().value;
      fade(oldest.gain.gain, 0, ctx.currentTime, 0.016);
      oldest.src.stop(ctx.currentTime + 0.024);
      shots.delete(oldest);
    }
    shots.add(voice);
    src.start(at, offset, length);
    return true;
  }
  return {
    change,
    retry() {
      // A transient fetch error must not silence the rest of this gate.
      const needsRoom = Number.isInteger(gate) || storySound[gate];
      if ((!bank && !loadingBank) || (needsRoom && !rooms && !loadingRooms))
        change(gate, chapter);
    },
    hit,
    curse,
    setRisk(value) {
      risk = value;
      if (room) fade(room.gain.gain, level(), Math.max(ctx.currentTime, duckUntil), 0.45);
    },
    duck(at) {
      if (!room) return;
      fade(room.gain.gain, level() * 0.26, at, 0.045);
      duckUntil = at + 0.36;
      room.gain.gain.setTargetAtTime(level(), duckUntil, 0.16);
    },
    dispose() {
      disposed = true;
      changeStory(null);
      stopRoom();
      for (const { src, gain } of shots) {
        fade(gain.gain, 0, ctx.currentTime, 0.024);
        src.stop(ctx.currentTime + 0.03);
      }
      shots.clear();
    },
  };
}
