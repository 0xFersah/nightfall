import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';

const lens = {
  uniforms: { tDiffuse: {value:null}, aberration: {value:0}, swordHit:{value:false},
    focus:{value:new THREE.Vector4()}, impact:{value:new THREE.Vector4(0,0,10,0)}, aspect:{value:1} },
  vertexShader: `
    varying vec2 vUv;
    void main(){
      vUv=uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
    }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float aberration;
    uniform bool swordHit;
    uniform vec4 impact, focus;
    uniform float aspect;
    varying vec2 vUv;
    void main(){
      vec2 d = vUv - .5;
      float r = dot(d,d);
      vec2 uv = vUv;
      vec2 delta = vUv - impact.xy;
      float dist = length(delta * vec2(aspect,1.));
      float age = impact.z;
      float power = impact.w;
      if (!swordHit && age < .23 && power >= 1.) {
        float phase = (dist - .055 - age*1.8)*36.;
        uv -= delta * power * .09 * phase * exp(-phase*phase) * (1.-age/.23);
      }
      vec3 col = texture2D(tDiffuse,uv).rgb;
      if(focus.z > 0.) {
        vec2 ray = (vUv-focus.xy)*vec2(aspect,1.);
        float a = atan(ray.y,ray.x);
        float id = floor(a*88.);
        float seed = fract(sin(id*33.17 + floor(focus.w*22.))*167.34);
        float len = length(ray);
        float line = smoothstep(.22,.95,seed)*(1.-smoothstep(.02,.4,abs(fract(a*88.)-.5)));
        float falloff = smoothstep(.22+.37*seed,.93,len);
        col *= 1.-min(1.,focus.z*(line*1.7+.32)*falloff);
        col += vec3(.61,.075,.024)*line*falloff*focus.z*step(.86,seed);
        if(min(vUv.y,1.-vUv.y) < .095*focus.z) col=vec3(0.);
      }
      if (swordHit && age < .09) {
        float radius = dist/.034;
        vec3 heat = mix(vec3(4.,2.2,.01),vec3(2.,.014,.001),smoothstep(.18,.62,radius));
        col += heat*(1.-smoothstep(.36,1.,radius))*(1.-smoothstep(.015,.09,age));
      } else if (age < .033) {
        float size = dist / (.04*power);
        col += vec3(14.,9.,5.) * exp(-size*size*1.7);
      }
      if (aberration > 0.) {
        vec2 s = d * aberration * .052 * r;
        col.r = texture2D(tDiffuse,vUv+s).r;
        col.b = texture2D(tDiffuse,vUv-s).b;
        float mask = smoothstep(.08,.7,dot(col,vec3(.2126,.7152,.0722)));
        col = mix(vec3(.24,.0001,.001),vec3(5.,1.55,1.15),mask)
            + vec3(2.,.12,.08)*exp(-dist*7.) + col*.23;
      }
      col *= 1.0 - .57 * smoothstep(.085,.5,r);
      gl_FragColor = vec4(col,1.);
    }`
};

export class Display {
  constructor(canvas, scene, camera) {
    const renderer = this.renderer = new THREE.WebGLRenderer({canvas,alpha:true,powerPreference:'high-performance'});
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const composer = this.composer = new EffectComposer(renderer);
    const bloom = this.bloom = new UnrealBloomPass(new THREE.Vector2(1,1), .38,.32,.86);
    const aa = new ShaderPass(FXAAShader);
    this.camera = camera;
    this.lens = new ShaderPass(lens);
    composer.addPass(new RenderPass(scene,camera));
    composer.addPass(bloom);
    composer.addPass(this.lens);
    composer.addPass(new OutputPass());
    composer.addPass(aa);
    this.resize = () => {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(2304000 / (w*h)));
      renderer.setPixelRatio(ratio);
      renderer.setSize(w,h,false);
      composer.setSize(canvas.width, canvas.height);
      bloom.setSize(canvas.width*.66, canvas.height*.66);
      aa.uniforms.resolution.value.set(1/canvas.width, 1/canvas.height);
      camera.aspect = w/h;
      camera.updateProjectionMatrix();
    };
    this.resize();
    window.addEventListener('resize', this.resize);
  }
  draw(game) {
    this.renderer.toneMappingExposure=THREE.MathUtils.lerp(game.arena.exposure,1,game.dark);
    this.bloom.strength=THREE.MathUtils.lerp(game.arena.bloom,.38,game.dark);
    const center = new THREE.Vector3(game.superFighter?.x ?? 0,1.22,0).project(this.camera);
    this.lens.uniforms.focus.value.set(.5+.5*center.x,.5+.5*center.y,game.dark,game.superAge);
    this.lens.uniforms.swordHit.value = game.fx.swordHit;
    this.lens.uniforms.aberration.value = !game.fx.swordHit && game.fx.power === 2 && game.fx.age < .05 ? .27 : 0;
    const {contact,age,power} = game.fx;
    const p = contact.clone().project(this.camera);
    this.lens.uniforms.impact.value.set(.5+.5*p.x,.5+.5*p.y,age,power);
    this.lens.uniforms.aspect.value = this.camera.aspect;
    this.composer.render();
  }
}
