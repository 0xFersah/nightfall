const moves = {
  KeyW:'jump', KeyJ:'punch', KeyK:'kick', KeyL:'heavy', KeyI:'special',
  KeyQ:'spin', KeyE:'cast', KeyO:'roll_kick', KeyG:'toggleSwords', Space:'dodge'
};
const techniques = [
  ['orb','shadow','hurricane_kick','slam'],
  ['swarm','cloak','crimson','geyser']
];

const fixedKeys = {
  draw:'G', sheath:'G', slash:'J', swordCombo:'J, J, J', swordJump:'K', lunge:'L',
  punch:'J', kick:'K', heavy:'L', combo:'J, J, J', block:'S', dodge:'Space',
  flip:'A + Space', launcher:'S + J', sweep:'S + K', spin:'Q', reverseSpin:'Q',
  airJab:'Air J', flight:'Air K', dive:'Air L', special:'I', roll_kick:'O'
};

// Read the same fighter-specific slots used to interpret an E press.
export function moveKeys(f, move, dir=1) {
  const forward = f.face===1 ? 'D' : 'A';
  const back = f.face===1 ? 'A' : 'D';
  const slot = techniques[f.index].indexOf(move);
  if (slot>=0) return ['E', back+' + E', forward+' + E', 'S + E'][slot];
  const direction = dir<0 ? back : forward;
  if (move==='jump') return dir ? direction+' + W' : 'W';
  if (move==='dash') return 'Shift + '+direction;
  if (move==='walk') return direction;
  return fixedKeys[move];
}

export class Input {
  constructor() {
    this.held = new Set();
    this.queue = [];
    window.addEventListener('keyup', event => this.held.delete(event.code));
    window.addEventListener('blur', () => this.clear());
  }
  get direction() {
    return Number(this.held.has('KeyD')) - Number(this.held.has('KeyA'));
  }
  press(code) {
    this.held.add(code);
    // Accept either key order within the same tick. Keep the chord intact
    // if the player releases a modifier during recovery.
    for (const entry of this.queue) {
      if (!this.held.has(entry.code)) continue;
      if (code==='KeyA' || code==='KeyD') entry.dir=this.direction;
      if (code==='KeyS') entry.down=true;
    }
    const move = moves[code];
    if (move && this.queue.length < 3)
      this.queue.push({ code, move, dir:this.direction, down:this.held.has('KeyS'), ttl: move==='punch' ? .85 : .25 });
  }
  clear() {
    this.held.clear();
    this.queue.length = 0;
  }
  read(dt, available, fighter) {
    this.queue = this.queue.filter(entry => (entry.ttl -= dt) > 0);
    if (!available) return;
    if (this.queue.length) {
      const command=this.queue.shift();
      if (command.move==='toggleSwords') {
        if (!fighter.swords || fighter.air) return;
        return {move:fighter.armed ? 'sheath' : 'draw'};
      }
      if (fighter.air) return command;
      const dir=command.dir*fighter.face;
      if (command.down && command.move==='punch') command.move='launcher';
      if (command.down && command.move==='kick') command.move='sweep';
      if (command.move==='dodge' && command.dir<0) command.move='flip';
      if (command.move==='cast')
        command.move=techniques[fighter.index][command.down?3:dir<0?1:dir>0?2:0];
      if (command.move==='spin' && fighter.index) command.move='reverseSpin';
      return command;
    }
    if (this.held.has('KeyS')) return { move:'block' };
    if (!this.direction) return {move:'idle'};
    const dash = this.held.has('ShiftLeft') || this.held.has('ShiftRight');
    return { move:dash?'dash':'walk', dir:this.direction };
  }
}
