import { arenas } from './arenas.js';
import { characters } from './characters.js';
import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

const moves = [
  'idle', 'walk', 'dash', 'dodge', 'punch', 'combo', 'heavy', 'kick', 'special',
  'hit', 'block', 'knockout', 'victory'
];
const extras = [
  'hurricane_kick', 'flip_kick', 'drop_kick', 'roll_kick', 'double_kick_kipup',
  'hook_combo', 'block_right', 'knockout_alt', 'low_kick', 'low_kick_alt'
];

const additions = ['jump','jump_back','air_landing','uppercut','backflip_uppercut',
  'fireball','overhead_throw','capoeira','backflip'];
const swordFiles = ['draw','sheath','block','slash_short','slash_long','jump_attack']
  .flatMap(move=>[move+'_a',move+'_b']).concat('combo');

// 30 Hz source frames, end exclusive. Keep the originals for other cuts.
// The cast reaches full extension at frame 64, after the long windup.
const cuts = {
  leap:['jump',9,34], retreat:['jump_back',1,24], land:['air_landing',45,64],
  flight:['drop_kick',31,46], dive:['flip_kick',33,46], airJab:['punch',6,23],
  launcher:['uppercut',34,50], rising:['backflip_uppercut',76,131],
  orb:['fireball',34,81], swarm:['overhead_throw',26,65],
  slam:['air_landing',27,64], flip:['backflip',7,55],
  spin:['capoeira',105,184], reverseSpin:['capoeira',361,438],
  sweep:['low_kick',2,22], stagger:['low_kick_alt',4,30],
  short_a:['slash_short_a',12,29], short_b:['slash_short_b',12,29],
  long_a:['slash_long_a',37,85], long_b:['slash_long_b',37,85],
  tumble:['knockout_alt',37,67], bounce:['double_kick_kipup',40,52],
  kip:['double_kick_kipup',51,89]
};

function inPlace(source, name) {
  let clip = source.animations[0];
  // The knockout take has a full second of standing still before the fall.
  if (name === 'knockout') clip = THREE.AnimationUtils.subclip(clip, name, 30, Infinity, 30);
  clip.name = name;
  // Some takes include static accessory keys. Only the grip system owns them.
  clip.tracks = clip.tracks.filter(t=>!/^mixamorig[LR]_horn[12]\./.test(t.name));
  for (const track of clip.tracks) {
    if (track.name !== 'mixamorigHips.position') continue;
    for (let i = 0; i < track.values.length; i += 3) {
      track.values[i] = track.values[i + 2] = 0;
    }
  }
  return clip;
}

function prepareMeshes(model) {
  model.traverse(mesh => {
    if (!mesh.isMesh) return;
    // Keep KAEL's original Phong response and normal orientation. The GLB
    // stores the FBX UVs and vertically flipped maps, including specular RGB.
    const armor = mesh.material;
    if (armor.isMeshStandardMaterial && armor.name.startsWith('Ch44')) {
      mesh.material = new THREE.MeshPhongMaterial({
        name: armor.name, map: armor.map, normalMap: armor.normalMap,
        emissiveMap: armor.emissiveMap, specularMap: armor.specularColorMap,
        shininess: 20
      });
    }
    // Some generated FBX meshes carry UVs and skin weights but no normals.
    // Smooth the shared edges of the triangle soup, retaining sharp creases.
    if (!mesh.geometry.hasAttribute('normal')) {
      if (mesh.geometry.index) mesh.geometry.computeVertexNormals();
      else toCreasedNormals(mesh.geometry, Math.PI * .4);
    }
    for (const mat of [mesh.material].flat()) {
      for (const key of ['map', 'emissiveMap', 'normalMap', 'specularMap', 'bumpMap']) {
        const tex = mat[key];
        if (!tex) continue;
        if (key === 'map' || key === 'emissiveMap') tex.colorSpace = THREE.SRGBColorSpace;
        const img = tex.image;
        const scale = 2048 / Math.max(img.width, img.height);
        if (scale >= 1) continue;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        tex.image = canvas;
        tex.needsUpdate = true;
      }
    }
  });
}

export async function loadAssets(onProgress = () => {}) {
  const manager = new THREE.LoadingManager();
  const fbx = new FBXLoader(manager);
  const gltf = new GLTFLoader(manager);
  // FBXLoader can resolve a mesh while its embedded images are still loading.
  const decoded = new Promise((resolve, reject) => {
    manager.onLoad = resolve;
    manager.onError = url => reject(new Error(`Could not load ${url}`));
  });
  manager.onProgress = url => {
    if (url.startsWith('blob:')) URL.revokeObjectURL(url);
  };

  const paths = [...moves, ...extras.map(name => 'extra/' + name), ...additions.map(name => 'moves/' + name),
    ...swordFiles.map(name=>'sword/'+name)];
  // Weight by file size so a single animation doesn't count as much as a fighter.
  // The estimates also allow byte progress on hosts without Content-Length.
  const total = characters.reduce((sum,c)=>sum+c.sizeMB, paths.length * .5);
  let loaded = 0;
  function read(path, weight) {
    const loader = path.endsWith('.glb') ? gltf : fbx;
    let previous = 0;
    function advance(fraction) {
      loaded += weight * (fraction - previous);
      previous = fraction;
      onProgress(.93 * loaded / total);
    }
    return loader.loadAsync(path, event => {
      advance(Math.min(1, event.loaded / (event.total || weight * 1e6)));
    }).then(group => {
      advance(1);
      return loader === gltf ? group.scene : group;
    });
  }

  const [models, animations, texture] = await Promise.all([
    Promise.all(characters.map(c=>read(c.model,c.sizeMB))),
    Promise.all(paths.map(path => read(`./assets/animations/${path}.fbx`, .5))),
    Promise.all(Object.values(arenas).map(a=>new THREE.TextureLoader(manager).loadAsync(a.image))),
    decoded
  ]);
  const backdrops = Object.fromEntries(Object.keys(arenas).map((id,i)=>[id,texture[i]]));
  const clips = {};
  const names = [...moves, ...extras, ...additions, ...swordFiles.map(n=>n==='combo' ? 'sword_combo' : n)];
  animations.forEach((source, i) => {
    clips[names[i]] = inPlace(source, names[i]);
  });
  for (const [name,[src,start,end]] of Object.entries(cuts)) {
    clips[name] = THREE.AnimationUtils.subclip(clips[src], name, start, end, 30);
  }
  models.forEach(prepareMeshes);
  onProgress(1);
  return { models, clips, backdrops };
}
