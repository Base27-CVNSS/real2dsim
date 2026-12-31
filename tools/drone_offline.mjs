// SPDX-License-Identifier: Apache-2.0
import {readFileSync as read, writeFileSync, readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {gzipSync} from 'node:zlib';
const dir=fileURLToPath(new URL('../site/drone/',import.meta.url));
const bytes=name=>read(resolve(dir,name)), text=name=>bytes(name).toString();
const url=(name,type)=>'data:'+type+';base64,'+bytes(name).toString('base64');
const license=['LICENSE-Lucide.txt','../../NOTICE','../../LICENSE','../../LICENSE-APACHE','../vendor/three/LICENSE.txt','../fonts/LICENSE-IBM-PLEX.txt','../robots/spotmicro/LICENSE'].map(name=>name+'\n'+text(name)).join('\n\n').replaceAll('<','&lt;');
const resources={},spot='../robots/spotmicro/';
const names=p=>readdirSync(resolve(dir,p)).map(file=>p+file);
for(const path of ['./x450.urdf','./waypoint.onnx',...names('./terrain/'),spot+'spotmicro.urdf',...names(spot+'meshes/')]){
 const raw=bytes(path);resources[path]=(path.endsWith('.dem')?raw:gzipSync(raw)).toString('base64');
}
const code=execFileSync('esbuild',['lab.js','--bundle','--minify','--platform=browser','--target=es2022','--legal-comments=inline'],{cwd:dir,encoding:'utf8',maxBuffer:8e6}).replaceAll('</script','<\\/script');
const css=text('lab.css').replace(/url\((\.\.\/fonts\/[^)]*)\)/g,(_,file)=>'url('+url(file,'font/woff2')+')');
const app=`
(async()=>{
 const resources=${JSON.stringify(resources)};
 const fetch=async name=>{
   if(!Object.hasOwn(resources,name)) throw new Error('Thiếu tài nguyên '+name);
   const data=Uint8Array.from(atob(resources[name]),ch=>ch.charCodeAt(0));
   if(name.endsWith('.dem'))return new Response(data);
   return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip')));
 };
 ${code}
})();`;
const html=text('index.html')
  .replace('<link rel="stylesheet" href="./lab.css">',()=>'<style>'+css+'</style>')
  .replace('<script type="module" src="./lab.js"></script>',()=>'<script>'+app+'</script>')
  .replaceAll('href="./x450.urdf"','href="'+url('x450.urdf','application/xml')+'"')
  .replaceAll('href="./waypoint.onnx"','href="'+url('waypoint.onnx','application/octet-stream')+'"')
  .replaceAll('./MG90S.png',url('MG90S.png','image/png'))
  .replaceAll('./SG90.png',url('SG90.png','image/png'))
  .replaceAll('../assets/components/mpu.webp',url('../assets/components/mpu.webp','image/webp'))
  .replaceAll('../index.html?lang=vi','https://base27-cvnss.github.io/real2dsim/site/?lang=vi')
  .replace('</body>',()=>'<pre hidden>'+license+'</pre></body>');
writeFileSync(process.argv[2]||'DroneLab-VN.html',html);
