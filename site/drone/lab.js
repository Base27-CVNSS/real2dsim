// SPDX-License-Identifier: Apache-2.0
import {areas,readArea} from './terrain.js';
import {Scene} from './scenery.js';
import {makeModel,sample,upload,resource} from './models.js';
import {MapPanel,compass} from './map.js';
import {baseConfig,checkPolicy,defaultRoute,startState,tick,sense,contact,requireAI,servos,power,infer} from './systems.js';
import {controls,readings,options,report,partsHTML,saveCSV} from './panel.js';
import {icon} from './icons.js';
const $=id=>document.getElementById(id),panel=$('panel'),dialog=document.querySelector('dialog');
const labels={flight:'Điều khiển bay',robot:'Robot và policy',sensors:'Cảm biến',electric:'Điện và tải'};
const keys=new Set(),o=baseConfig();
let t,m,custom,s,view,route,policy,base,map,track,run=false,busy=false,tab='flight',network='Waypoint-10',timer,topView=false,redraw=true;
const signal=(msg,delay=3300)=>{
 clearTimeout(timer);$('message').textContent=msg;$('message').hidden=false;
 timer=setTimeout(()=>$('message').hidden=true,delay);
};
document.addEventListener('error',event=>{
 if(event.target instanceof HTMLImageElement&&event.target.closest('.photo'))event.target.parentNode.innerHTML=icon('cube')+' Xem ảnh';
},true);
function modal(title,content){$('dialogtitle').textContent=title;$('content').innerHTML=content;dialog.showModal()}
$('close').onclick=()=>dialog.close();
$('guide').onclick=()=>modal('Hướng dẫn DroneLab VN',`
 <section><h3>01 · Bắt đầu mô phỏng</h3><p>Chọn địa điểm ở góc trái. Drone bắt đầu trên không. AI bám các điểm theo thứ tự rồi lặp lại. Kéo khung 3D để xoay, cuộn để phóng to. Nút máy quay chuyển sang nhìn từ trên xuống.</p></section>
 <section><h3>02 · Điều khiển</h3><p>Chọn Thủ công và nhấn Bắt đầu. W/A/S/D tiến, trái, lùi, phải theo hướng robot. Q/E xoay. Space nâng độ cao, Shift hạ độ cao. Có phím ảo trên điện thoại. Phím P tạm dừng.</p></section>
 <section><h3>03 · WebGIS và cảm biến</h3><p>Mở bản đồ nhỏ, chọn Đặt điểm rồi chạm bản đồ. Điểm đầu thay tuyến cũ. Kéo bản đồ để dịch chuyển. Giới hạn mô phỏng là bán kính 1,4 km và cao 400 m trên bề mặt. Sàn SpotMicro có bán kính thử 14 m. Độ cao tính từ tâm robot.</p></section>
 <section><h3>04 · Kiểm thử</h3><p>Thử URDF, ONNX, bật vật cản, theo dõi tia quét và đối chiếu công suất. Điện, ma sát, lún và vận tốc là ước tính. Sàn, công trình, cây, nước và thời tiết là mô phỏng. Lưới DEM có bước khoảng 30 m. Không dùng để dẫn đường hoặc xác định vùng bay được phép.</p></section>
 <p>DroneLab VN dựa trên real2Dsim của Phan Tran Anh Quan. Mô hình bay chất điểm và dáng bước động học. <a href="../index.html?lang=vi" target="_blank" rel="noopener">Mở mô phỏng mặt đất MuJoCo ↗</a></p>
 <p><a href="https://github.com/Base27-CVNSS/real2dsim/blob/main/site/drone/README.md" target="_blank" rel="noopener">Nguồn dữ liệu, cách tính và giấy phép ↗</a></p>`);
