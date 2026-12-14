import {useLayoutEffect,useRef,useState,useEffect} from 'react';
import {MdPlayArrow,MdPause,MdReplay10,MdForward10,MdVolumeOff,MdVolumeUp,MdVolumeDown,MdFullscreenExit,MdClosedCaption} from 'react-icons/md';
import {focusControl,focusNavigation} from '../navigation';
import {movedPointer} from './pointer-intent';
import {StoreAction} from './StoreAction';
import {Playback,type Session,type Preferences,type MediaItem} from './store-playback';
export {mediaItems} from './store-playback';
export type {MediaItem} from './store-playback';

export function Thumbnail({item,index,fallback,open}:{item:MediaItem;index:number;fallback?:string;open:()=>void}){
 const [broken,setBroken]=useState(false);
 const src=broken?fallback:item.thumb;
 return <StoreAction noFocusRing data-media={index} aria-label={item.name} className={'cs-control '+(item.video?'cs-trailer-preview':'')} focusClassName="cs-focus"
  onMouseMove={e=>{
   // Steam can replay a stationary pointer as the new page slides under it.
   // Hover must never scroll a clipped thumbnail into view.
   const tile=e.currentTarget,pane=tile.closest('.cs-scroll');
   if(!pane||!movedPointer(e)||tile.ownerDocument.activeElement===tile)return;
   const rect=tile.getBoundingClientRect(),view=pane.getBoundingClientRect();
   if(rect.top>=view.top-1&&rect.bottom<=view.bottom+1)focusNavigation(tile);
  }} onActivate={open}>
  {src?<img src={src} alt="" onError={()=>setBroken(true)}/>:item.name}
  {item.video&&<b><MdPlayArrow/></b>}
 </StoreAction>;
}
const time=(n:number)=>Number.isFinite(n)?Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0'):'–:––';
const action=(label:string,fn:()=>void,content:React.ReactNode=label)=>
 <StoreAction noFocusRing aria-label={label} title={label} className="cs-control" focusClassName="cs-focus" onActivate={fn}>{content}</StoreAction>;

function Player({session,close,prefs,save}:{session:Session;close:()=>void;prefs:Preferences;save:(p:Preferences)=>void}){
 const {video:v,stream:h}=session;
 const [visible,show]=useState(true),[,tick]=useState(0);
 const timeout=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 const wake=()=>{show(true);clearTimeout(timeout.current);timeout.current=setTimeout(()=>show(false),3200)};
 const root=useRef<HTMLDivElement>(null);
 useLayoutEffect(()=>{
  const el=root.current!;
  focusControl(el.querySelector<HTMLElement>('.cs-control'));wake();
  const refresh=()=>tick(i=>i+1);
  const events=['timeupdate','pause','playing','ended','volumechange','progress','durationchange'];
  events.forEach(k=>v.addEventListener(k,refresh));
  el.addEventListener('vgp_ondirection',wake,true);
  return()=>{clearTimeout(timeout.current);events.forEach(k=>v.removeEventListener(k,refresh));el.removeEventListener('vgp_ondirection',wake,true)};
 },[v]);
 const toggle=()=>{wake();if(v.paused)void v.play().catch(()=>show(true));else v.pause()};
 const jump=(t:number)=>{if(Number.isFinite(v.duration))v.currentTime=Math.min(v.duration,Math.max(0,t));wake()};
 const volume=(level:number,muted=false)=>{
  v.volume=Math.max(0,Math.min(100,level))/100;v.muted=muted;
  save({...prefs,volume:Math.round(v.volume*100),muted});wake();
 };
 const heights=[0,...new Set(h?.levels.map(l=>l.height).filter(Boolean).sort((a,b)=>a-b)??[])];
 const buffered=v.buffered.length?v.buffered.end(v.buffered.length-1):0;
 return <div ref={root} role="dialog" aria-modal="true" aria-label={session.item.name} className="cs-viewer cs-cinema"
  data-show={visible||v.paused} onMouseMove={wake} onFocus={wake} onClick={wake} onKeyDown={e=>{wake();if(e.key===' '){e.stopPropagation();e.preventDefault();toggle()}}}>
  <div className="cs-film-panel">
   <div>{session.item.name}</div>
   <div className="cs-timeline">{time(v.currentTime)}
    <div onClick={e=>{const r=e.currentTarget.getBoundingClientRect();jump((e.clientX-r.left)/r.width*v.duration)}}>
     <i style={{width:(buffered/v.duration*100||0)+'%'}}/><i style={{width:(v.currentTime/v.duration*100||0)+'%'}}/>
    </div>{time(v.duration)}
   </div>
   <div className="cs-transport">
    {action(v.paused?'Play':'Pause',toggle,v.paused?<MdPlayArrow/>:<MdPause/>)}
    {action('Rewind 10 seconds',()=>jump(v.currentTime-10),<MdReplay10/>)}
    {action('Forward 10 seconds',()=>jump(v.currentTime+10),<MdForward10/>)}
    {action(v.muted?'Unmute':'Mute',()=>volume((v.muted&&!v.volume)?30:v.volume*100,!v.muted),v.muted?<MdVolumeOff/>:<MdVolumeUp/>)}
    {action('Lower volume',()=>volume(v.volume*100-10),<MdVolumeDown/>)}{Math.round(v.volume*100)}%
    {action('Raise volume',()=>volume(v.volume*100+10),<MdVolumeUp/>)}
    <span style={{flex:1}}/>
    {!!h?.subtitleTracks.length&&action('Subtitles',()=>{h.subtitleTrack=h.subtitleTrack+1>=h.subtitleTracks.length?-1:h.subtitleTrack+1;tick(i=>i+1)},<><MdClosedCaption/>{h.subtitleTracks[h.subtitleTrack]?.name||'Off'}</>)}
    {heights.length>2&&action('Video quality',()=>save({...prefs,quality:heights[(heights.indexOf(prefs.quality)+1)%heights.length]}),prefs.quality?prefs.quality+'p':'Auto')}
    {action('Back',close,<MdFullscreenExit/>)}
   </div>
  </div>
 </div>;
}

