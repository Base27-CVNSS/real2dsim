// SPDX-License-Identifier: Apache-2.0
import * as T from '../vendor/three/three.module.min.js';
import {OrbitControls} from '../vendor/three/OrbitControls.js';
import {rad} from './terrain.js';
const common=`
uniform sampler2D tex;
uniform float snow,rain,clock,ocean;
varying vec3 pos,norm;
float noise(vec2 uv){return texture2D(tex,uv/256.).r;}
float fb(vec2 p){return noise(p)*.47+noise(p*2.14)*.24+noise(p*4.34)*.15+noise(p*8.77)*.09+noise(p*17.4)*.05;}
vec3 lightDir=normalize(vec3(-.63,.44,.52));
vec3 mist(vec3 col,vec3 p){
 float f=1.-exp(-pow(distance(p,cameraPosition)*(.00077+.00067*rain+.00063*snow),1.4));
 vec3 haze=mix(vec3(.75,.859,.905),vec3(.68,.745,.766),rain);
 return mix(mix(col,vec3(.24,.35,.42),rain*.27),haze,f);
}`;
const vertex=`
varying vec3 pos,norm;
void main(){pos=(modelMatrix*vec4(position,1.)).xyz;norm=normal;gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);}`;
const sky=common+`
void main(){
 vec3 d=normalize(pos-cameraPosition);
 float l=max(0.,dot(d,lightDir)),h=max(.0,d.z);
 vec3 c=mix(vec3(.75,.859,.905),vec3(.13,.46,.75),smoothstep(-.038,.53,h));
 vec2 uv=d.xy/(h+.037);
 float clouds=smoothstep(.48,.72,fb(uv*1.28+12.))*smoothstep(.01,.17,h);
 c=mix(c,vec3(1.,.982,.94),clouds*.95)+vec3(.95,.77,.55)*pow(l,24.)*.57;
 gl_FragColor=vec4(mix(c,vec3(.68,.745,.766),rain+snow*.65),1.);
}`;
const surface=common+`
void main(){
 if(ocean>.5&&pos.z<0.) discard;
 vec3 n=normalize(norm);
 vec2 p=pos.xy;
 float cliff=1.-n.z,tree=fb(p*.28+pos.z*.13),field=fb(p*.043),grass=noise(p*1.6);
 float g=tree*.52+field*.31+grass*.17;
 float light=dot(n,lightDir)+.7*(tree-.52),shade=.64+max(-.42,light)*.65;
 float plots=noise(floor(p*mat2(.85,.53,-.53,.85)*vec2(.04,.011)));
 vec3 crop=mix(vec3(.18,.39,.19),vec3(.85,.81,.38),plots*.8+.18*field);
 vec3 canopy=mix(vec3(.012,.094,.087),vec3(.43,.61,.22),smoothstep(.26,.8,g))*(.78+.33*grass);
 vec2 strata=vec2(p.x-.25*p.y+pos.z*.09,p.y+pos.z*.16);
 float rock=fb(strata*vec2(.25,.22)+noise(p*.06)*1.4);
 vec3 karst=mix(vec3(.12,.16,.165),vec3(.76,.72,.65),smoothstep(.26,.74,rock));
 vec3 land=mix(canopy,karst,smoothstep(.2,.42,cliff+(.5-g)*.84+.08*ocean));
 land=mix(land,crop,(1.-ocean)*smoothstep(.96,.998,n.z)*.9);
 land=mix(land,vec3(.96,.98,1.)*(.85+tree*.35),snow*smoothstep(.25,.92,n.z))*shade;
 if(ocean>.5){
  land=mix(land,vec3(.34,.33,.26)*shade,1.-smoothstep(1.,9.,pos.z+g*4.));
  land=mix(vec3(.37,.58,.45),land,smoothstep(.1,1.6,pos.z));
 }
 gl_FragColor=vec4(mist(land,pos),1.);
}`;
const water=common+`
uniform sampler2D reflection;
uniform vec2 screen;
void main(){
 vec3 d=normalize(cameraPosition-pos);
 vec2 q=pos.xy;
 float w=clock*.58,a=fb(q*vec2(.15,.49)+vec2(w,-w)),b=fb(q*vec2(.47,1.38)+vec2(-w,w));
 float h=(a-.5)*.6+(b-.5)*.4;
 float spec=pow(max(0.,dot(reflect(-lightDir,normalize(vec3(.12*h,.24*(a-b),1.))),d)),95.);
 vec2 uv=gl_FragCoord.xy/screen;
 vec3 mirror=texture2D(reflection,vec2(uv.x,1.-uv.y)+vec2(h*.022,(b-.5)*.06)).rgb;
 vec3 deep=mix(vec3(.028,.273,.314),vec3(.093,.648,.556),fb(q*.012)*.85+.12+h*.24);
 vec3 col=mix(deep,mirror,.21+.66*pow(1.-abs(d.z),3.))+spec*.78+h*.13;
 gl_FragColor=vec4(mist(col,pos),1.);
}`;
export class Scene{
 constructor(canvas){
  this.canvas=canvas;
  const r=this.r=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  r.setPixelRatio(Math.min(devicePixelRatio,1.5));
  const scene=this.scene=new T.Scene();scene.background=new T.Color(0xc3dae4);
  const cam=this.cam=new T.PerspectiveCamera(48,1,.016,16000);cam.up.set(0,0,1);cam.position.set(-1,1,.4);
  const ctl=this.ctl=new OrbitControls(cam,canvas);
  Object.assign(ctl,{enablePan:false,minPolarAngle:.07,maxPolarAngle:1.62,zoomSpeed:.74});
  ctl.addEventListener('change',()=>this.dirty=true);
  scene.add(new T.HemisphereLight(0xf8fbff,0x9caebe,1.95));
  this.sun=new T.DirectionalLight(0xfff3da,2.32);this.sun.position.set(-.63,.44,.72);scene.add(this.sun);
  const rim=new T.DirectionalLight(0xc3e9ff,1.13);rim.position.set(1,-1,.2);scene.add(rim);
  const noise=new Uint8Array(256*256);let seed=129;
  for(let i=0;i<noise.length;i++){seed=(Math.imul(1664525,seed)+1013904223)>>>0;noise[i]=seed>>>24}
  const tex=new T.DataTexture(noise,256,256,T.RedFormat);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
  this.buffer=new T.WebGLRenderTarget(512,256);this.mirror=new T.PerspectiveCamera();
  this.u={tex:{value:tex},reflection:{value:this.buffer.texture},clock:{value:0},rain:{value:0},snow:{value:0},ocean:{value:0},screen:{value:new T.Vector2()}};
  const mat=frag=>new T.ShaderMaterial({uniforms:this.u,vertexShader:vertex,fragmentShader:frag,side:T.DoubleSide});
  this.sky=new T.Mesh(new T.SphereGeometry(10000,32,18),mat(sky));this.sky.material.depthWrite=false;this.sky.renderOrder=-5;
  this.land=new T.Mesh(new T.BufferGeometry(),mat(surface));
  this.sea=new T.Mesh(new T.PlaneGeometry(13400,13400),mat(water));
  this.props=new T.Group();
  this.shadow=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({transparent:true,depthWrite:false,
   vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'varying vec2 v;void main(){gl_FragColor=vec4(.01,.03,.05,.54*(1.-smoothstep(.05,.5,length(v-.5))));}'}));
  this.props.add(this.shadow);
  this.laser=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.84}));
  this.laser.frustumCulled=false;
  this.cloud=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(Array.from({length:10500},()=>Math.random()*12-6),3)),new T.PointsMaterial({size:.022,transparent:true,opacity:.78}));
  scene.add(this.sky,this.land,this.sea,this.laser,this.props,this.cloud);
  new ResizeObserver(()=>this.resize()).observe(canvas);this.resize();
 }
 resize(){
  const w=this.canvas.clientWidth,h=this.canvas.clientHeight;if(!w||!h)return;
  this.cam.aspect=w/h;this.cam.updateProjectionMatrix();this.r.setSize(w,h,false);this.r.getDrawingBufferSize(this.u.screen.value);
  this.buffer.setSize(Math.round(w*.48),Math.round(h*.48));this.dirty=true;
 }
 area(t){
  this.t=t;const [p,i]=t.grid(),g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(p,3));g.setIndex(new T.BufferAttribute(i,1));g.computeVertexNormals();
  this.land.geometry.dispose();this.land.geometry=g;this.sea.visible=t.sea;this.u.ocean.value=Number(t.sea);this.dirty=true;
 }
 clear(root){root.traverse(m=>{m.geometry?.dispose();m.material?.dispose()});root.removeFromParent()}
 obstacles(){
  while(this.props.children.length>1)this.clear(this.props.children[1]);
  this.shadow.visible=this.t.walk;
  this.t.boxes.forEach(([x,y,z,w,d,h],i)=>{
   const deck=this.t.walk&&!i;
   const obj=new T.Mesh(new T.BoxGeometry(w,d,h),new T.MeshStandardMaterial({color:deck?0x71818b:0xff8136}));
   obj.position.set(x,y,z+h/2);this.props.add(obj);
   obj.add(new T.LineSegments(new T.EdgesGeometry(obj.geometry),new T.LineBasicMaterial({color:0xfbe0ac})));
   if(deck){const grid=new T.GridHelper(30,120,0xff8136,0x9eb3bd);grid.rotation.x=Math.PI/2;grid.position.z=h/2+.001;obj.add(grid)}
  });this.dirty=true;
 }
 robot(m){if(this.model)this.clear(this.model.root);this.model=m;this.scene.add(m.root);this.ctl.minDistance=m.span*.78;this.ctl.maxDistance=140}
 reset(s,top=false){
  const len=this.model.span*(top?14:Math.max(1.55,2.41/this.cam.aspect)),a=this.t.heading*rad,phi=top?1.56:(this.t.walk?.34:.246);
  this.ctl.target.set(s.x,s.y,s.z);
  this.cam.position.set(-Math.sin(a)*Math.cos(phi),-Math.cos(a)*Math.cos(phi),Math.sin(phi)).multiplyScalar(len).add(this.ctl.target);
  this.ctl.update();this.dirty=true;
 }
 zoom(d){const a=this.ctl.target;this.cam.position.sub(a).multiplyScalar(d).add(a);this.ctl.update()}
 draw(s,o,beams,paused){
  const {scene,cam,model,ctl,u,r}=this,target=new T.Vector3(s.x,s.y,s.z);
  if(this.t.walk){this.shadow.position.set(s.x,s.y,this.t.slab+.002);this.shadow.rotation.z=Math.PI/2-s.yaw;this.shadow.scale.set(model.span*1.35,model.span*.85,1)}
  cam.position.add(target).sub(ctl.target);ctl.target.copy(target);ctl.update();
  model.root.position.copy(target);model.root.rotation.set(s.roll,s.pitch,Math.PI/2-s.yaw,'ZYX');
  model.update(s.parked?0:s.time,s.distance,Math.hypot(s.vx,s.vy),paused);
  u.rain.value=+(o.weather==='wet');u.snow.value=+(o.weather==='snow');u.clock.value=s.time;
  this.sun.intensity=o.weather==='dry'?2.3:1;
  if(o.weather!=='dry'){
   this.cloud.position.copy(target);const p=this.cloud.geometry.attributes.position;
   for(let i=0;i<p.count;i++)p.setZ(i,((i*13.731-s.time*(o.weather==='wet'?8:1.4))%12+12)%12-6);
   p.needsUpdate=true;this.cloud.material.size=o.weather==='wet'?.009:.025;
  }
  if(beams.length){
   const points=[],colors=[];
   for(const [dx,dy,dz,length,hit] of beams){
    points.push(s.x,s.y,s.z,s.x+dx*length,s.y+dy*length,s.z+dz*length);
    const c=hit?[1,.19,.008]:[0,.95,.82];colors.push(...c,...c);
   }
   const g=this.laser.geometry;
   for(const [name,values] of [['position',points],['color',colors]]){
    const a=g.getAttribute(name);
    if(!a||a.array.length!==values.length)g.setAttribute(name,new T.Float32BufferAttribute(values,3));
    else{a.array.set(values);a.needsUpdate=true}
   }
  }
  this.sky.position.copy(cam.position);cam.updateMatrixWorld();
  cam.near=this.t.walk?.015:Math.min(.65,Math.max(.025,(s.z-this.t.at(s.x,s.y))*.25));cam.updateProjectionMatrix();
  this.laser.visible=model.root.visible=this.cloud.visible=false;
  if(this.sea.visible){
   const m=this.mirror;m.copy(cam);m.position.z=-cam.position.z;
   const dir=cam.getWorldDirection(new T.Vector3());dir.z*=-1;m.up.set(0,0,-1);m.lookAt(m.position.clone().add(dir));
   this.sea.visible=false;r.setRenderTarget(this.buffer);r.render(scene,m);this.sea.visible=true;r.setRenderTarget(null);
  }
  r.render(scene,cam);
  const previous=scene.background;
  this.land.visible=this.sky.visible=this.sea.visible=this.props.visible=false;
  scene.background=null;r.autoClear=false;
  this.laser.visible=!!beams.length;this.cloud.visible=o.weather!=='dry';r.render(scene,cam);r.clearDepth();
  cam.near=.012;cam.updateProjectionMatrix();
  this.laser.visible=this.cloud.visible=false;model.root.visible=true;r.render(scene,cam);r.autoClear=true;scene.background=previous;
  this.land.visible=this.sky.visible=this.props.visible=true;this.sea.visible=this.t.sea;this.dirty=false;
 }
}
