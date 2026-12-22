import * as THREE from 'three';

const vec = (x,y,z) => new THREE.Vector3(x,y,z);
const world = joint => joint.getWorldPosition(vec());
const frame = (origin, direction, up) => {
  const x = direction.clone().normalize();
  const z = vec().crossVectors(x,up).normalize();
  return new THREE.Matrix4().makeBasis(x, vec().crossVectors(z,x), z).setPosition(origin);
};

// Part of the left guard was exported with rigid Spine1 weights. Follow
// connected faces across duplicated FBX seam vertices, stopping at any
// blended or unrelated joint. This leaves the belt and torso untouched.
function bindGuard(mesh, bone) {
  const {position,skinIndex,skinWeight} = mesh.geometry.attributes;
  const index = mesh.skeleton.bones.indexOf(bone);
  const spine = mesh.skeleton.bones.indexOf(bone.parent);
  if (index<0 || spine<0) return;
  const edge = new Set();
  const candidates = [];
  const key = i=>[position.getX(i),position.getY(i),position.getZ(i)].join(',');
  const faces = mesh.geometry.index;
  for (let i=0;i<(faces || position).count;i+=3) {
    const tri = faces ? [faces.getX(i),faces.getX(i+1),faces.getX(i+2)] : [i,i+1,i+2];
    if (!tri.every(v=>skinWeight.getX(v)===1 &&
        (skinIndex.getX(v)===index || skinIndex.getX(v)===spine))) continue;
    if (tri.every(v=>skinIndex.getX(v)===index)) continue;
    const keys = tri.map(key);
    tri.forEach((v,k)=>{ if (skinIndex.getX(v)===index) edge.add(keys[k]); });
    candidates.push({tri,keys});
  }
  let changed;
  do {
    changed = false;
    for (let i=candidates.length-1;i>=0;i--) {
      const {tri,keys} = candidates[i];
      if (!keys.some(k=>edge.has(k))) continue;
      keys.forEach(k=>edge.add(k));
      tri.forEach(v=>skinIndex.setX(v,index));
      candidates.splice(i,1);
      changed = true;
    }
  } while (changed);
  if (edge.size) skinIndex.needsUpdate=true;
}

// Read the actual weighted mesh in bind pose. The blade tip is the inward
// extreme. The narrow shaft between the guard and pommel ring is the grip.
function bladeGeometry(model, bone, sign, handle) {
  const points = [];
  model.traverse(mesh => {
    if (!mesh.isSkinnedMesh) return;
    bindGuard(mesh,bone);
    const {skinIndex,skinWeight} = mesh.geometry.attributes;
    const bones = mesh.skeleton.bones;
    for (let i=0;i<skinIndex.count;i++) {
      for (let k=0;k<4;k++) {
        if (skinWeight.getComponent(i,k) < .5) continue;
        const b = bones[skinIndex.getComponent(i,k)];
        if (b===bone || b.parent===bone) {
          const p = mesh.getVertexPosition(i,vec()).applyMatrix4(mesh.matrixWorld);
          points.push(model.worldToLocal(p));
        }
        break;
      }
    }
  });
  const box = new THREE.Box3().setFromPoints(points);
  const outer = sign>0 ? box.max.x : -box.min.x;
  const tip = points.reduce((a,b)=>sign*a.x < sign*b.x ? a : b);
  const shaft = points.filter(p=>Math.abs(sign*p.x/outer-handle)<.048);
  const hilt = new THREE.Box3().setFromPoints(shaft).getCenter(vec());
  const local = bone.matrixWorld.clone().invert().multiply(model.matrixWorld);
  const socket = frame(hilt,tip.clone().sub(hilt),vec(0,0,1));
  // Find the convex cutting edge in cross sections beyond the guard.
  const line = new THREE.Line3(hilt,tip);
  const sections = Array.from({length:9},()=>[]);
  for (const p of points) {
    const t=line.closestPointToPointParameter(p,false);
    if (t<.24 || t>=.96) continue;
    sections[Math.min(8,Math.floor((t-.24)/.08))].push({p,offset:p.clone().sub(line.at(t,vec()))});
  }
  const middle=sections.slice(2,7).flat();
  const outward=middle.reduce((best,{offset})=>offset.lengthSq()>best.lengthSq() ? offset : best,vec());
  const outline=sections.filter(s=>s.length).map(s=>{
    const edge=s.reduce((a,b)=>a.offset.dot(outward)>b.offset.dot(outward) ? a : b);
    return edge.p.clone().applyMatrix4(local);
  });
  if (!outline.length) outline.push(line.at(.24,vec()).applyMatrix4(local));
  outline.push(tip.applyMatrix4(local));
  return {socket:local.clone().multiply(socket), outline};
}

