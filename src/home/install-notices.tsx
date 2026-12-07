import {toaster} from '@decky/api';
import {downloadSource} from '../downloads-live';
import {isInstalled} from '../library-data';
import {openProductLibrary} from './native-library';

const active=new Map<number,()=>void>();
export function stopInstallNotices(){for(const stop of active.values())stop();active.clear()}
export function installNotice(id:number,title:string,art:string|undefined,message:string){
 try{toaster.toast({title,body:message,logo:art?<img alt="" src={art}/>:undefined,onClick:()=>openProductLibrary(id)})}catch{/* Notifications may be disabled. */}
}
export function watchInstall(id:number,title:string,art:string|undefined){
 active.get(id)?.();
 const owner=(window as any).App?.m_CurrentUser?.strSteamID;
 let last='',seen=false,unsubscribe:(()=>void)|undefined;
 const stop=()=>{unsubscribe?.();active.delete(id)};
 const refresh=()=>{
  if(owner!==(window as any).App?.m_CurrentUser?.strSteamID){stop();return}
  const rows=downloadSource.getSnapshot().rows.filter(r=>r.appid===id);
  const item=rows.find(r=>r.section!=='completed'&&r.section!=='uploads');
  const app=(window as any).appStore?.GetAppOverviewByAppID(id);
  const ready=seen&&!item&&rows.some(r=>r.section==='completed')&&app&&isInstalled(app);
  const next=ready?'Ready to play':item?.error?'Installation failed':item?.status==='Paused'?'Download paused':item?'Download started':'';
  if(item)seen=true;
  if(next&&next!==last){last=next;installNotice(id,title,art,next)}
  if(ready||seen&&!item&&!rows.length)stop();
 };
 active.set(id,stop);unsubscribe=downloadSource.subscribe(refresh);refresh();
 return stop;
}
