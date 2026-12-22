// Eight bars at 144 BPM. Render the two layers once, so a busy frame never
// changes the rhythm and a round needs only two looping sources.
async function compose(noise) {
  const beat = 60 / 144, bar = beat * 4, rate = 24000;
  const length = Math.round(bar * 8 * rate);
  const ctx = new OfflineAudioContext(2, length + rate * 2, rate);
  const mixer = ctx.createChannelMerger(2);
  mixer.connect(ctx.destination);
  const base = ctx.createGain(), drive = ctx.createGain();
  base.connect(mixer, 0, 0);
  drive.connect(mixer, 0, 1);

  function filter(bus, type, hz, q) {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = hz;
    f.Q.value = q;
    f.connect(bus);
    return f;
  }
  const strings = filter(base, 'lowpass', 810, 1);
  const high = filter(drive, 'lowpass', 1280, 1);
  const choir = ctx.createGain();
  choir.connect(filter(base, 'bandpass', 515, 3));
  choir.connect(filter(base, 'bandpass', 1110, 5));
  const skin = filter(base, 'bandpass', 680, .85);

  function play(bus, type, t, hz, volume, attack, sustain, decay, bend = 1) {
    const env = ctx.createGain();
    const amp = env.gain;
    amp.setValueAtTime(0, t);
    amp.linearRampToValueAtTime(volume, t + attack);
    amp.setValueAtTime(volume, t + attack + sustain);
    amp.exponentialRampToValueAtTime(.00001, t + attack + sustain + decay);
    env.connect(bus);
    let source;
    if (type === 'noise') {
      source = ctx.createBufferSource();
      source.buffer = noise;
    } else {
      source = ctx.createOscillator();
      source.type = type;
      source.frequency.setValueAtTime(hz * bend, t);
      if (bend !== 1) source.frequency.exponentialRampToValueAtTime(hz, t + .07);
    }
    source.connect(env);
    source.start(t);
    source.stop(t + attack + sustain + decay);
  }

  const pulse = [1, 0, .58, .82, 0, 0, .84, 0, .95, 0, .57, .84, 0, .52, .68, 0];
  const drums = [1, 0, 0, .54, 0, 0, .78, 0, .91, 0, 0, .56, 0, 0, .72, 0];
  const pitch = n => 73.416 * 2 ** (n / 12);
  [0, 0, -4, -2, 0, 1, -4, -5].forEach((root, b) => {
    const start = b * bar;
    play(base, 'triangle', start, 36.708, .115, .14, bar - .26, .83);
    const third = root === 0 ? 3 : 4;
    for (const n of [root + 12, root + 12 + third, root + 19]) {
      for (const drift of [.997, 1.003]) {
        play(choir, 'sawtooth', start, pitch(n) * drift, .048, .46, bar - .65, 1.6);
      }
    }

    for (let i = 0; i < 16; i++) {
      const t = start + i * beat / 4;
      const hz = pitch(root + (i === 11 ? 12 : i === 3 || i === 14 ? 7 : 0));
      if (pulse[i]) {
        for (const drift of [.995, 1.005]) {
          play(strings, 'sawtooth', t, hz * drift, .063 * pulse[i], .018, .047, .21, 1.02);
        }
      }
      play(high, 'sawtooth', t, hz * 2, i % 2 ? .067 : .1, .008, .03, .16);
      const strength = drums[i] || (i > 11 && b % 2 ? .45 : 0);
      if (strength) {
        const drum = i % 8 ? 88 : 55;
        play(base, 'sine', t, drum, .41 * strength, .004, 0, .72, 1.78);
        play(base, 'triangle', t, drum * 1.52, .2 * strength, .006, 0, .48, 1.35);
        play(skin, 'noise', t, 0, .42 * strength, .002, 0, .21);
      } else if (i % 2) {
        play(drive, 'triangle', t, 130, .2, .004, 0, .26, 1.7);
      }
    }
  });

  // Fold the reverb-like release tails into the downbeat for a seamless loop.
  const rendered = await ctx.startRendering();
  return [0, 1].map(i => {
    const stem = ctx.createBuffer(1, length, rate);
    const samples = stem.getChannelData(0), input = rendered.getChannelData(i);
    samples.set(input.subarray(0, length));
    for (let j = length; j < input.length; j++) samples[j - length] += input[j];
    return stem;
  });
}

export class Score {
  constructor(ctx, output, noiseBuffer) {
    this.ctx = ctx;
    this.volume = ctx.createGain();
    this.volume.gain.value = 0;
    this.volume.connect(output);
    this.drive = ctx.createGain();
    this.drive.gain.value = 0;
    this.drive.connect(this.volume);
    this.sources = [];
    compose(noiseBuffer).then(stems => { this.stems = stems; });
  }

  update(game, paused, muted, musicBuffer, speaking) {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const reset = game !== this.game || game.elapsed < this.elapsed || this.file !== musicBuffer;
    this.game = game;
    this.elapsed = game.elapsed;
    this.file = musicBuffer;
    const silent = paused || muted || game.phase === 'end' || ctx.state !== 'running';
    if ((silent || reset) && this.sources.length) {
      this.volume.gain.setTargetAtTime(0, now, .005);
      for (const source of this.sources) source.stop(now + .025);
      this.sources = [];
      this.level = 0;
    }
    if (silent || (!musicBuffer && !this.stems)) return;
    if (!this.sources.length) {
      this.sources = (musicBuffer ? [musicBuffer] : this.stems).map((buffer, i) => {
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        source.connect(i ? this.drive : this.volume);
        source.start(now, game.elapsed % buffer.duration);
        return source;
      });
    }

    const urgency = (game.round >= 3 ? .62 : 0) + (game.fighters.some(f => f.hp < 25) ? .78 : 0);
    const intensity = game.phase === 'fight' ? urgency*(game.arena?.music ?? 1) : 0;
    const duck = game.superFighter ? .32 : (game.phase === 'fight' ? 1 : .63) * (speaking ? .68 : 1);
    const level = (musicBuffer ? .31 : .64) * duck * (1 + intensity * .24);
    if (this.intensity !== intensity) this.drive.gain.setTargetAtTime(intensity, now, .25);
    if (this.level !== level) this.volume.gain.setTargetAtTime(level, now, level < this.level ? .035 : .14);
    this.intensity = intensity;
    this.level = level;
  }
}
