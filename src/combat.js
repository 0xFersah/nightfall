import { cast, startCast, updateShots, isBlink, labels } from './specials.js';
import { directShowcase, showcase } from './showcase.js';
import { characters } from './characters.js';
import { Brain } from './ai.js';
import { direct, reel } from './demo.js';

// Windows in unscaled FBX seconds, followed by damage and height in metres.
export const attacks = {
  rising: {speed:1.86, reach:1.23, advance:.3, type:'heavy', hits:[[.34,.56,13,1.42]]},
  spin: {speed:2.16, reach:1.27, advance:.76, type:'kick', launches:true,
    hits:[[.51,.67,5,1.42],[1.94,2.1,7,1.24]]},
  reverseSpin: {speed:2.1, reach:1.27, advance:.76, type:'kick', launches:true,
    hits:[[.53,.68,5,1.4],[1.9,2.06,7,1.36]]},
  sweep: {speed:1.56, reach:1.13, advance:.18, type:'kick', hits:[[.28,.43,7,.35]]},
  launcher: { speed:1.37, reach:1.11, advance:.29, type:'heavy', launches:true,
    hits:[[.215,.36,10,1.57]] },
  airJab: { speed:1.65, reach:1, advance:0, type:'light', hits:[[.13,.32,7,1.05]] },
  flight: { speed:1.8, reach:1.36, advance:0, type:'kick', hits:[[.15,.45,11,.72]] },
  dive: { speed:1.8, reach:1.34, advance:0, type:'heavy', hits:[[.075,.45,13,.55]] },
  crimson: { speed:1.55, reach:.94, advance:2.55, type:'light', hits:[[.36,.5,12,1.35]] },
  punch: { speed: 1.95, reach: .94, advance: .21, type: 'light',
    hits: [[.36,.5,6,1.35]] },
  combo: { speed: 1.68, reach: 1.02, advance: .32, type: 'light',
    hits: [[.59,.69,3,1.48],[.83,.93,3,1.44],[1.06,1.17,3,1.49],[1.33,1.45,6,1.46]] },
  kick: { speed: 2.08, reach: 1.32, advance: .49, type: 'kick',
    hits: [[.91,1.13,11,1.49]] },
  heavy: { speed: 1.85, reach: .96, advance: .33, type: 'heavy',
    hits: [[.62,.81,14,1.29]] },
  hurricane_kick: { speed: 1.49, reach: 1.34, advance: 1.36, type: 'kick',
    hits: [[.44,.55,4,1.1],[.87,.98,4,1.08],[1.33,1.45,6,1.1]] },
  roll_kick: { speed: 1.85, reach: 1.23, advance: .55, type: 'kick',
    hits: [[.54,.64,5,.68],[.70,.82,6,.71]] },
  special: { speed: 1, reach: 1.15, advance: 3.8, type: 'super',
    hits: [[.87,1,4,1.7],[1.13,1.24,4,1.64],[1.30,1.42,5,1.48],[1.56,1.71,27,.96]] }
};

