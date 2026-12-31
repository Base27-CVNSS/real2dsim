// SPDX-License-Identifier: Apache-2.0
import * as T from '../vendor/three/three.module.min.js';
import {parseURDF,readMesh,analyse,setup,lowest,fk,fkLeg,ikLeg} from '../lib/robot.js';
export async function resource(url){
 const r=await fetch(url);if(!r.ok)throw Error('Thiếu tệp '+url);return r;
}
export async function sample(id){
 const spot=id==='spot',dir='../robots/spotmicro/';
 const xml=await (await resource(spot?dir+'spotmicro.urdf':'./x450.urdf')).text(),meshes={};
 if(spot)await Promise.all([...new Set([...xml.matchAll(/filename="meshes\/([^"]+)"/g)].map(m=>m[1]))].map(async file=>{
  meshes[file]=readMesh(file,await (await resource(dir+'meshes/'+file)).arrayBuffer());
 }));
 return prepare(xml,meshes,spot,id);
}
export async function upload(files,walk){
 const entries=Array.from(files),desc=entries.filter(f=>/\.urdf$/i.test(f.name)),meshes={};
 if(desc.length!==1||entries.reduce((a,b)=>a+b.size,0)>48*1024**2||desc[0].size>2*1024**2)
  throw Error('Chọn một URDF (≤ 2 MB) và các lưới tương ứng, tổng ≤ 48 MB.');
 for(const f of entries.filter(f=>/\.(stl|obj|dae)$/i.test(f.name))){
  const key=f.name.toLowerCase();
  if(meshes[key])throw Error('Trùng tên lưới '+key);
  const data=readMesh(key,await f.arrayBuffer());
  if(!data?.length||data.length%9||!data.every(Number.isFinite))throw Error('Lưới lỗi '+key);
  meshes[key]=data;
 }
 return prepare(await desc[0].text(),meshes,walk,'user');
}
function prepare(xml,meshes,walk,id){
 const doc=new DOMParser().parseFromString(xml,'application/xml');
 if(doc.doctype||doc.querySelector('parsererror')||doc.documentElement.nodeName!=='robot')throw Error('Cần XML hợp lệ có thẻ gốc robot.');
 const names=Array.from(doc.querySelectorAll('robot > link'),l=>l.getAttribute('name'));
 if(names.length>256||names.some(n=>!n)||new Set(names).size!==names.length)throw Error('Tên link phải duy nhất, tối đa 256 link.');
 const rob=parseURDF(xml,meshes),surfaces=rob.links.flatMap(l=>l.vis.length?l.vis:l.col);
 if(rob.links.length!==names.length||!surfaces.length)throw Error('Thiếu hình học hoặc liên kết. '+rob.warn.join(' '));
 if(surfaces.length>1024||surfaces.reduce((sum,x)=>sum+(x.tri?.length||0),0)>6e6)throw Error('Quá nhiều tam giác.');
 if(surfaces.some(sh=>[...sh.size||[],sh.r??1,sh.l??1].some(n=>!Number.isFinite(n)||n<=0)))throw Error('Kích thước hình học phải dương.');
 if(!rob.mass)rob.warn.push('Thiếu khối lượng. Đang dùng 1,30 kg.');
 if(!Number.isFinite(rob.mass)||rob.mass>1000)throw Error('Khối lượng không hợp lệ.');
 let q=rob.joints.map(j=>Math.max(j.lo,Math.min(j.hi,0))),legs=[];
 if(walk){
  const a=analyse(rob);
  if(a.legs?.length===4){
   q=setup(rob,a).joints.map(j=>j.stand);
   legs=a.legs.map(g=>{const home=g.js.map(j=>q[j.i]);return {g,home,p:fkLeg(g,home)}});
  }else rob.warn.push('Chỉ mô hình tứ túc mới dùng dáng bước.');
 }
 return {id,walk,rob,legs,q,stand:q.slice(),ground:Math.max(.01,-(lowest(rob,q)??-.1)),mass:rob.mass||1.3};
}
function pose(obj,{R,p}){
 obj.matrixAutoUpdate=false;obj.matrix.set(...R.slice(0,3),p[0],...R.slice(3,6),p[1],...R.slice(6),p[2],0,0,0,1);obj.matrixWorldNeedsUpdate=true;
}
export function makeModel(model){
 const {rob,q,legs}=model,root=new T.Group();
 if(model.id==='x450')return quad(root,model);
 const links=rob.links.map(l=>{
  const group=new T.Group();root.add(group);
  for(const s of l.vis.length?l.vis:l.col){
   let g;
   if(s.type==='mesh'){
    g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(s.tri.slice(),3));g.scale(...s.scale);g.computeVertexNormals();
   }else if(s.type==='box')g=new T.BoxGeometry(...s.size);
   else if(s.type==='sphere')g=new T.SphereGeometry(s.r,24,16);
   else g=(s.type==='capsule'?new T.CapsuleGeometry(s.r,s.l,6,16):new T.CylinderGeometry(s.r,s.r,s.l,24)).rotateX(Math.PI/2);
   const c=s.rgba||[.87,.89,.95],mesh=new T.Mesh(g,new T.MeshStandardMaterial({color:new T.Color().setRGB(...c.slice(0,3),T.SRGBColorSpace),side:T.DoubleSide}));
   group.add(mesh);pose(mesh,s);
  }
  return group;
 });
 function update(time,distance,speed,paused){
  if(speed>.002&&legs.length&&!paused)legs.forEach(({g,p,home},i)=>{
   const a=distance*36+((i===0||i===3)?Math.PI:0);
   const v=ikLeg(g,[p[0]+.04*Math.cos(a),p[1],p[2]+.04*Math.max(0,Math.sin(a))],home.slice(),5);
   g.js.forEach((j,k)=>q[j.i]=v[k]);
  });
  else if(!paused&&!model.walk&&time>0)rob.joints.forEach(j=>{if(j.type==='continuous')q[j.i]=model.stand[j.i]+time*42});
  const f=fk(rob,q);rob.links.forEach((l,i)=>pose(links[i],f.get(l)));
 }
 update(0,0,0);const size=new T.Box3().setFromObject(root).getSize(new T.Vector3()),span=Math.max(size.x,size.y,size.z);
 if(!(span>.005&&span<40))throw Error('Kích thước bất thường. Hãy kiểm tra đơn vị mét và tỉ lệ lưới.');
 return {root,span,update};
}
function quad(root,model){
 const pi=Math.PI,white=0xe4e9ef,mid=0x7a8594,dark=0x252b35,rubber=0x11141b,orange=0xff630f,materials=new Map();
 function add(parent,geo,c,x,y,z){
  if(!materials.has(c))materials.set(c,typeof c==='object'?c:new T.MeshStandardMaterial({color:c,roughness:c===white?.32:.5,metalness:c===mid?.55:.1}));
  const item=new T.Mesh(geo,materials.get(c));item.position.set(x,y,z);parent.add(item);return item;
 }
 function box(parent,w,d,h,r,c,x,y,z){
  const g=new T.BoxGeometry(w,d,h,6,6,6),a=g.attributes.position;
  const p=new T.Vector3(),k=new T.Vector3(),b=new T.Vector3(w/2-r,d/2-r,h/2-r),low=b.clone().negate();
  for(let i=0;i<a.count;i++){p.fromBufferAttribute(a,i);k.copy(p).clamp(low,b);p.sub(k).setLength(r).add(k);a.setXYZ(i,p.x,p.y,p.z)}
  g.computeVertexNormals();return add(parent,g,c,x,y,z);
 }
 const disk=(parent,r,h,c,x,y,z)=>add(parent,new T.CylinderGeometry(r,r,h,32).rotateX(pi/2),c,x,y,z);
 const light=c=>new T.MeshBasicMaterial({color:c});
 box(root,.215,.104,.077,.022,dark,-.001,0,-.002);
 box(root,.202,.101,.043,.017,white,.009,0,-.017);
 box(root,.235,.112,.050,.018,white,.006,0,.026);
 box(root,.135,.082,.017,.008,mid,-.03,0,.047);
 box(root,.131,.080,.017,.008,white,-.03,0,.049);
 box(root,.048,.018,.003,.001,rubber,-.032,0,.058);
 for(let k=0;k<4;k++)box(root,.005,.009,.002,.0008,light(0x4effac),-.046+.009*k,0,.06);
 for(const x of [.063,.075])box(root,.006,.101,.002,.0008,orange,x,0,.0515);
 for(const side of [-1,1]){
  box(root,.087,.003,.016,.001,dark,-.022,.055*side,.024);
  for(let i=0;i<9;i++)box(root,.002,.002,.014,.0009,mid,-.056+.008*i,.057*side,.024).rotation.y=.23;
  disk(root,.01,.008,dark,.122,.03*side,.024).rotation.y=pi/2;
  disk(root,.007,.009,rubber,.123,.03*side,.024).rotation.y=pi/2;
  disk(root,.0025,.01,mid,.123,.031*side,.026).rotation.y=pi/2;
  for(const x of [-.061,.061])box(root,.012,.009,.088,.004,dark,x,side*.060,-.069).rotation.x=side*.43;
  box(root,.188,.012,.011,.005,rubber,0,side*.078,-.108);
  for(const x of [-.073,.073])box(root,.027,.013,.012,.005,mid,x,side*.078,-.108);
 }
 disk(root,.034,.03,rubber,.079,0,-.044);
 box(root,.063,.074,.055,.012,dark,.091,0,-.068);
 for(const [x,r,c] of [[.124,.026,rubber],[.128,.024,mid],[.13,.021,rubber],[.133,.015,0x122f4a],[.134,.010,0x081522]])
  disk(root,r,.005,c,x,0,-.067).rotation.y=pi/2;
 disk(root,.004,.004,light(0xa0c6e8),.135,-.006,-.061).rotation.y=pi/2;
 const spinners=[],blur=new T.MeshBasicMaterial({transparent:true,opacity:.14,color:dark,side:T.DoubleSide,depthWrite:false});
 for(const joint of model.rob.joints){
  const [x,y,z]=joint.p,arm=new T.Group();root.add(arm);arm.rotation.z=Math.atan2(y,x);
  box(arm,.19,.032,.023,.009,dark,.137,0,.002);box(arm,.166,.031,.022,.009,white,.133,0,.009);
  for(const s of [.172,.185])box(arm,.008,.032,.025,.004,orange,s,0,.009);
  disk(root,.021,.028,dark,x,y,.003);disk(root,.019,.009,light(x>0?0xff501a:0x2dffa0),x,y,-.009);
  disk(root,.018,.009,mid,x,y,z-.005);disk(root,.017,.016,rubber,x,y,z+.003);disk(root,.0172,.004,orange,x,y,z+.003);
  const blade=new T.Group();root.add(blade);blade.position.set(x,y,z+.019);
  disk(blade,.011,.014,mid,0,0,.002);disk(blade,.006,.014,dark,0,0,.005);
  for(const sign of [-1,1]){
   const g=new T.Group();blade.add(g);g.rotation.z=sign===1?0:pi;
   const sh=new T.Shape();sh.moveTo(.006,-.005);sh.quadraticCurveTo(.035,-.015,.108,-.002);sh.lineTo(.114,.009);sh.quadraticCurveTo(.061,.015,.006,.005);
   add(g,new T.ExtrudeGeometry(sh,{depth:.002,bevelEnabled:false}),rubber,0,0,0).rotation.x=.16*Math.sign(y);
   box(g,.008,.012,.002,.0008,orange,.105,.004,.0025).rotation.z=-.15;
  }
  const sweep=add(root,new T.CircleGeometry(.114,48),blur,x,y,z+.020);spinners.push({blade,sweep,joint});
 }
 function update(t){for(const {blade,sweep,joint} of spinners){blade.rotation.z=joint.axis[2]*t*57+joint.i*1.14+.4;sweep.visible=t>0}}
 update(0);return {root,update,span:.557};
}
