import {useEffect,useState,useRef} from 'react';
import type {Controls} from './Panel';
import {discordActivity,discordAvatar,steamcordCall,type DiscordUser} from './steamcord-adapter';

type Profile={id:string;username:string;global_name?:string;avatar?:string;banner?:string;bio?:string;mutual_guilds?:{name:string}[];mutual_friends_count?:number};

export function VoiceProfile({user,self,Button}:{user:DiscordUser;self:boolean;Button:Controls['Button']}){
 const [profile,setProfile]=useState<Profile>(),[profileError,setProfileError]=useState(false),[attempt,retry]=useState(0),[muted,setMuted]=useState<boolean>(),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const lock=useRef(false);
 useEffect(()=>{
  let live=true;
  void steamcordCall('get_profile',user.id).then(value=>{
   const result=value as Profile;
   if(result?.id!==user.id||!result.username)throw Error();
   if(live)setProfile(result);
  }).catch(()=>{if(live)setProfileError(true);});
  if(!self)void steamcordCall('get_local_mute',user.id).then(value=>{
   if(live&&typeof value==='boolean')setMuted(value);
  }).catch(()=>{if(live)setError('Player mute is unavailable.');});
  return ()=>{live=false;};
 },[user.id,self,attempt]);
 async function toggle(){
  if(lock.current||muted===undefined)return;
  lock.current=true;setBusy(true);setError('');
  try{
   await steamcordCall('set_local_mute',user.id,!muted);
   const actual=await steamcordCall('get_local_mute',user.id);
   if(actual!==!muted)throw Error();
   setMuted(actual);
  }catch{setError('Steamcord could not confirm the mute change.');}
  finally{lock.current=false;setBusy(false);}
 }
 const avatar=profile&&discordAvatar(profile.id,profile.avatar);
 const banner=profile&&discordAvatar(profile.id,profile.banner,'banners')?.replace('size=128','size=600');
 const activity=profile&&(discordActivity(profile)||user.activity);
 return <section className="gbs-party-member sc-profile" aria-label="Steamcord profile">
 <small>Steamcord profile</small>
 {profile?<>{banner&&<img className="sc-profile-banner" src={banner} alt=""/>}
 <div className="sc-profile-identity">{avatar?<img src={avatar} alt=""/>:<span aria-hidden>{(profile.global_name||profile.username).slice(0,1)}</span>}
 <div><strong>{profile.global_name||profile.username}{self?' · You':''}</strong><small>@{profile.username}</small></div></div>
 {activity&&<p>{activity}</p>}{profile.bio&&<p>{profile.bio}</p>}
 {!self&&!!profile.mutual_guilds?.length&&<p>Shared servers · {profile.mutual_guilds.map(g=>g.name).join(', ')}</p>}
 {!self&&!!profile.mutual_friends_count&&<p>Mutual friends · {profile.mutual_friends_count}</p>}</>:
 profileError?<><p role="status">Steamcord couldn’t load this profile.</p><Button className="gbs-button sc-row" onClick={()=>{setProfileError(false);retry(n=>n+1);}}>Retry profile</Button></>:<p role="status">Loading profile…</p>}
 {!self&&<Button className="gbs-button sc-row" disabled={busy||muted===undefined} onClick={()=>void toggle()}>{muted?'Unmute player':'Mute player for me'}</Button>}
 {error&&<p role="alert">{error}</p>}</section>;
}