const airMoves = {punch:'airJab',kick:'flight',heavy:'dive'};
const swordMoves = {punch:'slash', combo:'swordCombo', kick:'swordJump', heavy:'lunge'};
// Windows follow the two tips' forward passes in the trimmed 30 fps takes.
const bladeAttack = (base,speed,advance,hits) => ({
  sword:true, speed, advance, hits, reach:attacks[base].reach*1.4, type:attacks[base].type
});
Object.assign(attacks,{
  slash:bladeAttack('punch',1.18,.39,[[.35,.435,9,1.48]]),
  lunge:bladeAttack('heavy',1.55,1.43,[[.5,.6,9,1.05],[1.41,1.5,12,1.46]]),
  swordJump:bladeAttack('kick',1.75,1.69,[[1.075,1.2,17,1.49]]),
  swordCombo:bladeAttack('combo',1.84,.97,[[.62,.72,6,1.28],[1.3,1.4,6,1.37],[2.2,2.31,10,1.39]])
});
const crimsonSlash = bladeAttack('punch',1.32,2.55,[[.35,.435,15,1.48]]);
const swordSuper = bladeAttack('special',1.32,3.8,[[.50,.60,9,1.05],[1.41,1.51,11,1.46],[2.64,2.78,30,1.53]]);
const gravity = 14.8;
const poses = { crimson:'punch', cloak:'stagger', shadow:'stagger', geyser:'rising' };
const speeds = { flip:1.83, orb:2.04, swarm:1.8, slam:1.05, geyser:1.8, leap:1.04, retreat:1.06, land:2.5, tumble:1.18, kip:2.6, dash: 1.78, dodge: 1.48, hit: 2.2, walk: 2.25, block: 1.55 };
const free = f => ['idle', 'walk', 'block'].includes(f.move);
export const clamp = x => Math.max(0, Math.min(1, x));
export const smooth = x => clamp(x) ** 2 * (3 - 2 * clamp(x));

// Integrate the displacement over each tick, so a collision consumes the
// remaining travel naturally without storing up motion against a wall.
function motion(f,t) {
  const u = t / f.length;
  switch (f.move) {
    case 'walk': return .54 * (u - .016 * Math.sin(4 * Math.PI * u));
    case 'flip': return -1.62 * smooth(u);
    case 'dash': return 1.08 * smooth(u);
    case 'special': return 3.8 * (1 - (1 - clamp(u)) ** 2.12);
    case 'knockout': return (f.launched ? 3.3 : 1.08) * smooth(t / 1.28);
    default: return f.attack ? f.attack.advance * smooth(t / f.attack.hits.at(-1)[0]) : 0;
  }
}

