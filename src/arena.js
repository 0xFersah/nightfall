import { arenas } from './arenas.js';
import { basalt, ruins } from './volcano.js';
import { aura } from './aura.js';
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const TORCH_X = 3.18;
const TORCH_Z = -1.68;

function randomSource() {
  let n = 20261212;
  return () => ((n = Math.imul(n, 1664525) + 1013904223 >>> 0) / 4294967296);
}

// Periodic noise. Both the stones and the wind-blown mist use the same weathering pattern.
function noiseField(size, random) {
  const field = new Float32Array(size * size);
  let weight = 0.48;
  for (let cells = 8; cells <= size; cells *= 2) {
    const grid = new Float32Array(cells * cells);
    for (let i = 0; i < grid.length; i++) grid[i] = random();
    for (let j = 0; j < size; j++) {
      const y = j * cells / size, b = y | 0, dy = y - b;
      const row = b * cells, next = ((b + 1) % cells) * cells;
      for (let i = 0; i < size; i++) {
        const x = i * cells / size, a = x | 0, dx = x - a;
        const right = (a + 1) % cells;
        const top = grid[row + a] * (1 - dx) + grid[row + right] * dx;
        const bottom = grid[next + a] * (1 - dx) + grid[next + right] * dx;
        field[j * size + i] += weight * (top * (1 - dy) + bottom * dy);
      }
    }
    weight *= 0.52;
  }
  return field;
}

function flagstones(renderer, random) {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillRect(0, 0, size, size);

  // Staggered courses with broken corners and branching hairline fractures.
  function crack(x, y, dx, dy, steps, fork) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    const branch = Math.floor(steps * 0.45);
    let bx, by;
    for (let i = 0; i < steps; i++) {
      x += dx + 9 * (random() - 0.5);
      y += dy + 9 * (random() - 0.5);
      ctx.lineTo(x, y);
      if (i === branch) { bx = x; by = y; }
    }
    ctx.strokeStyle = '#111';
    ctx.lineWidth = fork ? 1.5 : 0.8;
    ctx.stroke();
    if (fork) crack(bx, by, dy, -dx, 8, false);
  }

  for (let row = 0; row < 10; row++) {
    const h = size / 10, w = size / 6;
    const y = row * h;
    const offset = random() * w;
    for (let col = -1; col < 6; col++) {
      const x = col * w + offset, value = 178 + random() * 75;
      ctx.beginPath();
      ctx.roundRect(x + 1, y + 1, w - 2, h - 2, [2, 7, 4, 5].map(v => v + random() * 7));
      ctx.fillStyle = `rgb(${value},${value},${value})`;
      ctx.fill();
      ctx.strokeStyle = '#585858';
      ctx.lineWidth = 2;
      ctx.stroke();
      if (random() < 0.54) crack(x, y + random() * h, 5, random() * 6 - 3, 12 + random() * 20, true);
    }
  }

  const pixels = ctx.getImageData(0, 0, size, size).data;
  const noise = noiseField(size, random);
  // Pack height, roughness, albedo variation and wind noise into one tile.
  const maps = new Uint8ClampedArray(pixels.length);
  for (let i = 0; i < noise.length; i++) {
    const grain = random() - 0.5;
    const n = noise[i];
    const x = (i % size + (n - 0.5) * 25 + grain * 1.4 + size) | 0;
    const y = (Math.floor(i / size) + (noise[(i + 7513) % noise.length] - 0.5) * 23 + size) | 0;
    const tile = pixels[4 * ((y % size) * size + x % size)] / 255;
    const wet = THREE.MathUtils.smoothstep(n + grain * 0.045, 0.48, 0.61);
    maps[4 * i] = tile * 125 + (n * 110 + grain * 28) * (1 - 0.94 * wet);
    maps[4 * i + 1] = 210 - wet * 163 + grain * 20;
    maps[4 * i + 2] = tile * (126 + grain * 87 + noise[(i + 18322) % noise.length] * 126 - wet * 85) + 5;
    maps[4 * i + 3] = n * 255;
  }
  const texture = new THREE.DataTexture(new Uint8Array(maps.buffer), size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4, 4);
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  texture.needsUpdate = true;
  return texture;
}

