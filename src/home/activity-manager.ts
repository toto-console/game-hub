import {SHORTCUT,isInstalled,type LibraryApp} from '../library-data';
import type {GameAction} from '../game-action';

export const modes=['Automatic','Always Show Activity View','Classic Game Logo'] as const;
export const activityDefaults={enabled:true,information:true,remember:true,integrations:true,spoilers:false,achievements:true,playtime:true};
type Options=typeof activityDefaults;
type Observation={title:string;at:number;source:'Steam Rich Presence'};
export const overrides=["Use global setting",...modes] as const;
type Data={mode:typeof modes[number];options:Options;games:Record<number,typeof modes[number]>;history:Record<number,Observation>};
const fresh=():Data=>({mode:modes[0],options:{...activityDefaults},games:{},history:{}});
const listeners=new Set<()=>void>();
const notify=()=>listeners.forEach(fn=>fn());
export function onActivity(fn:()=>void){listeners.add(fn);return ()=>{listeners.delete(fn)}}
let owner='',data=fresh();
function account(host:any){
 const value=host?.App?.m_CurrentUser?.strSteamID;
 return typeof value==='string'&&/^7656119\d{10}$/.test(value)?value:'';
}
function read(host:any){
 const id=account(host);
 if(owner!==id){
  owner=id;data=fresh();
  if(id)try{
   const saved=JSON.parse(host.localStorage.getItem('gh-activities-v1-'+id)||'{}');
   for(const k of Object.keys(activityDefaults) as (keyof Options)[])if(typeof saved.options?.[k]==='boolean')data.options[k]=saved.options[k];
   for(const [key,value] of Object.entries(saved.games??{})){
    const mode=value==='Standard Game View'?modes[2]:value==='Activity View'?modes[1]:modes.find(m=>m===value);
    if(mode)data.games[Number(key)]=mode;
   }
   data.mode=modes.find(m=>m===saved.mode)??modes[0];
   for(const [key,value] of Object.entries<any>(saved.history??{})){
    const title=cleanPresence(value?.title);
    if(title&&value.source==='Steam Rich Presence'&&Number.isFinite(value.at))data.history[Number(key)]={title,at:value.at,source:value.source};
   }
  }catch{/* Storage unavailable or incompatible. */}
 }
 return data;
}
function save(host:any){
 if(owner&&owner===account(host))try{host.localStorage.setItem('gh-activities-v1-'+owner,JSON.stringify(data))}catch{/* Keep session preferences. */}
 notify();
}
export const activityOptions=()=>read(window).options;
export const activityMode=(id?:number)=>id===undefined?read(window).mode:read(window).games[id]??overrides[0];
export function setGlobalActivityMode(mode:typeof modes[number]){
 read(window).mode=mode;save(window);
}
export function setActivityMode(id:number,value:typeof overrides[number]){
 const state=read(window);
 if(value===overrides[0])delete state.games[id];else state.games[id]=value;
 save(window);
}
export function toggleActivity(key:keyof Options){
 const state=read(window);state.options={...state.options,[key]:!state.options[key]};save(window);
}
export function clearActivities(){read(window).history={};save(window)}
export function cleanPresence(raw:unknown){
 if(typeof raw!=='string')return;
 const s=raw.trim();
 if(!s||s.length>150||/^(?:#|https?:|steam:)|%[^%]+%|\{[^}]+\}|[\x00-\x1f]|\b(?:\d{1,3}\.){3}\d{1,3}\b|\b\d{17}\b/i.test(s))return;
 return s;
}
export function ownPresence(host:any){
 try{
  const store=host.g_FriendsUIApp?.FriendStore,self=store?.self??store?.m_self;
  const persona=self?.persona,id=Number(persona?.m_unGamePlayedAppID);
  if(!id||!account(host)||persona.m_steamid?.ConvertTo64BitString?.()!==account(host))return;
  const title=cleanPresence(self.current_game_rich_presence);
  if(title)return {id,title};
 }catch{/* No usable local persona on this build. */}
}
// No verified checkpoint launch on these PC builds. Never derive chapter
// progress from achievements or pass arbitrary presence strings to Steam.
type Adapter={platforms:string;versions:string;resume:'session';describe:(title:string)=>string|undefined};
export const adapters:Record<number,Adapter>={
 1778820:{platforms:'Steam PC',versions:'Localized status only',resume:'session',
  describe:title=>/^(?:in )?training(?: mode)?$/i.test(title)?'Training':/^(?:in )?story mode$/i.test(title)?'Story Mode':undefined}
};
function category(app:any){
 try{
  const has=(n:number)=>app.BHasStoreCategory?.(n);
  if(has(2)===true&&[1,9,27,36,37,38,39,47,48,49].every(n=>has(n)===false))return 'Single Player';
  if(has(1)===true&&has(2)===false)return 'Multiplayer';
 }catch{}
}
export function resolveActivity(host:any,app:LibraryApp,minutes:number|undefined,action:GameAction){
 const {options:o,games,history,mode}=read(host),id=app.appid;
 const running=action.kind==='running',resume=running&&typeof host.SteamClient?.Apps?.RaiseWindowForGame==='function';
 const remote=!running&&!isInstalled(app)&&app.per_client_data?.some(c=>c.clientid!=='0'&&c.installed)===true;
 const restricted=app.app_type===1&&(app.subscribed_to===false||(app as LibraryApp&{is_available_on_current_platform?:boolean}).is_available_on_current_platform===false);
 const available=running||action.kind==='downloads'||!restricted;
 const last=Math.max(app.rt_last_time_played||0,app.rt_last_time_locally_played||0);
 const live=running&&o.information?ownPresence(host):undefined;
 const now=live?.id===id?live.title:undefined;
 const past=!running&&o.remember?history[id]:undefined;
 const played=running||last>0||!!past||(minutes??0)>0;
 const preference=games[id]??mode;
 // History describes a past session. It never establishes a resume target.
 const historyView=preference===modes[1]&&played&&available&&isInstalled(app)&&action.kind==='play';
 const visible=o.enabled&&preference!==modes[2]&&(resume||historyView)&&(app.app_type===1||app.app_type===SHORTCUT);
 const title=o.information&&!o.spoilers?now??past?.title:undefined;
 const type=(title&&o.integrations?adapters[id]?.describe(title):undefined)??category(app);
 const date=last?new Date(last*1000).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}):undefined;
 const line=title?(running?'Current activity: ':'Last activity: ')+title:running?'Game running':date?'Last played: '+date:played?'Previously played':app.display_name;
 return {visible,played,running,resume,remote,available,line,type,date,observed:title&&past?.at,options:o,action,
  minutes:o.playtime&&minutes&&minutes>0?minutes:undefined};
}
export function startActivities(host:any){
 let last='',timer:ReturnType<typeof setTimeout>|undefined,disposed=false;
 const sample=()=>{
  timer=undefined;
  if(disposed)return;
  const state=read(host),o=state.options;
  const p=o.enabled&&o.information?ownPresence(host):undefined;
  const signature=JSON.stringify([owner,p]);
  if(last===signature)return;
  last=signature;
  if(!p||!o.remember){notify();return}
  state.history[p.id]={title:p.title,at:Date.now(),source:'Steam Rich Presence'};
  const ids=Object.keys(state.history).map(Number);
  if(ids.length>100)delete state.history[ids.sort((a,b)=>state.history[a].at-state.history[b].at)[0]];
  save(host);
 };
 const queue=()=>{if(!timer&&!disposed)timer=setTimeout(sample,200)};
 const stops:any[]=[];
 try{stops.push(host.g_FriendsUIApp?.FriendStore?.AddPersonaStateChangedCallback?.(queue))}catch{}
 try{stops.push(host.SteamClient?.GameSessions?.RegisterForAppLifetimeNotifications?.(queue))}catch{}
 sample();
 return ()=>{disposed=true;clearTimeout(timer);for(const sub of stops)try{if(typeof sub==='function')sub();else (sub?.Unregister??sub?.unregister)?.call(sub)}catch{}};
}
