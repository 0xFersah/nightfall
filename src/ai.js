// The CPU commits to a choice between reaction ticks. Attacks are issued
// once, with a short recovery gap before another decision.
export class Brain {
  constructor() {
    this.wait = .34;
    this.intent = {move:'walk',dir:1};
    this.rangedDelay = 0;
  }
  read(dt, me, rival, available, shots = []) {
    this.wait -= dt;
    this.rangedDelay -= dt;
    if (!available) return;
    if (this.wait > 0) return this.intent;
    const d = Math.abs(me.x - rival.x);
    const chance = Math.random();
    const vesp = me.index===1;
    if (vesp && !me.armed && !me.drewThisRound && (me.hp<50 || me.round===2)) {
      this.wait=.63;
      this.intent={move:'idle'};
      return {move:'draw'};
    }
    const air = rival.air;
    const whiff = rival.attack && rival.t > rival.attack.hits.at(-1)[1] && !rival.landed;

    const hold = (move, dir=1, low=false) => {
      this.wait = .18 + Math.random()*.24 + (move==='block' ? .17 : 0);
      this.intent = {move,dir,low};
      return this.intent;
    };
    const attack = move => {
      this.wait = .48 + Math.random()*.38;
      this.intent = {move:'idle'};
      return {move,dir:1};
    };

    if (air?.kind==='juggle') {
      if (air.bounces || air.hits>=3) return hold('idle');
      if (d>1.56) return hold('walk');
      // A jab thrown too early passes under the opponent at the apex.
      if (air.vy>.8 && d<=1.09) {
        this.wait=.12;
        this.intent={move:'idle'};
        return this.intent;
      }
      if (chance<.24) return hold('idle');
      return attack(d<=1.09 ? 'punch' : 'kick');
    }
    if (rival.move==='kip') return hold(d>1.4 ? 'walk' : 'block');
    if (air && d<1.38 + Math.max(0,-air.vx*me.face)*.16) {
      if (chance < .68) return attack('launcher');
      return hold('block');
    }
    if (me.x*me.face < -3.32 && me.blink<=0 && d<2.55 && chance<.74)
      return attack(vesp ? 'cloak' : 'shadow');
    if (me.meter>=100 && d<3.1 && !air && chance<.8) return attack('special');

    const incoming = shots.some(s=>s.owner!==me && Math.abs(s.x-me.x)<1.98);
    if (incoming && chance<.43) return chance<.13 ? attack('flip') : hold('block');
    if (d>2.65 && this.rangedDelay<=0 && chance<.64) {
      this.rangedDelay=2.15 + Math.random();
      return attack(vesp ? 'swarm' : 'orb');
    }
    if (vesp && d>1.76 && d<3.45 && !air && chance<(whiff ? .78 : .37))
      return attack('crimson');
    if (me.armed && d<2.95 && chance<.65) {
      if (rival.attack && !rival.landed && chance<.14) return hold('block');
      if (d>1.72) return attack(chance<.38 ? 'kick' : 'heavy');
      return attack(chance<.39 ? 'punch' : 'combo');
    }
    if (d>1.65) {
      if (vesp && me.vent<=0 && chance>.78) return attack('geyser');
      if (!vesp && d<3.25 && chance>.82) return attack('slam');
      return d>2.08 && chance<.71 ? attack('dash') : hold('walk');
    }
    if (whiff) return attack(d<1.07 ? 'punch' : 'kick');
    if (rival.attack && !rival.landed && chance<.44) {
      if (chance<.1) return attack('dodge');
      return hold('block',1,rival.move==='sweep');
    }
    if (chance<.14) return hold('walk',-1);
    if (chance<.27) return hold('block');
    if (d>1.29) {
      if (chance<.6) return hold('walk');
      if (!vesp && chance>.83) return attack('hurricane_kick');
      return attack('kick');
    }
    const options = ['punch','combo','heavy','kick','roll_kick','sweep',
      'launcher',vesp ? 'reverseSpin' : 'spin'];
    return attack(options[Math.floor(Math.random()*options.length)]);
  }
}
