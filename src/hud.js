import { characters } from './characters.js';
import { burst } from './opening.js';
import { smooth } from './combat.js';
import { moveKeys } from './input.js';

const get = selector => document.querySelector(selector);


export class HUD {
  constructor() {
    get('#world').setAttribute('aria-label',characters.map(c=>c.name).join(' versus '));
    this.sides = characters.map(({name,colors},i) => {
      this.setColor(i,colors);
      const selector = '[data-name="'+i+'"]';
      for (const label of document.querySelectorAll(selector)) label.textContent=name;
      const side = i ? 'right' : 'left';
      get('#life').insertAdjacentHTML('beforeend', `
        <div class="fighter ${side}">
          <div class="name">${name} <small>${i ? 'CPU' : 'P1'}</small></div>
          <div class="bar"><div><i class="ghost"></i><i class="hp"></i><i class="slice"></i></div></div>
          <div class="portrait"></div>
          <div class="chip">${'<i></i>'.repeat(4)}</div>
          <div class="rounds"><i></i><i></i></div>
          <div class="combo" hidden></div>
          <div class="moveCall" hidden><span></span> <kbd></kbd></div>
        </div>`);
      get('#meters').insertAdjacentHTML('beforeend', `
        <div class="meter ${side}">
          <b>Super</b><small class="weapon"></small>
          ${'<em class="flare"></em>'.repeat(11)}
          <div class="bar"><div><i></i></div></div>
          <span></span>
        </div>`);
      const fighter = get('.fighter.' + side);
      const meter = get('.meter.' + side);
      const directions = document.querySelectorAll(selector+' + dl [data-move]');
      return {
        directions,
        fighter, player:fighter.querySelector('.name small'), call:fighter.querySelector('.moveCall'), slice:fighter.querySelector('.slice'), chips:[...fighter.querySelectorAll('.chip i')],
        sparks:[...meter.querySelectorAll('.flare')], label:meter.querySelector('b'),
        weapon:meter.querySelector('.weapon'), hp:fighter.querySelector('.hp'), ghost:fighter.querySelector('.ghost'),
        rounds:[...fighter.querySelectorAll('.rounds i')], combo:fighter.querySelector('.combo'),
        meter, charge:meter.querySelector('i')
      };
    });
    this.clock = get('#timer b');
    this.hud = get('#hud');
    this.banner = get('#banner');
    const embers = document.createElement('canvas');
    embers.width = 1600;
    embers.height = 900;
    this.banner.before(embers);
    this.embers = embers.getContext('2d');
    this.title = get('#title');
    this.start = get('#start');
    this.choose = get('#choose');
    this.credit = get('#credit');
    this.invitation = get('#invitation');
    this.caption = get('#caption');
    this.nav = get('nav');
    this.demo = get('#demo');
    this.showcase = get('#showcase');
  }
  setColor(i,colors) {
    const style=get('#stage').style;
    style.setProperty('--bright'+i,colors.bright);
    style.setProperty('--shade'+i,colors.shade);
  }
  feedback(side,f,t,demo,player) {
    const age = t-f.damageTime;
    const flash = 1-smooth(age/.26);
    const style = side.fighter.style;
    style.setProperty('--shake', (.31*flash*Math.sin(age*135))+'cqw');
    style.setProperty('--flash',flash*.85);
    style.setProperty('--pulse', f.hp<25 ? 1.23+.54*Math.cos(11*t) : 1);
    const loss = f.before-f.hp;
    side.slice.style.left = f.hp+'%';
    side.slice.style.width = loss+'%';
    side.chips.forEach((piece,j) => {
      piece.hidden = age>.42 || loss<1;
      if (piece.hidden) return;
      piece.style.width = (loss*.25)+'%';
      piece.style.left = (f.hp+loss*j/4)+'%';
      piece.style.opacity = 1-smooth(age/.42);
      piece.style.transform = 'translate('+age*(j-1.5)*1.8+'cqw,'+(age*age*36-age*(4+j))+'cqw) rotate('+age*(j%2?285:-325)+'deg)';
    });
    const full = f.meter===100;
    const label = full ? 'Super ready' : 'Super';
    if (side.label.textContent !== label) side.label.textContent = label;
    side.label.style.filter = 'brightness('+(1+2*(1-smooth((t-f.readyTime)/.45)))+')';
    side.meter.style.setProperty('--flow',((t*.85%1)*220-60)+'%');
    const swords = f.swords && (f.armed ? 'G · Sheathe' : 'G · Draw');
    const hint = !demo && f.index===player && swords ? swords : '';
    if (side.weapon.textContent !== hint) side.weapon.textContent = hint;
    side.sparks.forEach((spark,j)=>{
      spark.hidden = !full;
      if (!full) return;
      const u = (t*1.6 + j*.618)%1;
      spark.style.opacity = 1-u;
      spark.style.transform = 'translate('+((j*5.43+Math.floor(t*1.6+j*.618)*3)%20)+'cqw,'+(-u*(j%3+.8))+'cqw)';
    });
  }
  captionFor(g) {
    const {beat, elapsed} = g;
    const panel = this.caption;
    panel.hidden = !beat || g.phase!=='fight' || elapsed>=beat.until;
    if (panel.hidden) return;
    const fighter = g.fighters[beat.i];
    if (this.lastBeat!==beat || this.captionFace!==fighter.face) {
      this.lastBeat=beat;
      this.captionFace=fighter.face;
      panel.classList.toggle('clash',beat.clash);
      panel.style.setProperty('--accent',beat.clash ? 'var(--gold)' : 'var(--bright'+beat.i+')');
      panel.querySelector('small').textContent=beat.clash ? 'Projectile Clash' : characters[beat.i].name;
      panel.querySelector('strong').textContent=beat.name;
      panel.querySelector('kbd').textContent=beat.clash ? 'E vs E' : moveKeys(fighter,beat.input,beat.dir);
    }
    const enter=smooth((elapsed-beat.at)/.13);
    panel.style.opacity=(.35+.65*enter)*smooth((beat.until-elapsed)/.09);
    panel.style.translate='-50% '+(1-enter)*.85+'cqw';
  }
  render(g) {
    const {phase, age, elapsed:t, demo, reel} = g;
    this.captionFor(g);
    const ready = phase === 'ready';
    const end = phase === 'end';
    const opening = phase === 'vs' || phase === 'entrance';
    const card = demo && t > reel.card;
    this.hud.hidden = opening || card;
    this.hud.style.opacity = 1 - g.dark;
    this.title.classList.toggle('card',card);
    this.title.hidden = !(ready || card);
    this.title.classList.toggle('cinematic', card);
    this.title.style.opacity = card ? smooth((t-reel.card)/.49) : 1;
    this.credit.hidden = !card;
    this.invitation.hidden = !card || !g.showcase;
    this.nav.hidden = demo || (phase !== 'fight' && !ready && !end);
    this.demo.hidden = this.showcase.hidden = !(ready || end);
    this.start.hidden = this.choose.hidden = demo || !(ready || end);
    if (this.selected!==g.player) {
      this.selected=g.player;
      this.choose.querySelector('b').textContent=characters[g.player].name;
      this.choose.style.color=characters[g.player].colors.bright;
      this.sides.forEach((side,i)=>side.player.textContent=i===g.player?'P1':'CPU');
    }
    if (end && !demo && !this.start.dataset.restart) {
      this.start.innerHTML = 'Rematch <kbd>Enter</kbd>';
      this.start.dataset.restart = 'true';
    }
    const clock = String(Math.ceil(g.clock)).padStart(2,'0');
    if (this.clock.textContent !== clock) this.clock.textContent = clock;
    this.clock.classList.toggle('urgent', g.clock <= 10);
    g.fighters.forEach((f,i) => {
      const side = this.sides[i];
      if (side.face!==f.face) {
        side.face=f.face;
        for (const key of side.directions) key.textContent=moveKeys(f,key.dataset.move)[0];
      }
      this.feedback(side,f,t,demo,g.player);
      const since=t-f.calledAt;
      side.call.hidden=g.showcase || since>1.06 || phase!=='fight';
      if (!side.call.hidden) {
        const keys=moveKeys(f,f.calledMove);
        if (side.call.firstElementChild.textContent!==f.call) side.call.firstElementChild.textContent=f.call;
        if (side.call.lastElementChild.textContent!==keys) side.call.lastElementChild.textContent=keys;
        side.call.style.opacity=smooth((1.06-since)/.28);
        side.call.style.scale=1+.28*(1-smooth(since/.14));
      }
      side.hp.style.transform = 'scaleX('+ f.hp/100 +')';
      side.ghost.style.transform = 'scaleX('+ f.ghost/100 +')';
      side.rounds.forEach((p,j) => p.classList.toggle('won', g.wins[i] > j));
      side.charge.style.transform = 'scaleX('+ f.meter/100 +')';
      side.meter.classList.toggle('full', f.meter >= 100);
      side.combo.hidden = f.count < 2 || f.comboTime <= 0 || phase !== 'fight';
      if (!side.combo.hidden) {
        if (side.comboCount !== f.count) {
          side.comboCount = f.count;
          side.combo.innerHTML = '<strong>' + f.count + '</strong> HITS' +
            (f.count>=5 ? '<em>'+(f.count>=7?'Relentless!':'Ruthless!')+'</em>' : '');
        }
        side.combo.style.opacity = smooth(f.comboTime/.24);
        side.combo.style.fontSize = (1.54 + .44 * smooth((f.comboTime-.9)/.17)) + 'cqw';
      }
    });
    let text = '', time = age, opacity = 1;
    if (phase === 'intro' && !g.showcase) {
      text = 'Round ' + g.round;

    } else if (phase === 'fight' && age < .66) {
      text = 'Fight!';
      opacity = smooth((.66-age)/.25);
    } else if (phase === 'ko' && (demo ? t >= reel.ko : age >= .16)) {
      text = g.clock === 0 ? 'Time up' : 'K.O.';
      time = demo ? t-reel.ko : age-.16;
      if (g.sheathAt!==null) opacity = 1-smooth((t-g.sheathAt)/.24);
    } else if (!card && (phase === 'victory' || end)) {
      text = g.winner.index === g.player ? 'You win' : 'You lose';
      if (g.winner.hp === 100 && !end) {
        if (age<1.3) text='Perfect';
        else time -= 1.3;
      }
      if (end) time = 1.2;
    }
    this.embers.canvas.hidden = !text || end;
    this.banner.hidden = !text;
    if (text) {
      this.banner.className = 'gold ' + phase;
      this.banner.classList.toggle('lost', (phase==='victory' || end) && g.winner.face<0);
      if (text !== this.banner.textContent) this.banner.textContent = text;
      this.banner.style.opacity = opacity;
      const jitter = Math.sin(time*142) * .48 * (1-smooth(time/.31));
      this.banner.style.transform = 'translateY('+jitter+'cqw) scale('+(1.75 - .75*smooth(time/.16))+')';
      if (!end) burst(this.embers, time-.14, .5, .45, 1.04);
    }
  }
}