class Blade {
  constructor(model, side, settings) {
    const joint = name => model.getObjectByName('mixamorig'+name);
    this.sign = side==='Right' ? -1 : 1;
    this.side = side;
    this.hand = joint(side+'Hand');
    this.bone = joint(side[0]+'_horn1');
    this.rest = this.bone.matrix.clone();
    const {socket,outline} = bladeGeometry(model,this.bone,this.sign,settings.handle);
    this.outline = outline;
    this.socket = socket;
    this.hilt = vec().setFromMatrixPosition(socket);
    const palm = joint(side+'HandMiddle1').position.clone().multiplyScalar(settings.palm);
    palm.z += settings.depth;
    this.palm = palm;
    // Local X runs across the fist towards the thumb. The two hands mirror.
    this.handSocket = frame(palm,vec(-this.sign,settings.rake,settings.splay),vec(0,1,0));
    this.handSocket.multiply(new THREE.Matrix4().makeRotationX(settings.roll*this.sign));
    this.grip = this.handSocket.clone().multiply(socket.clone().invert());
    this.state = 'SHEATHED';
    this.local = new THREE.Matrix4();
  }

  distance() {
    return this.hand.localToWorld(this.palm.clone()).distanceTo(this.bone.localToWorld(this.hilt.clone()));
  }

  update(held) {
    const {bone,hand,local} = this;
    this.state = held ? 'IN_HAND' : 'SHEATHED';
    if (held) {
      hand.updateWorldMatrix(true,false);
      // Convert back through Spine1. This also cancels the mirrored fighter
      // root, so facing changes never swap the two weapons.
      local.copy(bone.parent.matrixWorld).invert().multiply(hand.matrixWorld).multiply(this.grip);
    } else local.copy(this.rest);
    local.decompose(bone.position,bone.quaternion,bone.scale);
    bone.updateWorldMatrix(false,true);
  }
}

export class Swords {
  constructor(model, config) {
    model.updateWorldMatrix(true,true);
    this.blades = ['Right','Left'].map(side=>new Blade(model,side,config[side]));
  }

  // Evaluate both palms independently at every source frame, before gameplay.
  measure(model, clip, move) {
    const mixer = new THREE.AnimationMixer(model);
    const action = mixer.clipAction(clip);
    action.setLoop(THREE.LoopOnce,1).play();
    action.clampWhenFinished = true;
    const best = [Infinity,Infinity];
    for (let i=0;i<=Math.round(clip.duration*30);i++) {
      mixer.setTime(i/30);
      this.blades.forEach((blade,j)=>{
        const d = blade.distance();
        if (d<best[j]) {
          best[j] = d;
          blade[move] = i/30;
        }
      });
    }
    mixer.stopAllAction();
    mixer.uncacheRoot(model);
  }

  update(f) {
    for (const blade of this.blades) {
      const held = f.move==='draw' ? f.t+1e-6>=blade.draw :
        f.move==='sheath' ? f.t+1e-6<blade.sheath : f.armed;
      blade.update(held);
    }
  }
}

// The source takes draw across the body for a single weapon. Keep the
// mirrored arm chains, cancelling the opposing spine twists between them.
function dualClip(name, a, b) {
  const tracks = a.tracks.map(track=>{
    const other = b.tracks.find(t=>t.name===track.name);
    if (/^mixamorigLeft(Shoulder|Arm|ForeArm|Hand)/.test(track.name)) return other.clone();
    const copy = track.clone();
    if (/^mixamorig(Spine\d*|Hips)\.quaternion/.test(track.name)) {
      const sample = other.createInterpolant();
      copy.times.forEach((time,i)=>{
        THREE.Quaternion.slerpFlat(copy.values,4*i,track.values,4*i,sample.evaluate(time),0,.5);
      });
    }
    return copy;
  });
  return new THREE.AnimationClip(name,a.duration,tracks);
}

function aim(joint, child, target) {
  const to = joint.parent.worldToLocal(target.clone()).sub(joint.position).normalize();
  const from = child.position.clone().applyQuaternion(joint.quaternion).normalize();
  joint.quaternion.premultiply(new THREE.Quaternion().setFromUnitVectors(from,to));
  joint.updateWorldMatrix(false,true);
}

