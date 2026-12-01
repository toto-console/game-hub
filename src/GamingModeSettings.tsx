import {LoadingSurface} from './LoadingSurface';
import {useEffect,useRef,useState,useSyncExternalStore} from 'react';
import {MdSportsEsports} from 'react-icons/md';
import {Navigation} from '@decky/ui';
import {callable} from '@decky/api';
import type {Controls} from './Panel';
import {gamingAction,gamingSnapshot,runningId,subscribeGaming} from './gaming-session';

type Sample={total?:number;idle?:number;used?:number;ram?:number};
type Dashboard={hardware:{cpu?:string;gpu?:string[];edition?:string;version?:string;displays?:string[]};
 sample:Sample;apps:{pid:number;name:string}[]};
export function GamingModeSettings({controls:{Button},display,audio,close}:{controls:Controls;display:()=>void;audio:()=>void;close:()=>void}){
 const state=useSyncExternalStore(subscribeGaming,gamingSnapshot);
 const [error,setError]=useState(''),[busy,setBusy]=useState(''),[confirm,setConfirm]=useState(''),[dash,setDash]=useState(false),[monitor,setMonitor]=useState(false);
 const [data,setData]=useState<Dashboard>(),[cpu,setCPU]=useState<number>(),last=useRef<Sample>({});
 useEffect(()=>{let active=true;const poll=()=>{void gamingAction('status').catch(e=>active&&setError(String(e)))};poll();const id=setInterval(poll,4000);return()=>{active=false;clearInterval(id)}},[]);
 useEffect(()=>{if(!dash)return;let active=true,pending=false;last.current={};setCPU(undefined);
 const read=async()=>{if(pending)return;pending=true;try{const next=await callable<[boolean],Dashboard>('gaming_dashboard')(monitor);if(!active)return;
 const a=next.sample,b=last.current;if(a.total&&b.total&&a.total>b.total)setCPU(Math.round(100*(1-((a.idle||0)-(b.idle||0))/(a.total-b.total))));
 last.current=a;setData(next);}catch(e){if(active)setError(String(e))}finally{pending=false}};
 void read();const id=monitor?setInterval(()=>void read(),2500):undefined;return()=>{active=false;clearInterval(id)}},[dash,monitor]);
 async function act(action:string,value='',after?:()=>void){
  if(busy)return;setError('');setBusy(action==='enable'?'Applying session settings':action==='restore'?'Restoring original settings':'Saving preferences');
  try{await gamingAction(action,value,runningId());setConfirm('');after?.()}catch(e){setError(String(e))}finally{setBusy('')}
 }
 const row=(label:string,click:()=>void)=><Button key={label} disabled={!!busy} className="gcc-utility gcc-setting-row" onClick={click}>{label}</Button>;
 if(!state)return <>{error?<p role="alert">{error}</p>:<LoadingSurface label="Reading Gaming Mode settings"/>}</>;
 const c=state.config,active=['Active','Game running'].includes(state.state),names=Object.keys(state.plans);
 const cycle=(value:string,items:string[])=>items[(items.indexOf(value)+1)%items.length];
 const game=runningId();const inGame=!!Number(game);
 const choose=(label:string,key:string,value:string,items:string[])=>row(label+' Â· '+(value||'Off'),()=>void act(key,cycle(value,items)));
 return <section className="gh-gaming"><style>{`
 .gh-gaming{padding:0 .45rem 1rem}.gh-gaming h3{margin:1em 0 .35em}.gh-gaming p{margin:.35em 0 .8em;line-height:1.45}.gh-gaming header{display:flex;align-items:center;gap:.65em;font-size:1.25em}
 .gh-gaming aside{padding:.9em;background:#182334;border-radius:.7em}.gh-gaming .gcc-utility:focus-visible{outline:2px solid white}
 `}</style><header><MdSportsEsports/> Gaming Mode Â· {state.state==='Disabled'?'Off':state.state}</header>
 <p>{state.session} Â· {state.source} power</p>
 {busy&&<LoadingSurface size="screen" label={busy}/>}
 {error&&<p role="alert">{error}</p>}
 {confirm==='enable'?<aside><h3>Enable this gaming session?</h3><p>Power profile: {c.profile}. This changes the PCâ€™s active power plan for the session. Console Lock: {c.console?'On':'Off'}. Exit here to restore your previous plan. A lost connection triggers recovery after 45 seconds.</p>
 {row('Confirm activation',()=>void act('enable'))}{row('Cancel activation',()=>setConfirm(''))}</aside>:
 active?row('Exit Gaming Mode',()=>void act('restore')):state.supported?row('Enable Gaming Mode',()=>setConfirm('enable')):<p>{state.native?'SteamOS is managing performance through Gamescope.':'A supported power service and standalone recovery interpreter are required.'}</p>}
 {state.record.restoration&&<p>{state.record.restoration}</p>}
 <h3>Performance</h3>
 {state.supported&&choose('Session profile','profile',c.profile,[...names,'Custom'])}
 <p>{c.profile==='Custom'?'Custom uses the original system plan; game and power-source overrides are optional.':({Balanced:'Windows or Linux balances power use and responsiveness.',Performance:'Requests the available high-performance system plan.', 'Power Saving':'Requests the available energy-saving system plan.'}[c.profile]||'Profile unavailable on this device.')}</p>
 {state.supported&&choose('When plugged in','ac',c.ac,['',...names])}
 {state.supported&&choose('On battery','battery',c.battery,['',...names.filter(n=>n!=='Performance')])}
 {inGame&&state.supported&&choose('This game','game',c.games[game]||'',['',...names])}
 {state.native&&row('SteamOS performance controls',()=>Navigation.OpenQuickAccessMenu(5))}
 <h3>Console experience</h3>
 {state.os.toLowerCase().includes('windows')&&<><p>Console Lock returns focus from the desktop or taskbar to Big Picture where Windows allows it. Games, sign-in windows, Start, Alt+Tab and accessibility shortcuts stay available. Ctrl+Alt+Shift+F10 exits a locked session.</p>
 {!active&&row('Console Lock Â· '+(c.console?'On':'Off'),()=>c.console?void act('console','off'):setConfirm('lock'))}
 {confirm==='lock'&&<aside>{row('Allow desktop focus recovery',()=>void act('console','on'))}{row('Cancel Console Lock',()=>setConfirm(''))}</aside>}</>}
 {(state.startup?.available||state.startup?.enabled)&&row('Start in Gaming Mode · '+(state.startup.enabled?'On':'Off'),()=>state.startup?.enabled?void act('startup','off'):setConfirm('startup'))}
 {confirm==='startup'&&<aside><p>At your next Windows sign-in, open Steam Big Picture using the registered Steam installation. The Beta applies your session profile once Decky and Game Hub are ready. This adds a current-user startup entry. You can disable it here.</p>{row('Allow sign-in startup',()=>void act('startup','on'))}{row('Cancel startup change',()=>setConfirm(''))}</aside>}
 {row('Control Center shortcut Â· '+(c.tile?'On':'Off'),()=>void act('tile',c.tile?'off':'on'))}
 <h3>System</h3>{row('Gaming dashboard',()=>setDash(!dash))}{row('Display settings',display)}{row('Audio settings',audio)}
 {dash&&<aside><h3>Dashboard</h3><p>{data?.hardware.edition} {data?.hardware.version} Â· {data?.hardware.cpu}</p><p>{data?.hardware.gpu?.join(' Â· ')}</p><p>{data?.hardware.displays?.join(' Â· ')}</p>
 {row('System monitor Â· '+(monitor?'On':'Off'),()=>setMonitor(!monitor))}
 {monitor&&<p>CPU {cpu===undefined?'samplingâ€¦':cpu+'%'} Â· Memory {data?.sample.used??'â€”'} / {data?.sample.ram??'â€”'} GB</p>}
 {inGame&&row('Return to running game',close)}
 <h3>Background applications</h3>{data?.apps.length===0&&<p>No supported discretionary apps with visible windows.</p>}
 {data?.apps.map(app=>row('Manage '+app.name+' Â· '+app.pid,()=>setConfirm('app:'+app.pid)))}
 {confirm.startsWith('app:')&&<><p>Closing the application may interrupt playback, downloads or unsaved work. Its own save prompts still apply.</p>
 {['switch','close'].map(op=>row(op==='close'?'Request graceful close':'Switch to window',async()=>{try{const apps=await callable<[string,number],Dashboard['apps']>('gaming_app')(op,Number(confirm.slice(4)));setData(d=>d&&({...d,apps}));setConfirm('')}catch(e){setError(String(e))}}))}
 {row('Cancel application action',()=>setConfirm(''))}</>}</aside>}
 <h3>Recovery</h3>{row('Restore original settings',()=>void act('restore'))}
 {typeof (window as any).SteamClient?.Window?.Minimize==='function'&&row('Return to Desktop',()=>void act('restore','',()=>{close();(window as any).SteamClient.Window.Minimize()}))}
 <p>Independent recovery after first activation: {state.recovery}. Ctrl+Alt+Delete remains available. Windows sign-in and the desktop shell are unchanged.</p></section>;
}
