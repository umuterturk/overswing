// A soft rush of air that follows the title pin. Render once, with a short
// flutter of paper at the front and a low, diffuse tail under the music.
function renderSweep(ctx) {
  const rate = 24000;
  const buffer = ctx.createBuffer(1, .72 * rate, rate);
  const samples = buffer.getChannelData(0);
  let seed = 71, air = 0, low = 0, body = 0, peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const noise = seed / 2147483648 - 1;
    // The wind opens up at the fastest part of the swing, then darkens.
    const swell = Math.exp(-(((t - .21) / (t < .21 ? .11 : .165)) ** 2));
    air += (.12 + .19 * swell) * (noise - air);
    body += .13 * (air - body);
    low += .044 * (body - low);
    const paper = (air - body) * .38 * Math.exp(-32 * t);
    const wind = (body - low) * swell;
    // Two soft reflections make the sweep recede into the hall.
    let x = (paper + wind) * Math.min(1, t / .012);
    if (i >= 1337) x += .29 * samples[i - 1337];
    if (i >= 2291) x -= .22 * samples[i - 2291];
    samples[i] = x * Math.min(1, (samples.length - 1 - i) / 1800);
    peak = Math.max(peak, Math.abs(samples[i]));
  }
  for (let i = 0; i < samples.length; i++) samples[i] *= .34 / peak;
  return buffer;
}

export function createTitleSweep(ctx, bus) {
  const buffer = renderSweep(ctx);
  let voice;
  function stop() {
    if (!voice) return;
    const at = ctx.currentTime;
    voice.gain.gain.setTargetAtTime(0, at, .004);
    voice.source.stop(at + .025);
    voice = null;
  }
  function play(direction) {
    stop();
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = direction < 0 ? .97 : 1.03;
    source.connect(gain);
    gain.connect(bus);
    voice = { source, gain };
    source.onended = () => {
      if (voice?.source === source) voice = null;
      source.disconnect();
      gain.disconnect();
    };
    source.start(ctx.currentTime);
  }
  return { play, stop };
}
