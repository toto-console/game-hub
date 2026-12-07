import {useSyncExternalStore} from 'react';
import {parseDiscordState,steamcordAvailable,steamcordCall,subscribeSteamcord,type DiscordState} from './steamcord-adapter';

let snapshot:DiscordState|undefined;
const listeners=new Set<()=>void>();
let stop:(()=>void)|undefined;
function publish(next:DiscordState|undefined){
 if(next?.voice&&next.me){
  const persona=(window as any).g_FriendsUIApp?.FriendStore?.self?.persona;
  const hash=persona?.m_strAvatarHash;
  const me={...next.me,name:persona?.m_strPlayerName||'You',avatar:typeof hash==='string'&&/^[a-f0-9]{40}$/i.test(hash)?'https://avatars.steamstatic.com/'+hash+'_medium.jpg':undefined};
  const users=next.voice.users.map(user=>user.id===me.id?{...user,name:me.name,avatar:me.avatar}:user);
  if(!users.some(user=>user.id===me.id))users.push(me);
  next={...next,me,voice:{...next.voice,users}};
 }
 if(JSON.stringify(snapshot)===JSON.stringify(next))return;
 snapshot=next;listeners.forEach(fn=>fn());
}
function subscribe(listener:()=>void){
 listeners.add(listener);
 if(!stop){
  let live=true,revision=0,pending=false;
  const refresh=async()=>{
   if(pending)return;
   const current=revision;pending=true;
   try{
    const state=steamcordAvailable()?parseDiscordState(await steamcordCall('get_state')):undefined;
    if(live&&revision===current)publish(state);
   }catch{if(live&&revision===current)publish(undefined)}
   finally{pending=false}
  };
  const off=subscribeSteamcord((event,args)=>{
   if(event!=='state')return;
   try{const state=parseDiscordState(args[0]);revision++;publish(state)}catch{void refresh()}
  });
  void refresh();const timer=setInterval(refresh,4000);
  stop=()=>{live=false;off();clearInterval(timer);snapshot=undefined};
 }
 return ()=>{listeners.delete(listener);if(!listeners.size){stop?.();stop=undefined}};
}
function memberPicture(member:{id:string;avatar?:string}){
 return member.avatar??('https://cdn.discordapp.com/embed/avatars/'+String((BigInt(member.id)>>22n)%6n)+'.png');
}
export function watchCallMembers(notify:(name:string,joined:boolean,avatar:string)=>void){
 let previous:DiscordState|undefined;
 return subscribe(()=>{
  const next=snapshot,before=previous;
  previous=next;
  if(!next?.voice||!before?.voice||before.voice.id!==next.voice.id||before.me?.id!==next.me?.id)return;
  const oldUsers=new Map(before.voice.users.map(u=>[u.id,u])),newUsers=new Map(next.voice.users.map(u=>[u.id,u]));
  for(const u of newUsers.values())if(u.id!==next.me?.id&&!oldUsers.has(u.id))notify(u.name,true,memberPicture(u));
  for(const u of oldUsers.values())if(u.id!==next.me?.id&&!newUsers.has(u.id))notify(u.name,false,memberPicture(u));
 });
}
export const useDiscordParty=()=>useSyncExternalStore(subscribe,()=>snapshot);
