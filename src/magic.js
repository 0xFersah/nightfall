import * as THREE from 'three';

// Local coordinates on a transparent quad, in the vertical plane of the fight.
// Premultiplied output permits both opaque smoke and HDR edge light.
const field = `
  varying vec2 p;
  uniform float t, face, clean;
  uniform int kind;
  float hash(vec2 q){return fract(sin(dot(q,vec2(31.311,17.7)))*4415.17);}
  float noise(vec2 q) {
    vec2 i=floor(q), f=fract(q);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
  float fog(vec2 q){
    return .53*noise(q)+.27*noise(q*2.1)+.14*noise(q*4.3)+.06*noise(q*9.1);
  }
  float fade(float a,float b,float v){return 1.-smoothstep(a,b,v);}
  void main(){
    vec2 q=p*vec2(face,1.);
    float r=length(q);
    float theta=atan(q.y,q.x);
    float y=(q.y+1.)*.5;
    vec3 blue=vec3(.035,.49,2.8), ice=vec3(.56,2.1,4.);
    vec3 red=mix(vec3(1.,.013,.031),vec3(.68,.034,1.08),clean);
    vec3 c=vec3(0.);
    float a=0.;
    if(kind==0){
      // An inward spiral with a dark centre and a churning plasma boundary.
      float n=fog(vec2(cos(theta+r*7.+t*8.),sin(theta+r*7.+t*8.))*r*6.-t*1.5);
      float edge=.46+(n-.5)*.15;
      float filament=pow(.5+.5*sin(theta*4.+r*31.+t*24.+n*5.),5.);
      float corona=exp(-abs(r-edge)*30.);
      c=blue*(.24*exp(-r*2.)+filament*n*1.7+corona)+ice*(corona*.82+.23*filament);
      c*=fade(.5,.96,r)*smoothstep(.03,.32,r);
      a=fade(edge,edge+.055,r);
    } else if(kind==1 || kind==2 || kind==3){
      float u=clamp(t/.55,0.,1.);
      float radius=.085+.72*(1.-pow(1.-u,3.));
      float d=abs(r-radius+.035*noise(q*18.+t*4.));
      float shock=exp(-d*38.)+.32*exp(-d*11.);
      float rays=pow(abs(sin(theta*19.+noise(q*6.)*9.)),13.);
      vec3 tint=kind==2 ? mix(blue,red*2.,smoothstep(-.2,.2,q.x)):blue;
      c=(tint*(shock+rays*.59*fade(.16,.88,r))+ice*exp(-d*130.)+
        vec3(6.)*exp(-r*6.-t*12.))*(1.-u)*fade(.81,1.,r);
    } else if(kind==4){
      vec2 flow=q*vec2(3.5,5.)-vec2(0,t*4.);
      float n=fog(flow);
      float curls=fog(flow*1.7+vec2(n*4.,n*2.));
      float shape=length(q*vec2(1.24,.96))+.48*(n-.5)+.31*(curls-.5);
      float life=smoothstep(0.,.14,t)*fade(.25,.76,t);
      a=fade(.22,.97,shape)*life*fade(.81,1.,r);
      c=(vec3(.005,.008,.021)+blue*1.2*pow(curls,5.)+blue*.14*exp(-abs(shape-.49)*23.))*a;
    } else if(kind==5) {
      float pulse=.48+.5*sin(t*25.);
      c=red*(.35*exp(-4.*r)+2.*exp(-abs(r-.68)*30.)+exp(-abs(r-.55)*40.))*(1.+pulse);
      c+=red*1.7*exp(-abs(r-.68*t/.4)*60.);
      c*=fade(.8,1.,r);
    } else if(kind==6) {
      // Turbulent, branching jets with a rising front and a collapsing base.
      float life=fade(.23,.65,t);
      float n=fog(q*vec2(6.,3.)-vec2(0,t*13.));
      float x=abs(q.x+.24*(n-.5)+.09*sin(y*11.+t*26.));
      float size=(.43-.27*y+.36*(n-.52))*life;
      float jet=fade(size-.08,size+.03,x);
      float front=fade(t*6.1-.18,t*6.1,y+n*.25);
      float ends=front*fade(.67,1.,y+n*.14)*life;
      a=jet*ends;
      c=red*(.17+3.1*pow(n,4.))*a + red*ends*(.22*exp(-4.*x)+
         1.44*exp(-abs(x-size)*57.));
      c+=red*ends*pow(noise(vec2(q.x*27.,y*2.-t*11.)),9.)*fade(.42,.98,abs(q.x));
      c+=red*3.*exp(-9.*y-3.*x)*life;
      float falloff=smoothstep(0.,.09,y)*fade(.72,1.,abs(q.x))*fade(.82,1.,y);
      a*=falloff*(1.-clean);
      c*=falloff;
      c+=red*life*exp(-5.*length(vec2(q.x,(y-.07)*6.)))*smoothstep(0.,.04,y);
    } else {
      float n=fog(q*vec2(4.,6.)-t*9.);
      float k=abs(q.x+y*.68-.23+(n-.5)*.4);
      c=(ice*exp(-k*24.)+blue*(.55*exp(-k*4.)+exp(-8.*y)))*fade(.24,1.,y+n*.28)*fade(.74,1.,abs(q.x))*smoothstep(0.,.08,y);
    }
    gl_FragColor=vec4(c,a);
  }`;

