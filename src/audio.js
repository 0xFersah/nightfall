import { characters } from './characters.js';
import { Score } from './music.js';
import { vocal } from './voices.js';

// Set individual switches here, or enable all three with ?oldvoices=1.
const OLD_ATTACK_SHOUTS = false;
const OLD_HURT_VOICES = false;
const OLD_KO_VOICE = false;
const allOldVoices = new URLSearchParams(location.search).get('oldvoices') === '1';
const oldVoices = {
  attack: allOldVoices || OLD_ATTACK_SHOUTS,
  hurt: allOldVoices || OLD_HURT_VOICES,
  ko: allOldVoices || OLD_KO_VOICE
};

// Mix adjustments in dB relative to the original cue levels.
const db = value => 10 ** (value / 20);
const MIX = {
  hitGrunt: db(-4),
  heavyGruntBoost: db(2),
  koScream: db(-2),
  impact: db(3),
  swordSwing: db(2),
  music: db(2),
  master: .73,
  limiterThresholdDb: -4,
  limiterTrim: db(-2.3) // Offset Web Audio's automatic compressor makeup gain.
};

// Paths are also cue IDs. Keeping the subdirectories avoids collisions
// between the two sets of attack and knockout recordings.
const grunts = 'voice/grunts/grunt';
const takes = {
  'hits/sword_swing':1, 'hits/knife_stab':1,
  'hits/punch':4, 'hits/heavy':3, 'hits/kick':6, 'hits/block':2,
  'hits/whoosh':4, 'hits/bodyfall':2, 'special/bat_swarm':1,
  'special/blood_splatter':1, 'special/fireball_impact':1, 'special/super_impact':1
};
if (!oldVoices.hurt || !oldVoices.ko) takes[grunts]=15;
for (const {recordings} of characters) {
  const folder = 'voice/'+recordings+'/';
  if (oldVoices.attack) takes[folder+'attack']=4;
  if (oldVoices.hurt) takes[folder+'hurt']=3;
  if (oldVoices.ko) takes[folder+'ko']=1;
}
const impacts = {
  light:'hits/punch', heavy:'hits/heavy', kick:'hits/kick', block:'hits/block',
  fall:'hits/bodyfall', projectile:'special/fireball_impact', super:'special/super_impact'
};

async function extraFiles() {
  // Optional top-level overrides on Pages or a local static server.
  const index = await fetch('./assets/sounds.html');
  if (!index.ok) return [];
  let bank = await index.text();
  const server = index.headers.get('server') || '';
  if (index.headers.has('content-disposition') || server.includes('SimpleHTTP')) {
    const listing = await fetch('./assets/audio/');
    if (listing.ok) bank += await listing.text();
  }
  return new Set(bank.match(/[a-z0-9_-]+\.(?:mp3|ogg|wav)\b/gi) || []);
}

export class Sound {
  constructor() {
    this.muted = false;
    this.musicMuted = false;
    this.buffers = {};
    this.vocals = {};
    this.recordings = {};
    this.playing = new Set();
    this.reset();
  }

