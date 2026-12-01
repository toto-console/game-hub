import {callable} from '@decky/api';
import {Router} from '@decky/ui';
export const gamingBeta=JSON.parse('"__GAMEHUB_GAMING_BETA__"')==='enabled';
export type GamingStatus={state:string;record:{profile?:string;original?:string;applied?:string;console?:boolean;restoration?:string;error?:string};
 config:{profile:string;tile:boolean;console:boolean;games:Record<string,string>;ac:string;battery:string};
 startup?:{available?:boolean;enabled?:boolean};os:string;session:string;plans:Record<string,string>;source:string;game:string;recovery:string;supported:boolean;native:boolean};
let current:GamingStatus|undefined;
let token=false;
const listeners=new Set<()=>void>();
export const gamingSnapshot=()=>current;
export function subscribeGaming(fn:()=>void){listeners.add(fn);return ()=>{listeners.delete(fn)};}
export function runningId(){
 const foreground=(Router.WindowStore?.GamepadUIMainWindowInstance as {MainRunningAppID?:number|string}|undefined)?.MainRunningAppID;
 if(foreground)return String(foreground);
 const running=Router.RunningApps??[];
 return running.length===1?String(running[0].appid):'';
}
export async function gamingAction(action:string,value='',appid=''){
 const rpc=callable<[string,string,string],GamingStatus>('gaming_action');
 const next=await rpc(action,value,appid);
 current=next;token=['Active','Game running','Activating'].includes(next.state);
 listeners.forEach(fn=>fn());return next;
}
export function startGamingSession(){
 if(!gamingBeta)return ()=>{};
 let busy=false,disposed=false;
 void gamingAction('status').then(async s=>{if(!disposed&&s.startup?.enabled)await gamingAction('signin')}).catch(()=>{});
 const timer=setInterval(async()=>{
  if(!token||busy||disposed)return;
  busy=true;
  try{
   const alive=await callable<[string],boolean>('gaming_heartbeat')(runningId());
   if(!alive||current?.game!==runningId())await gamingAction('status');
  }catch{/* The independent guard restores the OS if contact is lost. */}
  finally{busy=false}
 },6000);
 return ()=>{disposed=true;clearInterval(timer);token=false;};
}
