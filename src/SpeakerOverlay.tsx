import {useEffect,useRef,useState} from 'react';
import {callable} from '@decky/api';
import {useDiscordParty} from './discord-party';

type Speaker={id:string;name:string;avatar?:string};
type Composition={AddMinimumCompositionStateRequest:(mode:number,label:string)=>void;RemoveMinimumCompositionStateRequest:(mode:number,label:string)=>void};
const nativeUpdate=()=>callable<[speakers:Speaker[],active:boolean],void>('update_party_speakers');
export function SpeakerOverlay({windows,composition}:{windows:boolean;composition?:Composition}){
 const party=useDiscordParty(),latest=useRef(party);latest.current=party;
 const [speakers,setSpeakers]=useState<Speaker[]>([]);
 useEffect(()=>{
  const held=new Map<string,{speaker:Speaker;until:number}>();
  let previous='[false,[]]',retryAt=0,lastSent=0,session='',pending=false,disposed=false;
  const send=windows?nativeUpdate():undefined;
  const tick=()=>{
   const state=latest.current,call=state?.voice,now=Date.now();
   const current=call?.id??'';
   if(current!==session){session=current;held.clear();}
   if(current&&call){
    const me=state?.me;
    const member=me&&call.users.find(user=>user.id===me.id);
    const participants=me?[...call.users.filter(user=>user.id!==me.id),{
     ...me,speaking:me.speaking||!!member?.speaking,muted:me.muted||!!member?.muted,deafened:me.deafened||!!member?.deafened
    }]:call.users;
    const present=new Set(participants.map(user=>user.id));
    for(const user of participants){
     if(user.muted||user.deafened){held.delete(user.id);continue;}
     if(user.speaking){
      const {name,avatar}=user;
      held.set(user.id,{speaker:{id:user.id,name,avatar},until:now+750});
     }
    }
    for(const [id,value] of held)if(!present.has(id)||value.until<=now)held.delete(id);
   }
   const next=Array.from(held.values(),v=>v.speaker),encoded=JSON.stringify([!!current,next]);
   if(send){
    if(pending||now<retryAt||(encoded===previous&&(!current||now-lastSent<3000)))return;
    pending=true;
    void send(next,!!current).then(()=>{previous=encoded;lastSent=now;},()=>{retryAt=Date.now()+1000;}).finally(()=>{pending=false;if(disposed)void send([],false).catch(()=>{});});
   }else if(encoded!==previous){previous=encoded;setSpeakers(next);}
  };
  tick();const timer=setInterval(tick,120);
  return ()=>{disposed=true;clearInterval(timer);if(send&&!pending)void send([],false).catch(()=>{});};
 },[windows]);
 const visible=speakers.length>0;
 useEffect(()=>{
  if(!visible||!composition)return;
  const label='Game Hub party speakers';
  composition.AddMinimumCompositionStateRequest(1,label);
  return ()=>composition.RemoveMinimumCompositionStateRequest(1,label);
 },[visible,composition]);
 if(windows||!visible)return null;
 return <aside aria-label="Party speakers" style={{position:'fixed',right:'2vw',top:'15vh',zIndex:2147483600,pointerEvents:'none',display:'grid',gap:6}}>
 {speakers.map(person=><div key={person.id} style={{display:'flex',alignItems:'center',gap:10,borderRadius:24,padding:'5px 16px 5px 5px',background:'rgba(15,18,25,.92)',color:'white'}}>{person.avatar?<img src={person.avatar} alt="" width="32" height="32" style={{borderRadius:'50%',outline:'2px solid white'}}/>:<span>{person.name.slice(0,1)}</span>}{person.name}</div>)}
 </aside>;
}