function makeFloor(maps) {
  // Reflector supplies a clipped, low-resolution mirror camera and texture matrix.
  // The stone still receives real lighting and shadows through MeshStandardMaterial.
  const floor = new Reflector(new THREE.PlaneGeometry(24, 24), {
    textureWidth: 480, textureHeight: 270, multisample: 0, clipBias: 0.001
  });
  const { tDiffuse, textureMatrix } = floor.material.uniforms;
  floor.material.dispose();
  floor.material = new THREE.MeshStandardMaterial({
    color: 0x373c49, roughnessMap: maps, bumpMap: maps, bumpScale: 0.032,
    transparent: true, roughness: 1, metalness: 0.12
  });
  floor.material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { tDiffuse, textureMatrix });
    const varyings = 'varying vec4 vMirror; varying float vDepthZ;\n';
    shader.vertexShader = varyings + 'uniform mat4 textureMatrix;\n' + shader.vertexShader.replace(
      '#include <project_vertex>', `
      #include <project_vertex>
      vDepthZ = (modelMatrix * vec4(position, 1.0)).z;
      vMirror = textureMatrix * vec4(position, 1.0);`
    );
    shader.fragmentShader = varyings + 'uniform sampler2D tDiffuse;\n' + shader.fragmentShader
      .replace('#include <map_fragment>', `
        vec4 stone = texture2D(roughnessMap, vRoughnessMapUv);
        diffuseColor.rgb *= stone.b;
        diffuseColor.a *= smoothstep(-3.6, -1.15, vDepthZ);`)
      .replace('#include <opaque_fragment>', `
        float wet = 1.0 - smoothstep(0.16, 0.74, roughnessFactor);
        vec2 ripple = vec2(stone.a - 0.5, stone.r - 0.55) * vec2(0.012, 0.03);
        vec3 mirror = texture2D(tDiffuse, vMirror.xy / vMirror.w + ripple).rgb;
        outgoingLight = mix(outgoingLight, min(mirror, vec3(3.0)), wet * 0.30);
        #include <opaque_fragment>`);
  };
  floor.rotation.x = -Math.PI / 2;
  floor.renderOrder = -10;
  floor.receiveShadow = true;
  return floor;
}

// Perspective-correct UVs prevent the cathedral's architecture bowing outwards.
function makeBackdrop(texture) {
  const geometry = new THREE.CylinderGeometry(1, 1, 2, 80, 1, true, Math.PI / 2, Math.PI);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const z = Math.max(0.001, -position.getZ(i));
    uv.setXY(i, 0.5 + position.getX(i) / (2 * z), position.getY(i) / (2 * z) + 0.5);
  }
  texture.colorSpace = THREE.SRGBColorSpace;
  const sky = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    map: texture, side: THREE.BackSide, depthWrite: false, fog: false
  }));
  sky.renderOrder = -20;
  return sky;
}

function pedestal(maps) {
  const profile = [
    [0.34, 0], [0.34, 0.06], [0.29, 0.09], [0.29, 0.14], [0.24, 0.17],
    [0.21, 0.55], [0.25, 0.59], [0.25, 0.64], [0.32, 0.67], [0.32, 0.73],
    [0.13, 0.75], [0.13, 0.8], [0.24, 0.84], [0.35, 0.96], [0.37, 0.97],
    [0.37, 1], [0, 1]
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const pieces = [new THREE.LatheGeometry(profile, 12)];
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4;
    pieces.push(new THREE.BoxGeometry(0.048, 0.44, 0.065).translate(0, 0.36, 0.22).rotateY(angle));
    pieces.push(new THREE.ConeGeometry(0.041, 0.21, 4).translate(0, 1, 0.34).rotateY(angle));
  }
  const geometry = mergeGeometries(pieces);
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.12, uv.getY(i) * 0.05);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    color: 0x312e34, roughness: 0.65, metalness: 0.43, flatShading: true,
    bumpMap: maps, bumpScale: 0.009
  }));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

const billboardShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

