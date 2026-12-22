// The simulation owns every projectile and hit. Rendering can skip frames
// without changing the timing of a clash, bite, teleport or eruption.
export const labels = {
  orb:'Void Orb', shadow:'Shadow Step', hurricane_kick:'Hurricane', slam:'Hollow Slam',
  swarm:'Blood Swarm', geyser:'Crimson Geyser', cloak:'Bat Cloak', crimson:'Crimson Lunge',
  spin:'Capoeira', reverseSpin:'Capoeira', launcher:'Uppercut'
};

export const isBlink = move => move==='shadow' || move==='cloak';
const damage = {orb:11,swarm:4,geyser:12,wave:13};

export function startCast(game,f,move) {
  if (move==='orb' || move==='swarm') {
    if (game.shots.some(s=>s.kind===move)) return false;
  }
  if (isBlink(move)) {
    if (f.blink>0 || game.superFighter) return false;
    f.blink=3.4;
    game.effect(move,f.x,f.face);
    if (move==='cloak') game.sound.bats();
    game.sound.swing('heavy');
  }
  if (move==='geyser') {
    if (f.vent>0) return false;
    f.vent=3.1;
    const x = game.fighters[1-f.index].x;
    game.shots.push({kind:move,owner:f,x,dir:f.face,age:0});
    game.sound.swing('heavy');
  }
  if (move==='slam') {
    f.air = {kind:'slam',vy:5.18,vx:f.face*1.29};
    game.sound.swing('heavy');
  }
  if (labels[move]) {
    f.call=labels[move]+'!';
    f.calledMove=move;
    f.calledAt=game.elapsed;
  }
  return true;
}

export function cast(game,f,previous) {
  const {move,t,face} = f;
  if (isBlink(move)) {
    f.fade = Math.min(1,t/.15,(.47-t)/.15);
    if (previous<.24 && t>=.24) {
      const other=game.fighters[1-f.index];
      // Preserve space for both hurtboxes even in the corner.
      const gap=move==='cloak' ? 1.95 : .92;
      f.x=Math.max(-4.5,Math.min(4.5,other.x+face*gap));
      if ((f.x-other.x)*face < .74) other.x=f.x-face*.74;
      f.face=-face;
      other.face=face;
      game.effect(move,f.x,f.face);
      game.sound.swing('kick');
    }
    if (t>=.47) {
      f.fade=0;
      game.begin(f,move==='shadow' ? 'rising' : 'idle');
    }
    return true;
  }
  if (move==='orb' || move==='swarm') {
    const release=move==='orb' ? .86 : .76;
    if (previous<release && t>=release) {
      game.shots.push({kind:move,owner:f,dir:face,x:f.x+face*.55,age:0,air:true,bites:0});
      if (move==='swarm') game.sound.bats();
      game.sound.swing('heavy');
    }
  }
  return false;
}

export function updateShots(game,dt) {
  const shots=game.shots;
  for (const s of shots) {
    s.age+=dt;
    if (s.air && !s.bites) s.x+=dt*4.1*s.dir;
    if (s.kind==='wave') s.x+=dt*5.45*s.dir;
  }
  const orb=shots.find(s=>s.kind==='orb');
  const bats=shots.find(s=>s.kind==='swarm' && !s.bites);
  if (orb && bats && Math.abs(orb.x-bats.x)<.58) {
    orb.dead=bats.dead=true;
    const x=(orb.x+bats.x)*.5;
    game.effect('clash',x,orb.dir);
    game.fx.hit(x,1.23,orb.dir,'heavy',true);
    game.sound.hit('projectile');
    game.stop=.11;
    game.shake=1.13;
    game.punchZoom=.86;
  }
  for (const s of shots) {
    if (s.dead || game.phase!=='fight') continue;
    const f=s.owner, target=game.fighters[1-f.index];
    const gap=Math.abs(s.x-target.x);
    const radius=target.config.body.radius;
    if (Math.abs(s.x)>5.45 || s.age>2.65) { s.dead=true; continue; }
    if (s.kind==='geyser') {
      if (s.age<.4) continue;
      if (!s.erupted) {
        s.erupted=true;
        game.effect('eruption',s.x,s.dir);
        game.sound.hit('super');
        game.fx.particles.dust(s.x,.89);
        game.shake=.44;
      }
      if (s.age>.61) { s.dead=true; continue; }
      if (gap>.34+radius) continue;
    } else if (s.kind==='wave') {
      if (gap>.20+radius || target.lift>.26) continue;
    } else if (s.bites) {
      s.x=target.x;
      if (s.age<s.next) continue;
    } else if (gap>.21+radius || target.lift>1.02) continue;
    if (game.evading(target) || game.juggleLimit(target) || target===game.superFighter) {
      if (s.bites) s.dead=true;
      continue;
    }
    const swarm=s.kind==='swarm';
    if (swarm) {
      if (!s.bites && target.move!=='block') game.sound.hit('projectile');
      s.next=s.age+.146;
      s.bites++;
    }
    const last=!swarm || s.bites===3;
    if (s.kind==='orb') game.effect('burst',s.x,s.dir);
    game.impact(f,target,{
      move:s.kind, type:swarm?'light':'heavy', last, power:damage[s.kind],
      height:s.kind==='wave' ? .28 : swarm ? 1.06+.13*s.bites : 1.2,
      launches:s.kind==='geyser',dir:s.dir
    });
    s.dead=last;
  }
  if (game.phase==='fight') game.shots=shots.filter(s=>!s.dead);
}
