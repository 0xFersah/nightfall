import { characters } from './characters.js';
import { prepareSwords } from './swords.js';
import * as THREE from 'three';

// Only translations need new data. Keep the shared rotation keys intact,
// and resolve bones once so the mixer never tries to animate missing fingers.
function rigClips(model, clips, restHip) {
  const nodes = new Set();
  model.traverse(node=>nodes.add(node.name));
  const result = {};
  for (const [name, clip] of Object.entries(clips)) {
    const hip = clip.tracks.find(track=>track.name==='mixamorigHips.position');
    const first = hip?.values[1];
    const ratio = first ? restHip / first : 1;
    const tracks = [];
    for (const track of clip.tracks) {
      const node = track.name.slice(0,track.name.lastIndexOf('.'));
      if (!nodes.has(node)) continue;
      if (!track.name.endsWith('.position')) {
        tracks.push(track);
        continue;
      }
      const scaled = track.clone();
      for (let i=0; i<scaled.values.length; i++) scaled.values[i]*=ratio;
      tracks.push(scaled);
    }
    result[name] = new THREE.AnimationClip(name,clip.duration,tracks,clip.blendMode);
  }
  return result;
}

function dress(model, flash, aura, fade) {
  model.traverse(mesh => {
    if (!mesh.isMesh) return;
    mesh.castShadow = mesh.receiveShadow = true;
    if (mesh.isSkinnedMesh) mesh.frustumCulled = false;
    for (const mat of [mesh.material].flat()) {
      const armor = mat.name.startsWith('Ch44');
      if (armor) {
        mat.color.setRGB(2.1, 2.52, 3);
        mat.emissive.setRGB(1.7, 1.05, .55);
        mat.specular.setRGB(.82, .94, 1);
      }
      if (mat.name === 'Vampire_MAT_Transparent') {
        mat.transparent = true;
        mat.alphaTest = .35;
        mat.side = THREE.DoubleSide;
        // The FBX labels the same tangent-space image as a bump map on the wings.
        mat.normalMap = mat.bumpMap;
        mat.bumpMap = null;
      }
      // Add the flash after the embedded emissive mask so the entire silhouette
      // can light up without removing the character's own emissive details.
      mat.onBeforeCompile = shader => {
        shader.uniforms.uFlash = flash;
        shader.uniforms.uFade = fade;
        shader.uniforms.uAura = aura;
        shader.uniforms.uRim = {value: armor ? 1 : 0};
        shader.fragmentShader = `
          uniform vec3 uFlash;
          uniform float uFade;
          uniform float uAura;
          uniform float uRim;
          ` + shader.fragmentShader.replace('#include <emissivemap_fragment>', `
            #include <emissivemap_fragment>
            float edge = 1.0 - abs(dot(normal, normalize(vViewPosition)));
            totalEmissiveRadiance += (1. - max(0.,uAura)) * uRim * vec3(.085,.32,.64) * pow(edge, 3.0);
            totalEmissiveRadiance += uFlash + max(uAura, 0.0) * (
              diffuseColor.rgb * .86 +
              mix(vec3(2.8,.018,.006), vec3(2.55,1.05,.16), smoothstep(-.2,.68,normal.y)) * edge * edge
            );
          `).replace('#include <opaque_fragment>', `
            if (!isOrthographic && uFade>0.) {
              float dissolve=fract(sin(dot(floor(vViewPosition.xy*96.),vec2(7.11,33.02)))*4583.);
              if (dissolve<uFade) discard;
              outgoingLight*=1.-uFade;
            }
            outgoingLight *= 1.0 + .98 * min(uAura, 0.0);
            #include <opaque_fragment>
          `);
      };
    }
  });
}