// Analytic elbow solve, baked once at load time. Only rotations change.
// The wrist target takes the hand-to-knuckle offset into account.
function reach(blade, socket, weight) {
  const hand = blade.hand, fore = hand.parent, arm = fore.parent;
  const wrist = socket.clone().multiply(blade.handSocket.clone().invert());
  const start = world(arm);
  const end = vec().setFromMatrixPosition(wrist);
  const line = end.clone().sub(start);
  const a = fore.position.length(), b = hand.position.length();
  const d = Math.min(a+b-.01, line.length());
  line.normalize();
  const along = (a*a-b*b+d*d)/(2*d);
  const pole = vec(blade.sign*.85,-.62,-1);
  pole.addScaledVector(line,-pole.dot(line)).normalize();
  const elbow = start.addScaledVector(line,along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
  const joints = [arm,fore,hand];
  const source = joints.map(b=>b.quaternion.clone());
  aim(arm,fore,elbow);
  aim(fore,hand,end);
  hand.quaternion.setFromRotationMatrix(fore.matrixWorld.clone().invert().multiply(wrist));
  joints.forEach((b,i)=>b.quaternion.slerp(source[i],1-weight));
}

function drawSocket(blade, hips, u) {
  const s = blade.sign;
  const rest = blade.bone.matrixWorld.clone().multiply(blade.socket);
  if (u<=0) return rest;
  // Clear the belt out to the side before turning both edges towards the foe.
  const poses = [
    rest,
    frame(vec(s*76,hips+10,-5),vec(-s*.75,-.45,-1),vec(0,0,1)),
    frame(vec(s*81,hips+7,21),vec(s*.18,-1,-.16),vec(0,0,1)),
    frame(vec(s*65,hips+13,43),vec(s*.22,-.34,1),vec(0,1,1)),
    frame(vec(s*43,hips+23,55),vec(s*.28,.79,1),vec(0,-.45,1))
  ];
  const t = Math.min(1,u)*4, i = Math.min(3,Math.floor(t));
  const q = pose=>new THREE.Quaternion().setFromRotationMatrix(pose);
  const path = new THREE.CatmullRomCurve3(poses.map(p=>vec().setFromMatrixPosition(p)));
  return new THREE.Matrix4().makeRotationFromQuaternion(q(poses[i]).slerp(q(poses[i+1]),t-i))
    .setPosition(path.getPoint(t/4));
}

function fitTransition(model, rig, clip, move, guard) {
  const mixer = new THREE.AnimationMixer(model);
  const action = mixer.clipAction(clip);
  action.setLoop(THREE.LoopOnce,1).play();
  action.clampWhenFinished = true;
  const drawing = move==='draw';
  const hips = model.getObjectByName('mixamorigHips');
  const samples = new Map();
  const times = [];
  for (let i=0;i<=Math.round(clip.duration*30);i++) {
    const t = i/30;
    times.push(t);
    mixer.setTime(t);
    model.updateMatrixWorld(true);
    for (const blade of rig.blades) {
      const contact = blade[move];
      const u = drawing ? (t-contact)/(clip.duration-contact) : (contact-t)/contact;
      const weight = drawing ? t/contact : (clip.duration-t)/(clip.duration-contact);
      const amount = THREE.MathUtils.smoothstep(weight,0,1);
      reach(blade,drawSocket(blade,world(hips).y,u),amount);
      const fore = blade.hand.parent;
      for (const joint of [fore.parent,fore,blade.hand]) {
        const key = joint.name+'.quaternion';
        if (!samples.has(key)) samples.set(key,[]);
        samples.get(key).push(...joint.quaternion.toArray());
      }
    }
  }
  mixer.stopAllAction();
  mixer.uncacheRoot(model);
  clip.tracks = clip.tracks.map(track=>{
    if (samples.has(track.name))
      return new THREE.QuaternionKeyframeTrack(track.name,times,samples.get(track.name));
    if (!/Hand\w+\d\./.test(track.name)) return track;
    const closed = guard.tracks.find(k=>k.name===track.name);
    if (!closed) return track;
    const contact = rig.blades[track.name.includes('Left') ? 1 : 0][move];
    track.times.forEach((time,i)=>{
      const w = THREE.MathUtils.smoothstep(drawing ? time/contact : (clip.duration-time)/(clip.duration-contact),0,1);
      THREE.Quaternion.slerpFlat(track.values,i*4,track.values,i*4,closed.values,0,w);
    });
    return track;
  });
}

export function prepareSwords(model,clips,config) {
  const rig = new Swords(model,config);
  for (const move of ['draw','sheath']) {
    const clip = clips[move] = dualClip(move,clips[move+'_a'],clips[move+'_b']);
    rig.measure(model,clip,move);
    fitTransition(model,rig,clip,move,clips.block_a);
  }
  // Fist-guard reactions tuck the blades into the head. Keep the open
  // guard, freeing the casting arm or both arms for acrobatics. Preserve
  // the gripping wrist and curled fingers even on the moving arm.
  const movingArms = {
    punch:['Left'], airJab:['Left'], rising:['Right'],
    launcher:['Left','Right'], roll_kick:['Left','Right'], reverseSpin:['Left','Right']
  };
  for (const name of ['idle','walk','hit','stagger','sweep','dash','dodge',...Object.keys(movingArms)]) {
    const base = clips[name];
    const tracks = base.tracks.map(track=>{
      const arm = /^mixamorig(Left|Right)(Shoulder|Arm|ForeArm|Hand)/.exec(track.name);
      if (!arm || (arm[2]!=='Hand' && movingArms[name]?.includes(arm[1]))) return track;
      const last = clips.draw.tracks.find(k=>k.name===track.name);
      return last ? new THREE.QuaternionKeyframeTrack(track.name,[0],last.values.slice(-4)) : track;
    });
    clips['guard_'+name] = new THREE.AnimationClip('guard_'+name,base.duration,tracks);
  }
  return rig;
}
