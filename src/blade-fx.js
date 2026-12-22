import * as THREE from 'three';

// Follow the blade in its current pose without retaining a history of the swing.
function edgeLight(scene) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1,1,1,12),new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, side:THREE.DoubleSide,
    vertexShader:`
      varying vec2 v;
      attribute vec3 tangentDir;
      void main(){
        v=uv;
        vec4 p=modelViewMatrix*vec4(position,1.);
        vec2 d=(modelViewMatrix*vec4(tangentDir,0.)).xy;
        p.xy+=normalize(vec2(-d.y,d.x)+vec2(.000001))*(uv.x-.5)*.026;
        p.z+=.009;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 v;
      void main(){
        float r=abs(v.x*2.-1.);
        vec3 color=mix(vec3(3.,1.6,.012),vec3(1.55,.012,.001),smoothstep(.18,.64,r));
        gl_FragColor=vec4(color,(1.-smoothstep(.72,1.,r))*smoothstep(0.,.12,v.y));
      }`
  }));
  mesh.frustumCulled=mesh.visible=false;
  mesh.matrixAutoUpdate=false;
  mesh.renderOrder=4;
  scene.add(mesh);
  return mesh;
}

export class BladeFX {
  constructor(scene) {
    this.edges=[edgeLight(scene),edgeLight(scene)];
  }

  clear() {
    for (const mesh of this.edges) mesh.visible=false;
  }

  step(f) {
    const active = f.armed && f.attack?.sword && f.attack.hits.some(
      ([start,end])=>f.t>=start && f.t<=end);
    this.edges.forEach((mesh,i)=>{
      mesh.visible=!!active;
      if (!active) return;
      const blade=f.swords.blades[i];
      const g=mesh.geometry;
      if (!g.hasAttribute('tangentDir')) {
        const path=new THREE.CatmullRomCurve3(blade.outline);
        const dirs=[];
        for (let j=0;j<=12;j++) {
          const p=path.getPoint(j/12), d=path.getTangent(j/12);
          for (let k=0;k<2;k++) {
            g.attributes.position.setXYZ(2*j+k,p.x,p.y,p.z);
            dirs.push(d.x,d.y,d.z);
          }
        }
        g.setAttribute('tangentDir',new THREE.Float32BufferAttribute(dirs,3));
      }
      mesh.matrix.copy(blade.bone.matrixWorld);
      mesh.matrixWorldNeedsUpdate=true;
    });
  }
}