export class Game {
  constructor(fighters, fx, sound, mode = false) {
    const demo = !!mode;
    this.showcase = mode==='showcase';
    this.reel = this.showcase ? showcase : reel;
    Object.assign(this, { fighters, fx, sound, demo, elapsed: 0, cue: 0, captionIndex: 0 });
    fighters.forEach((f,i) => f.index = i);
    this.player=demo && !this.showcase ? 1 : 0;
    this.meterRate=demo ? this.reel.meterRate ?? 1 : 1;
    this.wins = [0,0];
    this.round = 1;
    this.reset(demo ? 'vs' : 'ready');
  }
  setPhase(phase) {
    this.phase = phase;
    this.age = 0;
    if (phase === 'fight' || phase === 'victory') this.shake = .69;
  }
  reset(phase) {
    this.slam = false;
    if (this.round===1) this.sound.reset();
    this.fx.clear();
    this.setPhase(phase);
    this.shots=[];
    this.effects=[];
    this.clock = 60;
    this.brain = new Brain();
    this.peakSlow = 0;
    this.stop = this.shake = this.punchZoom = this.dark = this.superAge = 0;
    this.superFighter = this.winner = null;
    this.sheathAt = null;
    for (const f of this.fighters) {
      f.face = f.index ? -1 : 1;
      Object.assign(f, {
        armed:false, drewThisRound:false, round:this.round, slashSide:0, lungeSide:0, blockSide:0,
        fade:0, blink:0, vent:0, lowGuard:false, calledAt:-10, call:'',
        damageTime:-10, before:100, readyTime:-10, hp:100, ghost:100, meter:0, count:0, jabCount:0, comboTime:0, link:0, delay:0,
        x: -f.face * (phase === 'ready' ? 1.36 : 1.32),
        lift:0, depth:0, push:0, air:null, tilt:0, launched:false, move:null
      });
      f.resetPose();
      this.begin(f, 'idle');
      f.update(0);
    }
    if (phase === 'intro' && !this.demo) this.sound.announce('round',this.round);
  }
  start() {
    this.elapsed = 0;
    this.round = 1;
    this.wins = [0,0];
    this.reset('vs');
  }
  effect(kind,x,dir) {
    this.effects.push({kind,x,dir,age:0});
  }
  begin(f, move, dir = 1) {
    if ((move==='draw' || move==='sheath') && (!f.swords || f.air || f.armed===(move==='draw'))) return;
    if (move==='draw') f.drewThisRound = true;
    if (move==='tumble' || move==='knockout') f.armed=false;
    if (f.armed) move=swordMoves[move] || move;
    if (!startCast(this,f,move)) return;
    f.fade=0;
    if (move === 'jump') {
      if (f.air) return;
      f.air = {kind:'jump', vy:5.85, vx:dir*f.face*2.98};
      this.sound.swing('kick');
      move = dir<0 ? 'retreat' : 'leap';
    }
    if (f.air && Object.values(airMoves).includes(move)) {
      f.air.kind='attack';
      if (move==='dive') {
        f.air.vx = f.face*5.4;
        f.air.vy = -2.7;
      } else if (move==='flight') f.air.vx = f.face*3.65;
    }
    if (move === 'special') {
      if (f.meter < 100 || this.superFighter) return;
      f.meter = 0;
      this.superFighter = f;
      this.superAge = 0;
      this.sound.announce('super');
      this.fx.charge(f.x, f.face);
    }
    if (move === f.move && free(f) && dir === f.dir) return;
    const attack = f.armed && move==='special' ? swordSuper :
      f.armed && move==='crimson' ? crimsonSlash : attacks[move];
    if (attack && !attack.sword) this.sound.swing(attack.type);
    if (attack || labels[move]) this.sound.grunt(f.index,'attack');
    let clip = move==='block' && f.index ? 'block_right' : poses[move] || move;
    if (f.armed) {
      if (f.clips['guard_'+clip]) clip='guard_'+clip;
      if (move==='block') clip=f.blockSide++%2 ? 'block_b' : 'block_a';
      if (move==='slash' || move==='crimson') clip=f.slashSide++%2 ? 'short_b' : 'short_a';
      if (move==='lunge') clip=f.lungeSide++%2 ? 'long_b' : 'long_a';
      if (move==='special') clip='guard_idle';
      if (move==='swordJump') clip=f.slashSide%2 ? 'jump_attack_b' : 'jump_attack_a';
      if (move==='swordCombo') clip='sword_combo';
    }
    const speed = attack?.speed ?? speeds[move] ?? 1;
    let length = f.duration(clip);
    if (attack===swordSuper) length=f.duration('long_a')+f.duration('jump_attack_b');
    Object.assign(f, {
      move, attack, dir, t:0, speed, length, depth:0,
      landed:false, hits:0, swings:0
    });
    if (move === 'punch' || move==='slash') {
      f.jabCount++;
      f.link = .83;
    } else if (attack || move === 'hit') {
      f.jabCount = f.link = 0;
    }
    if (move === 'hit') f.stun = .36;
    const reverse = move === 'walk' && dir < 0;
    f.play(clip, reverse ? -speed : speed, move === 'idle' || move === 'walk',
      move === 'hit' || move==='draw' ? .075 : .115, true);
  }
  controls(dt, input) {
    const p=this.fighters[this.player], c=this.fighters[1-this.player];
    const canLink = (p.move==='punch' && p.t>.73 || p.move==='slash' && p.t>.44)
      && input.queue[0]?.move==='punch' && !input.queue[0].down;
    const midair = p.air?.kind==='jump' && p.lift>.16;
    const command = input.read(dt, free(p) || canLink || midair,p);
    if (command && midair) {
      const move = airMoves[command.move];
      if (move) this.begin(p,move);
    } else if (command) {
      const finishCombo = command.move === 'punch' && p.jabCount >= 2 && p.link > 0;
      const {move,dir} = command;
      p.lowGuard = move==='block';
      this.begin(p,finishCombo ? 'combo' : move, ['walk','dash','jump'].includes(move) ? dir*p.face : 1);
    }
    const ai = this.brain.read(dt, c, p, free(c), this.shots);
    if (ai) {
      c.lowGuard = !!ai.low;
      this.begin(c, ai.move, ai.dir);
    }
  }
  evading(target) {
    if (target.move==='kip') return true;
    if (target.move==='flip') return target.t < target.length*.5;
    if (isBlink(target.move)) return target.t<.42;
    return target.move === 'dodge' && target.t > .055 && target.t < .72;
  }
  launch(f, vy, vx, peak=false) {
    f.air = {kind:'juggle', vy, vx, bounces:0, hits:0, peak};
    f.push = 0;
    this.begin(f,'tumble');
  }
  airborne(f,dt) {
    const a = f.air;
    this.translate(f,a.vx*f.face*dt);
    f.lift += (a.vy - gravity*dt*.5)*dt;
    a.vy -= gravity*dt;
    if (a.peak && a.vy<=0) {
      this.peakSlow = .15;
      a.peak = false;
    }
    const tossed = a.kind === 'juggle';
    if (tossed && !a.bounces) {
      // Blend into the grounded take just before impact, including when a
      // third hit sends the fighter down faster than a normal launch.
      const remaining = (a.vy+Math.sqrt(a.vy*a.vy + 2*gravity*Math.max(0,f.lift)))/gravity;
      if (remaining < .2 && !a.falling) {
        a.falling=true;
        f.play('bounce',.74,false,.19);
      }
      f.tilt = -.88 * smooth(f.lift*2.5) * smooth(remaining/.2);
    }
    if (f.lift>0) return;
    f.lift = f.tilt = 0;
    const slam = a.kind==='slam';
    const hard = tossed || slam || f.move==='dive';
    if (slam && this.phase==='fight') {
      this.shots.push({kind:'wave',owner:f,age:0,x:f.x,dir:f.face});
      this.effect('crater',f.x,f.face);
    }
    if (!a.bounces) {
      this.fx.particles.dust(f.x, hard ? 1.54 : .53);
      if (hard) {
        this.shake = .86;
        this.sound.hit(slam ? 'super' : 'fall');
      }
    }
    if (tossed && !a.bounces) {
      a.vy=2.15;
      a.vx*=.46;
      a.bounces++;
      return;
    }
    f.air = null;
    this.begin(f,tossed ? 'kip' : 'land');
  }
  advance(f, dt) {
    f.blink=Math.max(0,f.blink-dt);
    f.vent=Math.max(0,f.vent-dt);
    f.link -= dt;
    if (f.link <= 0) f.jabCount = 0;
    const t = f.t;
    if (f.attack===swordSuper && t===0) {
      if (this.superAge<1.44) return;
      f.play('long_a',f.speed,false,.12,true);
    }
    f.t += f.speed * dt;
    if (f.move==='draw' || f.move==='sheath') {
      const contact = Math.min(...f.swords.blades.map(blade=>blade[f.move]));
      if (t<contact && f.t+1e-6>=contact && f.armed!==(f.move==='draw')) {
        f.armed = f.move==='draw';
        this.sound.steel(f.move);
      }
    }
    if (f.attack===swordSuper || f.move==='swordJump') {
      const start = f.attack===swordSuper ? f.duration('long_a') : 0;
      if (t<start && f.t>=start) f.play('jump_attack_b',f.speed,false,.115,true);
      const u = clamp((f.t-start-.48)/.69);
      f.lift = 4*u*(1-u)*.52;
      if (t<start+1.17 && f.t>=start+1.17) this.fx.particles.dust(f.x,1.1);
    }
    if (this.phase==='fight' && cast(this,f,t)) return;
    if (!f.air) f.tilt=0;
    if (f.move === 'block' && f.t > .51 && !f.armed) f.action.paused = true;
    let step = motion(f, f.t) - motion(f, t);
    if (f.move === 'knockout') {
      step *= -1;
      if (f.launched) f.lift = Math.sin(Math.PI * clamp(f.t / 1.28)) * .82;
    }
    const landing = f.move === 'knockout' ? 1.18 : f.attack===swordSuper ? 2.74 : f.move === 'special' ? 1.63 :
      f.launched ? 1.45 : f.move === 'hurricane_kick' ? 1.54 : Infinity;
    if (t < landing && f.t >= landing) {
      this.fx.particles.dust(f.x, f.launched ? 1.6 : .8);
      this.sound.hit('fall');
    }
    if (f.move === 'dodge') f.depth = -.46 * Math.sin(Math.PI * clamp(f.t / f.length));
    if (f.move === 'hit' && f.launched) f.lift = Math.sin(Math.PI * clamp(f.t / 1.45)) * .78;
    const pushed = f.push * (1 - Math.exp(-dt * (f.launched ? 4 : 12)));
    f.push -= pushed;
    this.translate(f, f.dir * step - pushed);
    if (f.attack) {
      const window = f.attack.hits[f.swings];
      if (window && f.t >= window[0] - (f.attack.sword ? 0 : .19)) {
        if (f.attack.sword) this.sound.steel('slash');
        else if (f.swings>0) this.sound.swing(f.attack.type);
        f.swings++;
      }
    }
    if (f.air) return this.airborne(f,dt);
    if (f.move === 'hit' ? f.t >= f.stun * f.speed : !free(f) && f.t >= f.length) {
      if (f.move === 'knockout' || f.move === 'victory') return;
      if (f === this.superFighter) this.superFighter = null;
      f.lift = 0;
      f.launched = false;
      this.begin(f, 'idle');
    }
  }
  translate(f, amount) {
    const other = this.fighters[1 - f.index];
    const gap = (other.x - f.x) * f.face;
    const stride = Math.max(gap - 6.4, Math.min(gap - .71, amount));
    f.x = Math.max(-4.5, Math.min(4.5, f.x + stride * f.face));
  }
  damage(f, target, amount, hold, blocked=false, loud=false) {
    // Reserve the knockout for the finisher of a multi-part move.
    target.before = target.hp;
    target.damageTime = this.elapsed;
    // The longer exhibition uses a larger life pool. HUD values stay in percent.
    const loss = this.showcase ? amount*100/showcase.health : amount;
    target.hp = Math.max(hold ? Math.min(1,target.hp) : 0, target.hp-loss);
    target.delay = .41;
    const gain = (fighter,value) => {
      if (fighter.meter >= 100) return;
      fighter.meter = Math.min(100, fighter.meter + value * this.meterRate);
      if (fighter.meter === 100) fighter.readyTime = this.elapsed;
    };
    if (f.move !== 'special') gain(f, amount*.86);
    gain(target, amount*.76);
    if (!blocked) {
      f.count = f.comboTime > 0 ? f.count+1 : 1;
      f.comboTime = 1.07;
      target.count = target.comboTime = 0;
      this.sound.grunt(target.index,'hurt',loud);
    }
  }
  juggleLimit(f) {
    return f.air?.kind==='juggle' && (f.air.hits>=3 || f.air.bounces>0);
  }
  detect(f, target) {
    if (!f.attack) return;
    const hit = f.attack.hits[f.hits];
    if (!hit || f.t < hit[0]) return;
    if (f.t > hit[1]) { f.hits++; return; }
    const gap = (target.x - f.x) * f.face;
    const body = f.config.body, hurt = target.config.body;
    const reach = f.attack.type==='kick' || f.move==='dive' ? body.kickReach : body.handReach;
    if (gap < 0 || gap > f.attack.reach + reach + (hurt.radius - .19)) return;
    if (this.evading(target) || this.juggleLimit(target)) return;
    const height = hit[3] + (f.air ? f.lift : 0);
    if (height < target.lift+hurt.bottom || height > target.lift+hurt.top) return;
    if (target === this.superFighter) return;
    f.landed = true;
    const last = ++f.hits === f.attack.hits.length;
    this.impact(f,target,{
      move:f.move, type:f.move==='special' && !last ? 'kick' : f.attack.type,
      dir:f.face, height, power:hit[2], last, launches:f.attack.launches
    });
  }
  impact(f,target,{move,type,dir,height,power,last,launches}) {
    const special = move==='special';
    const blocked = target.move==='block' && (move!=='sweep' || target.lowGuard);
    const damage = power * (blocked ? .2 : 1);
    const finish = last && special && !blocked;
    const heavy = type==='heavy' || finish || (move==='combo' && last);
    this.damage(f,target,damage,special && !last,blocked,type==='heavy' || special || !!labels[move]);
    if (!blocked && !finish && target.air?.kind==='juggle') {
      const a = target.air;
      a.hits++;
      a.falling=false;
      a.vy = a.hits===3 ? -3.25 : 2.85;
      a.vx = dir*(a.hits===3 ? 2.08 : .45);
      this.begin(target,'tumble');
    } else if (!blocked && launches && last) {
      this.launch(target,6.35,dir*.51,true);
    } else if (!blocked && move==='wave') {
      this.launch(target,2.83,dir*1.52);
    } else if (!blocked && target.air && !finish) {
      this.launch(target,2.25,dir*.72);
    } else if (!blocked) {
      target.air = null;
      target.tilt = target.lift = 0;
      if (finish) target.armed=false;
      this.begin(target, 'hit');
      target.launched = finish;
      target.stun = finish ? .87 : special ? .55 : type === 'light' ? .32 : .46;
      target.push = finish ? 3.35 : !last ? .06 : type === 'light' ? .19 : .62;
    } else {
      target.push = .09;
    }
    const sword = move===f.move && f.attack?.sword;
    if (!sword) target.flash(blocked);
    const strength = blocked ? .22 : { light:.48, kick:.78, heavy:1, super:1.8 }[type];
    this.shake = strength;
    if (strength > .7) this.punchZoom = strength;
    this.stop = blocked ? .05 : finish ? .3 : type === 'light' ? .066 : .1;
    const clash = blocked && (target.armed || sword);
    this.fx.hit(target.x - target.config.body.radius*dir, height,dir,type,blocked,
      (last && move==='combo') || special, move, sword, clash);
    if (clash) this.sound.steel('clash');
    if (sword && !blocked) this.sound.steel('stab');
    const impact = move==='orb' ? 'projectile' : heavy && !finish ? 'heavy' : type;
    if (move!=='geyser' || blocked) this.sound.hit(impact,blocked);
    if (heavy && !blocked && this.fx.particles.drops) this.sound.splatter();
    if (target.hp <= 0) this.knockout(f);
  }
  knockout(winner) {
    if (isBlink(winner.move)) this.begin(winner,'idle');
    this.shots=[];
    this.winner = winner;
    this.wins[winner.index]++;
    const loser = this.fighters[1 - winner.index];
    if (loser === this.superFighter) this.superFighter = null;
    loser.push = 0;
    loser.lift = loser.tilt = 0;
    loser.air = null;
    this.begin(loser, 'knockout');
    this.sound.grunt(loser.index,'ko');
    this.setPhase('ko');
    if (!this.demo) this.sound.announce('ko');
  }
  entrance(index) {
    this.setPhase('entrance');
    this.entrant = index;
    const f = this.fighters[index];
    this.begin(f, characters[index].intro);
    this.sound.swing('heavy');
    this.sound.grunt(index,'attack');
  }
  timeline() {
    if (this.phase === 'vs') {
      if (this.age >= .61 && !this.slam) {
        this.slam = true;
        this.shake = .76;
        this.sound.hit('super',false);
      }
      if (this.age >= this.reel.vs - 1e-6) this.entrance(0);
    } else if (this.phase === 'entrance' && this.age >= this.reel.entrance - 1e-6) {
      if (!this.entrant) this.entrance(1);
      else {
        this.setPhase('intro');
        this.fighters.forEach(f=>this.begin(f,'idle'));
        if (!this.showcase) this.sound.announce('round',this.round);
      }
    } else if (this.phase === 'intro') {
      if (this.age >= (this.demo ? this.reel.round : 1.64)) {
        this.sound.announce('fight');
        this.setPhase('fight');
      }
    } else if (this.phase === 'ko') {
      if (this.demo && this.elapsed >= this.reel.ko && !this.koTone) {
        this.sound.announce('ko');
        this.koTone = true;
      }
      // Wait for the fall and the attack recovery, including any hitstop.
      // The dual sheath clip releases each sword at its own hip contact.
      const winner = this.winner;
      const loser = this.fighters[1-winner.index];
      if (winner.armed || winner.move==='draw' || winner.move==='sheath') {
        if (winner.armed && free(winner) && !winner.air && loser.t>=1.28 && (!this.demo || this.koTone)) {
          this.sheathAt = this.elapsed;
          this.begin(winner,'sheath');
        }
        return;
      }
      if (this.demo ? this.elapsed >= this.reel.victory : this.age >= 2.38) {
        this.setPhase('victory');
        this.begin(this.winner, 'victory');
        this.sound.announce(this.winner.index === this.player ? 'win' : 'lose');
      }
    } else if (this.phase === 'victory') {
      if (this.demo ? this.elapsed >= this.reel.end - 1e-6 : this.age >= 3.35) {
        if (this.demo || this.wins.includes(2)) this.setPhase('end');
        else { this.round++; this.reset('intro'); }
      }
    }
  }
  tick(dt, input) {
    this.elapsed += dt;
    this.age += dt;
    this.timeline();
    if (this.demo && this.phase === 'fight') {
      if (this.showcase) directShowcase(this);
      else direct(this);
    }
    const charged = this.superFighter;
    if (charged) this.superAge += dt;
    const charge = charged && this.superAge < 1.86;
    this.dark = charge ? smooth(this.superAge / .24) * smooth((1.86 - this.superAge) / .45) : 0;
    const slowDraw = this.showcase && this.fighters[1].move==='draw';
    const scale = slowDraw ? .30 : charge ? (this.superAge < .48 ? 0 : .25)
      : this.phase === 'ko' && this.age < 1.28 ? .25 : this.peakSlow>1e-6 ? .23 : 1;
    this.peakSlow = Math.max(0,this.peakSlow-dt);
    this.shake *= Math.exp(-dt * 9);
    this.punchZoom *= Math.exp(-dt * 6);
    const impactFreeze = this.fx.power === 2 && this.stop > 0;
    this.fx.update(impactFreeze ? 0 : dt * (charge ? .69 : scale), dt);
    if (impactFreeze && this.stop <= dt + 1e-6) this.shake = 1.65;
    this.stop = Math.max(0, this.stop - dt);
    const step = this.stop > 0 ? 0 : dt * scale;
    for (const f of this.fighters) {
      f.highlight((charged === f ? 1 : -1) * this.dark);
      f.delay -= dt;
      if (f.delay < 0) f.ghost = Math.max(f.hp, f.ghost - dt * 38);
      f.comboTime -= step;
    }
    for (const e of this.effects) e.age+=dt*scale;
    this.effects=this.effects.filter(e=>e.age<.85);
    if (step > 0) {
      if (this.phase === 'fight' && !this.demo && !charge) this.controls(step, input);
      for (const f of this.fighters) this.advance(f, step);
      if (this.phase === 'fight') {
        const [a,b] = this.fighters;
        this.detect(a,b);
        if (this.phase==='fight') this.detect(b,a);
        if (this.phase==='fight') updateShots(this,step);
        this.clock = Math.max(0, this.clock - step);
        if (!this.clock && this.phase === 'fight' && a.hp !== b.hp) this.knockout(a.hp > b.hp ? a : b);
      }
    }
    for (const f of this.fighters) f.update(step);
    const v = this.fighters[1];
    if (v.swords) this.fx.blades.step(v);
  }
}
