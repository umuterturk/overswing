// Render once on the first accepted title tap. A cracked pawl releases the
// weight, then an uneven series of slips excites the same metal housing.
// One short mono voice keeps fast direction changes cheap on mobile.
function renderHinge(ctx) {
  const rate = 24000;
  const buffer = ctx.createBuffer(1, .65 * rate, rate);
  const samples = buffer.getChannelData(0);
  const force = new Float32Array(samples.length);
  excite(samples, force, rate);
  resonate(samples, force, rate);
  finish(samples);
  return buffer;
}

function excite(samples, force, rate) {
  let seed = 0x83a01d;
  const grain = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2147483648) - 1;
  let nextSlip = .046, strain = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    const speed = Math.max(0, Math.sin(Math.PI * (t - .025) / .535));
    const stress = speed * (.42 + .25 * Math.sin(51 * t) + .18 * Math.sin(117 * t));
    strain += (517 + 202 * speed + 21 * Math.sin(74 * t) + 90 * grain()) * 2 * Math.PI / rate;
    force[i] = grain() * (.12 * Math.exp(-80 * t) + speed * .031);
    samples[i] = .67 * stress * (Math.sin(strain) + .28 * Math.sin(2.03 * strain));
    if (i === 0 || i === 370 || i === 922) force[i] += i === 0 ? 1.84 : -.88;
    if (t >= nextSlip) {
      const rust = .74 + .22 * Math.sin(51 * t) + .19 * Math.sin(117 * t);
      force[i] += speed * rust * (.78 + .32 * grain());
      nextSlip = t + (1 + .07 * grain()) / (38 + 152 * speed + 14 * Math.sin(64 * t));
    }
  }
}

function resonate(samples, force, rate) {
  // Frequency, damping time, excitation. Let the frame ring underneath
  // the brighter, more rapidly damped modes of the pin and its teeth.
  for (const [hz, decay, weight] of [
    [88, .049, .49], [171, .028, .32], [324, .018, .41],
    [581, .011, .7], [947, .008, .62], [1570, .009, .56], [3580, .005, .49],
  ]) {
    const pole = Math.exp(-1 / (rate * decay));
    const angle = 2 * Math.PI * hz / rate;
    const a = 2 * pole * Math.cos(angle), b = pole * pole, gain = weight * Math.sin(angle);
    let last = 0, prev = 0;
    for (let i = 0; i < samples.length; i++) {
      const y = a * last - b * prev + gain * force[i];
      prev = last;
      last = y;
      samples[i] += y;
    }
  }
}

function finish(samples) {
  // A pair of early stone reflections, then a click-free release.
  let peak = 0, bias = 0;
  for (let i = 0; i < samples.length; i++) {
    bias += .012 * (samples[i] - bias);
    samples[i] -= bias;
    if (i >= 1032) samples[i] += .18 * samples[i - 1032];
    if (i >= 2184) samples[i] += .09 * samples[i - 2184];
    samples[i] *= Math.min(1, (samples.length - 1 - i) / 1100);
    peak = Math.max(peak, Math.abs(samples[i]));
  }
  for (let i = 0; i < samples.length; i++) samples[i] *= .86 / peak;
}

export function createTitleHinge(ctx, bus) {
  const buffer = renderHinge(ctx);
  let voice;
  function stop() {
    if (!voice) return;
    const at = ctx.currentTime;
    voice.gain.gain.setTargetAtTime(0, at, .004);
    voice.source.stop(at + .025);
    voice = null;
  }
  function strike(direction) {
    stop();
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = direction < 0 ? .97 : 1.035;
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
  return { strike, stop };
}
