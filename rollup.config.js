import deckyPlugin from '@decky/rollup';
import {readFileSync,readdirSync} from 'node:fs';
const config=deckyPlugin();
config.output.sourcemap=false;
config.plugins.push({
 name:'welcome-wallpapers',
 generateBundle(){
  const folder=new URL('./src/home/wallpapers/',import.meta.url);
  for(const name of readdirSync(folder).filter(file=>file.endsWith('.webp'))){
   this.emitFile({type:'asset',fileName:'assets/welcome/'+name,source:readFileSync(new URL(name,folder))});
  }
 }
});
export default config;
