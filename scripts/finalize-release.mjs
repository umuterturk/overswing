// Assemble deterministic complete offline cache from the exact emitted Vite files.
import {existsSync,readdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {resolve,relative,join,sep} from 'node:path';
import {createHash} from 'node:crypto';
const out=resolve(process.argv[2]||'dist'),mode=process.argv[3]||'site';
if(!['site','standalone'].includes(mode))throw Error('Mode must be site or standalone');
if(!existsSync(out))throw Error('Build output does not exist: '+out);
const entry=mode==='standalone'?'index.html':'overswing.html';
if(mode==='standalone'){
  rmSync(join(out,'reports'),{force:true,recursive:true});
  rmSync(join(out,'manifest.webmanifest'),{force:true});
  rmSync(join(out,'icon.svg'),{force:true});
  // Legacy contact sheets were replaced with individual rival portraits.
  for (const sheet of ['infernal-01-06.webp','infernal-07-12.webp'])
    rmSync(join(out,'enemies',sheet),{force:true});
}else{
  const manifestPath=join(out,'overswing.webmanifest');
  const manifest=JSON.parse(readFileSync(manifestPath,'utf8'));
  manifest.start_url='./'+entry;
  manifest.id='./overswing';
  writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+'\n');
}
function list(dir){
  return readdirSync(dir,{withFileTypes:true}).flatMap(item=>
    item.isDirectory()?list(join(dir,item.name)):[join(dir,item.name)]);
}
const files=list(out).filter(path=>!path.endsWith('.map')&&
  path!==join(out,'sw.js')&&
  !relative(out,path).split(sep).includes('reports'))
  .map(path=>({path:relative(out,path).split(sep).join('/'),contents:readFileSync(path)}))
  .sort((a,b)=>a.path.localeCompare(b.path));
if(!files.some(f=>f.path===entry))throw Error('Missing offline entry '+entry);
if(!files.some(f=>f.path==='overswing.webmanifest'))throw Error('Missing PWA manifest');
const digest=createHash('sha256');
for(const file of files){digest.update(file.path);digest.update(file.contents);}
const version=digest.digest('hex').slice(0,16);
const precache=Object.fromEntries(files.map(file=>[
  './'+file.path,createHash('sha256').update(file.contents).digest('base64')
]));
const worker=readFileSync(new URL('../src/release/worker.js',import.meta.url),'utf8');
const sw=`// Generated release last-flame-cache-${version}
const OFFLINE_ENTRY=${JSON.stringify('./'+entry)};
const PRECACHE=${JSON.stringify(precache)};
${worker}`;
writeFileSync(join(out,'sw.js'),sw);
console.log(`Offline release: ${mode}, ${files.length} assets, cache ${version}`);