function status(){
 $('status').textContent=busy?'Đang tải':s.stop?'Đã dừng':s.parked?'Đã đáp':run?(s.landing?'Đang hạ':m.walk?'Đang đi':'Đang bay'):s.time?'Tạm dừng':'Sẵn sàng';
 $('status').classList.toggle('hold',!!s.stop||(!run&&s.time>0));
 $('start').innerHTML=icon(run?'pause':'play')+(run?'Tạm dừng':s.stop?'Chạy lại':s.parked?'Cất cánh':s.time?'Tiếp tục':m.walk?'Bắt đầu đi':'Bắt đầu bay');
 $('start').disabled=busy;$('keys').hidden=o.auto||(map.big&&!!view)||s.landing;
 if($('land'))$('land').textContent=s.parked?'Cất cánh':'Hạ cánh tại chỗ';
}
function clearKeys(){keys.clear();$('keys').querySelectorAll('.on').forEach(b=>b.classList.remove('on'))}
function pause(){run=false;clearKeys();status()}
function reset(){
 clearKeys();run=false;s=startState(t,m,o);track=[[0,0]];policy.reset();
 m.q.splice(0,m.q.length,...m.stand);topView=false;view?.reset(s);redraw=true;
 $('message').hidden=true;status();
}
function toggle(){
 if(!s||busy)return;
 if(run)return pause();
 if(s.stop)reset();
 if(s.parked){s.parked=s.landing=false;s.z=t.floor(s.x,s.y)+.25;s.sink=0;s.vx=s.vy=0;s.vz=o.auto?0:1.8;s.next=0}
 if(o.auto&&!s.landing&&requireAI(o,m.walk))return signal(requireAI(o,m.walk));
 if(!m.walk&&power(o,m).thrust<=1)signal('Lực nâng không đủ. Drone sẽ mất độ cao.');
 run=true;status();
}
function renderPanel(keep=false){
 const scroll=keep?panel.scrollTop:0;
 document.querySelector('h1').textContent=tab==='flight'&&m.walk?'Điều khiển robot':labels[tab];
 panel.innerHTML=controls(tab,m,o,network,custom,s.parked);
 report(o,m);status();redraw=true;panel.scrollTop=scroll;
}
function surface(){t.setCourse(m.walk,o.course);view?.obstacles();redraw=true}
function setModel(model){
 const obj=makeModel(model);
 m=model;if(m.id==='user')custom=m;
 o.speed=m.walk?.5:8;o.count=m.walk?12:2;
 if(requireAI(o,m.walk))o.auto=false;
 view?.robot(obj);surface();map.init(t);route=defaultRoute(m.walk);reset();mapChange('layer');renderPanel();
}
async function task(fn){
 if(busy)return;
 pause();busy=true;status();panel.inert=true;$('placeSelect').disabled=true;
 try{await fn()}catch(e){signal(e.message,6500);renderPanel(true)}
 finally{busy=false;panel.inert=false;$('placeSelect').disabled=false;status();updatePlace()}
}
function updatePlace(){$('placeSelect').value=t.id;$('placeName').textContent=t.name}
$('placeSelect').onchange=e=>task(async()=>{
 t=await readArea(e.target.value);view?.area(t);surface();map.init(t);route=defaultRoute(m.walk);reset();mapChange('layer');
});
$('start').onclick=toggle;$('reset').onclick=()=>{if(s)reset()};
$('plus').onclick=()=>view?.zoom(.8);$('minus').onclick=()=>view?.zoom(1.25);
$('home').onclick=()=>{topView=false;view?.reset(s)};
$('view').onclick=()=>view?.reset(s,topView=!topView);
$('full').onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else await $('stage').requestFullscreen()}
 catch{signal('Trình duyệt chưa hỗ trợ toàn màn hình.')}
};
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{
 if(!s||busy)return;
 document.querySelector('nav .selected').classList.remove('selected');b.classList.add('selected');
 tab=b.dataset.tab;o.show=tab==='sensors';if(o.show&&map.big&&view)mapChange('expand');renderPanel();
});
function mapChange(key,xy){
 if(!s)return;
 if(key==='expand'){
  if(map.big&&!view)return signal('WebGL 2 chưa có. Chế độ bản đồ 2D vẫn hoạt động.');
  map.big=!map.big;map.edit=false;
  $('mapbox').classList.toggle('big',map.big);$('expand').innerHTML=map.big?icon('close')+'Đóng':icon('expand');
  $('expand').title=map.big?'Đóng bản đồ':'Mở bản đồ và chỉnh đường bay';status();
 }
 if(key==='in'||key==='out')map.zoom(key==='in'?1:-1);
 if(key==='follow')map.follow=true;
 if(key==='failed'){if(map.osm)signal('Không tải được nền trực tuyến. Đang dùng địa hình cục bộ.');$('layer').value='dem';map.osm=false}
 if(key==='edit'){
  map.edit=!map.edit;map.fresh=true;
  if(map.edit){pause();signal('Chạm để thay tuyến. Các lần chạm sau sẽ thêm điểm.')}
 }
 if(key==='add'||key==='undo'||key==='defaultPath'){
  if(key==='add'){
   if(Math.hypot(...xy)>(m.walk?14:1400))return signal('Điểm ngoài giới hạn mô phỏng.');
   if(map.fresh){route=[];map.fresh=false}
   if(route.length>=64)return signal('Tối đa 64 điểm.');
   route.push(xy);
  }
  if(key==='undo'&&route.length>1)route.pop();
  if(key==='defaultPath'){route=defaultRoute(m.walk);map.edit=false}
  s.way=0;s.next=0;
 }
 $('mapbox').classList.toggle('edit',!!map.edit);$('mapbox').classList.toggle('osm',!!map.osm);
 $('edit').classList.toggle('active',!!map.edit);$('edit').textContent=map.edit?'Xong':'Đặt điểm';
 $('mapbox').querySelector('b').innerHTML=icon('map')+(map.big?'WebGIS · '+t.name+' · '+route.length+' điểm':'WebGIS');redraw=true;
}
for(const key of ['expand','in','out','follow','edit','undo','defaultPath'])$(key).onclick=()=>mapChange(key);
$('layer').onchange=()=>{map.osm=$('layer').value==='osm';map.zoom(0);mapChange('layer')};
panel.onsubmit=e=>e.preventDefault();
panel.onclick=e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.weather){o.weather=b.dataset.weather;renderPanel(true);return}
 switch(b.id){
  case 'manual':case 'auto':
   if(b.id==='auto'&&requireAI(o,m.walk))return signal(requireAI(o,m.walk));
   o.auto=b.id==='auto';clearKeys();s.next=0;policy.reset();renderPanel(true);break;
  case 'land':
   if(s.parked){toggle();break}
   if(s.stop)return signal('Đặt lại mô phỏng sau va chạm.');
   s.landing=true;run=true;status();break;
  case 'mapOpen':if(!map.big)mapChange('expand');$('stage').scrollIntoView({block:'nearest'});break;
  case 'basePolicy':policy=base;network='Waypoint-10';policy.reset();s.next=0;renderPanel(true);break;
  case 'testPolicy':
   pause();try{
    policy.reset();const data=infer(policy,s.obs||[.5,-.5,.1,0,0,0,1,1,1,1]);
    $('prediction').textContent='Vận tốc chuẩn hóa XYZ · '+data.map(v=>v.toFixed(3)).join(' / ');
   }catch(err){signal(err.message)}finally{policy.reset();s.next=0}break;
  case 'csv':saveCSV(m,o);break;
  case 'bom':modal('Danh sách linh kiện',partsHTML(m,o));$('csv2').onclick=()=>saveCSV(m,o);break;
 }
};
function bind(el){
 const k=el.dataset.bind;if(!k||k==='robot'||!el.validity.valid||el.value==='')return;
 o[k]=el.type==='checkbox'?el.checked:typeof o[k]==='number'?+el.value:el.value;
 if(el.type==='range'){
  const out=el.previousElementSibling.querySelector('output');out.textContent=el.value+' '+out.dataset.unit;
  el.style.setProperty('--percent',100*(+el.value-el.min)/(el.max-el.min)+'%');
 }
 if(k==='course')surface();
 if(['servo','count','stall','load','kv','extra','derate'].includes(k))s.amps=null;
 if(k==='altitude'&&!s.time){s.z=t.floor(0,0)+o.altitude;view?.reset(s,topView)}
 if(k==='servo')o.stall=servos[o.servo].stall;
 if(k==='servo'||k==='lot'){s.amps=null;renderPanel(true)}
 if(o.auto&&requireAI(o,m.walk)){o.auto=false;clearKeys();status();signal('Chuyển sang thủ công. '+requireAI(o,m.walk))}
 report(o,m);redraw=true;
}
panel.oninput=e=>{
 const el=e.target;
 if(el.type==='range'||el.type==='number')bind(el);
 if(el.dataset.joint!=null){
  pause();m.q[el.dataset.joint]=+el.value;el.previousElementSibling.querySelector('output').textContent=(+el.value).toFixed(2);redraw=true;
 }
};
panel.onchange=e=>{
 const el=e.target;
 if(el.dataset.bind==='robot')return task(async()=>setModel(el.value==='user'?custom:await sample(el.value)));
 if(el.id==='urdf'&&el.files.length)return task(async()=>setModel(await upload(el.files,$('kind').value==='walk')));
 if(el.id==='policy'&&el.files.length)return task(async()=>{
  const f=el.files[0];if(f.size>5242880)throw Error('Policy vượt 5 MB.');
  policy=checkPolicy(await f.arrayBuffer());network=f.name;s.next=0;s.obs=null;renderPanel(true);signal('Đã thử suy luận thành công.');
 });
 if(el.type==='number'&&!el.validity.valid)el.value=o[el.dataset.bind];bind(el);
};
const keyDefs={KeyQ:'Q',KeyW:'W',KeyE:'E',Space:'↑',KeyA:'A',KeyS:'S',KeyD:'D',ShiftLeft:'↓'};
function key(code,down){
 if(down){if(!o.auto&&!run&&!s.stop&&!s.parked)toggle();keys.add(code)}
 else keys.delete(code);
 $('keys').querySelector('[data-code="'+code+'"]')?.classList.toggle('on',down);
}
for(const [code,name] of Object.entries(keyDefs)){
 const b=document.createElement('button');b.dataset.code=code;b.textContent=name;
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);key(code,true)};
 b.onlostpointercapture=()=>key(code,false);$('keys').append(b);
}
window.addEventListener('keydown',e=>{
 if(!s||busy||dialog.open||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)||e.ctrlKey||e.altKey||e.metaKey)return;
 if(e.code==='Escape'&&map.big)return mapChange('expand');
 if(e.code==='KeyP'&&!e.repeat)return toggle();
 if(!o.auto&&keyDefs[e.code]){e.preventDefault();if(!e.repeat)key(e.code,true)}
});
window.addEventListener('keyup',e=>{if(keyDefs[e.code])key(e.code,false)});
window.addEventListener('blur',clearKeys);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&run)pause()});
let last=0,acc=0,prevHUD=-1,frames=0,second=0;
function frame(now){
 const dt=Math.max(0,Math.min(.35,(now-last)/1000));last=now;
 const changed=redraw||(!map.big&&view?.dirty);
 if(run){
  acc+=dt;
  try{
   while(acc>=1/60){
    tick(t,m,s,o,route,policy,keys);acc-=1/60;
    if(s.stop||s.parked){pause();signal(s.stop||'Đã tiếp đất.',5200);break}
   }
  }catch(e){s.stop=e.message;pause();signal(s.stop)}
  if(Math.hypot(s.x-track.at(-1)[0],s.y-track.at(-1)[1])>(m.walk?.04:1)){
   track.push([s.x,s.y]);if(track.length>6000)track.shift();
  }
  redraw=true;
 }else acc=0;
 if(redraw||changed){
  const p=power(o,m),ground=contact(o,p.mass,m.walk?.0018:.0024,true);
  if(m.walk||s.parked){s.sink=ground.sink;s.z=t.floor(s.x,s.y)+(m.walk?m.ground:.113)-s.sink}
  const scan=sense(t,s,o);
  if(view&&!map.big){view.draw(s,o,o.show?scan.beams:[],!run);compass(s.yaw,view.cam);frames++}
  if(changed||now-prevHUD>=100||!run){
   map.draw(s,route,track);
   $('height').textContent=Math.max(0,s.z-t.floor(s.x,s.y)).toFixed(m.walk?2:1);
   $('speed').textContent=Math.hypot(s.vx,s.vy,s.vz).toFixed(1);
   $('dist').textContent=s.distance.toFixed(m.walk?1:0);
   $('time').textContent=[Math.floor(s.time/60),Math.floor(s.time%60)].map(n=>String(n).padStart(2,'0')).join(':');
   $('battery').textContent=Math.max(0,100-s.energy*100/o.mah).toFixed(0);
   $('coords').textContent=o.gnss?t.coord(s.x,s.y).map((x,i)=>x.toFixed(5)+(i?'° E':'° N')).join(' · '):'GNSS tắt';
   $('engine').textContent=(o.auto?'AI · '+(s.way+1)+'/'+route.length:'Thủ công')+'  |  '+(s.amps??p.amps).toFixed(1)+' A';
   readings(s,m,o,scan,t,ground);prevHUD=now;
  }
  redraw=false;
 }
 if(now-second>=1000){
  $('fps').textContent=run&&!map.big?Math.round(frames*1000/(now-second))+' FPS':map.big?'WebGIS 2D':'WebGL 2';
  frames=0;second=now;
 }
 requestAnimationFrame(frame);
}
async function init(){
 const [a,model,bytes]=await Promise.all([readArea('halong'),sample('x450'),resource('./waypoint.onnx').then(r=>r.arrayBuffer())]);
 t=a;base=policy=checkPolicy(bytes);
 $('placeSelect').innerHTML=options(Object.fromEntries(Object.entries(areas).map(([key,row])=>[key,row[0]])),t.id);updatePlace();
 map=new MapPanel($('map'),mapChange);
 if($('render').getContext('webgl2',{antialias:true})){view=new Scene($('render'));view.area(t)}
 setModel(model);
 if(!view){
  $('place').style.zIndex='5';$('place').style.top='56px';$('keys').style.zIndex='5';$('keys').style.bottom='110px';
  mapChange('expand');signal('Không có WebGL 2. Đã mở bản đồ 2D.',7500);
 }
 frame(performance.now());$('splash').hidden=true;document.body.classList.add('ready');
}
init().catch(e=>{
 console.error(e);$('splash').innerHTML='<b>Không thể khởi tạo sân thử</b><p></p><button class="btn">Thử lại</button>';
 $('splash').querySelector('p').textContent=e.message;$('splash').querySelector('button').onclick=()=>location.reload();
});
