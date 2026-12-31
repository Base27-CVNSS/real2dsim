// SPDX-License-Identifier: MPL-2.0
import {motor} from '../lib/servo.js';
import {SOILS} from '../lib/soil.js';
import {TABLE} from '../lib/weather_table.js';
import {clamp} from './terrain.js';
import {loadONNX} from '../lib/onnx.js';
export const motorURL='https://sunnyskyusa.com/products/sunnsky-x2212';
export const motors={
 980:{prop:'APC9045',limit:26,esc:30,amps:[0,.9,2.1,3.3,4.8,6.5,12.2],max:785},
 1250:{prop:'APC9047',limit:35,esc:40,amps:[0,.8,2,3.3,5.1,6.8,8.8,10.9,13.5,16,18.9,23.6],max:1220},
 1400:{prop:'APC9047',limit:37,esc:40,amps:[0,1,2.1,3.6,5.4,7.3,9.3,11.3,13.4,16.1,18.8,21.4,24.8,30.5],max:1380}
};
export const servos={
 sg:{name:'SG90 Analog',v:4.8,kgcm:1.8,sec:.12,stall:.8,free:.15,page:'sg90-analog',photo:'./SG90.png'},
 mg:{name:'MG90S',v:4.8,kgcm:1.8,sec:.1,stall:.95,free:.16,page:'mg90s-3',photo:'./MG90S.png'},
 high:{name:'MG996R',v:6,kgcm:11,sec:.15,stall:1.4,free:.17,page:'mg996r',photo:'https://towerpro.com.tw/wp-content/uploads/2014/08/MG996R-3b-300x300.jpg'}
};
export const baseConfig=()=>({auto:true,speed:8,altitude:80,weather:'dry',wind:2,soil:'hard',course:false,
 kv:980,servo:'high',count:2,lot:false,derate:70,stall:1.4,bec:5,mah:5200,cRate:35,load:25,extra:0,
 lidar:true,alt:true,imu:true,gnss:true,show:false,range:120});