type Props={items:MediaItem[];index:number;select:(n:number)=>void;close:()=>void;prefs:Preferences;save:(p:Preferences)=>void;performance:boolean};
export function StoreMedia({items,index,select,close,prefs,save,performance}:Props){
 const host=useRef<HTMLDivElement>(null),controller=useRef<Playback|undefined>(undefined);
 const [focus,setFocus]=useState(-1),[hidden,hide]=useState(false);
 const [session,setSession]=useState<Session>(),[error,setError]=useState('');
 const opened=items[index],modal=!!opened;
 const preview=prefs.auto&&!(prefs.skipPerformance&&performance);
 const selected=opened??(preview?items[focus]:undefined);
 const item=selected?.video&&!hidden?selected:undefined;
 const expanded=opened?.video&&session?.item.url===opened.url;
 useLayoutEffect(()=>{
  const el=host.current!,root=el.parentElement!,doc=el.ownerDocument;
  const player=controller.current=new Playback(el,(s,err)=>{setSession(s);setError(err??'')});
  const visibility=()=>hide(doc.hidden);
  const track=(e:FocusEvent)=>{
   const node=e.target as HTMLElement;
   if(node.closest('.cs-viewer')||root.querySelector('.cs-viewer'))return;
   setFocus(Number(node.closest<HTMLElement>('[data-media]')?.dataset.media??-1));
  };
  const pane=root.querySelector('.cs-scroll')!;
  const scroll=()=>{
   if(root.querySelector('.cs-viewer'))return;
   const target=doc.activeElement?.closest('[data-media]');
   if(!target||!root.contains(target)){setFocus(-1);return;}
   const r=target.getBoundingClientRect(),p=pane.getBoundingClientRect();
   if(r.bottom<=p.top||r.top>=p.bottom)setFocus(-1);
   else setFocus(Number(target.getAttribute('data-media')));
  };
  // Steam may keep a product mounted while a different route is on top.
  const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(([entry])=>{
   if(el.isConnected)hide(doc.hidden||!entry.isIntersecting);
  }):undefined;
  observer?.observe(el);
  visibility();doc.addEventListener('visibilitychange',visibility);
  root.addEventListener('focusin',track);pane.addEventListener('scroll',scroll);
  return()=>{observer?.disconnect();player.destroy();doc.removeEventListener('visibilitychange',visibility);root.removeEventListener('focusin',track);pane.removeEventListener('scroll',scroll)};
 },[]);
 useLayoutEffect(()=>{controller.current?.select(item,modal,prefs)},[item?.url,modal,prefs]);
 useLayoutEffect(()=>{
  if(!modal)return;
  const root=host.current!.parentElement!,pane=root.querySelector<HTMLElement>('.cs-scroll')!;
  root.dispatchEvent(new Event('gh-store-view-change'));
  pane.setAttribute('inert','');
  if(!expanded)focusControl(root.querySelector<HTMLElement>('.cs-viewer .cs-control'));
  return()=>pane.removeAttribute('inert');
 },[modal,expanded,opened?.video]);
 useEffect(()=>{
  if(!error||modal)return;
  const id=setTimeout(()=>setError(''),4500);
  return()=>clearTimeout(id);
 },[error,modal]);
 return <>
  <div ref={host} className="cs-film" data-expanded={expanded||undefined}/>
  {modal&&(expanded&&session?<Player session={session} prefs={prefs} save={save} close={close}/>:
   <div className={'cs-viewer '+(opened.video?'cs-wait':'')} role="dialog" aria-modal="true" aria-label={opened.name}>
    {!opened.video&&<img src={opened.url} alt={opened.name}/>}
    <div className="cs-media-tools">
     {!opened.video&&action('Previous',()=>select((index+items.length-1)%items.length))}
     {opened.video&&!error&&<span>Preparing trailer…</span>}
     {!opened.video&&action('Next',()=>select((index+1)%items.length))}
     {action('Back',close)}
    </div>
   </div>)}
  {error&&<div className="cs-toast" role="status">{error}</div>}
 </>;
}