function makeLayer(width, height, uniforms, fragment, additive = false) {
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: billboardShader,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime, uPower;
      uniform sampler2D uNoise;
      float field(vec2 p) { return texture2D(uNoise, p).a; }
      void main() { ${fragment} }`
  }));
}

function makeBrazier(base, x, uniforms) {
  const group = new THREE.Group();
  group.position.set(x, 0, TORCH_Z);
  const fire = makeLayer(1.35, 1.42, uniforms, `
    vec2 p = vUv - vec2(0.5, 0.33);
    float t = uTime * 0.62 + ${x < 0 ? '0.0' : '0.34'};
    float n = field(p * vec2(0.83, 0.32) - vec2(0.09*t, t)) - 0.5;
    n += 0.5 * (field(1.7*p - vec2(0.0, 2.3*t)) - 0.5);
    float d = length(vec2(p.x + 0.10*sin(13.0*p.y-t*8.0)*p.y, 0.62*p.y));
    float heat = 1.0 - d*4.9 + n*2.3;
    float base = smoothstep(-0.032, 0.02, p.y) * (1.0 - smoothstep(0.40, 0.63, p.y));
    vec3 core = mix(vec3(2.5, 0.12, 0.008), vec3(6.0, 3.1, 0.64), smoothstep(0.28, 1.0, heat));
    vec3 flame = core * smoothstep(0.02, 0.33, heat) * base;
    vec3 halo = vec3(1.15, 0.20, 0.018) * exp(-18.0 * dot(p, p));
    gl_FragColor = vec4(flame + halo, uPower*uPower);
  `, true);
  fire.position.y = 1.23;
  const light = new THREE.PointLight(0xff762e, 16, 7, 2);
  light.position.set(0, 1.27, 0.22);
  group.add(base.clone(), light, fire);
  return { group, light, fire };
}

function makeEmbers(random, uniforms, ash=false) {
  const points = [];
  for (let i = 0; i < 370; i++) {
    if (!ash && i < 100) points.push((i % 2 ? -TORCH_X : TORCH_X) + random() * 0.3 - 0.15, 1, TORCH_Z + random() * 0.3);
    else points.push(random() * 17 - 8.5, 0, random() * 5.8 - 4);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  const embers = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    blending: ash ? THREE.NormalBlending : THREE.AdditiveBlending,
    defines: ash ? {ASH:1} : {},
    vertexShader: `
      uniform float uTime, uScale;
      varying float vGlow;
      void main() {
        float seed = fract(dot(position, vec3(82.712, 0.51, 94.3)));
        float t = fract(seed * 17.0 + uTime * mix(0.063, 0.185, seed));
        vec3 p = position;
        p.x += (0.5 * sin(13.0*seed + t*6.0) + 0.86*t) * t;
        #ifdef ASH
          p.x += 1.7*t;
          p.y += 4.1*(seed<.58 ? 1.-t : t);
        #else
          p.y += t * mix(4.1, 1.7, position.y);
        #endif
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(uScale * (0.004 + seed*0.021) / -mv.z, 1.0, 12.0);
        vGlow = sin(t*3.14159) * (0.6 + 0.35*sin(uTime*8.0 + seed*113.0));
        #ifdef ASH
          if(seed<.58) vGlow=-vGlow;
        #endif
      }`,
    fragmentShader: `
      varying float vGlow;
      uniform float uPower;
      void main() {
        vec2 d = gl_PointCoord - 0.5;
        #ifdef ASH
          vec3 color=vGlow<0. ? vec3(.065,.05,.045) : vec3(5.,1.15,.12);
          gl_FragColor=vec4(color,exp(-13.*dot(d,d))*abs(vGlow)*uPower);
        #else
          gl_FragColor = vec4(3.6, 0.82, 0.10, exp(-21.0*dot(d,d)) * vGlow * uPower);
        #endif
      }`
  }));
  embers.frustumCulled = false;
  return embers;
}

export class Arena {
  constructor(scene, backdrops, renderer) {
    const random = randomSource();
    const maps = flagstones(renderer, random);
    this.renderer = renderer;
    this.uniforms = {
      uTime: { value: 0 }, uPower: { value: 1 }, uScale: { value: 1080 }, uNoise: { value: maps }
    };
    this.smoke = aura(scene);
    scene.background = new THREE.Color(0x0d1724);
    this.sets = {};
    for (const [id,preset] of Object.entries(arenas)) {
      const group = new THREE.Group();
      const sky = makeBackdrop(backdrops[id]);
      sky.material.customProgramCacheKey=()=>id;
      sky.material.onBeforeCompile = shader => {
        Object.assign(shader.uniforms,this.uniforms);
        shader.fragmentShader = 'uniform float uPower,uTime; uniform sampler2D uNoise;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
          ${preset.heat ? `
            vec2 uvHeat=vMapUv;
            float band=smoothstep(.18,.28,uvHeat.y)*(1.-smoothstep(.32,.57,uvHeat.y));
            float wobble=texture2D(uNoise,uvHeat*vec2(1.7,.68)-vec2(.024,.27)*uTime).a-.5;
            uvHeat+=vec2(wobble*2.,sin(uvHeat.x*188.+uTime*3.1+wobble)*.38)*band*${preset.heat};
            diffuseColor*=texture2D(map,uvHeat);
          ` : '#include <map_fragment>'}
          float lum = dot(diffuseColor.rgb, vec3(.2126,.7152,.0722));
          diffuseColor.rgb = mix(lum*vec3(.32,.53,1.),diffuseColor.rgb,uPower);
        `);
      };
      group.add(sky,preset.floor==='wet' ? makeFloor(maps) : basalt(maps,this.uniforms.uPower),
        makeEmbers(random,this.uniforms,preset.particles==='ash'));
      const torches=[];
      if (preset.props==='braziers') {
        const base=pedestal(maps);
        for (const x of [-TORCH_X,TORCH_X]) {
          const torch=makeBrazier(base,x,this.uniforms);
          group.add(torch.group);
          torches.push(torch);
        }
      } else group.add(ruins(random,maps));
      for (let i=0;i<2;i++) {
        const mist=makeLayer(27,1.16,this.uniforms,`
          vec2 p = vUv * vec2(3.8, 0.31) + vec2(uTime * 0.016, 0.0);
          float n = field(p) + field(1.75*p + vec2(uTime*0.033, 0.0));
          float fade = smoothstep(0.15, 0.36, vUv.y) * (1.0 - smoothstep(0.38, 0.95, vUv.y));
          gl_FragColor=vec4(vec3(${preset.fog.slice(0,3).join(',')})*uPower,
            fade*smoothstep(.72,1.38,n)*${preset.fog[3]});`);
        mist.position.set(0,.36+i*.05,-2.1-i*1.4);
        mist.scale.x=i ? -1 : 1;
        mist.renderOrder=-6-i;
        group.add(mist);
      }
      scene.add(group);
      this.sets[id]={group,sky,torches};
    }

    this.ambient = new THREE.HemisphereLight();
    this.fill = new THREE.DirectionalLight();
    this.keyLight = new THREE.DirectionalLight();
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.bias = -0.00028;
    this.keyLight.shadow.normalBias = 0.012;
    Object.assign(this.keyLight.shadow.camera, { left: -6, right: 6, bottom: -5, top: 5, near: 0.1, far: 22 });
    this.keyLight.shadow.camera.updateProjectionMatrix();
    this.spot = new THREE.SpotLight(0xffd6ae, 0, 7, 0.24, 0.53);
    scene.add(this.keyLight, this.fill, this.ambient, this.spot, this.spot.target);
  }

  select(id) {
    if (this.id===id) return;
    this.id=id;
    for (const [name,set] of Object.entries(this.sets)) set.group.visible=name===id;
    this.sky=this.sets[id].sky;
    this.torches=this.sets[id].torches;
    const p=this.preset=arenas[id];
    this.ambient.color.set(p.sky[0]);
    this.ambient.groundColor.set(p.sky[1]);
    this.keyLight.color.set(p.key[0]);
    this.keyLight.position.fromArray(p.key[1]);
    this.fill.color.set(p.fill[0]);
    this.fill.position.fromArray(p.fill[1]);
    this.renderer.shadowMap.type=p.floor==='wet' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.keyLight.shadow.radius=p.floor==='wet' ? 1 : .45;
  }

  update(dt, time, camera, midpoint, darkness = 0, attackerX = 0) {
    const pulse = (t, length) => t >= 0 ? Math.exp(-t / length) : 0;
    const phase = (time + 2.2) % 7.6;
    const flash = this.preset.lightning ? pulse(phase, 0.085) + pulse(phase - 0.21, 0.15) * 0.68 : 0;
    const power = 1 - darkness * 0.985;
    this.uniforms.uTime.value = time;
    this.uniforms.uPower.value = power;
    this.uniforms.uScale.value = this.renderer.domElement.height;
    this.keyLight.intensity = (this.preset.key[2] + flash * 5.5) * power;
    this.ambient.intensity = (this.preset.sky[2] + flash * 0.95) * power;
    this.fill.intensity = this.preset.fill[2] * power;
    this.spot.position.set(attackerX, 3.85, 1.12);
    this.spot.target.position.set(attackerX, 1.16, 0);
    this.spot.intensity = darkness * 19;
    this.smoke(attackerX,time,darkness);
    for (const { light, group, fire } of this.torches) {
      const t = time + group.position.x;
      light.intensity = (21 + 2 * Math.sin(t * 13) + 1.6 * Math.sin(t * 29)) * power;
      fire.quaternion.copy(camera.quaternion);
    }

    // Keep the cylinder beyond all gameplay geometry. Its UV window follows the
    // viewing angle with enough overscan for pans, zooms and the cinematic orbit.
    const radius = Math.min(camera.far * 0.72, 25);
    const sky = this.sky;
    sky.position.copy(camera.position);
    sky.quaternion.copy(camera.quaternion);
    sky.scale.setScalar(radius);
    const map = sky.material.map;
    const vertical = 1 / camera.projectionMatrix.elements[5];
    const horizontal = 1 / camera.projectionMatrix.elements[0];
    const height = Math.min(0.982, 2.08 / camera.aspect);
    const width = Math.min(this.preset.span, height * camera.aspect / this.preset.crop);
    const pan = midpoint * 0.013 + camera.quaternion.y * -0.34;
    const maxPan = 0.495 - width / 2;
    map.repeat.set(width / horizontal, height / vertical);
    map.offset.set(0.5 - 0.5 * map.repeat.x + THREE.MathUtils.clamp(pan, -maxPan, maxPan),
                   0.5 - 0.5 * map.repeat.y);
    sky.material.color.setScalar((this.preset.brightness + flash * 1.25) * power);
  }
}
