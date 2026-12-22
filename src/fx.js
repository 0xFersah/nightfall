import { Particles } from './particles.js';
import { BladeFX } from './blade-fx.js';
import * as THREE from 'three';

const additive = {
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  toneMapped: false
};

// One batch of tapered quads. Project the velocity into camera space so that
// the streaks stay aligned with their trajectory even during the super orbit.
const capacity = 320;
function sparkBatch() {
  const plane = new THREE.PlaneGeometry(1, 1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setIndex(plane.index);
  geometry.setAttribute('position', plane.attributes.position);
  geometry.setAttribute('uv', plane.attributes.uv);
  for (const [name, n] of [['head', 3], ['trail', 4], ['radiance', 3]]) {
    const attr = new THREE.InstancedBufferAttribute(new Float32Array(capacity * n), n);
    geometry.setAttribute(name, attr.setUsage(THREE.DynamicDrawUsage));
  }
  geometry.instanceCount = 0;
  const material = new THREE.ShaderMaterial({
    ...additive,
    vertexShader: `
      attribute vec3 head, radiance;
      attribute vec4 trail;
      varying vec2 vUV;
      varying vec3 vColor;
      void main() {
        vec4 pos = modelViewMatrix * vec4(head, 1.);
        vec2 tangent = (modelViewMatrix * vec4(trail.xyz, 0.)).xy;
        vec2 axis = normalize(tangent + vec2(.00001, 0.));
        pos.xy += (uv.x - .85) * (tangent + axis * trail.w);
        pos.xy += position.y * vec2(-axis.y, axis.x) * trail.w;
        gl_Position = projectionMatrix * pos;
        vUV = uv;
        vColor = radiance;
      }
    `,
    fragmentShader: `
      varying vec2 vUV;
      varying vec3 vColor;
      void main() {
        float tip = smoothstep(0., .75, vUV.x) * (1. - smoothstep(.8, 1., vUV.x));
        float y = abs(2. * vUV.y - 1.);
        float core = 1. - smoothstep(0., .1 + .38 * tip, y);
        float halo = .24 * (1. - smoothstep(0., 1., y));
        gl_FragColor = vec4(vColor * (core + halo) * tip, 1.);
      }
    `
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  return mesh;
}

export class FX {
  constructor(scene) {
    this.contact = new THREE.Vector3();
    this.batch = sparkBatch();
    this.blades = new BladeFX(scene);
    this.particles = new Particles(scene, new URLSearchParams(location.search).get('blood') !== '0');
    scene.add(this.batch);
    this.clear();
  }

  clear() {
    this.seed = 73413;
    this.sparks = [];
    this.age = 10;
    this.power = 0;
    this.swordHit = false;
    this.batch.geometry.instanceCount = 0;
    this.particles.clear();
    this.blades.clear();
  }

  random() {
    this.seed = Math.imul(1664525, this.seed) + 1013904223 >>> 0;
    return this.seed / 4294967296;
  }

  hit(x, y, dir, type, blocked, finisher = false, move, sword=false, clash=false) {
    const power = blocked ? (clash ? .95 : .54) : ({light:.68, kick:1, heavy:1.37, super:2}[type] || 1);
    this.age = 0;
    this.contact.set(x,y,.24);
    this.power = power;
    this.swordHit = sword && !blocked;
    if (!blocked) this.particles.spray(x,y,dir,finisher ? Math.max(1,power) : power,move==='swarm' || sword);
    if (this.swordHit) return;
    if (type === 'super' && !blocked) this.particles.dust(x,1.5);
    const blue = (blocked && !clash) || move==='orb' || move==='wave';
    const base = new THREE.Color(blue ? 0x6ecbff : 0xff9038);
    const highlight = new THREE.Color(0xfff5d1);
    for (let i = 0; i < (clash ? 6 : 36 * power); i++) {
      const angle = (this.random() + this.random() - 1)*1.55 + .18;
      const speed = clash ? 2.3 : (3.5 + this.random() * 7) * Math.sqrt(power);
      const hot = i % 3 === 0;
      const color = new THREE.Color(blue ? 0x64baff : 0xff5d10);
      color.lerp(base, this.random());
      if (hot) color.lerp(highlight, .55);
      this.sparks.push({
        x, y, age: 0, color,
        vx: dir * speed * Math.cos(angle) * (i%9 ? 1 : -.45),
        vy: speed * (Math.sin(angle) + .11),
        vz: speed * (this.random() - .5) * .78,
        width: (hot ? .018 : .011) * (.55 + this.random()) * Math.sqrt(power),
        life: clash ? .12 : (.2 + this.random() * .39) * Math.sqrt(power),
        stretch: hot ? .053 : .024
      });
    }
  }

  charge(x, dir) {
    for (let i = 0; i < 76; i++) {
      this.sparks.push({
        x, dir, age: -.62 * this.random(), life: .38 + .21 * this.random(),
        radius: 1.05 + 1.2 * this.random(), angle: this.random() * 2 * Math.PI,
        width: .009 + .015 * this.random(),
        color: new THREE.Color(i % 4 ? 0xc70c02 : 0xffa62b)
      });
    }
  }

  update(dt, realDt = dt) {
    this.age += realDt;
    this.particles.update(dt);
    const geometry = this.batch.geometry;
    const { head, trail, radiance } = geometry.attributes;
    let count = 0;
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      const t = s.age += dt;
      if (t >= s.life || count === capacity) {
        this.sparks.splice(i, 1);
        continue;
      }
      if (t < 0) continue;
      const k = t / s.life;
      let brightness;
      if (s.radius) {
        // Spirals accelerate inwards, briefly passing behind the attacker.
        const angle = s.angle + s.dir * .94 * k;
        const r = .16 + s.radius * (1 - k * k);
        const a = Math.cos(angle), b = Math.sin(angle);
        head.setXYZ(count, s.x + a * r, 1.06 + b * r, .2 + .34 * r * Math.sin(s.angle * 3));
        const dr = -.28 * k, da = .053 * r * s.dir;
        trail.setXYZW(count, dr * a - da * b, dr * b + da * a, 0, s.width);
        brightness = 2.2 * Math.sin(Math.PI * k);
      } else {
        const drag = Math.exp(-6 * t);
        const distance = (1 - drag) / 6;
        const height = s.y + s.vy * distance - 2.8 * t * t;
        if (height <= 0) continue;
        head.setXYZ(count, s.x + s.vx * distance, height, .22 + s.vz * distance);
        const tail = s.stretch * drag;
        trail.setXYZW(count, s.vx * tail, s.vy * tail - .07 * t, s.vz * tail, s.width * (1 - k * .55));
        brightness = 6 * (1 - k) ** 2;
      }
      radiance.setXYZ(count++, brightness * s.color.r, brightness * s.color.g, brightness * s.color.b);
    }
    geometry.instanceCount = count;
    if (count) {
      head.needsUpdate = true;
      trail.needsUpdate = true;
      radiance.needsUpdate = true;
    }
  }
}
