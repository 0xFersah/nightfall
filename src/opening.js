import { characters } from './characters.js';
import * as THREE from 'three';
import { smooth } from './combat.js';

// Deterministic screen-space embers, timed from the instant the type lands.
export function burst(ctx, age, x, y, strength = 1) {
  const {width:w, height:h} = ctx.canvas;
  ctx.clearRect(0,0,w,h);
  if (age < 0 || age > 2.4) return;
  ctx.globalCompositeOperation = 'lighter';
  for (let i=1;i<=154;i++) {
    const angle = i * 2.39996;
    const life = .38 + i*.3183%1 * 2;
    if (age > life) continue;
    const r = strength*(.05 + (i*i*.74137%1)*.49)*(1-Math.exp(-3.7*age));
    const dx = w*Math.cos(angle)*r, dy = h*Math.sin(angle)*r;
    const px = x*w + dx, py = y*h + dy - h*age*.093;
    ctx.strokeStyle = i%4 ? '#ff6031' : '#ffe59c';
    ctx.globalAlpha = (1-age/life)**2;
    ctx.lineWidth = i%3+1;
    ctx.beginPath();
    ctx.moveTo(px,py);
    ctx.lineTo(px-dx*.09*Math.exp(-3*age),py+4-dy*.09*Math.exp(-3*age));
    ctx.stroke();
  }
}

export class Opening {
  constructor(scene) {
    this.rims = characters.map(c => new THREE.PointLight(c.colors.rim,0,1.9));
    scene.add(...this.rims);
    this.el = document.createElement('section');
    this.el.id = 'opening';
    this.el.innerHTML = `<div class="slash"></div><div class="blast"></div>
      <div class="molten">VS</div>
      ${characters.map(({name,title})=>`<div class="identity"><b class="gold">${name}</b><p>${title}</p></div>`).join('')}
      <canvas width="1600" height="900"></canvas>`;
    document.querySelector('#hud').before(this.el);
    this.ctx = this.el.querySelector('canvas').getContext('2d');
  }
  render(game,arena,aspect) {
    const {phase, age, fighters} = game;
    const vs = phase === 'vs';
    const close = phase === 'entrance';
    this.el.hidden = !vs && !close;
    for (const light of this.rims) light.intensity = 0;
    if (this.el.hidden) return;
    const i = game.entrant;
    this.el.className = vs ? 'versus' : 'solo solo'+i;
    arena.sky.material.color.multiplyScalar(vs ? .12 : .56);
    const t = age-.61;
    fighters.forEach((f,j) => {
      if (vs) {
        f.root.position.x = -f.face*.61*aspect/1.78;
        f.root.rotation.y = f.face*1.14;
      }
      const light = this.rims[j];
      light.position.set(f.root.position.x-.48*f.face,1.8,-.55);
      light.intensity = vs ? 5.5 : j===i ? 3.4 : 0;
    });
    const stamp = this.el.querySelector('.molten');
    stamp.style.opacity = smooth((t+.16)/.12);
    stamp.style.transform = 'scale('+(1+1.8*smooth(-t/.16))+') skew(-9deg)';
    const wave = this.el.querySelector('.blast');
    wave.style.opacity = t>0 ? 1-smooth(t/.48) : 0;
    wave.style.transform = 'scale('+(.08+smooth(t/.48))+')';
    this.el.querySelectorAll('.identity').forEach((label,j) => {
      const k = smooth((age-.09)/.35);
      label.style.opacity = vs || j === i ? k : 0;
      label.style.transform = 'translateX('+((j?1:-1)*(1-k)*18)+'%)';
    });
    if (vs) burst(this.ctx,t,.5,.5);
    else burst(this.ctx,age-.22,i ? .29 : .71,.66,.45);
  }
}