  async load(onProgress = ()=>{}) {
    // Decode before the first gesture without starting an audible context.
    const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!Offline) return onProgress(1);
    const decoder = new Offline(1, 1, 44100);
    const files = [...await extraFiles().catch(()=>[])].map(file=>[file, this.buffers, file.split('.')[0]]);
    for (const [cue,count] of Object.entries(takes)) {
      const group = this.recordings[cue] = [];
      for (let i=0; i<count; i++) {
        const suffix = count===1 ? '' : '_'+String(i+1).padStart(cue===grunts ? 2 : 1,'0');
        files.push(['sfx/'+cue+suffix+'.mp3',group,i]);
      }
    }
    let done=0;
    await Promise.all(files.map(async ([file,group,key])=>{
      try {
        const result = await fetch('./assets/audio/'+file);
        if (result.ok) group[key] = await decoder.decodeAudioData(await result.arrayBuffer());
      } catch { /* A missing or undecodable cue uses its fallback. */ }
      finally { onProgress(++done/files.length); }
    }));
    // Preserve file order even when parallel requests complete out of order.
    for (const key in this.recordings) this.recordings[key] = this.recordings[key].filter(Boolean);
    if (!oldVoices.ko) {
      this.koGrunt = this.recordings[grunts].reduce((longest,clip)=>
        !longest || clip.duration>longest.duration ? clip : longest, null);
    }
  }

  reset() {
    this.ambience=null;
    this.seed = 907;
    this.last = {};
    this.speakers = [];
    this.lastHit = -Infinity;
    this.nextGrunt = 0;
    this.announcer = null;
    this.flock = null;
    for (const node of this.playing) node.stop();
    this.playing.clear();
  }

  bats() {
    if (this.flock || this.ctx?.state!=='running' || this.muted) return;
    const clip = this.choose('special/bat_swarm');
    if (clip) this.flock = this.sample(clip,.51,1,true);
    else {
      this.voice('noise',2500,90,.65,.5);
      this.flock = {};
    }
  }

  update(game, paused) {
    if (!this.ctx) return;
    const volcano=game.arena?.ambient==='rumble';
    const ambience=volcano ? (paused ? 'quiet' : 'rumble') : 'wind';
    if (this.ambience!==ambience) {
      this.ambience=ambience;
      this.air.gain.setTargetAtTime(volcano ? 0 : 1,this.ctx.currentTime,.2);
      this.rumble.gain.setTargetAtTime(ambience==='rumble' ? .83 : 0,this.ctx.currentTime,.26);
      this.nextBoom=game.elapsed+4.2;
    }
    if (ambience==='rumble' && game.elapsed>=this.nextBoom) {
      this.voice('noise',165,44,2.7,.49,.15);
      this.voice('sine',73,29,2.35,.25,.09);
      this.nextBoom=game.elapsed+8+2*Math.sin(game.elapsed);
    }
    const bats = !paused && (game.shots.some(s=>s.kind==='swarm') ||
      game.effects.some(e=>e.kind==='cloak' && e.age<.74));
    if (bats && !this.flock) this.bats();
    if (!bats && this.flock) {
      const {gain,source} = this.flock;
      const now = this.ctx.currentTime;
      gain?.gain.setTargetAtTime(0,now,.035);
      source?.stop(now+.16);
      this.flock = null;
    }
    const speaking = this.playing.has(this.announcer?.source) ||
      this.speakers.some(s=>this.playing.has(s.source));
    this.score.update(game, paused, this.musicMuted, this.buffers.music, speaking);
  }

  random() {
    this.seed = (Math.imul(1664525,this.seed)+1013904223)>>>0;
    return this.seed / 4294967296;
  }

  variant(type, count) {
    const old = this.last[type];
    if (old===undefined || count===1) return this.last[type] = Math.floor(this.random()*count);
    return this.last[type] = (old+1+Math.floor(this.random()*(count-1)))%count;
  }

  choose(cue) {
    const group = this.recordings[cue];
    return group?.length ? group[this.variant(cue,group.length)] : null;
  }

  sample(buffer, volume, speed=1, loop=false, vary=true, delay=0) {
    if (!buffer || this.muted || this.ctx?.state !== 'running') return false;
    const source = this.ctx.createBufferSource(), gain = this.ctx.createGain();
    source.buffer = buffer;
    source.loop = loop;
    source.playbackRate.value = vary ? speed*(.95+this.random()*.10) : speed;
    gain.gain.value = vary ? volume*(.94+this.random()*.12) : volume;
    source.connect(gain);
    gain.connect(this.bus);
    gain.connect(this.echo);
    this.playing.add(source);
    source.onended = ()=>this.playing.delete(source);
    source.start(this.ctx.currentTime+delay);
    return {source,gain};
  }

  grunt(index, kind, loud=false) {
    if (this.ctx?.state!=='running' || this.muted) return;
    if (kind==='attack' && (!oldVoices.attack || this.random()>=.3)) return;
    const hurt = kind==='hurt';
    const legacy = oldVoices[kind];
    if (hurt && legacy && !loud && this.random()>=.7) return;
    const slowKO = kind==='ko' && !legacy;
    const now = this.ctx.currentTime;
    const group = this.recordings[grunts];
    let clip;
    if (legacy) {
      clip = this.choose('voice/'+characters[index].recordings+'/'+kind);
    } else if (slowKO) {
      clip = this.koGrunt;
    } else if (hurt && group?.length) {
      if (now-this.lastHit>=1.5) this.nextGrunt = Math.floor(Math.random()*group.length);
      this.lastHit = now;
      clip = group[this.nextGrunt];
      this.nextGrunt = (this.nextGrunt+1)%group.length;
    }
    const profile = characters[index].voice;
    const key = profile+'_'+kind;
    if (!clip) {
      const take = this.variant(key,4);
      const id = key+'_'+(take+1);
      clip = this.buffers[id] || this.buffers[key] ||
        (this.vocals[id] ??= vocal(this.ctx,profile==='sharp',kind,take));
    }
    const previous = this.speakers[index];
    // Let the last hit register before the KO scream takes over.
    const delay = kind==='ko' && previous?.hurt ? .12 : 0;
    if (previous && this.playing.has(previous.source)) previous.source.stop(now+delay);
    const level = hurt ? .76 * (legacy ? 1 : MIX.hitGrunt * (loud ? MIX.heavyGruntBoost : 1))
      : kind==='ko' ? 1.06 * MIX.koScream : .69;
    const pitch = legacy ? 1 : slowKO ? .85 : index===0 ? .97 : 1.10;
    const voice = this.sample(clip,level,pitch,false,legacy,delay);
    if (slowKO && voice) voice.gain.connect(this.koReverb);
    this.speakers[index] = {...voice,hurt};
  }

  splatter() {
    if (this.random()<.5 && !this.sample(this.choose('special/blood_splatter'),.21))
      this.voice('noise',730,290,.21,.1);
  }

  unlock() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    if (!this.ctx) {
      const ctx = this.ctx = new Audio();
      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : MIX.master;
      this.bus = ctx.createDynamicsCompressor();
      this.bus.threshold.value = -10;
      this.bus.knee.value = 8;
      this.bus.ratio.value = 8;
      this.bus.attack.value = .002;
      this.bus.release.value = .17;

      // Catch coincident transients after the full mix, including the echo return.
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = MIX.limiterThresholdDb;
      limiter.knee.value = 0;
      limiter.ratio.value = 20;
      limiter.attack.value = 0;
      limiter.release.value = .09;
      const trim = ctx.createGain();
      trim.gain.value = MIX.limiterTrim;
      this.bus.connect(this.master).connect(limiter).connect(trim).connect(ctx.destination);

      this.noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      let seed = 903;
      for (let i = 0; i < data.length; i++) {
        seed = Math.imul(1664525, seed) + 1013904223 >>> 0;
        data[i] = seed / 2147483648 - 1;
      }

      // A short decaying impulse for the slowed KO grunt only.
      if (!oldVoices.ko) {
        const impulse = ctx.createBuffer(1, Math.round(ctx.sampleRate*.46), ctx.sampleRate);
        const tail = impulse.getChannelData(0);
        for (let i=0; i<tail.length; i++) tail[i] = data[i] * Math.exp(-6*i/tail.length);
        this.koReverb = ctx.createConvolver();
        this.koReverb.buffer = impulse;
        const wet = ctx.createGain();
        wet.gain.value = .28;
        this.koReverb.connect(wet).connect(this.bus);
      }

      // A single quiet, damped echo for the cathedral's acoustics.
      const delay = ctx.createDelay();
      delay.delayTime.value = .143;
      const damp = ctx.createBiquadFilter();
      damp.frequency.value = 1600;
      const level = ctx.createGain();
      level.gain.value = .16;
      delay.connect(damp).connect(level).connect(this.bus);
      level.connect(delay);
      this.echo = delay;
      this.wind();
      const music = ctx.createGain();
      music.gain.value = MIX.music;
      music.connect(this.bus);
      this.score = new Score(ctx,music,this.noise);
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }

  mute(muted) {
    this.muted = muted;
    if (this.ctx) this.master.gain.setTargetAtTime(muted ? 0 : MIX.master, this.ctx.currentTime, .012);
  }

  wind() {
    const ctx = this.ctx;
    const source = ctx.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    this.air=ctx.createGain();
    this.air.connect(this.bus);
    this.rumble=ctx.createGain();
    this.rumble.gain.value=0;
    const low=ctx.createBiquadFilter();
    low.type='lowpass';
    low.frequency.value=96;
    low.Q.value=4;
    source.connect(low).connect(this.rumble).connect(this.bus);
    for (const [hz, depth, rate, volume] of [[221, 95, .134, .22], [810, 290, .077, .038]]) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = hz;
      filter.Q.value = 1.5;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = rate;
      const sweep = ctx.createGain();
      sweep.gain.value = depth;
      lfo.connect(sweep).connect(filter.frequency);
      lfo.start();
      const gain = ctx.createGain();
      gain.gain.value = volume;
      source.connect(filter).connect(gain).connect(this.air);
    }
    source.start();
  }

  voice(type, startHz, endHz, length, gain, attack = .003, offset = 0) {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.muted) return;
    const t = ctx.currentTime + offset;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(gain, t + attack);
    env.gain.exponentialRampToValueAtTime(.0001, t + length);
    env.connect(this.bus);
    env.connect(this.echo);

    let source, pitch;
    if (type === 'noise') {
      source = ctx.createBufferSource();
      source.buffer = this.noise;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.Q.value = .76;
      pitch = band.frequency;
      source.connect(band).connect(env);
    } else {
      source = ctx.createOscillator();
      source.type = type;
      pitch = source.frequency;
      source.connect(env);
    }
    pitch.setValueAtTime(startHz, t);
    pitch.exponentialRampToValueAtTime(endHz, t + attack + (length - attack) * .45);
    this.playing.add(source);
    source.onended = ()=>this.playing.delete(source);
    source.start(t);
    source.stop(t + length + .01);
  }

  steel(event) {
    if (event==='slash')
      return this.sample(this.choose('hits/sword_swing'),.68 * MIX.swordSwing,.94+.12*this.random(),false,false);
    if (event==='stab')
      return this.sample(this.choose('hits/knife_stab'),.88 * MIX.impact,1,false,false);
    const click = event==='sheath';
    const clash = event==='clash';
    const length = click ? .095 : clash ? .45 : .69;
    for (const delay of [0,.036]) {
      this.voice('noise',click ? 3800 : 1050,click ? 580 : 7200,
        click ? .055 : .26,clash ? .56 * MIX.impact : .32,click || clash ? .002 : .08,delay);
      for (const [i,hz] of [1420,2385,3800].entries()) {
        const pitch = hz * (delay ? 1.065 : 1);
        this.voice('sine',pitch*(click ? 1.2 : .89),pitch,length,
          (clash ? .115 * MIX.impact : .065)/(1+i),click || clash ? .002 : .04,delay);
      }
    }
    if (click) this.voice('triangle',354,112,.12,.3);
  }

  swing(type) {
    if (this.sample(this.choose('hits/whoosh'),.32)) return;
    const weight = type === 'light' ? 1 : type === 'kick' ? 1.22 : 1.48;
    this.voice('noise', 3800 / weight, 260, .24 * weight, .42, .056);
    this.voice('triangle', 241 / weight, 57, .22 * weight, .1, .08);
  }

  hit(type, blocked=false) {
    const cue = blocked ? 'block' : type;
    if (this.sample(this.choose(impacts[cue]),(cue==='super' ? 1.13 : .89) * MIX.impact)) return;
    const name = cue==='projectile' ? 'heavy' : cue;
    const n = this.variant(name,6);
    const pitch = .92+.16*this.random();
    const vol = (.85+.27*this.random()) * MIX.impact;
    const replacement = this.buffers[name+'_'+(n+1)] || this.buffers[name];
    if (this.sample(replacement,.93 * MIX.impact)) return;
    const mass = {light:1,heavy:1.4,kick:1.18,block:1.32,fall:1.64,super:1.85}[name];
    const size = mass * [1,.92,1.08,.96,1.13,1.04][n];
    const tone = pitch/size;
    const slap = [3700,4900,3000,5700,4200,3400][n]*tone;
    // Cloth, resonant thump and a sharp transient. The guard is low and hollow.
    this.voice('noise',1450*tone,180,.32*size,.54*vol,.014);
    this.voice('sine',161*tone,43*pitch,.35*size,.94*vol,.005);
    this.voice('triangle',326*tone,78,.15*size,.38*vol);
    if (blocked) {
      this.voice('noise',810*tone,230,.19,.72*vol);
      for (const hz of [243,382,591]) this.voice('sine',hz*tone,hz*tone*.93,.17,.18*vol);
    } else {
      this.voice('noise',slap,670,.095*size,.98*vol);
      this.voice('noise',950*tone,160,.25*size,.92*vol,.008);
      if (type==='fall') this.voice('noise',2320,370,.55,.68 * MIX.impact,.019,.09);
      if (type==='super') this.boom(MIX.impact);
    }
  }

  boom(level=1) {
    this.voice('sine', 85, 30, 1.65, .8 * level, .012);
    this.voice('noise', 410, 70, 1.6, .93 * level, .018);
  }

  announce(name, round=1) {
    const id = {round:'round_'+round, win:'you_win',lose:'you_lose'}[name] || name;
    this.announcer = this.sample(this.buffers[id],1.04);
    if (this.announcer) return;
    if (name === 'super') {
      this.boom();
      this.voice('noise', 170, 4800, 1.32, .39, .92);
      this.voice('sine', 83, 659, 1.31, .085, 1);
      return;
    }
    if (name === 'ko' || name === 'fight') this.boom();
    // Low brass voiced in D minor. FIGHT answers the two notes of ROUND.
    const notes = {
      round: [146.83, 220],
      fight: [293.66],
      ko: [146.83, 73.42],
      win: [146.83, 220, 293.66, 440],
      lose: [174.61, 146.83, 110, 73.42]
    }[name];
    if (!notes) return;
    notes.forEach((hz, i) => {
      const delay = i * (name === 'ko' ? .32 : .17);
      const length = i === notes.length - 1 ? 1.25 : .65;
      this.voice('triangle', hz * 1.018, hz, length, .29, .018, delay);
      this.voice('triangle', hz * 1.5, hz * 1.492, length, .106, .034, delay);
      this.voice('sine', hz * .51, hz * .5, length, .27, .012, delay);
      this.voice('noise', 1600, 400, .24, .14, .005, delay);
    });
  }
}
