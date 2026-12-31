// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Terrain,areas} from '../site/drone/terrain.js';
import {parseURDF} from '../site/lib/robot.js';
import {baseConfig,checkPolicy,power,contact,defaultRoute,startState,sense,tick,drawAt,motors} from '../site/drone/systems.js';
const read=name=>fs.readFileSync(new URL('../site/drone/'+name,import.meta.url));
const policy=checkPolicy(read('waypoint.onnx'));
assert.throws(()=>checkPolicy(new Uint8Array([0])));
assert.throws(()=>checkPolicy(fs.readFileSync(new URL('../site/robots/unitree_g1/walk.onnx',import.meta.url))));
const rob=parseURDF(read('x450.urdf').toString());
assert.equal(rob.joints.length,4);assert.equal(rob.mass.toFixed(2),'1.30');
const m={mass:rob.mass,walk:false},o=baseConfig(),near=(a,b,epsilon=1e-6)=>assert.ok(Math.abs(a-b)<epsilon,a+' != '+b);
const p=power(o,m);
near(p.servoPeak,2.8);near(p.rail,3.5);near(p.peakW,11.1*4*12.2+(4+6*2.8)/.9);
near(drawAt(motors[980],325),3.675);
assert.ok(power({...o,bec:1},m).problems.length);
assert.ok(power({...o,lot:true},m).s.tau<p.s.tau);
const clone=power({...o,lot:true},m);
near(clone.torque,p.torque);
assert.ok(clone.amps>p.amps);
const blocked=power({...o,lot:true,load:80},m);
near(blocked.servoRun,blocked.servoPeak);
assert.ok(blocked.problems.some(s=>s.includes('mô-men khóa')));
assert.ok(power({...o,extra:3000},m).thrust<1);
const soft={...o,soil:'medium'};
assert.ok(contact(soft,1,.002,true).sink<contact(soft,2,.002,true).sink);
assert.equal(contact(soft,5,.002,false).sink,0);
assert.ok(contact({...o,weather:'snow'},1,.002,true).mu<contact(o,1,.002,true).mu);
const keys=new Set(),route=defaultRoute(false);
for(const id of Object.keys(areas)){
 const data=gunzipSync(read('terrain/'+id+'.dem'));
 const t=new Terrain(id,new Int16Array(data.buffer,data.byteOffset,data.length/2));
 const s=startState(t,m,o);near(sense(t,s,o).down,80,.001);
 for(const [x,y] of [[-19.3,10.7],[207.5,-163.6],[83,617.08],[970,21.2]])near(t.ray(x,y,t.at(x,y)+100,0,0,-1,500),100,.001);
 const wp=new Set();policy.reset();
 for(let i=0;i<18000;i++){
  tick(t,m,s,o,route,policy,keys);wp.add(s.way);assert.ok(!s.stop&&!s.parked,id+': '+s.stop+' '+s.way);if(wp.size===5&&s.way===0)break;
 }
 assert.equal(wp.size,5,id);assert.equal(s.way,0);
 console.log('OK · '+id+' · complete AI loop, '+s.time.toFixed(1)+' s');
 if(id!=='halong')continue;
 t.setCourse(false,true);
 const test=startState(t,m,o);assert.deepEqual(sense(t,test,o).d,[27,51,41,65]);
 for(let i=0;i<1200;i++)tick(t,m,test,{...o,auto:false},route,policy,new Set(['KeyW']));
 assert.match(test.stop,/Va chạm/);assert.ok(test.y<51);
 t.setCourse(false,false);
 const land=startState(t,m,o);land.landing=true;
 for(let i=0;i<2400&&!land.parked;i++)tick(t,m,land,o,route,policy,keys);
 assert.ok(land.parked);
 t.setCourse(true,true);
 const dog={walk:true,mass:5.3,ground:.1615},d=startState(t,dog,o);near(sense(t,d,o).d[0],1.7);
 assert.throws(()=>tick(t,dog,d,{...o,lidar:false},defaultRoute(true),policy,keys));
 t.setCourse(true,false);policy.reset();
 const marks=new Set();
 for(let i=0;i<4600;i++){tick(t,dog,d,{...o,speed:.5},defaultRoute(true),policy,keys);marks.add(d.way)}
 assert.equal(marks.size,5);assert.ok(!d.stop);
}
