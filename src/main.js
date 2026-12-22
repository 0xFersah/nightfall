import { arenas } from './arenas.js';
import * as THREE from 'three';
import { loadAssets } from './loader.js';
import { Fighter } from './fighter.js';
import { Arena } from './arena.js';
import { CameraRig } from './camera.js';
import { Display } from './display.js';
import { Magic } from './magic.js';
import { FX } from './fx.js';
import { Sound } from './audio.js';
import { Opening } from './opening.js';
import { Portraits } from './portraits.js';
import { HUD } from './hud.js';
import { Game } from './combat.js';
import { Input } from './input.js';

const get = selector => document.querySelector(selector);
const scene = new THREE.Scene();
const rig = new CameraRig();
const display = new Display(get('#world'), scene, rig.camera);
const input = new Input();
const sound = new Sound();
const fx = new FX(scene);
const magic = new Magic(scene,!fx.particles.drops);
const pause = get('#pause');
function fromURL() {
  const params = new URLSearchParams(location.search);
  if (params.get('showcase')==='1') return 'showcase';
  return params.get('demo')==='1' ? 'demo' : false;
}

function progress(value) {
  get('.track i').style.width = (value * 100) + '%';
  get('#loader span').textContent = Math.floor(value * 100) + '%';
}

let graphics = 0, recordings = 0;
function reportLoad() {
  progress(.86 * graphics + .10 * recordings);
}
const [{ models, clips, backdrops }] = await Promise.all([
  loadAssets(p => { graphics = p; reportLoad(); }),
  sound.load(p => { recordings = p; reportLoad(); })
]);
const fighters = models.map((model,i) => new Fighter(model,clips,i));
const hud = new HUD();
const portraits = new Portraits(fighters,display.renderer);
fighters.forEach(f => scene.add(f.root));
const arena = new Arena(scene, backdrops, display.renderer);
const opening = new Opening(scene);
let game;
const picker = get('#arenas');
const curtain = get('#transition');
const params = new URLSearchParams(location.search);
const requested = params.get('arena');
const forced = Object.hasOwn(arenas,requested) ? requested : null;
const rotate = params.get('rotate')!=='0';
let selected = forced || 'cathedral';
try {
  if (!forced && sessionStorage.getItem('nightfallArena')==='volcano') selected='volcano';
} catch { /* Private browsing can disable storage. */ }

function chooseArena(id) {
  selected=id;
  try { sessionStorage.setItem('nightfallArena',id); } catch {}
  for (const button of picker.children)
    button.setAttribute('aria-pressed',String(button.dataset.id===id));
}
for (const [id,preset] of Object.entries(arenas)) {
  const button=document.createElement('button');
  button.dataset.id=id;
  button.innerHTML='<img alt="" src="'+preset.image+'">'+preset.name;
  button.onclick=()=>{ chooseArena(id); button.blur(); };
  picker.append(button);
}
chooseArena(selected);

function setArena() {
  const menu=!game.demo && (game.phase==='ready' || game.phase==='end');
  if (picker.hidden===menu) picker.hidden=!menu;
  let id=selected, fade=0;
  if (game.demo) {
    const cut=game.showcase ? game.elapsed-game.reel.arenaCut : -1;
    id=forced || (game.showcase && cut>=0 ? 'volcano' : 'cathedral');
    if (game.showcase && !forced) fade=1-Math.abs(cut)/.29;
  } else if (!menu && rotate) {
    if (game.round===2) id=selected==='cathedral' ? 'volcano' : 'cathedral';
    if (game.phase==='victory' && !game.wins.includes(2)) fade=(game.age-3.04)/.31;
    if (game.phase==='intro' && game.round>1) fade=1-game.age/.36;
  }
  curtain.style.opacity=THREE.MathUtils.clamp(fade,0,1);
  if (arena.id!==id) {
    arena.select(id);
    get('#stage').dataset.arena=id;
  }
  game.arena=arenas[id];
}
let previous, accumulator = 0;
const step = 1/60;
function setup(mode) {
  rig.reset();
  game = new Game(fighters, fx, sound, mode);
  rig.update(game,1);
  input.clear();
  previous = undefined;
  accumulator = 0;
  pause.hidden = true;
}
setup(fromURL());

