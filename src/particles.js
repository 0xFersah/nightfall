import * as THREE from 'three';

function sequence(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}

function batch(scene, count, geometry, material) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  scene.add(mesh);
  return mesh;
}

// A single irregular stain and its small satellite drops share one instance.
function stain() {
  const random = sequence(422);
  const shapes = [];
  for (let i = 0; i < 11; i++) {
    const angle = random() * Math.PI * 2;
    const x = i ? Math.cos(angle) * (1 + random()) : 0;
    const y = i ? Math.sin(angle) * (1 + random()) : 0;
    const radius = i ? .05 + random() * .14 : 1;
    const shape = new THREE.Shape();
    const edges = i ? 7 : 24;
    for (let j = 0; j < edges; j++) {
      const theta = 2 * Math.PI * j / edges;
      const r = radius * (.67 + random() * .5);
      const u = x + Math.cos(theta) * r, v = y + Math.sin(theta) * r;
      if (j === 0) shape.moveTo(u, v);
      else shape.lineTo(u, v);
    }
    shapes.push(shape);
  }
  return new THREE.ShapeGeometry(shapes).rotateX(-Math.PI / 2);
}

function plume(scene) {
  const geometry = new THREE.PlaneGeometry();
  geometry.setAttribute('density', new THREE.InstancedBufferAttribute(new Float32Array(48), 1));
  return batch(scene, 48, geometry, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute float density;
      varying float alpha;
      varying vec2 p;
      void main(){
        vec4 center = modelViewMatrix * instanceMatrix[3];
        center.xy += position.xy * vec2(instanceMatrix[0].x, instanceMatrix[1].y);
        gl_Position = projectionMatrix * center;
        p = position.xy * 2.;
        alpha = density;
      }`,
    fragmentShader: `
      varying float alpha;
      varying vec2 p;
      void main(){
        float wisps = sin(11.*p.x + 4.*sin(5.*p.y)) * sin(8.*p.y - 2.*p.x);
        float soft = 1. - smoothstep(.08, .96, length(p) + .09*wisps);
        gl_FragColor = vec4(vec3(.27, .245, .23), alpha * soft * (.8 + .2*wisps));
      }`
  }));
}

export class Particles {
  constructor(scene, bloodEnabled = true) {
    this.obj = new THREE.Object3D();
    if (bloodEnabled) {
      this.drops = batch(scene, 160, new THREE.IcosahedronGeometry(1, 1),
        new THREE.MeshStandardMaterial({ color: 0x920513, roughness: .32, emissive: 0x2f0002 }));
      this.decals = batch(scene, 256, stain(), new THREE.MeshStandardMaterial({
        color: 0x68010a, roughness: .48, transparent: true, opacity: .9, depthWrite: false
      }));
      this.decals.renderOrder = -9;
      this.decals.receiveShadow = true;
    }
    this.grit = batch(scene, 96, new THREE.DodecahedronGeometry(),
      new THREE.MeshStandardMaterial({ color: 0x786b64, roughness: 1, flatShading: true }));
    this.cloud = plume(scene);
    this.clear();
  }

  clear() {
    this.bloodRandom = sequence(97312);
    this.dustRandom = sequence(50271);
    this.flying = [];
    this.puffs = [];
    if (this.drops) this.drops.count = this.decals.count = 0;
    this.grit.count = this.cloud.count = 0;
  }

  spray(x, y, dir, power, force=false) {
    const rand = this.bloodRandom;
    const light = power < .8;
    if (!this.drops || (light && !force && rand() > .3)) return;
    const count = light ? 7 : Math.round(23 * power);
    for (let i = 0; i < count; i++) {
      const marked = !light && i < Math.ceil(power * 2.2);
      const speed = (.35 + rand() * 2.8) * Math.sqrt(power);
      this.flying.push({
        mesh: this.drops, x, y, z: .2 + rand() * .14, time: 0,
        vx: dir * speed, vy: (rand() - .33) * 2.7, vz: (rand() - .45) * 1.8,
        radius: (.006 + rand() * .011) * Math.sqrt(power),
        mark: marked ? (.05 + rand() * .053) * Math.sqrt(power) : 0,
        angle: rand() * Math.PI
      });
    }
  }

  dust(x, power = 1) {
    const rand = this.dustRandom;
    for (let i = 0; i < 13 * power; i++) {
      this.flying.push({
        mesh: this.grit, x, y: .02, z: rand() * .46 - .18, time: 0,
        vx: (rand() - .5) * 4, vy: (.7 + rand() * 1.9) * Math.sqrt(power),
        vz: (rand() - .5) * 2.3, radius: (.006 + rand() * .017) * Math.sqrt(power)
      });
    }
    for (let i = 0; i < 9 * power; i++) {
      this.puffs.push({
        x, z: rand() * .6 - .24, time: 0, life: .38 + rand() * .48,
        vx: (rand() - .5) * 1.9, height: .08 + rand() * .24, size: .39 + rand() * .55
      });
    }
  }

  update(dt) {
    const obj = this.obj;
    if (this.drops) this.drops.count = 0;
    this.grit.count = 0;
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const p = this.flying[i], mesh = p.mesh;
      const t = p.time += dt;
      const y = p.y + p.vy * t - 4.905 * t * t;
      if (y <= 0 || mesh.count >= mesh.instanceMatrix.count) {
        if (y <= 0 && p.mark && this.decals.count < this.decals.instanceMatrix.count) {
          // Solve y(t) = 0 so stains stay in the same place at any frame rate.
          const land = (p.vy + Math.sqrt(p.vy ** 2 + 19.62 * p.y)) / 9.81;
          obj.position.set(p.x + p.vx * land, .003, p.z + p.vz * land);
          obj.rotation.set(0, p.angle, 0);
          obj.scale.set(p.mark * 1.45, 1, p.mark);
          obj.updateMatrix();
          this.decals.setMatrixAt(this.decals.count++, obj.matrix);
          this.decals.instanceMatrix.needsUpdate = true;
        }
        this.flying.splice(i, 1);
        continue;
      }
      obj.position.set(p.x + t * p.vx, y, p.z + t * p.vz);
      const r = p.radius;
      if (mesh === this.drops) {
        const vy = p.vy - 9.81 * t;
        obj.rotation.set(0, 0, Math.atan2(vy, p.vx));
        obj.scale.set(r * (1 + .64 * Math.hypot(p.vx, vy)), r, r);
      } else {
        obj.rotation.set(t * p.vx * 9, t * 12, t * p.vz * 16);
        obj.scale.set(r, r * .63, r * 1.3);
      }
      obj.updateMatrix();
      mesh.setMatrixAt(mesh.count++, obj.matrix);
    }
    if (this.grit.count) this.grit.instanceMatrix.needsUpdate = true;
    if (this.drops?.count) this.drops.instanceMatrix.needsUpdate = true;

    const density = this.cloud.geometry.attributes.density;
    this.cloud.count = 0;
    obj.rotation.set(0, 0, 0);
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i];
      const k = (p.time += dt) / p.life;
      if (k >= 1 || this.cloud.count >= density.count) {
        this.puffs.splice(i, 1);
        continue;
      }
      const spread = 1 - Math.exp(-4 * k);
      const size = p.size * (.3 + spread);
      obj.position.set(p.x + p.vx * spread, .04 + p.height * k, p.z);
      obj.scale.set(size, size * .54, 1);
      obj.updateMatrix();
      density.setX(this.cloud.count, .29 * (1 - k) ** 2);
      this.cloud.setMatrixAt(this.cloud.count++, obj.matrix);
    }
    if (this.cloud.count) {
      density.needsUpdate = true;
      this.cloud.instanceMatrix.needsUpdate = true;
    }
  }
}