// Two soft patches stay under the animated feet, even as they lift and turn.
function contactShadow(root) {
  const feet = ['Left', 'Right'].map(side => root.getObjectByName('mixamorig' + side + 'ToeBase'));
  const soles = feet.map(() => new THREE.Vector3());
  const scale = root.scale.y;
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), new THREE.ShaderMaterial({
    uniforms: { soles: { value: soles } },
    transparent: true, depthWrite: false,
    vertexShader: `
      varying vec2 p;
      void main() {
        p = vec2(position.x, -position.y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 soles[2];
      varying vec2 p;
      void main() {
        vec2 r = p / vec2(.41, .64);
        float ao = .38 * exp(-dot(r, r) - 1.2 * max(0., min(soles[0].y, soles[1].y)));
        for (int i = 0; i < 2; i++) {
          vec2 d = (p - soles[i].xz) / vec2(.18, .25);
          ao += .68 * exp(-dot(d, d) - 5. * max(0., soles[i].y - .03));
        }
        gl_FragColor = vec4(0., 0., 0., min(.93, ao));
      }`
  }));
  plane.rotation.x = -Math.PI / 2;
  plane.scale.setScalar(1/scale);
  plane.renderOrder = -1;
  root.add(plane);
  return lift => {
    plane.position.y = (.003 - lift) / scale;
    feet.forEach((bone, i) => {
      root.worldToLocal(bone.getWorldPosition(soles[i])).multiplyScalar(scale);
      soles[i].y += lift;
    });
  };
}

// A clip can start in a crouch or halfway through a roll. Its first-frame
// hip height alone cannot tell us where the supporting foot or hand is.
function floorContacts(model, scale, floor) {
  const contacts = [];
  const add = (name,radius) => {
    const bone = model.getObjectByName('mixamorig'+name);
    if (!bone) return;
    // Calibrate shoe thickness in the bind pose, before the mixer runs.
    const clearance = radius ?? bone.getWorldPosition(new THREE.Vector3()).y - floor*scale;
    contacts.push({bone,clearance});
  };
  for (const side of ['Left','Right']) {
    add(side+'ToeBase');
    add(side+'Foot');
    add(side+'Leg',.058);
    add(side+'Hand',.048);
    add(side+'Arm',.074);
  }
  add('Hips',.105);
  add('Spine1',.12);
  add('Head',.10);
  return contacts;
}

export class Fighter {
  constructor(model, clips, index) {
    this.model = model;
    this.config = characters[index];
    this.hips = model.getObjectByName('mixamorigHips');
    this.restHip = this.hips.position.y;
    this.clips = rigClips(model, clips, this.restHip);
    if (this.config.swords) this.swords = prepareSwords(model,this.clips,this.config.swords);
    this.mixer = new THREE.AnimationMixer(model);
    this.root = new THREE.Group();
    this.root.add(model);
    this.x = this.lift = this.depth = 0;
    this.face = index === 0 ? 1 : -1;
    const box = new THREE.Box3().setFromObject(model, true);
    this.root.scale.setScalar((1.8 * this.config.scale) / (box.max.y - box.min.y));
    this.floor = box.min.y;
    // Mirror Vespera's stance across the fight line, keeping both faces visible.
    if (index === 1) this.root.scale.x *= -1;
    this.contacts = floorContacts(model,this.root.scale.y,this.floor);
    this.hitColor = new THREE.Uniform(new THREE.Color(0));
    this.aura = new THREE.Uniform(0);
    this.dissolve = new THREE.Uniform(0);
    dress(model, this.hitColor, this.aura, this.dissolve);
    this.leg=['LeftUpLeg','LeftLeg','LeftFoot'].map(n=>model.getObjectByName('mixamorig'+n));
    this.updateShadow = contactShadow(this.root);
    this.play('idle', 1, true);
    this.update(0);
  }

  resetPose() {
    this.mixer.stopAllAction();
    this.mixer.time = 0;
    this.action = null;
    this.hitColor.value.setRGB(0,0,0);
    this.highlight(0);
  }

  duration(name) {
    return this.clips[name].duration;
  }

