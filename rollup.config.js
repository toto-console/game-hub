import './scripts/build-store.mjs';
import {createHash} from 'node:crypto';
import deckyPlugin from '@decky/rollup';
import {readFileSync,readdirSync} from 'node:fs';
const config=deckyPlugin();
config.output.sourcemap=false;
config.plugins.push({
 name:'welcome-wallpapers',
 generateBundle(_,bundle){
  // Bind the exact sources and generated theme to the emitted JS.
  const files=['package.json','package-lock.json','rollup.config.js','tsconfig.json','scripts/build-store.mjs',
   ...['src','store-theme'].flatMap(dir=>readdirSync(dir,{recursive:true,withFileTypes:true})
    .filter(entry=>entry.isFile()).map(entry=>entry.parentPath+'/'+entry.name))];
  const hash=data=>createHash('sha256').update(data).digest('hex');
  const stamp=Object.fromEntries(files.map(file=>[file.replaceAll('\\','/'),hash(readFileSync(file))]));
  const entry=Object.values(bundle).find(x=>x.type==='chunk'&&x.isEntry);
  stamp['dist/index.js']=hash(entry.code);
  this.emitFile({type:'asset',fileName:'build-inputs.json',source:JSON.stringify(stamp)});

  const folder=new URL('./src/home/wallpapers/',import.meta.url);
  for(const name of readdirSync(folder).filter(file=>file.endsWith('.webp'))){
   this.emitFile({type:'asset',fileName:'assets/welcome/'+name,source:readFileSync(new URL(name,folder))});
  }
 }
});
export default config;
