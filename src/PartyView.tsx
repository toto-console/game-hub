import {Menu,MenuItem,showContextMenu} from '@decky/ui';
import {VoiceProfile} from './VoiceProfile';
import {useSpeakerPreference,toggleSpeakerPreference} from './speaker-preference';
import {MdHeadset, MdCallEnd, MdGroups, MdRecordVoiceOver} from 'react-icons/md';
import {useDiscordParty} from './discord-party';
import {discordActivity,snowflake,steamcordCall} from './steamcord-adapter';
import {T} from "./i18n";
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import type {Controls} from './Panel';
import type {SocialBridge,Friend} from './model';
import type {SteamVoiceAdapter,VoiceSnapshot,VoiceMember} from './voice';
import {PartyPicker} from './PartyPicker';
import type {GroupInfo,GroupOperation} from './groups';
import {usePartyFocus} from './party-focus';

function Mic({muted=false}:{muted?:boolean}){return <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/>{muted&&<path d="M2 2l20 20"/>}</svg>;}
function Portrait({member}:{member:{name:string;avatar?:string;speaking?:boolean;muted?:boolean;localMuted?:boolean}}){return <span className="gbs-party-avatar" data-speaking={!!member.speaking&&!member.muted&&!member.localMuted}>{member.avatar?<img src={member.avatar} alt=""/>:member.name.slice(0,2).toUpperCase()}</span>;}
export function usePartyState(adapter?:SteamVoiceAdapter){
 const [state,setState]=useState<VoiceSnapshot>();const [error,setError]=useState('');
 const read=()=>{try{if(adapter){setState(adapter.read());setError('');}}catch(e){setState(undefined);setError(e instanceof Error?e.message:'Steam voice is unavailable.');}};
 useEffect(()=>{if(!adapter)return;return adapter.subscribe(read);},[adapter]);
 return {state,error,read};
}
export function PartyView({bridge,controls,registerBack,onParent,onMessage,liveFriends,initialGroup,onGroupMessage,initialPlayers=[],initialHiddenCall=''}:{initialHiddenCall?:string;initialPlayers?:string[];initialGroup?:string;onGroupMessage:(id:string)=>void;liveFriends:boolean;bridge:SocialBridge;controls:Controls;registerBack:(fn:(()=>void)|undefined)=>void;onParent:()=>void;onMessage:(id:string)=>void}){
 const speakerOverlay=useSpeakerPreference();
 const discord=useDiscordParty(),call=discord?.voice;
 const [hiddenCall,hideCall]=useState(initialHiddenCall),[discordBusy,setDiscordBusy]=useState(false);
 useEffect(()=>{if(!call)hideCall('')},[call?.id]);
 const [discordMember,selectDiscordMember]=useState('');
 useEffect(()=>selectDiscordMember(''),[call?.id]);
 const showDiscord=!!call&&hiddenCall!==call.id&&!initialGroup&&!initialPlayers.length;
 const activityAccount=showDiscord?discord?.me?.id:undefined;
 const [presence,setPresence]=useState<{account:string;activities:Map<string,string>}>();
 const rosterIds=call?.users.map(u=>u.id).sort().join(',')??'';
 const profileCache=useRef(new Map<string,{activity:string;checked:number}>());
 useEffect(()=>{profileCache.current.clear();},[activityAccount]);
 useEffect(()=>{
  if(!activityAccount||!rosterIds)return;
  let active=true,busy=false;
  const ids=rosterIds.split(',').filter(snowflake);
  const cache=profileCache.current;
  for(const id of cache.keys())if(!ids.includes(id))cache.delete(id);
  const publish=()=>{if(active)setPresence({account:activityAccount,activities:new Map(ids.map(id=>[id,cache.get(id)?.activity??'']))});};
  const refresh=async()=>{
   if(busy)return;
   busy=true;
   const pending=ids.filter(id=>Date.now()-(cache.get(id)?.checked??0)>=60000);
   const worker=async()=>{
    while(active&&pending.length){
     const id=pending.shift()!;
     try{
      const person=await steamcordCall('get_profile',id) as {id?:string};
      if(active&&person?.id===id){cache.set(id,{activity:discordActivity(person),checked:Date.now()});publish();}
     }catch{/* A participant's unavailable profile does not block the other rows. */}
    }
   };
   try{await Promise.all([worker(),worker()]);}finally{busy=false;}
  };
  publish();void refresh();const timer=setInterval(refresh,15000);
  return ()=>{active=false;clearInterval(timer);};
 },[activityAccount,rosterIds]);
 const {Button,Group,Slider}=controls;const {state,error,read}=usePartyState(bridge.voice);
 const [view,setView]=useState<'list'|'details'|'member'|'audio'|'create'|'picker'|'group'|'options'>(initialPlayers.length?'picker':initialGroup?'group':'list');const [selected,setSelected]=useState<number>();const [friends,setFriends]=useState<Friend[]>([]);const [actionError,setError]=useState('');
 const audioParent=useRef<'list'|'details'>('list');
 const [groupId,setGroupId]=useState(initialGroup);const [players,setPlayers]=useState<string[]>(initialPlayers);const [inviteMode,setInviteMode]=useState(false);
 const [favorites,setFavorites]=useState<string[]>([]),[recent,setRecent]=useState<string[]>([]);
 const [groups,setGroups]=useState<GroupInfo[]>([]);const [operation,setOperation]=useState<GroupOperation>();
 const mounted=useRef(true);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 useEffect(()=>{const update=()=>{try{setGroups(bridge.groups?.list()??[]);setFavorites(bridge.groups?.favorites()??[]);setRecent(bridge.groups?.recent()??[]);setOperation(bridge.groups?.operation());}catch{setGroups([]);}};update();const timer=setInterval(update,750);return()=>clearInterval(timer);},[bridge]);
 const currentGroup=groups.find(g=>g.id===(groupId??state?.groupId));
 const asyncRun=(action:()=>Promise<unknown>)=>{setError('');void action().catch(e=>{if(mounted.current)setError(e instanceof Error?e.message:'Steam group request failed.');}).finally(()=>{if(mounted.current){read();try{setOperation(bridge.groups?.operation());}catch{/* Account unavailable. */}}});};
 const root=usePartyFocus(showDiscord?(discordMember?'discord-member':'discord'):view,controls.keyboard);const lastRow=useRef<number|undefined>(undefined);const lastAccount=useRef<string|undefined>(undefined);
 const run=(action:()=>void)=>{setError('');try{action();read();}catch(e){setError(e instanceof Error?e.message:'Steam could not complete this action.');}};
 useEffect(()=>{if(!liveFriends){setFriends([]);return;}const update=()=>{try{setFriends(bridge.readFriends().friends);}catch{setFriends([]);}};update();const timer=setInterval(update,5000);return()=>clearInterval(timer);},[bridge,liveFriends]);
 useEffect(()=>{if(lastAccount.current&&lastAccount.current!==state?.account){setSelected(undefined);setPlayers([]);setGroupId(undefined);setView('list');setError('');}lastAccount.current=state?.account;},[state?.account]);
 useLayoutEffect(()=>{registerBack(()=>{if(showDiscord&&discordMember)selectDiscordMember('');else if(showDiscord&&call)hideCall(call.id);else if(view==='audio')setView(audioParent.current);else if(view==='picker')setView(inviteMode?'group':'create');else if(view==='create'||view==='group')setView('list');else if(view==='member'||view==='options')setView('details');else if(view==='details')setView('list');else onParent();});return()=>registerBack(undefined);},[view,inviteMode,onParent,registerBack,showDiscord,discordMember,call?.id]);

 const member=state?.members.find(m=>m.id===selected);
 const busy=operation?.busy||state?.active||state?.state==='joining'||state?.state==='leaving';
 const native=()=>run(()=>bridge.openNative());
 const status=state?({idle:'No active party',joining:'Connecting to Steam voice…',connected:'Connected',leaving:'Leaving voice chat…',disconnected:'Voice chat ended',failed:'Connection needs attention'}[state.state]):'Steam voice unavailable';
 const choose=(m:VoiceMember)=>{lastRow.current=m.id;setSelected(m.id);setView('member');};
 const invoke=(fn:(v:SteamVoiceAdapter)=>void)=>run(()=>{if(!bridge.voice)throw Error('Open native Steam voice to continue.');fn(bridge.voice);});
 const choosing=view==='picker'||view==='create';
 const speakerToggle=<Button className="gbs-button" aria-pressed={speakerOverlay} onClick={toggleSpeakerPreference}><MdRecordVoiceOver aria-hidden/> In-game speaker overlay · {speakerOverlay?'On':'Off'}</Button>;
 if(showDiscord&&call){
  const person=call.users.find(u=>u.id===discordMember);
  const action=async(method:string)=>{
   if(discordBusy)return;setDiscordBusy(true);setError('');
   try{await steamcordCall(method)}catch(e){setError(e instanceof Error?e.message:'Discord call action failed')}
   finally{if(mounted.current)setDiscordBusy(false)}
  };
  const openParticipant=(id:string)=>{
   if(id!==discord.me?.id){selectDiscordMember(id);return;}
   const anchor=root.current?.querySelector<HTMLElement>('[data-party-self]')?.closest<HTMLElement>('.gbs-party-row');
   if(!anchor)return;
   showContextMenu(<Menu label={discord.me.name}>
    <MenuItem onSelected={toggleSpeakerPreference}>In-game speaker overlay · {speakerOverlay?'On':'Off'}</MenuItem>
    <MenuItem disabled={discordBusy} onSelected={()=>void action('toggle_mute')}>{discord.me.muted?'Unmute microphone':'Mute microphone'}</MenuItem>
    <MenuItem onSelected={()=>selectDiscordMember(id)}>View profile</MenuItem>
   </Menu>,anchor);
  };
  return <div className="gbs-party" data-view="discord" ref={root}><section className="gbs-party-card">
   <header className="gbs-party-heading"><Mic/><div><span className="gbs-label">Discord party voice chat</span><h2>{[call.guild,call.name].filter(Boolean).join(' · ')||'Discord call'}</h2></div></header>
   {discordMember?<>{person?<VoiceProfile key={person.id} user={person} self={person.id===discord.me?.id} Button={Button}/>:<p>This participant left the call.</p>}<Button className="gbs-button" onClick={()=>selectDiscordMember('')}>Back to participants</Button></>:<><h3>{call.users.length} connected {call.users.length===1?'participant':'participants'}</h3>
   <Group className="gbs-party-list">{call.users.map(u=>{const activity=u.activity||(presence?.account===activityAccount?presence?.activities.get(u.id):undefined);return <Button key={u.id} onClick={()=>openParticipant(u.id)} className="gbs-button gbs-party-row"><Portrait member={u}/><span><strong data-party-key={u.id} data-party-self={u.id===discord.me?.id?true:undefined}>{u.name}{u.id===discord.me?.id?' · You':''}</strong><small>{activity||(u.streaming?'Sharing their screen':u.camera?'Camera on':'In voice chat')}</small></span>{(u.muted||u.deafened)&&<span aria-label={u.deafened?'Deafened':'Microphone muted'}><Mic muted/></span>}</Button>})}</Group></>}
   {actionError&&<p role="alert">{actionError}</p>}</section><Group className="gbs-party-side">
   <Button className="gbs-button" disabled={discordBusy} onClick={()=>void action('toggle_deafen')}><MdHeadset aria-hidden/><span data-party-primary>{discord.me?.deafened?'Undeafen':'Deafen'}</span></Button>
   <Button className="gbs-button" disabled={discordBusy} onClick={()=>void action('disconnect_vc')}><MdCallEnd aria-hidden/>Leave Discord call</Button>
   <Button className="gbs-button" onClick={()=>hideCall(call.id)}><MdGroups aria-hidden/>All parties</Button></Group></div>;
 }
 return <div className="gbs-party" data-view={view} ref={root}>
  <section className="gbs-party-card"><header className="gbs-party-heading"><Mic muted={state?.micMuted===true}/><div><span className="gbs-label">Party voice chat</span><h2>{view==='list'?'Parties':view==='create'?'Start Party':view==='picker'?'Select Players':view==='group'?currentGroup?.name||'Steam group':state?.title||'Steam voice'}</h2></div>{!choosing&&state?.state!=='connected'&&<span className="gbs-party-status" role="status">{status}</span>}</header>
  {!choosing&&operation?.stage&&(operation.busy||operation.error)&&<p className="gbs-note" role="status">{operation.stage}{operation.error?` · ${operation.error}`:''}</p>}
  {!choosing&&!!operation?.invitations.length&&<div className="gbs-note"><Button className="gbs-button" disabled={operation.busy} onClick={()=>asyncRun(()=>bridge.groups!.refreshInvites())}>Refresh invitation status</Button>{operation.invitations.map(i=><p key={i.id}>{friends.find(f=>f.id===i.id)?.name||'Selected player'}: {i.status}</p>)}</div>}
  {(actionError||(!choosing&&(error||state?.error)))&&<p className="gbs-error" role="alert">{actionError||error||state?.error}</p>}
  {!choosing&&(state?.noMic||state?.denied)&&<p className="gbs-note" role="status">{state.denied?'Steam microphone access was denied. Check Steam voice settings.':'Steam reports no usable microphone for this call. Check the input device in Steam.'}</p>}
  {view==='create'?<Group className="gbs-party-list"><Button className="gbs-button gbs-party-row" onClick={()=>{setError('');setInviteMode(false);setView('picker');}}><span><strong>Steam group with selected friends</strong><small>Select several friends and create or reuse a Steam group.</small></span></Button><Button className="gbs-button gbs-party-row" onClick={()=>setView('list')}><span><strong>Use an existing Steam group</strong><small>Choose from Saved Groups below.</small></span></Button><p className="gbs-note">Access follows Steam group permissions. This is not a PSN Open or Closed Party, and existing group members may join its voice channels.</p></Group>:view==='picker'?<PartyPicker controls={controls} friends={friends} selected={players} setSelected={setPlayers} favorites={favorites} recent={recent}/>:view==='group'||view==='options'?<Group className="gbs-party-list"><h3>{currentGroup?.name||'Steam group'}</h3><p className="gbs-note">Steam group voice · {currentGroup?.count??0} group members. Membership and permissions are managed by Steam.</p>{currentGroup&&<><Button className="gbs-button" disabled={!!busy} onClick={()=>asyncRun(async()=>{await bridge.groups!.start(currentGroup.id);if(mounted.current)setView('details');})}>Start / Join Group Voice Chat</Button>{currentGroup.conversation&&<Button className="gbs-button" onClick={()=>onGroupMessage(currentGroup.conversation!)}>Group Messages</Button>}<Button className="gbs-button" disabled={!currentGroup.canInvite||!!operation?.busy} onClick={()=>{setGroupId(currentGroup.id);setInviteMode(true);setView('picker');}}>Invite Players</Button><h3>Known group members</h3>{currentGroup.members.map(m=><Button className="gbs-button gbs-party-row" key={m.id} onClick={()=>run(()=>bridge.openProfile(m.id))}><Portrait member={m}/><span data-party-key={m.id}>{m.name}</span></Button>)}</>}<Button className="gbs-button" onClick={native}>Open Steam group controls</Button></Group>:view==='list'?<Group className="gbs-party-list">
   <Button className="gbs-button gbs-party-row" disabled={!!busy||!bridge.groups} onClick={()=>setView('create')}><span data-party-key="start"><strong>＋ Start Party</strong><small>Select players for a Steam group voice party</small></span></Button>{speakerToggle}
   {call&&<Button className="gbs-button gbs-party-row" onClick={()=>hideCall('')}>{call.name||'Discord call'} · {call.users.length} connected</Button>}
   {state?.active&&<Button className="gbs-button gbs-party-row"  onClick={()=>setView('details')}><Mic/><span><strong>{state?.title}</strong><small>{status} · {state?.members.length??0} connected</small></span><span>›</span></Button>}
   {!!state?.incoming.length&&<h3>Incoming calls</h3>}{state?.incoming.map(c=><Button key={c.id} className="gbs-button gbs-party-row" disabled={!!busy} onClick={()=>invoke(v=>{v.accept(c.id);setView('details');})}>Join voice chat with {c.name}</Button>)}
   <h3>Friends available for voice chat</h3>{friends.filter(f=>f.state!=='offline').map(f=><Button key={f.id} className="gbs-button gbs-party-row" disabled={!!busy||!state?.capabilities.calls} onClick={()=>invoke(v=>{v.start(f.id);setView('details');})}><Portrait member={f}/><span data-party-key={f.id}><strong>{f.name}</strong><small>{f.game||f.state}</small></span><Mic/></Button>)}
   {!friends.length&&<p className="gbs-note">{liveFriends?'No available friends loaded. Open Steam Friends & Chat to check their status.':'Enable Steam friends in Game Hub settings to choose a friend here.'}</p>}
   <h3>Saved Groups</h3>{groups.map(g=><Button key={g.id} className="gbs-button gbs-party-row" onClick={()=>{setGroupId(g.id);setView('group');}}><Portrait member={g}/><span data-party-key={g.id}><strong>{g.name}</strong><small>{g.count} members · Steam group</small></span></Button>)}<h3>Accessible voice channels</h3>{state?.rooms.map(r=><Button key={r.id} className="gbs-button gbs-party-row" disabled={!!busy||!state.capabilities.groups} onClick={()=>invoke(v=>{v.join(r.id);setView('details');})}><Mic/><span><strong>{r.group}</strong><small>{r.name} · {r.count} in channel</small></span><span><T text="Join"/></span></Button>)}
   {!state?.rooms.length&&<p className="gbs-note">No accessible voice channels are loaded. Open a group in Steam to load its channels.</p>}
  </Group>:view==='member'?<section className="gbs-party-member">{member?<><Portrait member={member}/><h2>{member.name}{member.self?' · You':''}</h2>{member.muted&&<p>Microphone muted</p>}
   {!member.self&&Slider&&state?.capabilities.volume&&member.gain!==undefined&&<Slider label="Player volume" value={Math.round(member.gain*100)} max={200} onChange={n=>invoke(v=>v.volume(member.id,n/100))}/>}
   <Group className="gbs-party-actions">{!member.self&&state?.capabilities.localMute&&<Button className="gbs-button" onClick={()=>invoke(v=>v.localMute(member.id,!member.localMuted))}>{member.localMuted?'Unmute player':'Mute player for me'}</Button>}
   {!member.self&&<Button className="gbs-button" onClick={()=>run(()=>onMessage(member.steamid))}>Send Message</Button>}<Button className="gbs-button" onClick={()=>run(()=>bridge.openProfile(member.steamid))}>View Steam Profile</Button></Group>
  </>:<p className="gbs-note">This participant is no longer connected.</p>}<Button className="gbs-button" onClick={()=>setView('details')}>Back to party</Button></section>:view==='audio'?<section className="gbs-party-member"><h2>Audio settings</h2>
   {Slider&&state?.capabilities.output&&state.output!==undefined&&<Slider label="Steam voice output" value={Math.round(state.output*100)} max={400} onChange={n=>invoke(v=>v.output(n/100))}/>}
   <p className="gbs-note">{state?.pushToTalk===true?'Steam push-to-talk is enabled.':state?.pushToTalk===false?'Steam push-to-talk is off.':'Push-to-talk status unavailable.'} Device selection and microphone processing stay in Steam.</p><Button className="gbs-button" onClick={()=>run(()=>bridge.openVoiceSettings?bridge.openVoiceSettings():bridge.openNative())}>Steam voice settings</Button><Button className="gbs-button" onClick={()=>setView(audioParent.current)}><T text="Back"/></Button>
  </section>:<><div className="gbs-party-count">{state?.members.length??0} connected participants</div><Group className="gbs-party-list">{state?.members.map(m=><Button key={m.id} className="gbs-button gbs-party-row" onClick={()=>choose(m)}><Portrait member={m}/><span data-member={m.id} data-party-key={String(m.id)}><strong>{m.name}{m.self?' · You':''}</strong>{friends.find(f=>f.id===m.steamid)?.game&&<small>{friends.find(f=>f.id===m.steamid)?.game}</small>}</span>{(m.muted||m.localMuted)&&<span aria-label="Microphone muted"><Mic muted/></span>}</Button>)}{!state?.members.length&&<p className="gbs-note">{state?.state==='joining'?'Waiting for Steam to establish the voice connection.':'No connected participants.'}</p>}</Group></>}
  </section>
  <aside className="gbs-party-side"><Group className="gbs-party-actions">
   {view==='picker'?<Button className="gbs-button gbs-party-action" disabled={!players.length||!bridge.groups||!!operation?.busy||(!inviteMode&&!!busy)} onClick={()=>asyncRun(async()=>{if(!bridge.groups)return;if(inviteMode&&groupId){await bridge.groups.invite(groupId,players);if(mounted.current)setView('group');}else{const id=await bridge.groups.create(players);if(mounted.current){setGroupId(id);setView('details');}}})}><span data-party-primary>{operation?.busy?'Working…':inviteMode?'Invite Selected Players':'Create Party'}</span></Button>:<Button className="gbs-button gbs-party-action" onClick={()=>{audioParent.current=view==='list'?'list':'details';setView('audio');}}><span data-party-primary>Audio settings</span></Button>}
   {state?.groupId&&<><Button className="gbs-button gbs-party-action" onClick={()=>{setGroupId(state.groupId);setView('options');}}>More Options / Group Members</Button>{groups.find(g=>g.id===state.groupId)?.conversation&&<Button className="gbs-button gbs-party-action" onClick={()=>onGroupMessage(groups.find(g=>g.id===state.groupId)!.conversation!)}>Group Messages</Button>}</>}
   {state?.active&&state.capabilities.microphone&&state.micMuted!==undefined&&<Button className="gbs-button gbs-party-action" onClick={()=>invoke(v=>v.mute(!state.micMuted))}><Mic muted={state.micMuted}/>{state.micMuted?'Unmute microphone':'Mute microphone'}</Button>}
   {state?.active&&<Button className="gbs-button gbs-party-action" disabled={state.state==='leaving'} onClick={()=>invoke(v=>v.leave())}>{state.state==='joining'?'Cancel connection':'Leave Party'}</Button>}
   {view==='picker'&&<Button className="gbs-button gbs-party-action" onClick={()=>setView(inviteMode?'group':'create')}><T text="Back"/></Button>}
   {view!=='list'&&view!=='picker'&&<Button className="gbs-button gbs-party-action" onClick={()=>setView('list')}>All parties</Button>}
  </Group><p className="gbs-note">Voice stays connected when you change tabs or close Game Hub. Only Leave Party ends your call here.</p></aside>
 </div>;
}