  play(name, speed = 1, loop = false, fade = .12, restart = false) {
    const next = this.mixer.clipAction(this.clips[name]);
    const previous = this.action;
    if (next === previous && !restart) {
      next.setEffectiveTimeScale(speed);
      return next;
    }
    next.reset().setEffectiveWeight(1).setEffectiveTimeScale(speed);
    next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    next.clampWhenFinished = !loop;
    if (speed < 0) next.time = this.duration(name);
    next.play();
    if (previous && previous !== next) {
      if (fade > 0) previous.crossFadeTo(next, fade, false);
      else previous.stop();
    }
    this.action = next;
    return next;
  }

  flash(blocked) {
    const color = this.hitColor.value;
    if (blocked) color.setRGB(.1, .48, 1.1);
    else color.setRGB(.78, .18, .1);
  }

  highlight(amount) {
    this.aura.value = amount;
  }

  // Extend the short toe flick of the supplied low-kick take at contact.
  // The mixer restores the source pose at the start of each simulation tick.
  extendKick() {
    const strength = Math.sin(Math.PI*Math.min(1,this.t/.62))**2;
    for (let i=0;i<2;i++) {
      const joint = this.leg[i], child = this.leg[i+1];
      const orientation = joint.quaternion.clone();
      const current = child.position.clone().normalize().applyQuaternion(orientation);
      const aim = new THREE.Vector3(this.face,i ? -.58 : -.39,0);
      joint.parent.updateWorldMatrix(true,false);
      aim.transformDirection(joint.parent.matrixWorld.clone().invert());
      const delta = new THREE.Quaternion().setFromUnitVectors(current,aim);
      joint.quaternion.slerp(delta.multiply(orientation),strength);
    }
  }
  groundPose() {
    this.root.updateMatrixWorld(true);
    let bottom=Infinity;
    for (const {bone,clearance} of this.contacts)
      bottom = Math.min(bottom,bone.matrixWorld.elements[13]-clearance);
    const scale = this.root.scale.y;
    let gap = bottom-this.lift;
    if (this.air && !this.air.bounces) {
      // The simulation already supplies the jump arc. Blend from ground
      // contact to a hip pivot so switching takes mid-flight adds no rise.
      const pivot = (this.hips.position.y - this.restHip) * scale;
      const weight = THREE.MathUtils.smoothstep(this.lift, 0, this.air.falling ? 1 : .48);
      gap = THREE.MathUtils.lerp(gap, pivot, weight);
    } else if (gap>0) {
      // These takes carry their own elevation. The flip lands before the
      // end of the take, while the spinning kick ends in midair.
      const spin = this.clips.hurricane_kick && this.mixer.existingAction(this.clips.hurricane_kick);
      let weight = spin?.isScheduled() ? spin.getEffectiveWeight() : 0;
      if (this.move==='flip') weight = 1-THREE.MathUtils.smoothstep(this.t,.98,1.22);
      if (this.move==='special' && !this.attack?.sword) weight = 1;
      gap -= Math.max(0,gap-.04) * weight;
    }
    this.model.position.y -= gap/scale;
  }
  update(dt) {
    this.mixer.update(dt);
    // Keep the opponent out of the super close-up even at point-blank range.
    this.dissolve.value=Math.max(this.fade || 0, -this.aura.value);
    this.model.visible=this.dissolve.value < .995;
    this.root.scale.x = this.face*Math.abs(this.root.scale.x);
    this.root.position.set(this.x, this.lift, this.depth);
    this.root.rotation.y = this.face * Math.PI / 2;
    this.model.position.y = -this.floor;
    const hip = this.hips.position.y;
    const tilt = this.tilt || 0;
    this.model.rotation.x = tilt;
    this.model.position.y += hip*(1-Math.cos(tilt));
    this.model.position.z = -hip*Math.sin(tilt);
    if (this.move==='sweep') this.extendKick();
    this.groundPose();
    this.swords?.update(this);
    this.updateShadow(this.lift);
    this.hitColor.value.multiplyScalar(Math.exp(-28 * dt));
  }
}
