import { characters } from './characters.js';
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

// Independent poses let the fighters move and fall without leaving the frame.
// SkeletonUtils shares the model's geometry, textures and hit-flash material.
function portrait(fighter, index, frame) {
  const scene = new THREE.Scene();
  const config = characters[index];
  const model = clone(fighter.model);
  const sign = index ? -1 : 1;
  model.scale.copy(fighter.root.scale);
  model.rotation.y = sign * .73;
  const head = model.getObjectByName('mixamorigHead');
  const mixer = new THREE.AnimationMixer(model);
  mixer.clipAction(fighter.clips.idle).play();

  const key = new THREE.DirectionalLight(0xffead4, 3.1);
  const rim = new THREE.DirectionalLight(config.colors.rim, 5.8);
  key.position.set(sign, 1.8, 3);
  rim.position.set(-sign * 2, 1, -2);
  scene.background = new THREE.Color(config.colors.backdrop);
  scene.add(model, key, rim, new THREE.HemisphereLight(0xd8efff, 0xbd9482, 2));
  const radius = config.portraitSize / 2;
  const camera = new THREE.OrthographicCamera(-radius, radius, radius, -radius, .01, 3);
  // The two head joints sit at different points relative to the eyes.
  const offset = new THREE.Vector3(...config.portraitOffset, 1);
  return { scene, camera, head, mixer, frame, offset };
}

export class Portraits {
  constructor(fighters, renderer) {
    this.renderer = renderer;
    const frames = document.querySelectorAll('.portrait');
    this.views = fighters.map((fighter, i) => portrait(fighter, i, frames[i]));
    this.viewport = new THREE.Vector4();
    this.scissor = new THREE.Vector4();
  }

  draw(game) {
    if (game.dark > .15) return;
    const r = this.renderer;
    const canvas = r.domElement.getBoundingClientRect();
    const scissored = r.getScissorTest();
    r.getViewport(this.viewport);
    r.getScissor(this.scissor);
    r.setScissorTest(true);
    try {
      for (const { scene, camera, head, mixer, frame, offset } of this.views) {
        const box = frame.getBoundingClientRect();
        if (!box.width) continue;
        // Both the DOM bounds and renderer viewport use logical pixels. WebGL's
        // origin is the lower left, including when the stage is letterboxed.
        const inset = box.width * .12;
        const size = box.width - 2 * inset;
        const x = box.left - canvas.left + inset;
        const y = canvas.bottom - box.bottom + inset;
        r.setScissor(x, y, size, size);
        r.setViewport(x, y, size, size);
        mixer.setTime(game.elapsed * .72);
        head.getWorldPosition(camera.position).add(offset);
        r.render(scene, camera);
      }
    } finally {
      r.setViewport(this.viewport);
      r.setScissor(this.scissor);
      r.setScissorTest(scissored);
    }
  }
}
