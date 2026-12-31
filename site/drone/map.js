// SPDX-License-Identifier: Apache-2.0
import {rad,clamp} from './terrain.js';
const $=s=>document.getElementById(s);
function fit(canvas){
 const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(2,devicePixelRatio);
 if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)}
 const g=canvas.getContext('2d');g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h);return [g,w,h];
}
function relief(t){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=960;
 const g=canvas.getContext('2d'),image=g.createImageData(960,960);
 for(let y=0,i=0;y<960;y++)for(let x=0;x<960;x++,i+=4){
  const xx=(x/3-160)*t.dx,yy=(160-y/3)*t.dy,z=t.at(xx,yy);
  const sun=clamp((z-t.at(xx-14,yy+14))*.025,-.6,.37),f=clamp((z-t.origin)/180,0,1);
  const v=(Math.sin(x*34.45+y*12.44)*472.68)%1;
  let color=[77+f*115,139+f*48,83+f*49].map(c=>c*(.94+sun+v*.065));
  if(t.sea&&z<.35)color=[21,107,128].map(c=>c*(1+.07*Math.cos(x*.013+y*.022)));
  else if(z>3&&z%20<1)color=color.map(c=>c*.81);
  image.data.set([...color,255],i);
 }
 g.putImageData(image,0,0);return canvas;
}
export class MapPanel{
 constructor(canvas,change){
  this.canvas=canvas;this.change=change;this.tiles=new Map();
  canvas.onpointerdown=e=>{if(this.big){canvas.setPointerCapture(e.pointerId);this.pointer=[e.clientX,e.clientY,...this.center]}};
  canvas.onpointermove=e=>{
   if(!this.pointer||!this.big)return;
   const [x,y,a,b]=this.pointer;
   if(Math.hypot(x-e.clientX,y-e.clientY)>4){
    this.drag=true;this.follow=false;
    this.center=[clamp(a+(x-e.clientX)/this.scale,-1400,1400),clamp(b-(y-e.clientY)/this.scale,-1400,1400)];this.repaint();
   }
  };
  canvas.onpointerup=e=>{
   if(!this.big)return this.change('expand');
   if(!this.drag&&this.edit){
    const box=canvas.getBoundingClientRect();
    this.change('add',[this.center[0]+(e.clientX-box.left-box.width/2)/this.scale,this.center[1]-(e.clientY-box.top-box.height/2)/this.scale]);
   }
   this.drag=false;this.pointer=null;
  };
  canvas.onpointercancel=()=>{this.drag=false;this.pointer=null};
  canvas.onwheel=e=>{if(this.big){e.preventDefault();this.zoom(e.deltaY<0?1:-1)}};
  this.repaint=()=>{if(this.s)this.draw(this.s,this.path,this.track)};
  new ResizeObserver(this.repaint).observe(canvas);
 }
 init(t){
  if(t!==this.t)this.image=relief(t);
  this.t=t;this.center=[0,0];this.follow=true;this.level=t.walk?(this.osm?19:20):16;this.edit=false;this.tiles.clear();
 }
 zoom(d){this.level=clamp(this.level+d,13,this.osm?19:22);this.repaint()}
 osmLayer(g,w,h){
  const z=this.level,[lat,lon]=this.t.coord(...this.center);
  const total=2**z,tx=total*(lon+180)/360,ty=total*(1-Math.asinh(Math.tan(lat*rad))/Math.PI)/2;
  if(this.tiles.size>220)this.tiles.clear();
  for(let i=Math.floor(tx-w/512);i<=Math.floor(tx+w/512);i++)
   for(let j=Math.floor(ty-h/512);j<=Math.floor(ty+h/512);j++){
    const key=z+'/'+i+'/'+j;
    if(!this.tiles.has(key)){
     const im=new Image();im.onload=()=>{if(this.tiles.has(key))this.repaint()};
     im.onerror=()=>{if(this.osm&&this.big)this.change('failed')};
     this.tiles.set(key,im);im.src='https://tile.openstreetmap.org/'+key+'.png';
    }
    const im=this.tiles.get(key);
    if(im?.naturalWidth)g.drawImage(im,Math.floor(w/2+(i-tx)*256),Math.floor(h/2+(j-ty)*256),257,257);
   }
 }
 draw(s,path,track){
  this.s=s;this.path=path;this.track=track;
  const t=this.t,[g,w,h]=fit(this.canvas);if(!w||!h)return;
  if(this.follow||!this.big)this.center=[s.x,s.y];
  const [cx,cy]=this.center;
  const scale=this.scale=this.big?256*2**this.level/(40075016.68*Math.cos(t.lat*rad)):w/(t.walk?28:1330);
  const X=x=>w/2+(x-cx)*scale,Y=y=>h/2-(y-cy)*scale;
  g.fillStyle='#243342';g.fillRect(0,0,w,h);
  g.drawImage(this.image,X(-160*t.dx),Y(160*t.dy),320*t.dx*scale,320*t.dy*scale);
  if(this.osm&&this.big)this.osmLayer(g,w,h);
  if(t.walk&&!(this.osm&&this.big)){g.fillStyle='#415264';g.fillRect(X(-15),Y(15),30*scale,30*scale)}
  g.strokeStyle='#ffffff25';g.lineWidth=1;
  if(!this.osm||!this.big)for(let i=0;i<Math.max(w,h);i+=this.big?84:38){
   g.beginPath();g.moveTo(i,0);g.lineTo(i,h);g.moveTo(0,i);g.lineTo(w,i);g.stroke();
  }
  if(this.big){
   g.strokeStyle='#f8c36f';g.setLineDash([5,4]);g.beginPath();g.arc(X(0),Y(0),(t.walk?14:1400)*scale,0,Math.PI*2);g.stroke();g.setLineDash([]);
  }
  g.fillStyle='#f58447';t.boxes.forEach(([x,y,z,a,b],i)=>{if(!t.walk||i)g.fillRect(X(x-a/2),Y(y+b/2),a*scale,b*scale)});
  function line(arr,color,width){
   g.beginPath();arr.forEach(([x,y])=>g.lineTo(X(x),Y(y)));g.strokeStyle=color;g.lineWidth=width;g.stroke();
  }
  g.setLineDash([5,4]);line([...path,path[0]],'#fff1d9',1.7);g.setLineDash([]);line(track,'#ff793c',2.5);
  path.forEach(([x,y],i)=>{
   g.beginPath();g.arc(X(x),Y(y),this.big?10:3.3,0,2*Math.PI);
   g.fillStyle=i===s.way?'#ff702e':'#233748';g.fill();g.strokeStyle='#fff';g.lineWidth=1.5;g.stroke();
   if(this.big){g.fillStyle='white';g.textAlign='center';g.font='bold 11px sans-serif';g.fillText(i+1,X(x),Y(y)+4)}
  });
  g.save();g.translate(X(s.x),Y(s.y));g.rotate(s.yaw);
  g.beginPath();g.moveTo(0,-13);g.lineTo(9,10);g.lineTo(0,6);g.lineTo(-9,10);g.closePath();
  g.fillStyle='#ff712e';g.fill();g.lineWidth=2;g.strokeStyle='#fff';g.stroke();g.restore();
  g.fillStyle='#0d151dc9';g.fillRect(8,h-25,66,20);
  g.font='600 11px monospace';g.textAlign='left';g.fillStyle='#fff';g.fillText('N ↑',14,h-11);
  const metres=[.1,.2,.5,1,2,5,10,20,50,100,200,500].filter(x=>x*scale<75).pop()||.1;
  g.fillText(metres+'m',41,h-11);g.fillRect(8,h-5,metres*scale,2);
 }
}
export function compass(angle,cam){
 const [g,w]=fit($('tape')),heading=((angle/rad%360)+360)%360;
 const symbol=['N','NE','E','SE','S','SW','W','NW'];
 g.fillStyle='#fff';g.font='bold 11px monospace';g.textAlign='center';
 for(let i=Math.floor(heading/5)-9;i<=Math.floor(heading/5)+9;i++){
  const x=w/2+(i*5-heading)*3.4;g.fillRect(x,2,1.35,i%3?4:8);
  if(i%3===0)g.fillText(i%9?(i*5+360)%360:symbol[((i/9)+8)%8],x,23);
 }
 $('bearing').textContent=String(Math.round(heading)%360).padStart(3,'0')+'°';
 const a=$('axes'),ctx=a.getContext('2d');ctx.clearRect(0,0,a.width,a.height);
 ctx.lineWidth=5;ctx.lineCap='round';ctx.font='bold 23px sans-serif';ctx.textAlign='center';
 const e=cam.matrixWorldInverse.elements;
 ['X','Y','Z'].forEach((label,i)=>{
  const x=e[i*4],y=-e[i*4+1];ctx.strokeStyle=ctx.fillStyle=['#ff645c','#44e18e','#56acff'][i];
  ctx.beginPath();ctx.moveTo(98,96);ctx.lineTo(98+x*57,96+y*57);ctx.stroke();ctx.fillText(label,98+x*78,104+y*78);
 });
 ctx.fillStyle='white';ctx.beginPath();ctx.arc(98,96,7,0,Math.PI*2);ctx.fill();
}
