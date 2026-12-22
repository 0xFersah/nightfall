import * as THREE from 'three';
import { smooth } from './combat.js';

const mix = THREE.MathUtils.lerp;

export class CameraRig {
  constructor() {
    this.camera = new THREE.PerspectiveCamera(40, 16/9, .08, 60);
    this.reset();
  }
  reset() {
    this.guard = 0;
    this.mid = 0;
    this.distance = 4.4;
  }
  update(game, dt) {
    const { phase, age, elapsed, dark, fighters:[a,b], winner, superFighter } = game;
    const camera = this.camera;
    const gap = Math.abs(b.x - a.x);
    const mid = (a.x + b.x) / 2;
    const shot = game.showcase && phase==='fight' && game.beat;
    const crossing = shot && (shot.move==='cloak' || shot.move==='shadow');
    const tracking = phase === 'intro' ? 1 : 1 - Math.exp(-dt * (crossing ? 17 : 9));
    // Keep the floor and feet above the caption, including during hit zoom.
    const framing = game.showcase ? .39 : 0;
    const wide = Math.max(3.7 + framing + .18 * gap, (gap + 1.84) / (.7279 * camera.aspect));
    this.mid = mix(this.mid, mid, tracking);
    this.distance = mix(this.distance, wide, tracking);
    let x = this.mid, y = 1, height = 1.26;
    let distance = this.distance - game.punchZoom * (shot && !superFighter ? .15 : .28);
    let orbit = .025 * Math.sin(elapsed * .8);
    let roll = 0;
    if (phase === 'vs') {
      x = 0;
      orbit = 0;
      distance = 1.99 - .24*smooth(age/.68) - .12*smooth((age-.55)/.24) - .09*age/game.reel.vs;
      y = 1.43;
      height = 1.07;
    } else if (phase === 'entrance') {
      const f = game.fighters[game.entrant];
      const u = smooth(age/game.reel.entrance);
      x = f.x + .56 * f.face;
      y = 1.41;
      orbit = f.face * (.68-.4*u);
      height = .86 + .16*u;
      distance = 2.06 - .49*u;
    } else if (phase === 'ready') {
      x = 0;
      const spread = 1.36 * Math.max(1, camera.aspect / 1.78);
      a.x = a.root.position.x = -spread;
      b.x = b.root.position.x = spread;
      distance = Math.max(4.35, 6.4 / camera.aspect);
      orbit = 0;
    } else if (phase === 'intro') {
      const u = smooth(age / (game.demo ? game.reel.round : 1.64));
      orbit = -.51 * (1 - u);
      height = mix(.59, 1.26, u);
      distance -= (1-u)*.32;
      roll = .035*(1-u);
    } else if (phase === 'victory' || phase === 'end') {
      const w = winner.face;
      const u = phase === 'end' ? 1 : smooth(age / 1.2);
      x = mix(x, winner.x + 1.14 * w * camera.aspect / 1.78, u);
      y = mix(y, 1.19, u);
      orbit = u * w * (.43 + .085 * Math.sin((phase === 'end' ? 3 : age) * .83));
      height = mix(height, .81, u);
      distance = mix(distance, 3.18, u);
    } else if (phase === 'ko') {
      const u = smooth(age / 1.32);
      orbit = winner.face * .31 * Math.sin(u * Math.PI);
      height -= .51 * Math.sin(u * Math.PI);
      distance -= .41 * Math.sin(u * Math.PI);
      roll = -.061 * winner.face * Math.sin(u * Math.PI);
    } else if (superFighter) {
      const f = superFighter;
      const t = game.superAge;
      const focus = smooth(t/.6) * smooth((1.94-t)/.54);
      const armed = f.attack?.sword;
      const leap = armed ? 0 : smooth((f.t-.36)/.55) * smooth((1.6-f.t)/.48);
      x = mix(x, f.x + .16*f.face, focus);
      y += .24 * focus + .43 * leap;
      distance += .73 * leap;
      orbit = f.face * (focus * (.78 - .28*t) - leap * .26);
      roll = f.face * (.06 * dark - .05 * leap);
      height -= focus * .42 + leap * .32;
      distance = mix(distance, 2.08, focus);
      if (armed) {
        y += .29*focus;
        distance += .93*focus;
        orbit += .46*f.face*focus;
      }
    } else if (shot) {
      const t = elapsed-shot.at;
      const weight = smooth(t/.25)*smooth((shot.until-elapsed)/.29);
      const projectile = shot.move==='orb' || shot.move==='swarm';
      const close = ['hurricane_kick','crimson','geyser','spin','launcher'].includes(shot.move);
      const side = shot.i ? -1 : 1;
      // Open up for travel, then ease closer for contact without cutting
      // across the line of action. Follow the new midpoint during a blink.
      if (projectile || shot.move==='jump') {
        distance += weight*(shot.clash ? .58 : projectile ? .31 : .38);
      } else if (shot.move==='slam') {
        // Leave the ground wave visible all the way from caster to target.
        height += weight*.33;
        distance += weight*.24;
      } else if (crossing) {
        distance += weight*mix(1.05,-.22,smooth((t-.25)/.33));
      } else {
        distance -= weight*(close ? .27 : .12);
        height -= weight*(close ? .39 : .19);
        orbit += side*weight*(close ? .18 : .085);
      }
      distance=Math.max(distance,(gap+1.56)/(.7279*camera.aspect));
    }
    // Close in on both hands as the K.O. title fades, then ease into victory.
    if (game.sheathAt!==null && (phase==='ko' || phase==='victory')) {
      const focus = smooth((elapsed-game.sheathAt)/.46) * (phase==='ko' ? 1 : 1-smooth(age/.95));
      x = mix(x,winner.x+.32*winner.face,focus);
      distance = mix(distance,3.45,focus);
      orbit = mix(orbit,.24*winner.face,focus);
    }
    // Leave headroom above both the flying knee and the launch arc.
    const airborne = Math.max(headroom(a),headroom(b));
    this.guard = mix(this.guard,b.armed && phase==='fight' ? 1-dark : 0,tracking);
    y += .12*this.guard;
    distance += .32*this.guard;
    if (shot && shot.move==='draw') {
      const t=elapsed-shot.at;
      const close=smooth(t/.36)*smooth((shot.until-elapsed)/.44);
      x=mix(x,b.x+.13*b.face,close);
      y=mix(y,1.18,close);
      orbit=mix(orbit,b.face*(.86+.11*t),close);
      height=mix(height,1.36,close);
      distance=mix(distance,3.04+.48*smooth((t-.85)/.8),close);
    }
    y += airborne * .59;
    distance += airborne * 1.55;
    const impulse = game.shake * .055;
    const sx = impulse * Math.sin(elapsed * 145.3);
    const sy = impulse * Math.cos(elapsed * 177.1);
    camera.position.set(x + Math.sin(orbit)*distance + sx, height + sy, distance*Math.cos(orbit));
    camera.lookAt(x + sx, y + sy, 0);
    camera.rotateZ(roll);
    camera.updateMatrixWorld();
    return mid;
  }
}

// Unlike a jump, the backflip's elevation is baked into the FBX take.
function headroom(f) {
  if (f.move==='flip') return .51 * Math.sin(Math.PI * f.t / f.length) ** 2;
  return f.lift;
}