function panel(clean) {
  const material = new THREE.ShaderMaterial({
    uniforms:{kind:{value:0},t:{value:0},face:{value:1},clean:{value:+clean}},
    transparent:true,depthWrite:false,premultipliedAlpha:true,
    vertexShader:`varying vec2 p;
      void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:field
  });
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(),material);
  mesh.renderOrder=4;
  return mesh;
}

function swarm() {
  const verts=[], glow=[];
  function tri(a,b,c,eye=0) {
    for (const pt of [a,b,c]) {verts.push(...pt);glow.push(eye);}
  }
  // Scalloped wings, pointed ears, body and a pair of luminous eyes.
  for(const side of [-1,1]) {
    const pt=(x,y,z=0)=>[side*x,y,z];
    const wing=[pt(.07,.11),pt(.52,.35),pt(1,.39),pt(.85,.14),pt(.78,-.11),
      pt(.61,-.015),pt(.46,-.21),pt(.32,-.1),pt(.08,-.29)];
    for(let j=0;j<wing.length-1;j++) tri(pt(.38,.08),wing[j],wing[j+1]);
    tri(pt(0,-.45),pt(.19,.01),pt(.16,.41));
    tri(pt(0,-.45),pt(.16,.21),pt(0,.21));
    tri(pt(.025,.06,.03),pt(.14,.13,.03),pt(.09,.006,.03),1);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
  geo.setAttribute('eye',new THREE.Float32BufferAttribute(glow,1));
  const mesh=new THREE.InstancedMesh(geo,new THREE.ShaderMaterial({
    side:THREE.DoubleSide, uniforms:{time:{value:0}},
    vertexShader:`
      attribute float eye;
      varying float vEye,vWing;
      uniform float time;
      void main(){
        vec3 p=position;
        vEye=eye;
        vWing=abs(p.x);
        float beat=time*34.+float(gl_InstanceID)*2.41;
        p.y+=sin(beat)*.71*smoothstep(.17,1.,vWing);
        p.z+=cos(beat)*.24*smoothstep(.2,1.,vWing);
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying float vEye,vWing;
      void main(){gl_FragColor=vec4(mix(vec3(.011,.003,.018)+vec3(.28,.003,.023)*pow(vWing,3.),
        vec3(11.,.036,.003),vEye),1.);}`
  }),128);
  mesh.frustumCulled=false;
  return mesh;
}

export class Magic {
  constructor(scene,clean) {
    this.panels=Array.from({length:14},()=>panel(clean));
    this.bats=swarm();
    this.sparks=new THREE.InstancedMesh(new THREE.OctahedronGeometry(),
      new THREE.MeshBasicMaterial({color:new THREE.Color(.15,1.48,4)}),180);
    this.sparks.frustumCulled=false;
    this.light=new THREE.PointLight(0x3684ff,0,3);
    this.tmp=new THREE.Object3D();
    scene.add(...this.panels,this.bats,this.sparks,this.light);
  }
  show(kind,x,y,w,h,t,dir=1,z=.3) {
    const mesh=this.panels[this.count++];
    if(!mesh) return;
    mesh.visible=true;
    mesh.position.set(x,y,z);
    mesh.scale.set(w,h,1);
    const u=mesh.material.uniforms;
    u.kind.value=kind;u.t.value=t;u.face.value=dir;
  }
  flock(x,dir,t,cloak=false) {
    const obj=this.tmp;
    for(let i=0;i<(cloak?39:20);i++) {
      const u=(i*.7321)%1, angle=i*2.382+t*7.;
      const radius=cloak ? Math.min(1.13,t*2.7)*Math.sqrt(u) : .37*Math.sqrt(u);
      const size=(.095+.082*u)*(cloak ? Math.min(1,t*14,Math.max(0,(.74-t)*2.6)) : 1);
      obj.position.set(x+Math.cos(angle)*radius-(cloak?0:dir*.68*u),
        (cloak?1.03:1.22)+Math.sin(angle)*radius*(cloak?1.7:1.08),
        .23+.19*Math.sin(t*4.+i*6.));
      obj.rotation.set(0,Math.sin(angle)*.46,Math.cos(angle)*.44);
      obj.scale.setScalar(size);
      obj.updateMatrix();
      this.bats.setMatrixAt(this.bats.count++,obj.matrix);
    }
  }
  trail(x,y,dir,t,burst) {
    const obj=this.tmp;
    for(let i=0;i<48 && this.sparks.count<180;i++) {
      const a=i*2.4+t*6, u=burst ? t*(.33+(i*.543%1)) : (i*.372+t*2.1)%1;
      const r=burst?u*3.1:.22*(1-u*.55);
      obj.position.set(x+(burst?Math.cos(a)*r:-dir*u*1.44),y+Math.sin(a)*r,.24+.18*Math.cos(a));
      obj.rotation.set(0,0,burst?a:Math.sin(a)*.23);
      const size=.013*Math.max(0,1-u);
      obj.scale.set(size*3.8,size,size);
      obj.updateMatrix();
      this.sparks.setMatrixAt(this.sparks.count++,obj.matrix);
    }
  }
  draw(game) {
    this.count=this.bats.count=this.sparks.count=0;
    this.bats.material.uniforms.time.value=game.elapsed;
    this.light.intensity=0;
    for(const f of game.fighters) {
      if (f.move==='orb' && f.t<.86) {
        const size=.81*Math.min(1,f.t*1.55);
        this.show(0,f.x+f.face*(f.t-.4),1.17,size,size,f.t,f.face);
      }
    }
    for(const s of game.shots) {
      if(s.kind==='orb') {
        this.show(0,s.x,1.23,1.05,1.05,s.age,s.dir);
        this.trail(s.x,1.23,s.dir,s.age,false);
        this.light.position.set(s.x,1.23,.38);
        this.light.intensity=2.44;
      } else if (s.kind==='swarm') this.flock(s.x,s.dir,s.age);
      else if (s.kind==='geyser' && s.age<.4) this.show(5,s.x,.06,1.65,.28,s.age);
      else if (s.kind==='wave') this.show(7,s.x,.39,1.6,.79,s.age,s.dir);
    }
    for(const {kind,x,age,dir} of game.effects) {
      if (kind==='cloak') this.flock(x,dir,age,true);
      else if (kind==='shadow') this.show(4,x,1,2,2.82,age,dir,.58);
      else if (kind==='eruption') this.show(6,x,1.49,1.94,3.22,age,dir,.41);
      else if (kind==='crater') this.show(3,x,.054,3,.61,age);
      else if (age<.55) {
        this.show(kind==='clash'?2:1,x,1.23,2.5,2.5,age,dir);
        this.trail(x,1.23,dir,age,true);
        this.light.position.set(x,1.23,.23);
        this.light.intensity=5*(.55-age);
      }
    }
    for (let i=this.count;i<this.panels.length;i++) this.panels[i].visible=false;
    for(const batch of [this.bats,this.sparks]) {
      batch.visible=batch.count>0;
      if(batch.visible) batch.instanceMatrix.needsUpdate=true;
    }
  }
}
