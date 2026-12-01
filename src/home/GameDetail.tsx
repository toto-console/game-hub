import {LoadingSurface} from '../LoadingSurface';
import {HomeTrophies,HomeController} from './HomeSummary';
import {welcomeServices} from './welcome-services';
import {T} from "../i18n";
import {rememberHomeHub} from './home-hub-data';
import {FriendsWhoPlay,openFriendsWhoPlay} from './FriendsWhoPlay';
import {motionAllowed} from '../focus-motion';
import {openGameHubWeb} from '../fullscreen-web';
import {MdEmojiEvents} from 'react-icons/md';
import {Focusable,Navigation} from '@decky/ui';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {Art,Button,FOCUSED_CLASS} from './upstream/components';
import {heroUrls,portraitUrls,logoUrls,landscapeUrls,openAchievements,openGameMenu,type App} from './upstream/steam';
import {gameById,loadGame,type GameData,type Achievement} from '../game-adapter';
import {achievementPercent,type GameNews} from '../game-content';
import {GameAction} from '../GameAction';
import {focusControl} from '../navigation';
import {useSoundtrackScope} from '../themedeck-adapter';
import {detailCSS} from './detail-style';
type Detail={achievement:Achievement}|{news:GameNews};
const webReturns=new Map<number,{news:GameNews;scroll:number}>();
export function GameDetail({app,back,homeFocus,homeMode=false,active=true}:{app:App;back:()=>void;homeFocus?:(el:HTMLElement|null|undefined,follow?:boolean)=>void;homeMode?:boolean;active?:boolean}){
 const webReturn=useRef(webReturns.get(app.appid));
 const root=useRef<HTMLDivElement>(null),origin=useRef<HTMLElement|null>(null);
 const [data,setData]=useState<GameData>(),[failed,setFailed]=useState(false),[detail,setDetail]=useState<Detail|undefined>(()=>webReturn.current?{news:webReturn.current.news}:undefined);
 const [reload,setReload]=useState(0),[filter,setFilter]=useState<'all'|'locked'|'unlocked'>('all');
 useSoundtrackScope('detail',!homeMode,app.appid);
 const loaded=useRef(false),detailRef=useRef(detail);detailRef.current=detail;
 useEffect(()=>{webReturns.delete(app.appid);},[app.appid]);
 useEffect(()=>{if(homeMode&&(!active||loaded.current&&reload===0))return;let live=true;setData(undefined);setFailed(false);const g=gameById(app.appid);if(g)loadGame(g,reload>0).then(value=>{if(live){loaded.current=true;setData(value);}},()=>{if(live)setFailed(true);});else setFailed(true);return()=>{live=false;};},[app.appid,reload,active]);
 const close=()=>{webReturns.delete(app.appid);if(detail)setDetail(undefined);else back();};const backRef=useRef(close);backRef.current=close;
 const show=(value:Detail,el:EventTarget|null|undefined)=>{origin.current=el as HTMLElement;setDetail(value);};
 useLayoutEffect(()=>{const frame=requestAnimationFrame(()=>{if(!detail&&webReturn.current){const row=Array.from(root.current?.querySelectorAll<HTMLElement>('[data-news-url]')??[]).find(n=>n.dataset.newsUrl===webReturn.current?.news.url);if(row){focusControl(row);const main=homeMode?root.current?.closest<HTMLElement>('.ghd-scroller'):root.current?.querySelector<HTMLElement>('.gh-detail-main');if(main)main.scrollTop=webReturn.current.scroll;webReturn.current=undefined;return;}}if(!detail&&origin.current?.isConnected){focusControl(origin.current);origin.current=null;}else if(!homeMode||detail)focusControl(root.current?.querySelector<HTMLElement>(detail?'.gh-detail-dialog .ghd-button':'.gh-detail-actions .ghd-button'));});return()=>cancelAnimationFrame(frame);},[!!detail,!detail&&!!data&&!!webReturn.current]);
 useEffect(()=>{const el=root.current;if(!el)return;
  const handle=(e:Event)=>{const k=e as KeyboardEvent,d=(e as CustomEvent).detail;const cancel=e.type==='vgp_oncancel'||k.key==='Escape',menu=e.type==='vgp_onmenu'||k.key==='ContextMenu';const direction=e.type==='vgp_ondirection'?d?.button:({ArrowUp:9,ArrowDown:10,ArrowLeft:11,ArrowRight:12} as Record<string,number>)[k.key];
   if(!cancel&&!menu&&!direction&&k.key!=='Tab')return;e.preventDefault();e.stopImmediatePropagation();if(cancel){if(!k.repeat&&!d?.is_repeat){if(homeMode&&!detailRef.current){const rows=Array.from(el.querySelectorAll<HTMLElement>('.gh-detail-main [data-detail-row]'));const row=(e.target as HTMLElement).closest<HTMLElement>('[data-detail-row]');const index=rows.indexOf(row!);if(index>0){const previous=rows[index-1].querySelector<HTMLElement>('.gh-detail-control,.ghd-button');homeFocus?.(previous,true);}else backRef.current();}else backRef.current();}return;}if(menu){if(!d?.is_repeat)openGameMenu(app,e.target);return;}
   const target=e.target as HTMLElement,scope=target.closest('.gh-detail-dialog,.gh-detail-main');if(!scope)return;
   const controls=(r:Element)=>Array.from(r.querySelectorAll<HTMLElement>('.gh-detail-control,.ghd-button'));
   const rows=Array.from(scope.querySelectorAll<HTMLElement>('[data-detail-row]')).filter(r=>controls(r).length);const row=target.closest<HTMLElement>('[data-detail-row]')??rows[0];if(!row)return;
   if(homeMode&&scope.classList.contains('gh-detail-main')&&direction===9&&rows.indexOf(row)===0){backRef.current();return;}
   const nodes=controls(row),i=Math.max(0,nodes.indexOf(target.closest('.gh-detail-control,.ghd-button')!));let next:HTMLElement|undefined;
   if(direction===11||direction===12)next=nodes[Math.max(0,Math.min(nodes.length-1,i+(direction===11?-1:1)))];
   else {const n=rows[Math.max(0,Math.min(rows.length-1,rows.indexOf(row)+(direction===9||k.shiftKey?-1:1)))];const options=controls(n);next=options[Math.min(i,options.length-1)];}
   if(homeFocus&&!detailRef.current){homeFocus(next,true);return;}
   focusControl(next);
   // Play/Options belong to the hero, not a row at the current scroll offset.
   // 'nearest' only exposed the button's edge and left Up stuck below the hero.
   if(next?.closest('.gh-detail-actions')&&scope.classList.contains('gh-detail-main'))(scope as HTMLElement).scrollTop=0;
   else next?.scrollIntoView({block:'nearest',inline:'nearest',behavior:homeMode&&motionAllowed(el)?'smooth':'auto'});
  };for(const name of ['keydown','vgp_oncancel','vgp_ondirection','vgp_onmenu'])el.addEventListener(name,handle,true);return()=>{for(const name of ['keydown','vgp_oncancel','vgp_ondirection','vgp_onmenu'])el.removeEventListener(name,handle,true);};
 },[app.appid]);
 const pct=achievementPercent(data?.done,data?.total),official=data?.news.filter(n=>n.official)??[],general=data?.news.filter(n=>!n.official)??[];
 const newsRow=(title:string,items:GameNews[])=>items.length>0&&<section className="gh-detail-section"><h2>{title}</h2><Focusable flow-children="row" className="gh-detail-row gh-detail-news" data-detail-row>{items.map((n,i)=><Focusable key={n.url+':'+i} data-news-url={n.url} className="gh-detail-control gh-news-card" focusClassName={FOCUSED_CLASS} noFocusRing onActivate={(e:any)=>show({news:n},e?.currentTarget??root.current?.ownerDocument.activeElement)}>{n.image&&<img src={n.image} alt="" loading="lazy"/>}<div><small>{n.author}{n.date>0?' · '+new Date(n.date*1000).toLocaleDateString():''}</small><h3>{n.title}</h3><p>{n.contents}</p></div></Focusable>)}</Focusable></section>;
 return <div ref={root} className={`gh-detail${homeMode?' gh-home-details':''}`} style={homeMode?undefined:{position:'fixed',inset:0,overflow:'hidden',isolation:'isolate'}} aria-label={app.display_name}><style>{detailCSS}</style>{!homeMode&&<div className="gh-detail-background" aria-hidden="true" style={{position:'absolute',inset:0,overflow:'hidden',pointerEvents:'none',zIndex:0}}><Art sources={[...heroUrls(app),...(data?.hero?[data.hero]:[]),...landscapeUrls(app)]} fallback={<div/>}/></div>}
 <div className="gh-detail-main" style={homeMode?undefined:{position:'relative',zIndex:1,height:'100%',overflowY:'auto'}} inert={!!detail}>{!homeMode&&<><header><Art sources={portraitUrls(app)}/><span>{app.display_name}</span></header>
 <section className="gh-detail-hero"><div className="gh-detail-copy"><Art className="gh-detail-logo" sources={logoUrls(app)} fallback={<h1>{app.display_name}</h1>}/>{data?.description&&<p className="gh-detail-description">{data.description}</p>}<Focusable flow-children="row" data-detail-row className="gh-detail-actions"><GameAction app={app}/><Button round label="Options" onActivate={anchor=>openGameMenu(app,anchor)}>•••</Button></Focusable></div>
 <aside><div className="gh-detail-product"><Art sources={portraitUrls(app)} fallback={<div className="gh-detail-cover-fallback"/>}/><div><small>{app.app_type===1073741824?'Non-Steam shortcut':'In your Steam library'}</small><strong>{app.display_name}</strong></div></div>{pct!==undefined&&<div className="gh-detail-summary"><span aria-hidden="true"><MdEmojiEvents/></span><div><small>Progress</small><strong>{pct}%</strong></div><div><small>Earned</small><strong>{data?.done}/{data?.total}</strong></div></div>}</aside></section></>}
 {homeMode&&<Focusable flow-children="row" data-detail-row className="gh-home-summary">
 <Focusable className="gh-detail-control gh-home-trophy" focusClassName={FOCUSED_CLASS} noFocusRing onActivate={()=>{rememberHomeHub(app.appid);openAchievements(app);}}><HomeTrophies app={app}/></Focusable>
 <Focusable className="gh-detail-control gh-home-friends" focusClassName={FOCUSED_CLASS} noFocusRing onActivate={()=>{openFriendsWhoPlay(app,root.current?.querySelector('.gh-home-friends')??null);}}><FriendsWhoPlay key={app.appid} appid={app.appid} active={active}/></Focusable>
 <Focusable className="gh-detail-control gh-home-controller" focusClassName={FOCUSED_CLASS} noFocusRing onActivate={()=>welcomeServices()?.actions.accessories()}><HomeController/></Focusable>
 </Focusable>}
 <section className="gh-detail-section"><h2>{homeMode?<T text="Activities"/>:<T text="Achievements"/>}</h2>{data?.achievements.length?<><p className="gh-detail-caption">{data.done} / {data.total} unlocked · Steam achievements</p><Focusable className="gh-achievement-filters" flow-children="row" data-detail-row>{(['all','locked','unlocked'] as const).map(value=><Button key={value} label={value} onActivate={()=>setFilter(value)}>{filter===value?'● ':''}{value==='all'?'All':value==='locked'?'Locked':'Unlocked'}</Button>)}<Button label="Refresh achievements" onActivate={()=>setReload(n=>n+1)}><T text="Refresh"/></Button></Focusable><Focusable flow-children="row" className="gh-detail-row" data-detail-row>{data.achievements.filter(a=>filter==='all'||(filter==='unlocked'?a.done:!a.done)).map(a=>{const progress=achievementPercent(a.current,a.max);return <Focusable key={a.id} className={`gh-detail-control gh-activity-card ${a.done?'gh-achievement-earned':''}`} focusClassName={FOCUSED_CLASS} noFocusRing onActivate={(e:any)=>show({achievement:a},e?.currentTarget??root.current?.ownerDocument.activeElement)}><Art className="gh-activity-art" sources={portraitUrls(app)}/><div className="gh-achievement-emblem"><Art sources={a.image?[a.image]:[]} fallback={<MdEmojiEvents/>}/></div>{progress!==undefined&&!a.done&&<span className="gh-activity-percent">{progress}%</span>}<div className="gh-activity-caption"><small>Steam achievement · {a.done?'Unlocked':'Locked'}</small><h3>{a.name}</h3></div></Focusable>;})}</Focusable></>:<p className="gh-detail-empty">{!data&&!failed?<LoadingSurface size="compact" label="Loading achievements"/>:data?.achievementState==='unsupported'?'Steam does not expose achievements for this non-Steam shortcut.':data?.achievementState==='empty'?'This game reports no Steam achievements.':'Steam achievements could not be loaded.'}</p>}</section>
 {newsRow('Official news',official)}{!homeMode&&newsRow('Game news',general)}{!official.length&&!general.length&&<section className="gh-detail-section"><h2><T text="Official news"/></h2><p className="gh-detail-empty">{!data&&!failed?<LoadingSurface size="compact" label="Loading announcements"/>:'No announcements available for this game.'}</p></section>}
</div>
 {detail&&<div className="gh-detail-dialog" role="dialog" aria-modal="true" aria-label={'achievement' in detail?detail.achievement.name:detail.news.title}>{'achievement' in detail?<>{detail.achievement.image&&<img src={detail.achievement.image} alt=""/>}<small>Steam achievement · {detail.achievement.done?'Unlocked':'Locked'}</small><h2>{detail.achievement.name}</h2><p>{detail.achievement.description}</p>{detail.achievement.done&&detail.achievement.unlocked>0&&<p>Unlocked {new Date(detail.achievement.unlocked*1000).toLocaleDateString()}</p>}{achievementPercent(detail.achievement.current,detail.achievement.max)!==undefined&&<p>{detail.achievement.current} / {detail.achievement.max}</p>}</>:<>{detail.news.image&&<img src={detail.news.image} alt=""/>}<small>{detail.news.author}{detail.news.date>0?' · '+new Date(detail.news.date*1000).toLocaleDateString():''}</small><h2>{detail.news.title}</h2><p>{detail.news.contents}</p></>}<Focusable flow-children="row" data-detail-row><Button label="Back" onActivate={()=>{webReturns.delete(app.appid);setDetail(undefined);}}><T text="Back"/></Button>{'achievement' in detail?<GameAction app={app}/>:<Button label="Read full announcement" onActivate={()=>{if(homeMode)rememberHomeHub(app.appid);if(webReturns.size>=8)webReturns.delete(webReturns.keys().next().value!);webReturns.set(app.appid,{news:detail.news,scroll:(homeMode?root.current?.closest<HTMLElement>('.ghd-scroller'):root.current?.querySelector<HTMLElement>('.gh-detail-main'))?.scrollTop??0});openGameHubWeb(detail.news.url,url=>Navigation.NavigateToSteamWeb(url));}}>Read full announcement</Button>}</Focusable></div>}
 </div>;
}
