// SPDX-License-Identifier: MPL-2.0
import {Mesh,Things,crate} from '../lib/rays.js';
export const areas={
 halong:['Vịnh Hạ Long',20.8425,107.08222222,143,true],
 tamcoc:['Tam Cốc, Ninh Bình',20.22111111,105.92694444,345,false],
 sapa:['Sa Pa, Lào Cai',22.32388889,103.86611111,120,false],
 sontra:['Sơn Trà, Đà Nẵng',16.1,108.26,60,true],
 bentre:['Bến Tre',10.23611111,106.37611111,20,false]
};
export const clamp=(x,l,h)=>Math.min(h,Math.max(l,x)),rad=Math.PI/180;
export async function readArea(id){
 const res=await fetch('./terrain/'+id+'.dem');
 if(!res.ok)throw Error('Lỗi tải lưới cao độ');
 const bytes=await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 return new Terrain(id,new Int16Array(bytes));
}
export class Terrain{
 constructor(id,values){
  if(values.length!==321**2)throw Error('Sai kích thước DEM');
  const [name,lat,lon,heading,sea]=areas[id];
  Object.assign(this,{id,name,lat,lon,heading,sea,dx:111319.49*Math.cos(lat*rad)/3600,dy:110700/3600});
  this.z=Float32Array.from(values,v=>sea?v-5:Math.max(0,v));
  this.origin=this.at(0,0);
  this.hills=new Mesh(...this.grid(62));
  this.setCourse(false,false);
 }
 grid(r=160){
  const n=2*r+1,p=new Float32Array(n*n*3),idx=new Uint32Array(6*(n-1)**2);
  for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++){
   const u=j*n+i;
   p[3*u]=(i-r)*this.dx;p[3*u+1]=(r-j)*this.dy;p[3*u+2]=this.z[(j+160-r)*321+i+160-r];
   if(i<n-1&&j<n-1){idx.set([u,u+n,u+1,u+1,u+n,u+n+1],k);k+=6}
  }
  return [p,idx];
 }
 coord(x,y){return [this.lat+y/(3600*this.dy),this.lon+x/(3600*this.dx)]}
 at(x,y){
  const u=clamp(160+x/this.dx,0,319.9999),v=clamp(160-y/this.dy,0,319.9999);
  const i=Math.floor(u),j=Math.floor(v),k=j*321+i,a=u-i,b=v-j,h=this.z;
  return Math.max(0,a+b<=1?(1-a-b)*h[k]+a*h[k+1]+b*h[k+321]:(a+b-1)*h[k+322]+(1-a)*h[k+321]+(1-b)*h[k+1]);
 }
 setCourse(walk,active){
  this.walk=walk;this.boxes=[];this.slab=this.origin+4;
  if(walk){
   for(let x=-15;x<=15;x++)for(let y=-15;y<=15;y++)this.slab=Math.max(this.slab,this.at(x,y)+.5);
   this.boxes.push([0,0,this.slab-.4,30,30,.4]);
  }
  if(active)for(const [x,y,w,d,h] of walk?[[2,0,.6,1,.8],[-3,1,1,2,1],[0,4,2,1,.4]]:
   [[32,0,10,18,100],[-46,8,10,22,90],[0,55,18,8,114],[0,-72,35,14,85]])
   this.boxes.push([x,y,this.floor(x,y),w,d,h]);
  this.things=new Things(this.boxes.map(([x,y,z,w,d,h])=>({mesh:crate(w,d,h),A:[1,0,0,x,0,1,0,y,0,0,1,z]})));
 }
 floor(x,y){return this.walk?this.slab:this.at(x,y)}
 ray(x,y,z,dx,dy,dz,max){
  const args=[x,y,z,dx||1e-12,dy||1e-12,dz||1e-12];
  const hit=this.hills.ray(...args,this.sea&&dz<0?Math.min(-z/dz,max):max);
  return this.things.ray(...args,hit);
 }
 hits(x,y,z,r){
  return this.boxes.some(([a,b,c,w,d,h],i)=>!(i===0&&this.walk)&&Math.abs(x-a)<=w/2+r&&Math.abs(y-b)<=d/2+r&&z>=c-r&&z<=c+h+r);
 }
}