export function drawAt(m,grams){
 const a=m.amps,i=clamp(Math.floor(grams/100),0,a.length-2);
 const span=i===a.length-2?m.max-i*100:100;
 return a[i]+(a[i+1]-a[i])*clamp((grams-i*100)/span,0,1);
}
export function power(o,model,force=1){
 const ref=servos[o.servo],s={...ref,kgcm:ref.kgcm*(o.lot?o.derate/100:1),stall:o.stall};
 Object.assign(s,motor(s));
 const m=motors[o.kv],n=o.count,walk=model.walk,mass=model.mass+o.extra/1000;
 const gf=mass*250,thrust=walk?0:m.max/gf;
 // Compare a fixed mechanical load against the available stall torque.
 const torque=ref.kgcm*o.load/100,utilization=Math.min(1,torque/s.kgcm);
 const servoRun=n*(s.free+(s.stall-s.free)*utilization),servoPeak=n*s.stall,rail=servoPeak*1.25;
 const pack=(amps,bec)=>amps+(bec*s.v+4)/(.9*11.1);
 const amps=pack(walk?0:4*drawAt(m,gf*force),servoRun),peak=pack(walk?0:4*m.amps.at(-1),servoPeak);
 const problems=[];
 if(n&&utilization>=1)problems.push('Đã đạt hoặc vượt mô-men khóa servo.');
 if(servoPeak>o.bec)problems.push('Dòng khóa vượt giới hạn BEC.');
 else if(rail>o.bec)problems.push('BEC thiếu dự phòng 25%.');
 if(peak>o.mah*o.cRate/1000)problems.push('Vượt mức xả danh định của pin.');
 if(!walk&&thrust<=1)problems.push('Không đủ lực nâng.');
 if(model.id==='spot'&&n!==12)problems.push('SpotMicro cần 12 servo.');
 return {mass,m,s,thrust,torque,utilization,servoRun,servoPeak,rail,amps,peak,watts:amps*11.1,peakW:peak*11.1,minutes:o.mah*.048/amps,problems};
}
export function contact(o,mass,area,grounded){
 const soft=o.soil!=='hard',mu=TABLE.grip[soft?'sand':'concrete'][o.weather][1],pressure=mass*9.81/area;
 const [k,n]=soft?SOILS[o.soil]:[Infinity,1],base=Math.min(.12,(pressure/k)**(1/n));
 const snow=o.weather==='snow'?Math.min(.05,(pressure/TABLE.snow.k)**(1/TABLE.snow.n)):0;
 return {mu,sink:grounded?base+snow:0};
}
const sat=x=>clamp(x,-1,1);
export function infer(p,x){
 const out=Array.from(p.run(Float32Array.from(x)));
 if(out.length!==3||!out.every(Number.isFinite))throw Error('Đầu ra không hợp lệ.');
 return out.map(sat);
}
export function checkPolicy(bytes){
 if(bytes.byteLength>5242880)throw Error('Tệp vượt 5 MB.');
 const p=loadONNX(bytes);
 if(p.size!==10||p.acts!==3||p.inputs.length!==1||p.outputs.length!==1)throw Error('Cần một đầu vào 10 số và một đầu ra 3 số.');
 infer(p,[0,0,0,0,0,0,1,1,1,1]);p.reset();return p;
}
export const defaultRoute=walk=>walk?[[4,0],[4,4],[-4,4],[-4,-4],[0,0]]:[[-160,120],[-280,-95],[100,-250],[260,40],[0,0]];
export function startState(t,m,o){
 return {x:0,y:0,z:t.floor(0,0)+(m.walk?m.ground:o.altitude),vx:0,vy:0,vz:0,yaw:m.walk?0:.08,roll:0,pitch:0,
 time:0,distance:0,energy:0,way:0,next:0,command:[0,0,0],sink:0,stop:'',landing:false,parked:false};
}
export function sense(t,s,o){
 const range=t.walk?Math.min(12,o.range):o.range,beams=[],d=[];
 if(o.lidar)for(let i=0;i<72;i++){
  const a=i*Math.PI/36,x=Math.cos(a),y=Math.sin(a),v=t.ray(s.x,s.y,s.z,x,y,0,range);
  if(i%18===0)d.push(v);beams.push([x,y,0,v,v<range]);
 }
 const down=o.alt?t.ray(s.x,s.y,s.z,0,0,-1,500):null;
 if(o.alt)beams.push([0,0,-1,down,down<500]);
 return {range,beams,d,down,nearest:o.lidar?Math.min(...beams.slice(0,72).map(b=>b[3])):null};
}
export const requireAI=(o,walk)=>(!o.gnss||!o.imu||!o.lidar||(!walk&&!o.alt))?'AI cần GNSS, IMU, LiDAR'+(walk?'':' và đo cao')+'.':'';
function ai(t,s,o,route,policy){
 const missing=requireAI(o,t.walk);if(missing)throw Error(missing);
 const reading=sense(t,s,o);
 let [x,y]=route[s.way];
 if(Math.hypot(x-s.x,y-s.y)<(t.walk?.19:3)){
  s.way=(s.way+1)%route.length;[x,y]=route[s.way];
 }
 const speed=o.speed,scale=t.walk?.7:Math.max(12,2*speed);
 const look=t.walk?0:t.at(s.x+s.vx*2,s.y+s.vy*2)-t.at(s.x,s.y);
 const dz=t.walk?0:o.altitude-reading.down+Math.max(0,look);
 s.obs=[sat((x-s.x)/scale),sat((y-s.y)/scale),sat(dz/8),sat(s.vx/speed),sat(s.vy/speed),sat(s.vz/4),
 ...reading.d.map(v=>Math.min(1,v/Math.min(reading.range,t.walk?1.25:Math.max(12,speed*2))))];
 return infer(policy,s.obs);
}
export function tick(t,m,s,o,route,policy,keys,dt=1/60){
 if(s.parked||s.stop)return;
 const ground=t.floor(s.x,s.y),walk=m.walk,p=power(o,m);
 let ux=0,uy=0,uz=0;
 if(s.landing)uz=-Math.min(1,Math.max(.09,(s.z-ground)*.45));
 else if(o.auto){
  if(s.time+1e-8>=s.next){s.command=ai(t,s,o,route,policy);s.next=s.time+.05}
  [ux,uy,uz]=s.command;
  const diff=Math.atan2(ux,uy)-s.yaw;
  if(Math.hypot(ux,uy)>.05)s.yaw+=clamp(Math.atan2(Math.sin(diff),Math.cos(diff)),-dt*2,dt*2);
 }else{
  const cmd=(a,b)=>Number(keys.has(a))-Number(keys.has(b));s.yaw+=cmd('KeyE','KeyQ')*1.8*dt;
  const f=cmd('KeyW','KeyS'),r=cmd('KeyD','KeyA'),a=s.yaw;
  ux=f*Math.sin(a)+r*Math.cos(a);uy=f*Math.cos(a)-r*Math.sin(a);uz=cmd('Space','ShiftLeft');
 }
 const c=contact(o,p.mass,walk?.0018:.0024,walk),speed=o.speed/Math.max(1,Math.hypot(ux,uy));
 const wind=o.wind*(1+.16*Math.sin(.7*s.time)),gust=walk?0:.018*(wind-s.vx)*Math.abs(wind-s.vx)/p.mass;
 const ax=2.8*(speed*ux-s.vx),ay=2.8*(speed*uy-s.vy),need=9.81+clamp((uz*4-s.vz)*3,-6,6);
 const lift=walk?0:Math.min(need,9.81*p.thrust);
 const cap=walk?Math.min(2.8,c.mu*9.81)/(1+c.sink*20):Math.min(6,Math.sqrt(Math.max(0,(9.81*p.thrust)**2-lift*lift)));
 const ratio=Math.min(1,cap/Math.max(.0001,Math.hypot(ax,ay)));
 s.vx+=(ax*ratio+gust)*dt;s.vy+=ay*ratio*dt;s.vz=walk?0:s.vz+(lift-9.81)*dt;
 if(!walk){
  s.roll+=((ax*Math.cos(s.yaw)-ay*Math.sin(s.yaw))*ratio*.054-s.roll)*dt*5;
  s.pitch+=(-(ax*Math.sin(s.yaw)+ay*Math.cos(s.yaw))*ratio*.054-s.pitch)*dt*5;
 }
 const nx=s.x+dt*s.vx,ny=s.y+dt*s.vy,nz=s.z+dt*s.vz,floor=t.floor(nx,ny),lim=walk?14:1400,clearance=walk?m.ground:.113;
 if(Math.hypot(nx,ny)>lim||nz-floor>400)s.stop='Đã đến giới hạn sân thử.';
 else if(t.hits(nx,ny,nz,walk?.2:.29))s.stop='Va chạm vật cản 3D.';
 else{
  s.distance+=Math.hypot(nx-s.x,ny-s.y);s.x=nx;s.y=ny;
  if(walk||nz<=floor+clearance){
   if(!walk){
    if(Math.abs(s.vz)>2.8||Math.hypot(s.vx,s.vy)>3)s.stop='Chạm bề mặt quá nhanh.';
    else s.parked=true;
    s.vx=s.vy=0;
   }
   s.sink=contact(o,p.mass,walk?.0018:.0024,true).sink;
   s.z=floor+clearance-s.sink;s.vz=0;
  }else{s.z=nz;s.sink=0}
 }
 s.amps=power(o,m,Math.hypot(ax*ratio,ay*ratio,lift)/9.81).amps;
 s.energy+=s.amps*dt/3.6;
 if(s.energy>=o.mah)s.stop='Đã hết pin mô phỏng.';
 s.time+=dt;
}