function render() {
  const mid = (fighters[0].x + fighters[1].x)/2;
  setArena();
  arena.update(step, game.elapsed, rig.camera, mid, game.dark, game.superFighter?.x);
  opening.render(game, arena, rig.camera.aspect);
  magic.draw(game);
  display.draw(game);
  sound.update(game,!pause.hidden || document.hidden);
  hud.render(game);
  portraits.draw(game);
}
function frame(now) {
  if (pause.hidden && !document.hidden && !(game.demo && game.phase === 'end')) {
    accumulator += Math.min((now - (previous ?? now))/1000, game.demo ? 1 : .15);
    if (accumulator >= step) {
      while (accumulator >= step) {
        game.tick(step,input);
        rig.update(game,step);
        accumulator -= step;
        if (game.demo && game.phase === 'end') break;
      }
      render();
    }
  }
  previous = now;
  requestAnimationFrame(frame);
}
function play() {
  if (!game.demo && (game.phase === 'ready' || game.phase === 'end')) {
    input.clear();
    game.start();
    document.activeElement.blur();
  }
}
function togglePause() {
  input.clear();
  get('#resume').textContent = game.phase === 'ready' ? 'Back' : 'Resume';
  pause.hidden = !pause.hidden;
  sound.update(game,!pause.hidden);
  document.activeElement.blur();
}
function mute() {
  sound.mute(!sound.muted);
  const button = get('#mute');
  button.classList.toggle('muted',sound.muted);
  button.setAttribute('aria-label',sound.muted ? 'Enable sound' : 'Mute sound');
  button.title = sound.muted ? 'Enable sound' : 'Mute all sound';
}
async function fullscreen() {
  if (document.fullscreenElement) await document.exitFullscreen();
  else await document.documentElement.requestFullscreen?.();
}
get('#choose').onclick = () => {
  game.player=1-game.player;
  document.activeElement.blur();
};
get('#start').onclick = play;
get('#resume').onclick = get('#help').onclick = togglePause;
get('#fullscreen').onclick = fullscreen;
get('#mute').onclick = mute;
function demoURL(mode) {
  const url = new URL(location.href);
  url.searchParams.delete('demo');
  url.searchParams.delete('showcase');
  if (mode) url.searchParams.set(mode,'1');
  return url.href;
}
for (const mode of ['demo','showcase']) {
  const link=get('#'+mode);
  link.href=demoURL(mode);
  link.onclick=event=>{
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    sound.unlock();
    history.pushState(null,'',link.href);
    setup(mode);
  };
}
// A resize clears the WebGL drawing buffer even if the game is paused.
window.addEventListener('resize', () => {
  if (!pause.hidden || (game.demo && game.phase === 'end')) {
    rig.update(game, 0);
    render();
  }
});
window.addEventListener('popstate', () => setup(fromURL()));
window.addEventListener('pointerdown', () => sound.unlock());
window.addEventListener('keydown', event => {
  if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
  sound.unlock();
  const key = event.code;
  if (key === 'KeyM') {
    sound.musicMuted = !sound.musicMuted;
    sound.update(game,!pause.hidden);
    return;
  }
  if (key === 'KeyF') return fullscreen();
  if (game.demo) {
    if (key === 'KeyR' || (key === 'Enter' && game.phase === 'end')) setup(fromURL());
    if (key === 'Escape') {
      history.pushState(null,'',demoURL(false));
      setup(false);
    }
    return;
  }
  if (key === 'Escape') return togglePause();
  if (!pause.hidden) {
    if (key === 'Enter') togglePause();
    return;
  }
  if (['ready','end'].includes(game.phase) && ['ArrowUp','ArrowDown'].includes(key)) {
    event.preventDefault();
    chooseArena(selected==='cathedral' ? 'volcano' : 'cathedral');
    return;
  }
  if (['ready','end'].includes(game.phase) && ['ArrowLeft','ArrowRight'].includes(key)) {
    game.player=Number(key==='ArrowRight');
    document.activeElement.blur();
    return;
  }
  if (key === 'Enter' && event.target === document.body) return play();
  if (game.phase !== 'fight') return;
  if (key === 'Space') event.preventDefault();
  input.press(key);
});
document.addEventListener('visibilitychange', () => {
  previous = undefined;
  sound.update(game,document.hidden || !pause.hidden);
  if (document.hidden && pause.hidden && !game.demo && game.phase === 'fight') togglePause();
});

// Warm the shadow, postprocessing and skinned programs before starting the clock.
await document.fonts.ready;
render();
progress(1);
await new Promise(requestAnimationFrame);
get('#loader').hidden = true;
if (game.demo) sound.unlock();
requestAnimationFrame(frame);
