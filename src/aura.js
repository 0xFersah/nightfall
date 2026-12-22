import * as THREE from 'three';

// Advect two scales of noise upward behind the attacker. This is drawn
// in camera space so that the smoke follows the orbit without a hard edge.
export function aura(scene) {
  const smoke = new THREE.Mesh(new THREE.PlaneGeometry(3.7,3.5), new THREE.ShaderMaterial({
    uniforms:{time:{value:0},opacity:{value:0}}, depthWrite:false, transparent:true,
    vertexShader:`
      varying vec2 v;
      void main(){
        v = uv*2.-1.;
        vec4 center = modelViewMatrix*vec4(0.,0.,0.,1.);
        center.z -= .46;
        center.xy += position.xy;
        gl_Position = projectionMatrix * center;
      }`,
    fragmentShader:`
      varying vec2 v;
      uniform float time, opacity;
      float seed(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.005837))));}
      float grain(vec2 p){
        vec2 i=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(seed(i),seed(i+vec2(1,0)),f.x),
          mix(seed(i+vec2(0,1)),seed(i+1.),f.x),f.y);
      }
      float field(vec2 p){
        return .5*grain(p)+.3*grain(p*2.2+3.)+.15*grain(p*5.3)+.05*grain(p*11.);
      }
      void main(){
        vec2 q = v*vec2(5.,2.5)-vec2(0,time*1.9);
        float n = field(q+field(q*1.7)*3.);
        float d = length(v*vec2(1.48,.94)) + .47*(n-.5);
        float heat = smoothstep(.2,.72,n);
        float alpha = (1.-smoothstep(.34,.89,d))*opacity;
        vec3 ember = mix(vec3(.008,.002,.01),vec3(.47,.009,.003),pow(heat,3.));
        gl_FragColor=vec4(ember,alpha);
      }`
  }));
  smoke.renderOrder = -2;
  scene.add(smoke);
  return (x,t,intensity)=>{
    smoke.visible = intensity>0;
    smoke.position.set(x,1.16,0);
    smoke.material.uniforms.time.value=t;
    smoke.material.uniforms.opacity.value=intensity;
  };
}
