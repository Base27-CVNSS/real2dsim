// SPDX-License-Identifier: Apache-2.0
import {icon} from './icons.js';
import {servos,motors,motorURL,power} from './systems.js';
export const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
export const options=(pairs,value)=>Object.entries(pairs).map(([k,v])=>`<option value="${k}" ${k==value?'selected':''}>${esc(v)}</option>`).join('');
const spec=(a,b,cls='')=>`<div class="spec"><span>${a}</span><b class="${cls}">${b}</b></div>`;
const action=(id,label,ico)=>`<button class="btn" id="${id}" type="button">${icon(ico)}${label}</button>`;
const link=(url,title)=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${title} ↗</a>`;
const file=(id,title,accept,many='')=>`<label class="file">${icon('upload')}${title}<input type="file" id="${id}" accept="${accept}" ${many}></label>`;
export function controls(tab,m,o,net,custom,parked){
 const choice=(name,values,value=o[name])=>`<select data-bind="${name}">${options(values,value)}</select>`;
 const bool=(name,label)=>`<label>${label}<input type="checkbox" data-bind="${name}" ${o[name]?'checked':''}></label>`;
 const slider=(name,title,low,high,step,unit)=>`<label><span class="line"><span>${title}</span><output data-unit="${unit}">${o[name]} ${unit}</output></span><input data-bind="${name}" type="range" value="${o[name]}" min="${low}" max="${high}" step="${step}" style="--percent:${100*(o[name]-low)/(high-low)}%"></label>`;
 const number=(name,title,low,high,step=1)=>`<label>${title}<input type="number" required data-bind="${name}" value="${o[name]}" min="${low}" max="${high}" step="${step}"></label>`;
 const robots={x450:'Drone X450',spot:'SpotMicro',...(custom?{user:custom.rob.name}:{})};
 const selector=`<label>Mẫu robot<div class="custom">${icon(m.walk?'cube':'drone')}<b>${esc(robots[m.id])}</b>${choice('robot',robots,m.id)}${icon('down')}</div></label>`;
 const mode=`<div class="field">Chế độ điều khiển<div class="segments">
 <button type="button" id="auto" class="${o.auto?'chosen':''}">${icon('ai')}AI tự lái</button>
 <button type="button" id="manual" class="${!o.auto?'chosen':''}">${icon('hand')}Thủ công</button></div></div>`;
 const floor=`<label>Bề mặt tiếp xúc${choice('soil',{hard:'Nền cứng',firm:'Cát chặt',medium:'Cát vừa',loose:'Cát xốp'})}</label><div id="contact"></div>`;
 if(tab==='flight')return `<section>${selector}${mode}
  ${o.auto?'':'<small>W A S D di chuyển · Q E xoay'+(m.walk?'':' · Space lên · Shift xuống')+'</small>'}
  ${m.walk?'':slider('altitude',o.auto?'Độ cao mục tiêu':'Độ cao ban đầu',2,250,1,'m')}
  ${slider('speed',m.walk?'Tốc độ đi':'Tốc độ bay',m.walk?.1:1,m.walk?1:20,m.walk?.1:1,'m/s')}
  </section><section><h3>Môi trường</h3>
  <div class="segments weather">${[['dry','Nắng'],['wet','Mưa'],['snow','Tuyết']].map(([key,label])=>`<button type="button" data-weather="${key}" class="${o.weather===key?'chosen':''}">${icon(key)}${label}</button>`).join('')}</div>
  ${m.walk?floor:slider('wind','Gió từ phía tây',0,16,.5,'m/s')}
  ${bool('course','Vật cản thử nghiệm')}</section><section>
  ${action('mapOpen',m.walk?'Chỉnh lộ trình':'Chỉnh đường bay','map')}
  ${m.walk?'':action('land',parked?'Cất cánh':'Hạ cánh tại chỗ','down')+'<details><summary>Nền đáp và độ lún</summary>'+floor+'</details>'}</section>`;
 if(tab==='robot'){
  const r=m.rob;
  return `<section>${selector}
   <div>${spec('Mô hình',esc(r.name))}${spec('Liên kết / Khớp động',r.links.length+' / '+r.joints.length)}${spec('Khối lượng',m.mass.toFixed(3)+' kg')}</div>
   ${r.warn.length?'<p class="warn">'+r.warn.map(esc).join('<br>')+'</p>':'<p class="good">Đã đọc hình học và cây khớp.</p>'}
   ${m.id==='user'&&r.joints.length?`<details><summary>Thử chuyển động khớp</summary>${r.joints.map((j,i)=>`<label><span class="line">${esc(j.name)}<output>${m.q[i].toFixed(2)}</output></span><input data-joint="${i}" type="range" min="${j.lo}" max="${j.hi}" step=".001" value="${m.q[i]}"></label>`).join('')}</details>`:''}
   <label>Kiểu chuyển động khi nạp<select id="kind"><option value="air">Bay · Bốn động cơ</option><option value="walk">Chạy trên sàn</option></select></label>
   ${file('urdf','Nạp URDF và lưới','.urdf,.obj,.stl,.dae','multiple')}
   <small>Chọn cùng lúc một tệp URDF và các lưới STL, OBJ hoặc DAE. Tệp được xử lý tại máy.</small>
   <a href="./x450.urdf" download="x450.urdf">Tải mẫu X450.urdf ↓</a>
   </section><section><h3>Policy AI</h3><div>${spec('ONNX',esc(net))}${spec('Đầu vào → ra','10 → 3 · 20 Hz')}</div>
   ${mode}${file('policy','Nạp policy ONNX','.onnx')}
   <div class="row">${action('testPolicy','Chạy thử','play')}${action('basePolicy','Dùng mẫu','reset')}</div>
   <div id="prediction"></div>
   <small>Mạng mẫu học bám điểm đích trên dữ liệu tổng hợp. Chỉ dùng trong mô phỏng.</small>
   <a href="./waypoint.onnx" download="waypoint.onnx">Tải policy mẫu ↓</a>
   <details><summary>Quy ước đầu vào và đầu ra</summary>
   <p>Đầu vào [1,10] gồm sai số đích XYZ, vận tốc XYZ và khoảng cách Đông, Bắc, Tây, Nam. Đầu ra [1,3] là lệnh vận tốc chuẩn hóa giới hạn ±1. Trên sàn bỏ qua trục Z.</p>
   ${link('https://github.com/Base27-CVNSS/real2dsim/blob/main/site/drone/README.md','Xem công thức')}</details></section>`;
 }
 if(tab==='sensors')return `<section>${bool('show','Hiện tia quét 3D')}${bool('course','Vật cản thử nghiệm')}
  ${slider('range','Tầm quét LiDAR',10,240,5,'m')}
  <small>72 tia ngang cách nhau 5°. Tia cam chạm bề mặt, tia xanh chưa chạm. Sàn SpotMicro giới hạn 12 m.</small></section>
  <section>${[['lidar','LiDAR 360°'],['alt','Đo cao hướng xuống'],['imu','IMU · tư thế'],['gnss','GNSS · vị trí']].map(([key,label])=>bool(key,label)+'<div id="read-'+key+'"></div>').join('')}
  <p>Khung tọa độ ENU. <b style="color:#ff8780">X Đông</b> · <b style="color:#4dd79e">Y Bắc</b> · <b style="color:#7bb5ff">Z Lên</b></p>
  <small>Số đo lý tưởng, chưa cộng nhiễu. Tắt cảm biến bắt buộc sẽ chuyển sang thủ công.</small></section>`;
 return `<section><div id="peak"></div><div class="row">${action('bom','Linh kiện','cube')}${action('csv','BOM · CSV','download')}</div>
  ${m.walk?'':`<label>Động cơ × 4${choice('kv',Object.fromEntries(Object.entries(motors).map(([k,v])=>[k,'X2212 V3 · '+k+' KV · '+v.prop])))}</label>`}
  <div class="row"><label>Servo${choice('servo',Object.fromEntries(Object.entries(servos).map(([k,v])=>[k,v.name])))}</label>${number('count','Số servo',0,48)}</div>
  ${bool('lot','Giả định hàng lô')}${o.lot?slider('derate','Mô-men so với hãng',30,100,1,'%'):''}
  <div id="data"></div>
  <div class="row">${number('stall','Dòng khóa (A)',.2,12,.05)}${number('bec','BEC (A)',.5,100,.5)}</div>
  ${slider('load','Tải so với mô-men hãng',0,100,1,'%')}${slider('extra','Tải thêm',0,4500,50,'g')}
  <div class="row">${number('mah','Pin 3S (mAh)',500,30000,100)}${number('cRate','Mức xả (C)',1,150)}</div></section>
  <section><h3>Kết quả ước tính</h3><div id="power"></div>
  <small>Ước tính ở 11,1 V. Đỉnh theo bảng thử, chưa gồm xung quá áp. Đo trên phần cứng trước khi chọn mạch.</small></section>`;
}
export function readings(s,m,o,scan,t,ground){
 const all={
  contact:spec('Hệ số ma sát μ',ground.mu.toFixed(2))+spec('Lún khi tiếp đất',(ground.sink*1000).toFixed(1)+' mm')+spec('Lún hiện tại',(s.sink*1000).toFixed(1)+' mm'),
  'read-lidar':spec('Gần nhất',scan.nearest<scan.range?scan.nearest?.toFixed(2)+' m':'Ngoài tầm')+scan.d.map((v,i)=>spec(['Đông','Bắc','Tây','Nam'][i],(v===scan.range?'≥ ':'')+v.toFixed(2)+' m')).join(''),
  'read-alt':spec('Từ tâm robot',scan.down?.toFixed(2)+' m'),
  'read-imu':['roll','pitch','yaw'].map((key,i)=>spec(['Nghiêng','Chúi','Hướng'][i],(i===2?((s.yaw*180/Math.PI%360)+360)%360:s[key]*180/Math.PI).toFixed(1)+'°')).join(''),
  'read-gnss':t.coord(s.x,s.y).map((v,i)=>spec(i?'Kinh độ':'Vĩ độ',v.toFixed(6)+'°')).join('')
 };
 for(const [id,html] of Object.entries(all)){
  const el=document.getElementById(id);if(!el)continue;
  const next=id==='contact'?html:o[id.slice(5)]?spec('Trạng thái','Đang đo','good')+html:spec('Trạng thái','Đã tắt','warn');
  if(el.innerHTML!==next)el.innerHTML=next;
 }
}
const bec=p=>(Math.ceil(p.rail*100)/100).toFixed(2);
export function report(o,m){
 const el=document.getElementById('power');if(!el)return;
 const p=power(o,m),v=p.s;
 document.getElementById('peak').innerHTML=spec('Đỉnh ước tính',p.peakW.toFixed(0)+' W · '+p.peak.toFixed(1)+' A')+spec('Pin đầy · LiPo 3S','12,6 V')+spec('BEC dự phòng 25%',v.v+' V · ≥ '+bec(p)+' A')+(p.problems.length?'<p class="warn">'+p.problems.join(' ')+'</p>':'');
 document.getElementById('data').innerHTML=spec('Nguồn servo',v.v+' V')+spec('Mô-men khóa',v.kgcm.toFixed(2)+' kgf·cm')+spec('Không tải',v.sec+' s/60°')+
 spec('Mô-men yêu cầu',p.torque.toFixed(2)+' kgf·cm')+spec('Tốc độ theo tải',(v.v0*(1-p.utilization)).toFixed(2)+' rad/s')+
 '<small>'+(o.lot?'Giả định hàng lô chưa đo. Chỉnh hệ số và dòng khóa theo mẫu thực tế.':'Mô-men và tốc độ theo hãng. '+(o.servo==='high'?'Dòng khóa hãng 1,4 A, không ghi điện áp đo. Giá trị nhập bên dưới sẽ được dùng để tính.':'Dòng khóa giả định, có thể chỉnh.'))+'</small>'+
 link('https://towerpro.com.tw/product/'+v.page+'/','TowerPro')+(!m.walk?' · '+link(motorURL,'SunnySky'):'');
 el.innerHTML=spec('Tổng khối lượng',p.mass.toFixed(2)+' kg')+
 (m.walk?'':spec('Lực đẩy / trọng lượng',p.thrust.toFixed(2)+' ×')+spec('Dòng lớn nhất bảng thử',p.m.amps.at(-1)+' A/motor'))+
 spec('Pin danh định / đầy','11,1 / 12,6 V')+spec('Tải ước tính',p.amps.toFixed(2)+' A · '+p.watts.toFixed(1)+' W')+
 spec('Đỉnh theo bảng thử',p.peak.toFixed(1)+' A · '+p.peakW.toFixed(0)+' W')+spec('Dòng tải servo',p.servoRun.toFixed(2)+' A')+spec('Servo khóa đồng thời',p.servoPeak.toFixed(2)+' A')+
 spec('BEC +25% dự phòng',v.v+' V · ≥ '+bec(p)+' A')+spec('Dùng 80% pin',p.thrust<=1&&!m.walk?'Không thể treo':p.minutes.toFixed(1)+' phút')+
 '<p class="'+(p.problems.length?'warn':'good')+'">'+(p.problems.join(' ')||'Trong giới hạn tải đã nhập.')+'</p>';
}
function parts(m,o){
 const p=power(o,m),{s,m:prop}=p;
 return [
  [m.rob.name,1,'Khung robot'],
  ...(!m.walk?[
   ['SunnySky X2212 V3',4,o.kv+' KV · 3S',motorURL,'https://sunnyskyusa.com/cdn/shop/products/3_67323daa-e756-4611-8934-741607943055_800x.jpg?v=1580917372'],
   [prop.prop,4,'Cánh theo bảng thử, cần đối chiếu chiều CW/CCW'],
   ['ESC',4,'3S · '+prop.esc+' A, kiểm tra xung và tản nhiệt']]:[]),
  ...(o.count?[[s.name,o.count,s.v+' V · '+o.stall+' A/servo'+(o.lot?' · hàng lô giả định '+o.derate+'%':''),'https://towerpro.com.tw/product/'+s.page+'/',s.photo],
   ['BEC servo',1,'Đầu vào hỗ trợ 3S đầy 12.6 V · ra '+s.v+' V ≥ '+bec(p)+' A · đã chọn '+o.bec+' A']]:[]),
  ['LiPo 3S',1,o.mah+' mAh · '+o.cRate+' C'],['Bộ điều khiển',1,'Nguồn logic riêng · ngân sách điện tử 4 W'],
  ...(o.imu?[['MPU-6050',1,'IMU · GY-521','https://commons.wikimedia.org/wiki/File:GY-521_MPU-6050_Module_3_Axis_Gyroscope_%2B_Accelerometer_0487.jpg','../assets/components/mpu.webp']]:[]),
  ...(o.lidar?[['LiDAR 360°',1,'Tầm mô phỏng '+(m.walk?Math.min(o.range,12):o.range)+' m']]:[]),
  ...(o.gnss?[['GNSS',1,'Thu tọa độ WGS 84']]:[]),...(o.alt?[['Cảm biến đo cao',1,'Hướng xuống']]:[])
 ];
}
export function partsHTML(m,o){
 return '<p>Danh sách mẫu theo cấu hình đã chọn. Xác minh kích thước, nguồn và đầu nối trước khi mua.</p>'+
 parts(m,o).map(([name,n,note,url,pic])=>`<div class="${pic?'photo':''}">${pic?`<a href="${url}" target="_blank" rel="noopener"><img src="${pic}" referrerpolicy="no-referrer" alt="Xem ảnh tại nguồn"></a>`:''}<div><b>${n} × ${esc(name)}</b><small>${esc(note)}</small>${url?link(url,name==='MPU-6050'?'Ảnh Nevit Dilmen · CC BY-SA 3.0':'Ảnh và thông số hãng'):''}</div></div>`).join('')+
 '<small>Ảnh động cơ và MG996R cần Internet. SG90 và MG90S của Luiz Augusto Souza de Mesquita (CC0). Ảnh GY-521 được thu nhỏ, đặt nền trắng bởi real2Dsim.</small>'+action('csv2','Xuất BOM · CSV','download');
}
export function saveCSV(m,o){
 const quote=x=>'"'+String(x??'').replace(/^[\s]*[=+@-]/,"'$&").replaceAll('"','""')+'"';
 const csv=[['Linh kiện','Số lượng','Thông số tham khảo','Nguồn'],...parts(m,o).map(r=>[r[0],r[1],r[2],r[3]])].map(r=>r.map(quote).join(',')).join('\r\n');
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));
 a.download='DroneLab-BOM.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}
