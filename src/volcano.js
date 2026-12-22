import * as THREE from 'three';

// Irregular cooled plates. Distance to the second-nearest cell gives the
// seam, broken up by noise at two scales. No mirror camera on this floor.
export function basalt(maps, power) {
  const stone = new THREE.MeshStandardMaterial({
    color:0x494147, roughness:.98, bumpMap:maps, bumpScale:.048, transparent:true
  });
  stone.onBeforeCompile = shader=>{
    shader.uniforms.uPower=power;
    shader.vertexShader='varying vec3 ground;\n'+shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      ground=(modelMatrix*vec4(position,1.)).xyz;`);
    shader.fragmentShader=`
      varying vec3 ground;
      uniform float uPower;
      vec2 cell(vec2 p) {
        vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
        a+=dot(a,a.yzx+33.33);
        return fract((a.xx+a.yz)*a.zy);
      }
    `+shader.fragmentShader.replace('#include <map_fragment>', `
      vec2 p=ground.xz*1.4;
      float grain=texture2D(bumpMap,p*.43).a;
      p+=.22*texture2D(bumpMap,p*.09).aa+.064*grain;
      float d=9., second=9., shade=0.;
      for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
        vec2 offset=vec2(float(i),float(j));
        vec2 seed=cell(floor(p)+offset);
        float r=length(offset+.09+.82*seed-fract(p));
        if(r<d){ second=d; d=r; shade=seed.x; }
        else second=min(second,r);
      }
      float seam=second-d;
      float width=max(.015,fwidth(seam)*.68);
      float hot=smoothstep(.54,.73,texture2D(bumpMap,p*.044+.32).a+.12*grain);
      diffuseColor.rgb*=(.38+.45*shade+.6*grain)*(.24+.76*smoothstep(.0,.055,seam));
      diffuseColor.a*=smoothstep(-3.4,-1.2,ground.z);
    `).replace('#include <opaque_fragment>',`
      outgoingLight+=uPower*vec3(1.65,.235,.025)*hot*
        (1.-smoothstep(0.,width,seam)+.18*exp(-seam*14.));
      #include <opaque_fragment>`);
  };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(24,24),stone);
  floor.rotation.x=-Math.PI/2;
  floor.receiveShadow=true;
  floor.renderOrder=-10;
  return floor;
}

export function ruins(random,maps) {
  const group=new THREE.Group();
  const rock=new THREE.MeshStandardMaterial({color:0x403a40,flatShading:true,roughness:1});
  const sand=new THREE.MeshStandardMaterial({color:0xb97645,bumpMap:maps,bumpScale:.035,roughness:1});
  function add(geometry,mat,x,y,z) {
    const mesh=new THREE.Mesh(geometry,mat);
    mesh.position.set(x,y,z);
    mesh.castShadow=mesh.receiveShadow=true;
    group.add(mesh);
    return mesh;
  }
  for (const sign of [-1,1]) {
    for (const at of [3.34,5.65]) {
      const x=sign*at, z=-1.83-random()*.3;
      const h=.38+random()*.54;
      add(new THREE.BoxGeometry(.96,.21,.96),sand,x,.08,z).rotation.y=.17*sign;
      for(const [r,y] of [[.48,.22],[.405,.305]])
        add(new THREE.CylinderGeometry(r-.03,r,.09,12),sand,x,y,z);
      const drum=new THREE.CylinderGeometry(.325,.36,h,12);
      const p=drum.attributes.position;
      for(let i=0;i<p.count;i++) if(p.getY(i)>0)
        p.setY(i,h/2+sign*p.getX(i)*.48+Math.sin(25*p.getZ(i))*.054);
      drum.computeVertexNormals();
      add(drum,sand,x,.35+h/2,z);
      for(let i=0;i<19;i++){
        const r=.055+.25*random()**2;
        const piece=add(new THREE.DodecahedronGeometry(r),i%6 ? rock:sand,
          x+random()*1.84-.92,.015,z+.32+random()*.76);
        piece.scale.set(1.3,.48+random()*.54,.72);
        piece.rotation.set(random(),random()*5,.3*random());
      }
    }
  }
  return group;
}
