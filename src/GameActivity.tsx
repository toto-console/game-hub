import {createScrollAxis} from './home/scroll-engine';
import {consoleMotion} from './home/console-motion';
import {accountOf,setPin} from './trophy-ledger';
import {activityOptions,ownPresence,onActivity} from './home/activity-manager';
import {useRevealHidden,setRevealHidden,visibleAchievement} from './achievement-visibility';
import {ActivityGlyph} from './ActivityGlyph';
import {readGameAchievements} from './achievements';
import {T} from "./i18n";
import {motionAllowed} from './focus-motion';
import {useEffect,useLayoutEffect,useRef,useState,type CSSProperties} from 'react';
import type {Controls} from './Panel';
import {focusControl} from './navigation';
import {loadGameActivity,suspendCapability,type GameActivityData,type ActivityAchievement} from './game-activity-adapter';
export function useGameActivity(id?:number){
 const [state,setState]=useState<{id?:number;data?:GameActivityData;error?:string}>({id});
 useEffect(()=>{let cancelled=false;setState({id});const update=()=>{if(id)loadGameActivity(id).then(data=>{if(!cancelled)setState({id,data});},()=>{if(!cancelled)setState({id,error:'Game information is unavailable.'});});};update();const timer=id?window.setInterval(()=>{if(!document.hidden)void readGameAchievements(window,id,false,true).catch(()=>{});},60000):undefined;const changed=(e:Event)=>{if((e as CustomEvent).detail===id)update();};window.addEventListener('gh-trophy-saved',changed);return()=>{cancelled=true;window.clearInterval(timer);window.removeEventListener('gh-trophy-saved',changed);};},[id]);
 return state.id===id?state:{id};
}
export function GameAsset({sources,className,style,lazy=false}:{sources:string[];className?:string;style?:CSSProperties;lazy?:boolean}){
 const key=sources.join('|'),[failure,setFailure]=useState({key,index:0});const index=failure.key===key?failure.index:0;
 return sources[index]?<img key={sources[index]} src={sources[index]} className={className} style={style} alt="" draggable={false} loading={lazy?'lazy':'eager'} decoding="async" onError={()=>setFailure({key,index:index+1})}/>:null;
}
export function GameActivity({controls,data,error,title,resume,exitGame,toDock,onModal}:{controls:Controls;data?:GameActivityData;error?:string;title:string;resume:()=>void;exitGame?:()=>void|Promise<void>;toDock:()=>void;onModal:(open:boolean)=>void}){
 const {Button,Group}=controls,root=useRef<HTMLDivElement>(null),row=useRef<HTMLDivElement>(null);
 const showHidden=useRevealHidden();
 const [,refresh]=useState(0);
 useEffect(()=>onActivity(()=>refresh(v=>v+1)),[]);
 const prefs=activityOptions(),presence=prefs.enabled&&prefs.information&&!prefs.spoilers?ownPresence(window):undefined;
 const current=presence&&presence.id===data?.game.id?presence.title:undefined;
 const icon=data?.game.icon;
 const emblem=<GameAsset className="ga-emblem" sources={[...(icon?[icon]:[]),...(data?.covers??[])]}/>;
 const [tracking,setTracking]=useState<Record<string,boolean>>({});
 const [message,setMessage]=useState('');
 const [options,setOptions]=useState(false),[detail,setDetail]=useState<ActivityAchievement>();
 const tracked=detail&&(tracking[detail.id]??detail.pinned);
 const toggleTrack=()=>{
  if(!data||!detail)return;
  if(!setPin(accountOf(window),data.game.id,detail.id,!tracked)){setMessage('Unable to change tracking. You can track up to five trophies.');return}
  setMessage('');setTracking(v=>({...v,[detail.id]:!tracked}));
 };

 const [confirmExit,setConfirmExit]=useState(false),[exitError,setExitError]=useState('');const exiting=useRef(false);const [exitPending,setExitPending]=useState(false);
 const selectedRef=useRef(0),returnIndex=useRef(0),restoring=useRef(false),restoreFrame=useRef(0),scroll=useRef(0),latest=useRef({options,detail,confirmExit});latest.current={options,detail,confirmExit};
 const [axis]=useState(()=>createScrollAxis('x',consoleMotion.scrollRate.x,motionAllowed));
 const cards=()=>Array.from(row.current?.querySelectorAll<HTMLElement>('.ga-card')??[]);
 const reveal=(el:HTMLElement|undefined)=>{
  const list=row.current;
  if(!el||!list||restoring.current)return;
  const margin=list.clientWidth*.035;
  // Project the settled position without reading any animating dimensions.
  const unit=(list.ownerDocument.defaultView?.innerWidth??list.clientWidth)/100;
  const start=(.8+19.65*selectedRef.current)*unit;
  const left=start-margin,right=start+22.6*unit+margin;
  const x=axis.destination(list);
  if(left<x)axis.to(list,left);
  else if(right>x+list.clientWidth)axis.to(list,right-list.clientWidth);
 };
 const focus=(n:number)=>{const list=cards(),index=Math.max(0,Math.min(list.length-1,n));selectedRef.current=index;const el=list[index];focusControl(el);};
 const close=()=>{const index=returnIndex.current,top=scroll.current;axis.stop();restoring.current=true;setOptions(false);setConfirmExit(false);setExitError('');setDetail(undefined);onModal(false);cancelAnimationFrame(restoreFrame.current);restoreFrame.current=requestAnimationFrame(()=>{restoreFrame.current=requestAnimationFrame(()=>{focus(index);if(row.current)row.current.scrollLeft=top;restoring.current=false;});});};
 const openOptions=()=>{returnIndex.current=selectedRef.current;scroll.current=row.current?.scrollLeft??0;setOptions(true);onModal(true);};
 const show=(a:ActivityAchievement)=>{setMessage("");returnIndex.current=selectedRef.current;scroll.current=row.current?.scrollLeft??0;setDetail(data?.achievements.find(row=>row.id===a.id)??a);onModal(true);};
 useEffect(()=>{const el=row.current;if(!el)return;const Resize=el.ownerDocument.defaultView?.ResizeObserver;if(!Resize)return;const observer=new Resize(()=>{const active=el.ownerDocument.activeElement as HTMLElement;if(active?.matches('.ga-card')&&el.contains(active))reveal(active);});observer.observe(el);return()=>observer.disconnect();},[]);
 useEffect(()=>()=>{cancelAnimationFrame(restoreFrame.current);axis.stop();onModal(false);},[]);
 useLayoutEffect(()=>{if(!options&&!detail)return;const f=requestAnimationFrame(()=>focusControl(root.current?.querySelector<HTMLElement>('.ga-popover button,.ga-detail button')));return()=>cancelAnimationFrame(f);},[options,detail,confirmExit]);
 useEffect(()=>{const el=root.current;if(!el)return;const handle=(e:Event)=>{
  const key=e as KeyboardEvent,d=(e as CustomEvent).detail,menu=e.type==='vgp_onmenu'||key.key==='ContextMenu',back=e.type==='vgp_oncancel'||key.key==='Escape';
  if(e.type==='vgp_onsecondaryaction' && !latest.current.options && !latest.current.detail && (e.target as Element)?.closest?.('.ga-game')){
   e.preventDefault();e.stopImmediatePropagation();if(!d?.is_repeat)resume();return;
  }
  const direction=e.type==='vgp_ondirection'?d?.button:({ArrowUp:9,ArrowDown:10,ArrowLeft:11,ArrowRight:12} as Record<string,number>)[key.key];
  if(!menu&&!back&&!direction&&key.key!=='Tab')return;e.preventDefault();e.stopImmediatePropagation();
  if((menu||back)&&(key.repeat||d?.is_repeat))return;
  if(back){if(latest.current.confirmExit){setConfirmExit(false);setExitError('');return;}if(latest.current.options||latest.current.detail)close();else toDock();return;}
  if(latest.current.options||latest.current.detail){if(menu)return;const buttons=Array.from(el.querySelectorAll<HTMLElement>('.ga-popover button:not(:disabled),.ga-detail button:not(:disabled)'));const index=buttons.indexOf(el.ownerDocument.activeElement as HTMLElement);focusControl(buttons[Math.max(0,Math.min(buttons.length-1,index+(direction===9||direction===11||key.shiftKey?-1:1)))]);return;}
  if(menu){if(selectedRef.current===0)openOptions();else {const a=data?.achievements[selectedRef.current-1];if(a)show(a);}return;}
  if(direction===10){toDock();return;}if(direction===9)return;focus(selectedRef.current+(direction===11||key.shiftKey?-1:1));
 };const track=(e:Event)=>{if(restoring.current)return;const card=(e.target as HTMLElement).closest<HTMLElement>('.ga-card');const n=card?cards().indexOf(card):-1;if(n>=0){selectedRef.current=n;if(e.type==="focusin")reveal(card!);}};
 for(const t of ['keydown','vgp_onsecondaryaction','vgp_ondirection','vgp_oncancel','vgp_onmenu'])el.addEventListener(t,handle,true);for(const t of ['focusin','vgp_onfocus'])el.addEventListener(t,track,true);
 return()=>{for(const t of ['keydown','vgp_onsecondaryaction','vgp_ondirection','vgp_oncancel','vgp_onmenu'])el.removeEventListener(t,handle,true);for(const t of ['focusin','vgp_onfocus'])el.removeEventListener(t,track,true);};},[data,controls,resume,toDock]);
 return <div ref={root} className="gcc-game-zone" onContextMenu={e=>{if((e.target as HTMLElement).closest('.ga-game')){e.preventDefault();openOptions();}}}>
  <div ref={row} className="ga-carousel" inert={options||!!detail}><Group horizontal className="ga-track">
   <Button className={`gcc-card ga-card ga-game${options?' ga-origin':''}`} onClick={resume} aria-label={title+' — Resume'}><div className="ga-game-art"><GameAsset sources={data?.covers??[]} className="ga-cover"/><div className="ga-shade"/>
    {emblem}<span className="ga-state">{current?'In progress':'Now playing'}</span>
    <div className="ga-copy"><small>{title}</small><strong>{current||'Resume Game'}</strong></div></div><span className="ga-resume" aria-hidden="true"><ActivityGlyph action="resume"/><T text="Resume"/></span></Button>
   {data?.achievements.map(a=>visibleAchievement(a,showHidden)).map((a,i)=><Button key={a.id} className={`gcc-card ga-card ga-achievement${detail?.id===a.id?' ga-origin':''}`} onClick={()=>{selectedRef.current=i+1;show(a)}} aria-label={`${a.name} · ${a.done?'Unlocked':'Locked'}`}>
    {emblem}
    <div className="ga-medallion">{a.done&&a.image?<GameAsset sources={[a.image]}/>:<svg viewBox="0 0 64 64" aria-hidden="true" fill="currentColor">
     <path d="M16 7h27v3h10q0 19-15 22l-5 5v8l5 7H21l5-7v-8l-5-5Q6 29 6 10h10Zm0 8h-5q1 8 7 10Zm27 0-2 10q6-2 7-10Z" fillRule="evenodd"/>
     {!a.done&&<path d="M44 45v-4a8 8 0 0 1 16 0v4h2v15H42V45Zm4 0h8v-4a4 4 0 0 0-8 0Zm3 11h2v-3a2.5 2.5 0 1 0-2 0Z" fillRule="evenodd"/>}</svg>}</div>
    <div className="ga-copy"><small>{(tracking[a.id]??a.pinned)?'Tracked · ':''}{a.done?'Unlocked · ':''}{a.grade?a.grade+' trophy':'Achievement'}</small><strong>{a.name}</strong></div>
   </Button>)}
  </Group></div>
  {(error||data?.warning||data&&!data.achievements.length)&&<p className="ga-status">{error||data?.warning||'No achievements reported for this game.'}</p>}
  {options&&<section className="ga-popover" aria-label={confirmExit?'Confirm exit game':'Game options'}>{confirmExit?<><p>Exit {title}? This ends the session. Unsaved progress may be lost. It does not suspend the game.</p><Button className="gcc-utility" onClick={()=>{setConfirmExit(false);setExitError('');}}><T text="Cancel"/></Button><Button className="gcc-utility" disabled={exitPending} onClick={async()=>{if(exiting.current||!exitGame)return;exiting.current=true;setExitPending(true);setExitError('');try{await exitGame();}catch(e){if(root.current)setExitError(e instanceof Error?e.message:'Exit Game failed.');}finally{exiting.current=false;if(root.current)setExitPending(false);}}}>{exitPending?'Exiting…':'Exit Game'}</Button>{exitError&&<p role="alert">{exitError}</p>}</>:<><Button className="gcc-utility" onClick={resume}>Resume</Button><button type="button" className="gcc-utility" disabled aria-describedby="ga-suspend-reason">Suspend</button>{exitGame&&<Button className="gcc-utility" onClick={()=>setConfirmExit(true)}>Exit Game…</Button>}<p id="ga-suspend-reason">{suspendCapability.reason}</p></>}</section>}
  {detail&&<section className="ga-detail" aria-label="Achievement details">{visibleAchievement(detail,showHidden).image&&<img src={visibleAchievement(detail,showHidden).image} alt=""/>}<small>{detail.done?'Unlocked':'Locked'} · {detail.grade?detail.grade+" trophy":"Achievement"}</small><h2>{visibleAchievement(detail,showHidden).name}</h2><p>{visibleAchievement(detail,showHidden).description}</p>{detail.hidden&&detail.secret&&<Button className="gcc-utility" onClick={()=>setRevealHidden(!showHidden)}>{showHidden?"Hide hidden details":"Reveal hidden details"}</Button>}{detail.unlocked>0&&<p>Unlocked {new Date(detail.unlocked*1000).toLocaleDateString()}</p>}{detail.current!==undefined&&detail.max!==undefined&&detail.max>0&&<p>{detail.current} / {detail.max}</p>}{detail.rarity!==undefined&&<p>{detail.rarity.toFixed(1)}% of players</p>}{data&&<Button className="gcc-utility" onClick={toggleTrack}>{tracked?"Stop tracking":"Track trophy"}</Button>}{message&&<p role="status">{message}</p>}<Button className="gcc-utility" onClick={close}><T text="Back"/></Button></section>}
 </div>;
}
export const gameActivityCSS=`
#game-hub-control-center[data-game=true]{background:linear-gradient(130deg,#22303d,#11131b)!important;backdrop-filter:none!important}
#game-hub-control-center[data-live-game=true]{background:var(--ga-live-shade)!important}
#game-hub-control-center[data-live-game=true] .ga-background,#game-hub-control-center[data-live-game=true] .ga-background-shade{display:none}
.FullModalOverlay:has(#game-hub-control-center[data-live-game=true]) .ModalOverlayBackground{background:transparent!important;backdrop-filter:none!important;animation:none!important;transition:none!important}
#game-hub-control-center .ga-background{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center;pointer-events:none;z-index:-2}
#game-hub-control-center .ga-background-shade{position:absolute;inset:0;pointer-events:none;z-index:-1;background:var(--ga-cinematic-shade)}
body:has(#game-hub-control-center) .ghd-clock{visibility:hidden}
body:has(.ghd-home-row) #game-hub-control-center[data-live-game=false][data-game=true]{background:linear-gradient(180deg,rgba(5,12,23,.50),rgba(5,12,23,.43) 48%,rgba(3,8,15,.90))!important}
body:has(.ghd-home-row) #game-hub-control-center[data-live-game=false] :is(.ga-background,.ga-background-shade){display:none}
#game-hub-control-center[data-game] .gcc-cards{left:3.45%;top:32%!important;width:96.55%;height:50.6%;overflow:visible}
#game-hub-control-center .gcc-game-zone{position:relative;width:100%;height:100%}
#game-hub-control-center .ga-carousel{box-sizing:border-box;width:100%;height:calc(100% + 6vh);overflow-x:auto;overflow-y:hidden;scrollbar-width:none;padding:1vh 0 6vh .8vw;scroll-behavior:auto;position:relative}
#game-hub-control-center .ga-carousel::-webkit-scrollbar{display:none}
#game-hub-control-center .ga-track{display:flex!important;align-items:flex-end!important;gap:.9vw!important;height:100%;width:max-content;padding-right:8vw}
#game-hub-control-center[data-game] .ga-track .ga-card{box-sizing:border-box;flex:none!important;width:calc(18.75vw + 3.85vw * var(--cc-expand,0))!important;height:calc(37vh + 11.3vh * var(--cc-expand,0))!important;padding:0!important;text-align:left!important;transform:none!important}

#game-hub-control-center[data-game] .ga-track .ga-game{overflow:visible!important}

#game-hub-control-center .ga-emblem{position:absolute;top:1.4vh;left:.8vw;width:2.5vw;height:2.5vw;object-fit:cover;border-radius:.38vw}
#game-hub-control-center .ga-state{position:absolute;top:39%;left:1.35vw;font-size:1vw;font-weight:500;border:1px solid #fffb;background:#080d1570;padding:.45vh .85vw}
#game-hub-control-center .ga-medallion{position:absolute;inset:19% 25% 35%;display:grid;place-items:center;background:#c5cdec09;border-radius:1vw}
#game-hub-control-center .ga-medallion :is(img,svg){position:absolute;width:64%;height:74%;object-fit:contain}
#game-hub-control-center .ga-cover{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.9}
#game-hub-control-center .ga-shade{position:absolute;inset:0;background:linear-gradient(0deg,#07121df7 0%,#07121dd9 29%,#07121d48 68%,#07121d08)}
#game-hub-control-center .ga-game-art{position:absolute;inset:0;border-radius:inherit;overflow:hidden}
#game-hub-control-center .ga-resume{position:absolute;top:100%;right:0;display:flex;align-items:center;gap:.4em;padding:.5vh .35vw;color:white;font-size:clamp(12px,1.25vw,3vh);line-height:1.25;opacity:0;pointer-events:none;transition:opacity 100ms ease}
#game-hub-control-center .ga-controller-glyph{display:inline-grid;place-items:center;width:1.4em;height:1.4em;font-weight:bold;line-height:1}
#game-hub-control-center .ga-resume-button{background:#fff;color:#000;border-radius:50%;font-family:Arial,sans-serif;font-weight:700;text-shadow:none}
#game-hub-control-center .ga-controller-glyph img{display:block;width:100%;height:100%;object-fit:contain}
#game-hub-control-center .ga-carousel:not([inert]) .ga-game[data-gh-focus] .ga-resume{opacity:1;pointer-events:auto;transition-duration:155ms}
#game-hub-control-center .ga-game .ga-cover{object-position:center bottom;width:22.6vw;height:48.3vh;inset:auto auto 0 50%;transform:translateX(-50%)}
#game-hub-control-center .ga-game .ga-shade{background:linear-gradient(0deg,#07121d 0%,#07121de0 22%,transparent 70%)}
#game-hub-control-center .ga-copy{position:absolute;bottom:2.2vh;left:1.35vw;right:1vw;display:flex;flex-direction:column;gap:.7vh}
#game-hub-control-center .ga-card .ga-copy :is(strong,small){font-size:1.21vw;line-height:1.25;color:#d3d5da;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#game-hub-control-center .ga-card .ga-copy strong{font-size:1.49vw;color:white;font-weight:600}
#game-hub-control-center .ga-popover{position:absolute;z-index:4;left:18%;top:0;width:14.6vw;padding:.45vw;background:#142431f5;border:1px solid #cbdaee66;border-radius:.85vw;box-shadow:0 8px 25px #0006}
#game-hub-control-center .ga-popover .gcc-utility{display:block!important;width:100%!important;padding:.7vw .9vw!important;font-size:1.4vw!important;border:1px solid transparent!important;border-radius:.2vw!important}
#game-hub-control-center .ga-popover .gcc-utility:focus,#game-hub-control-center .ga-popover .gbs-focus{border-color:white!important;outline:none!important;box-shadow:inset 0 0 8px #b3d7ff55!important;background:#b3d7ff18!important}
#game-hub-control-center .ga-popover .gcc-utility:disabled{opacity:.5!important}
#game-hub-control-center .ga-popover p{font-size:.73vw;color:#bec7d4;line-height:1.3;padding:.1vw .7vw;margin:.5vh 0}
#game-hub-control-center .ga-detail{position:fixed;inset:12% 28% 14%;overflow:auto;z-index:5;padding:2.2vw;background:#161921fa;border:1px solid #cfdeef80;border-radius:1vw;color:white}
#game-hub-control-center .ga-detail img{width:6vw;height:6vw;object-fit:contain;display:block;margin-bottom:2vh}
#game-hub-control-center .ga-detail h2{font-size:2vw;margin:1vh 0}#game-hub-control-center .ga-detail p{font-size:1.1vw}#game-hub-control-center .ga-detail small{font-size:1vw;color:#bac7d6}
#game-hub-control-center .ga-status{position:absolute;right:4vw;top:100%;max-width:55vw;font-size:1vw;color:#c4cfdd}
#game-hub-control-center[data-game] .gcc-dock{left:19.75%;right:19.75%;top:89%!important;height:9%}
#game-hub-control-center .gcc-dock-item>.ga-dock-cover{position:absolute;inset:26%;width:48%!important;height:48%!important;object-fit:cover;border-radius:16%;pointer-events:none}
#game-hub-control-center[data-game] .gcc-dock-label{font-size:1.5vw;max-width:16vw;overflow:hidden;text-overflow:ellipsis}
#game-hub-control-center .ga-options-hint{position:absolute;right:2.8%;bottom:3.5%;display:flex;gap:.5vw;align-items:center;font-size:1.3vw;color:white;pointer-events:none}
#game-hub-control-center .ga-options-hint svg{width:1.7vw;height:1.3vw}

#game-hub-control-center[data-game] .gcc-header{top:4%;right:4.3%}
#game-hub-control-center[data-game] .gcc-header time{font-size:1.87vw}
#game-hub-control-center[data-game] .gcc-dock .gcc-dock-item>svg{width:1.7vw!important;height:1.7vw!important}
#game-hub-control-center[data-game] .gcc-dock-label{bottom:96%;font-size:1.12vw}
#game-hub-control-center[data-game] .ga-options-hint{bottom:4.5%!important;font-size:1.08vw}
#game-hub-control-center .ga-resume{padding-top:1.8vh}
#game-hub-control-center .ga-detail .gcc-utility{margin:.5vw 0!important;padding:.6vw 1vw!important;font-size:1.25vw!important;border-radius:.35vw!important;background-color:#ffffff0a!important}
`;
