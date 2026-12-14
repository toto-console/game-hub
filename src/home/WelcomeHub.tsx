import {windowForDocument} from '../runtime-compat';
import {GallerySlides} from './GallerySlides';
import {loadWelcomeSettings,rememberWelcomeSettings} from './welcome-settings-cache';
import {T} from "../i18n";
import {readWallpaper,wallpaperAccept} from './wallpaper-media';
import {callable} from '@decky/api';

import {Focusable,Navigation,Router} from '@decky/ui';

import {useEffect,useLayoutEffect,useRef,useState,useMemo,type ReactNode} from 'react';

import {MdEmojiEvents,MdSportsEsports,MdStorage,MdFavorite,MdShoppingBag,MdNewspaper,MdGroup,MdChat,MdAccessibility,MdPhotoLibrary} from 'react-icons/md';

import {focusControl,focusNavigation,playSelectionSound} from '../navigation';

import {motionAllowed} from '../focus-motion';

import {ActivityPicture} from './ActivityPicture';
import {activityArt} from './activity-art';
import {Art,useFocusHook} from './upstream/components';

import {openStore,openDetails,openAchievements,heroUrls,portraitUrls,landscapeUrls,type App} from './upstream/steam';

import {defaults,sanitizeSettings,preset,insert,arrange,neighbor,firstWidget,WIDGETS,TITLES,rememberWelcome,welcomeReturn,welcomePosition,type WidgetId,type WelcomeSettings,type Cell} from './welcome-layout';

import {useWelcomeData} from './welcome-data';

import {welcomeServices} from './welcome-services';

import {WelcomeBackground} from './WelcomeBackground';
import {stockNames,stockMoves,stockURL} from './welcome-stock';
import {welcomeCSS} from './welcome-style';

const getSettings=callable<[],WelcomeSettings>('welcome_settings'),saveSettings=callable<[settings:WelcomeSettings],boolean>('save_welcome_settings');

const icons:Record<WidgetId,ReactNode>={achievements:<MdEmojiEvents/>,controller:<MdSportsEsports/>,storage:<MdStorage/>,favorites:<MdPhotoLibrary/>,store:<MdShoppingBag/>,news:<MdNewspaper/>,friends:<MdGroup/>,wishlist:<MdFavorite/>,activity:<MdGroup/>,messages:<MdChat/>,recent:<MdSportsEsports/>,gallery:<MdPhotoLibrary/>,accessibility:<MdAccessibility/>};

export function WelcomeIcon(){return <svg width="1em" height="1em" viewBox="0 0 80 80" aria-hidden="true" style={{width:'1em',height:'1em',flexShrink:0}}><g fill="currentColor"><rect x="9" y="11" width="27" height="27" rx="1"/><rect x="44" y="9" width="27" height="27" rx="1" transform="rotate(-13 57.5 22.5)"/><rect x="9" y="44" width="27" height="27" rx="1"/><rect x="44" y="44" width="27" height="27" rx="1"/></g><g fill="none" stroke="#202126" strokeWidth="3"><path d="M16 18h13v13H16Z"/><path d="m57 15 8 13H49Z"/><path d="m16 51 13 13m0-13L16 64"/><circle cx="57.5" cy="57.5" r="8"/></g></svg>;}

function Control({children,onClick,onFocus,className='',id}:{children:ReactNode;onClick:()=>void;onFocus?:(el:HTMLElement)=>void;className?:string;id?:string}){

 const select=()=>{playSelectionSound();onClick();};
 const ref=useFocusHook(onFocus);return <Focusable ref={ref} role="button" tabIndex={0} data-gh-control data-welcome-control={id} className={`ghw-control ${className}`} focusClassName="ghd-focused" noFocusRing onActivate={select} onClick={select} onFocus={e=>onFocus?.(e.currentTarget)}>{children}</Focusable>;

}

export function WelcomeHub({active,app,favorite,back,onSettings,initialSettings,backgroundManaged=false,onContentFocus}:{active:boolean;onContentFocus?:()=>void;app?:App;favorite?:App;back:()=>void;onSettings?:(settings:WelcomeSettings)=>void;initialSettings?:WelcomeSettings;backgroundManaged?:boolean}){

 const [settings,setSettings]=useState(()=>initialSettings??defaults()),[ready,setReady]=useState(!!initialSettings),[error,setError]=useState(''),[editing,setEditing]=useState(false),[moving,setMoving]=useState<WidgetId>(),[draft,setDraft]=useState<Cell[]>(),[selection,setSelection]=useState<WidgetId>(welcomeReturn??'achievements');

 const root=useRef<HTMLDivElement>(null),file=useRef<HTMLInputElement>(null),latest=useRef(settings),saving=useRef(Promise.resolve());latest.current=settings;

 const importRevision=useRef(0);
 useEffect(()=>()=>{importRevision.current++;},[]);
 const data=useWelcomeData(active,app),cells=draft??settings.cells;

 const connected=data.friends.kind==='ready',online=connected?data.friends.friends.filter(f=>f.state!=='offline'):[];

 const game=data.game,earned=game?.achievements.filter(a=>a.done).sort((a,b)=>b.unlocked-a.unlocked).slice(0,4)??[];

 const playing=online.filter(f=>f.state==='playing');
 const [slide,setSlide]=useState({id:'',previous:'',direction:1});
 const activityImages=useMemo(()=>new Map(playing.map(f=>[f.id,activityArt(window as any,f.game??'',f.gameAppId)])),[data.friends]);
 const friendId=slide.id;
 const friend=playing.find(f=>f.id===friendId)??playing[0];
 const presence=useRef({playing,friend});presence.current={playing,friend};
 const requestedSlide=useRef<{id:string;direction:number}|undefined>(undefined);
 const revealPreparedSlide=()=>{
  const request=requestedSlide.current;
  if(!request)return;
  const card=Array.from(root.current?.querySelectorAll<HTMLElement>('[data-activity-friend]')??[]).find(node=>node.dataset.activityFriend===request.id);
  if(!card||card.querySelector('[data-warming]'))return;
  requestedSlide.current=undefined;
  const previous=presence.current.friend?.id;
  if(previous && previous!==request.id)setSlide({id:request.id,previous,direction:request.direction});
 };
 const advanceActivity=(direction:number)=>{
  const {playing,friend}=presence.current;
  if(!friend || playing.length<2)return;
  const start=playing.find(f=>f.id===requestedSlide.current?.id)??friend;
  const next=playing[(playing.indexOf(start)+direction+playing.length)%playing.length];
  requestedSlide.current={id:next.id,direction};
  revealPreparedSlide();
 };
 const advanceGallery=useRef<((direction:number)=>void)|null>(null);
 const advanceStore=useRef<((direction:number)=>void)|null>(null);
 const storeSelection=useRef<number|undefined>(undefined);
 const storeGames=useMemo(()=>{
  const games=new Map<string,(typeof data.store)[number]>();
  for(const game of data.store)if(game.image&&!games.has(game.image))games.set(game.image,game);
  return games;
 },[data.store]);
 const rotateActivity=active && !editing && !moving && cells.some(c=>c.id==='activity') && playing.length>1;
 useEffect(()=>{
  if(!rotateActivity)return;
  const timer=window.setTimeout(()=>advanceActivity(1),10000);
  return ()=>window.clearTimeout(timer);
 },[rotateActivity,friend?.id]);
 useEffect(()=>{
  if(!slide.previous)return;
  const timer=window.setTimeout(()=>setSlide(current=>({...current,previous:''})),500);
  return ()=>window.clearTimeout(timer);
 },[slide.id,slide.previous]);
 const news=data.news[0];

 useEffect(()=>{if(initialSettings)return;let stopped=false;loadWelcomeSettings(getSettings).then(raw=>{if(!stopped){const next=sanitizeSettings(raw);setSettings(next);onSettings?.(next);setReady(true);}}).catch(()=>{if(!stopped){setError('Welcome preferences could not load. Retry by reopening Welcome.');}});return()=>{stopped=true;};},[]);

 const persist=(next:WelcomeSettings)=>{if(!ready)return;next=rememberWelcomeSettings(next);setSettings(next);onSettings?.(next);latest.current=next;setError('');saving.current=saving.current.then(async()=>{if(!await saveSettings(next))throw Error('Save failed');}).catch(()=>setError('Layout applies for this session; saving failed. Please try again.'));};

 const focus=(id:WidgetId,navigation=false)=>{setSelection(id);(navigation?focusNavigation:focusControl)(root.current?.querySelector<HTMLElement>(`[data-widget="${id}"]`));};

 const reveal=(el:HTMLElement)=>{const view=root.current?.querySelector<HTMLElement>('.ghw-viewport');if(!view)return;const a=el.getBoundingClientRect(),b=view.getBoundingClientRect();if(a.left<b.left+8)view.scrollBy({left:a.left-b.left-8,behavior:motionAllowed(el)?'smooth':'auto'});else if(a.right>b.right-8)view.scrollBy({left:a.right-b.right+8,behavior:motionAllowed(el)?'smooth':'auto'});};

 const openEditor=()=>{if(!ready){setError('Welcome preferences are still loading.');return;}setEditing(true);requestAnimationFrame(()=>focusControl(root.current?.querySelector<HTMLElement>('.ghw-editor .ghw-control')));};

 const closeEditor=()=>{setEditing(false);setMoving(undefined);setDraft(undefined);requestAnimationFrame(()=>focus(latest.current.cells.some(c=>c.id===ref.current.selection)?ref.current.selection:latest.current.cells[0].id));};

 const go=(id:WidgetId)=>{rememberWelcome(id,{top:root.current?.closest<HTMLElement>('.ghd-scroller')?.scrollTop??0,left:root.current?.querySelector<HTMLElement>('.ghw-viewport')?.scrollLeft??0});try{

  const services=welcomeServices();switch(id){

   case 'friends':services?.actions.hub('Friends');break;

   case 'messages':services?.actions.hub('Messages');break;

   case 'recent':if(app)openDetails(app);else services?.actions.games();break;
   case 'gallery':Navigation.Navigate('/media/grid');break;
   case 'activity':if(friend){services?.bridge.openProfile(friend.id);break;}services?.actions.web('https://steamcommunity.com/my/home/');break;

   case 'controller':services?.actions.accessories();break;

   case 'storage':Navigation.Navigate('/settings/storage');break;

   case 'favorites':favorite?openDetails(favorite):services?.actions.games();break;

   case 'achievements':app?openAchievements(app):services?.actions.games();break;

   case 'store':Navigation.Navigate(storeSelection.current?`/game-hub/store/${storeSelection.current}`:'/game-hub/store');break;

   case 'news':news?services?.actions.web(news.url):openStore();break;

   case 'wishlist':openStore('wishlist');break;

   case 'accessibility':openEditor();break;

  }

 }catch{setError('Steam could not open this destination. Try again once Steam is ready.');}};

 useEffect(()=>{if(!editing&&!moving)return;const doc=root.current?.ownerDocument;if(!doc)return;const blocked=Array.from(doc.querySelectorAll<HTMLElement>('.ghd-home-row,.ghd-topicons,.ghd-tabbar')).map(el=>({el,inert:el.inert}));for(const {el} of blocked)el.inert=true;return()=>{for(const {el,inert} of blocked)el.inert=inert;};},[editing,moving]);

 const ref=useRef({cells,selection,editing,moving,settings,back});ref.current={cells,selection,editing,moving,settings,back};

 useEffect(()=>{const el=root.current;if(!el||!active)return;const handle=(e:Event)=>{

  const state=ref.current;let target=e.target as HTMLElement;if(state.editing){if(target.closest('#game-hub-control-center'))return;target=(el.ownerDocument.activeElement?.closest('.ghw-editor')?el.ownerDocument.activeElement as HTMLElement:null)??el.querySelector<HTMLElement>('.ghw-editor .ghd-focused')??el.querySelector<HTMLElement>('.ghw-editor .ghw-control')??target;}else if(state.moving){if(target.closest('#game-hub-control-center'))return;target=el.querySelector<HTMLElement>(`[data-widget="${state.moving}"]`)??target;}else if(!target.closest('.gh-welcome'))return;const k=e as KeyboardEvent,d=(e as CustomEvent).detail;

  const direction=e.type==='vgp_ondirection'?d?.button:({ArrowUp:9,ArrowDown:10,ArrowLeft:11,ArrowRight:12} as Record<string,number>)[k.key];

  const cancel=e.type==='vgp_oncancel'||k.key==='Escape',menu=e.type==='gh-welcome-edit'||e.type==='vgp_onmenu'||k.key==='ContextMenu';

  const stop=()=>{e.preventDefault();e.stopImmediatePropagation();};

  if(!state.editing&&!state.moving&&target.closest('[data-widget="gallery"],[data-widget="store"]')&&e.type==='vgp_onbuttondown'&&(d?.button===5||d?.button===6)){
   stop();
   const advance=target.closest('[data-widget="store"]')?advanceStore:advanceGallery;
   if(!d.is_repeat)advance.current?.(d.button===5?-1:1);
   return;
  }
  if(!state.editing&&!state.moving&&target.closest('[data-widget="activity"]')){
   const button=e.type==='vgp_onbuttondown'?d?.button:undefined;
   const delta=button===5?-1:button===6?1:0;
   const secondary=e.type==='vgp_onsecondaryaction'||k.key?.toLowerCase()==='x';
   if(delta||secondary){
    stop();const {friend}=presence.current;
    if(!friend||k.repeat||d?.is_repeat)return;
    if(delta)advanceActivity(delta);
    else {rememberWelcome('activity',{top:el.closest<HTMLElement>('.ghd-scroller')?.scrollTop??0,left:el.querySelector('.ghw-viewport')?.scrollLeft??0});welcomeServices()?.bridge.openProfile(friend.id);}
    return;
   }
  }
  const newsControl=target.closest<HTMLElement>('[data-welcome-control^="article-"]');
  if(newsControl&&direction!==undefined&&!state.editing){
   stop();const articles=Array.from(el.querySelectorAll<HTMLElement>('[data-welcome-control^="article-"]'));
   if(direction===9)focus(state.selection,true);
   else if(direction===11||direction===12)focusNavigation(articles[Math.max(0,Math.min(articles.length-1,articles.indexOf(newsControl)+(direction===12?1:-1)))]);
   return;
  }
  if(menu){stop();if(!k.repeat&&!d?.is_repeat)openEditor();return;}

  if(cancel){stop();if(state.moving){setMoving(undefined);setDraft(undefined);setEditing(true);requestAnimationFrame(()=>focusControl(el.querySelector<HTMLElement>('.ghw-editor .ghw-control')));}else if(state.editing)closeEditor();else focus(state.selection);return;}

  if(state.editing&&!state.moving){if(e.type==='vgp_onok'||k.key==='Enter'){stop();if(!k.repeat&&!d?.is_repeat)target.closest<HTMLElement>('.ghw-control')?.click();return;}if(direction!==undefined){stop();const nodes=Array.from(el.querySelectorAll<HTMLElement>('.ghw-editor .ghw-control'));const current=target.closest<HTMLElement>('.ghw-control');if(!current)return;const a=current.getBoundingClientRect(),dx=direction===11?-1:direction===12?1:0,dy=direction===9?-1:direction===10?1:0;const candidates=nodes.filter(n=>n!==current).map(n=>({n,r:n.getBoundingClientRect()})).filter(({r})=>dx?(r.left+r.width/2-a.left-a.width/2)*dx>1:(r.top+r.height/2-a.top-a.height/2)*dy>1);const score=(r:DOMRect)=>{const x=Math.abs(r.left+r.width/2-a.left-a.width/2),y=Math.abs(r.top+r.height/2-a.top-a.height/2);return dx?x+y*5:y+x*3;};candidates.sort((b,c)=>score(b.r)-score(c.r));if(candidates[0]){focusNavigation(candidates[0].n);candidates[0].n.scrollIntoView({block:'nearest'});}}return;}

  if(state.moving&&(e.type==='vgp_onok'||k.key==='Enter')){stop();if(!k.repeat&&!d?.is_repeat){playSelectionSound();persist({...latest.current,preset:'Custom',cells:state.cells});setMoving(undefined);setDraft(undefined);}return;}
  if(direction===undefined)return;


  if(!target.closest('[data-widget]'))return;stop();

  const dx=direction===11?-1:direction===12?1:0,dy=direction===9?-1:direction===10?1:0;

  if(state.moving){const old=state.cells.find(c=>c.id===state.moving)!;const next=arrange(state.cells,old.id,{x:old.x+dx*4,y:old.y+dy});setDraft(next);setError('');requestAnimationFrame(()=>{const item=el.querySelector<HTMLElement>(`[data-widget="${old.id}"]`);if(item)reveal(item);});return;}
  const next=neighbor(state.cells,state.selection,dx,dy);if(next)focus(next,true);else if(direction===9)state.back();else if(direction===10)focusNavigation(el.querySelector<HTMLElement>('[data-welcome-control^="article-"]'));

 };for(const name of ['keydown','vgp_onbuttondown','vgp_onsecondaryaction','vgp_ondirection','vgp_oncancel','vgp_onmenu','vgp_onok','gh-welcome-edit'])el.ownerDocument.addEventListener(name,handle,true);return()=>{for(const name of ['keydown','vgp_onbuttondown','vgp_onsecondaryaction','vgp_ondirection','vgp_oncancel','vgp_onmenu','vgp_onok','gh-welcome-edit'])el.ownerDocument.removeEventListener(name,handle,true);};},[active,ready]);

 useLayoutEffect(()=>{
  if(!active||!ready)return;
  const restore=()=>{const id=welcomeReturn,el=root.current;if(!id||!el)return;
   const position=welcomePosition;onContentFocus?.();
   focus(latest.current.cells.some(c=>c.id===id)?id:latest.current.cells[0].id);
   const scroller=el.closest<HTMLElement>('.ghd-scroller'),view=el.querySelector<HTMLElement>('.ghw-viewport');
   if(position){if(scroller)scroller.scrollTop=position.top;if(view)view.scrollLeft=position.left;}
  };
  restore();
  // Some Steam versions retain the Home component underneath native routes.
  const owner=windowForDocument<any>((Router as any)?.WindowStore,root.current?.ownerDocument);
  const path=owner?.LocationPathName;
  const stop=owner?.m_history?.listen?.((location:any,action:string)=>{if(action==='POP'&&location.pathname===path)restore();});
  return()=>{stop?.();};
 },[active,ready]);

 const resize=()=>{const c=settings.cells.find(c=>c.id===selection);if(!c)return;const h=c.h%3+1;persist({...settings,preset:'Custom',cells:arrange(settings.cells,c.id,{h,y:Math.min(c.y,3-h)})});};
 const beginMove=()=>{if(!settings.cells.some(c=>c.id===selection)){setError("Show this widget before moving it.");return;}setDraft(settings.cells);setMoving(selection);setEditing(false);requestAnimationFrame(()=>focus(latest.current.cells.some(c=>c.id===ref.current.selection)?ref.current.selection:latest.current.cells[0].id));};

 const artwork=(sources:string[])=> <Art className="ghw-art" sources={sources}/>;

 const content=(id:WidgetId):ReactNode=>{switch(id){

  case 'achievements':return <><div className="ghw-statline"><span>{app?.display_name??'Your Steam achievements'}</span><b>{game?.total!==undefined?`${game.done} / ${game.total}`:'Open achievements'}</b></div><div className="ghw-awards">{earned.length?earned.map(a=><div key={a.id} title={a.name}>{a.image?<img src={a.image} alt=""/>:<MdEmojiEvents/>}<span>{a.name}</span></div>):<div className="ghw-empty-awards"><MdEmojiEvents/><span>{game?.achievementState==='empty'?'No achievements in this game':game?.achievementState==='unavailable'?'Achievements temporarily unavailable':'Your recent game achievements'}</span></div>}</div>{!!game?.total&&<div className="ghw-completion"><span>{Math.round((game.done??0)/game.total*100)}% unlocked</span><progress max={game.total} value={game.done??0}/></div>}</>;

  case 'storage':return <div className="ghw-storage-content"><span>{data.system.storage?.label??'System storage'}</span><b>{data.system.storage?`${(data.system.storage.free/1073741824).toFixed(2)} GB free`:'Open storage'}</b>{data.system.storage&&<progress max={data.system.storage.total} value={data.system.storage.total-data.system.storage.free}/>}</div>;

  case 'controller':{const c=data.system.controllers?.[0];return <div className="ghw-accessory"><span className={`ghw-device ${c||data.controllers.length?'connected':''}`}><MdSportsEsports/></span><span>{c?`Controller ${c.index}`:data.controllers.length?'Controller connected':'Controller settings'}<small>{c?(c.wired?'Wired connection':c.level?`Battery: ${c.level}`:'Battery not reported'):data.controllers.length?'Battery not reported':'Connect a controller'}</small></span></div>;}

  case 'favorites':return <>{favorite&&artwork([...heroUrls(favorite),...portraitUrls(favorite)])}<div className="ghw-caption"><strong>{favorite?.display_name??'Your favorite games'}</strong></div></>;

  case 'store':return <GallerySlides sources={[...storeGames.keys()]} rotate={active&&!editing&&!moving} intervalMs={18000} advance={advanceStore}
   onCurrent={url=>{storeSelection.current=url?storeGames.get(url)?.id:undefined}}
   caption={url=><><strong>{storeGames.get(url)?.name}</strong><small>{storeGames.get(url)?.category}</small></>}
   empty={<div className="ghw-caption"><strong>Discover your next game</strong><small>Explore Steam</small></div>}/>;

  case 'news':return <div className="ghw-news-content">{news?.image&&<img src={news.image} alt=""/>}<strong>{news?.headline??'Steam game news'}</strong><small>{news?`${news.category}${news.date?' · '+news.date:''}`:'Releases and announcements'}</small></div>;

  case 'friends':return <><div className="ghw-friends-content">{online.slice(0,4).map(f=><span key={f.id} title={f.name}>{f.avatar?<img src={f.avatar} alt={f.name}/>:f.name.slice(0,1)}<i/></span>)}<b>{connected?`${online.length} online`:'Offline / unavailable'}</b></div>{online[0]&&<small>{online[0].name}{online[0].game?' · '+online[0].game:''}</small>}</>;

  case 'wishlist':return <><div className="ghw-wish-art"><MdFavorite/></div><div className="ghw-caption"><strong>Your Steam Wishlist</strong><small>Open your saved games and current prices</small></div></>;

  case 'recent':return <>{app&&artwork([...heroUrls(app),...landscapeUrls(app)])}<div className="ghw-caption"><strong>{app?.display_name??'No recently played games'}</strong>{app?.minutes_playtime_forever!==undefined&&<small>{Math.round(app.minutes_playtime_forever/60*10)/10} hours played</small>}{!!game?.total&&<small>{game.done??0} / {game.total} achievements</small>}</div></>;
  case 'gallery':return <GallerySlides sources={data.captures??[]} rotate={active&&!editing&&!moving} intervalMs={15000} advance={advanceGallery}/>;
  case 'activity':{
   const previous=slide.id===friend?.id?playing.find(f=>f.id===slide.previous):undefined;
   const panel=(person:typeof playing[number]|undefined)=>{
    const outgoing=!!previous && previous.id===person?.id;
    const hidden=person?.id!==friend?.id;
    const inactive=hidden&&!outgoing;

    const images=person?activityImages.get(person.id):undefined;
   return <div key={person?.id??"empty"} className="ghw-activity-slide" data-activity-friend={person?.id} hidden={inactive} aria-hidden={hidden} data-phase={previous?(outgoing?"exit":"enter"):undefined} data-direction={slide.direction}>{images&&<ActivityPicture key={images.hero.join("|")} className="ghw-art" sources={images.hero} settled={revealPreparedSlide}/>}<div className="ghw-presence">{person&&<div className="ghw-presence-images">{person.avatar?<img src={person.avatar} alt=""/>:<b>{person.name.slice(0,1)}</b>}{images&&<ActivityPicture key={images.cover.join("|")} sources={images.cover} settled={revealPreparedSlide}/>}</div>}<div>{person?<><strong>{person.name}</strong> is playing {person.game||'a game'}</>:'No friends playing right now'}</div>{person&&<small>Ⓧ / □ Profile {playing.length>1&&' · LB / RB'}</small>}</div></div>;
   };
   return <>{playing.length?playing.map(person=>panel(person)):panel(undefined)}</>;
  }
  case 'messages':return <div className="ghw-news-content"><strong>{data.inbox?.connected?`${data.inbox.conversations.reduce((n,c)=>n+c.unread,0)} unread`:'Open conversations'}</strong><small>{data.inbox?.connected?data.inbox.conversations[0]?.name??'No recent conversations':'Steam chat unavailable'}</small></div>;

  case 'accessibility':return <div className="ghw-news-content"><strong>Make it yours</strong><small>Welcome motion, text size and contrast</small></div>;

 }};


 return <div ref={root} className="gh-welcome" data-motion={!settings.reducedMotion} data-large={settings.largeText} data-contrast={settings.contrast}>

  <style>{welcomeCSS}</style>{!backgroundManaged&&<WelcomeBackground settings={settings} app={app} active={active}/>}

  <div className="ghw-viewport" inert={editing}><div className="ghw-grid" style={{gridTemplateColumns:`repeat(${Math.max(12,...cells.map(c=>c.x+c.w))}, calc((27.3vw - 3 * 1.3vw) / 4))`}}>

  {cells.map(c=><Widget key={c.id} entry={c.id===firstWidget(cells)} cell={c} selected={selection===c.id} onFocus={el=>{onContentFocus?.();setSelection(c.id);reveal(el);}} activate={()=>{if(moving){persist({...settings,preset:'Custom',cells});setMoving(undefined);setDraft(undefined);}else go(c.id);}}>{content(c.id)}</Widget>)}

  </div></div>

  {!editing&&!moving&&<section className="ghw-news-row"><h2>Your news</h2><div>{data.news.slice(0,8).map((article,i)=><Control key={article.key} id={'article-'+i} onClick={()=>welcomeServices()?.actions.web(article.url)}>{article.image&&<img src={article.image} alt=""/>}<span>{article.headline}</span></Control>)}{!data.news.length&&<small>No news available</small>}</div></section>}
  {moving&&<div className="ghw-move-status" role="status">Move {TITLES[moving]} · D-pad to move (nearby widgets adjust automatically) · A to save · B to cancel</div>}

  {error&&<div className="ghw-error" role="status">{error}</div>}

  {editing&&<Focusable className="ghw-editor" role="dialog" aria-modal="true" aria-label="Edit Welcome widgets" flow-children="column"><h2><T text="Customize Welcome"/></h2><div className="ghw-editor-scroll"><div className="ghw-editor-row">{['PS5 Reference Layout','Social','Gaming','Minimal','Custom'].map(p=><Control key={p} onClick={()=>{if(p==='Custom'&&!settings.custom){setError('Save a custom arrangement first.');return;}persist({...settings,preset:p,cells:p==='Custom'?settings.custom!:preset(p)});}}>{p}</Control>)}</div><p>{settings.preset} · Select a widget, then move, resize or hide it.</p><div className="ghw-editor-row">{WIDGETS.map(id=><Control key={id} className={selection===id?'ghw-chosen':''} onClick={()=>setSelection(id)}>{<T text={TITLES[id]}/>}{settings.cells.some(c=>c.id===id)?' ✓':''}</Control>)}</div><div className="ghw-editor-row"><Control onClick={beginMove}>Move {<T text={TITLES[selection]}/>}</Control><Control onClick={resize}><T text="Resize"/></Control><Control onClick={()=>{const found=settings.cells.some(c=>c.id===selection);if(found&&settings.cells.length===1){setError('Keep at least one widget visible.');return;}persist({...settings,preset:'Custom',cells:found?settings.cells.filter(c=>c.id!==selection):insert(settings.cells,selection)});}}><T text="Show / Hide"/></Control><Control onClick={()=>persist({...settings,preset:'Custom',custom:settings.cells.map(c=>({...c}))})}><T text="Save custom arrangement"/></Control></div><h3><T text="Background"/></h3><div className="ghw-editor-row">{(['abstract','existing','game'] as const).map(b=><Control key={b} onClick={()=>persist({...settings,background:b})}>{b==='abstract'?<T text="Abstract sculpture"/>:b==='game'?<T text="Recent game artwork"/>:<T text="Existing Home background"/>}</Control>)}<Control onClick={()=>file.current?.click()}><T text="Choose image or animated wallpaper"/></Control><Control onClick={()=>persist({...settings,animateWallpaper:settings.animateWallpaper===false})}>Wallpaper animation: {settings.animateWallpaper===false?<T text="Off"/>:<T text="On"/>}</Control></div><div className="ghw-editor-row ghw-stock-picker">{stockNames.map(name=><Control key={name} className={settings.background===name?'ghw-chosen':''} onClick={()=>persist({...settings,background:name})}><img src={stockURL(name)} alt=""/><span>{name}{stockMoves(name)?' · Animated':''}{settings.background===name?' ✓':''}</span></Control>)}</div><p>GIF, animated WebP/APNG, MP4, WebM and Ogg video · up to 5 MB. Videos loop silently; codec support depends on Steam.</p><input ref={file} type="file" accept={wallpaperAccept} hidden onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(!f)return;const revision=++importRevision.current;setError('Loading wallpaper…');void readWallpaper(f).then(image=>{if(revision===importRevision.current)persist({...latest.current,background:'local',image});}).catch(error=>{if(revision===importRevision.current)setError(error instanceof Error?error.message:'Wallpaper could not load.');});}}/><h3><T text="Wallpaper placement"/></h3><div className="ghw-editor-row">{(['welcome','home'] as const).map(scope=><Control key={scope} className={settings.wallpaperScope===scope?'ghw-chosen':''} onClick={()=>persist({...settings,wallpaperScope:scope})}>{scope==='welcome'?<T text="Welcome only"/>:<T text="Welcome + entire Home screen"/>}{settings.wallpaperScope===scope?' (selected)':''}</Control>)}</div><h3><T text="Welcome accessibility"/></h3><div className="ghw-editor-row"><Control onClick={()=>persist({...settings,largeText:!settings.largeText})}>Larger text: {settings.largeText?<T text="On"/>:<T text="Off"/>}</Control><Control onClick={()=>persist({...settings,contrast:!settings.contrast})}>High contrast: {settings.contrast?<T text="On"/>:<T text="Off"/>}</Control><Control onClick={()=>persist({...settings,reducedMotion:!settings.reducedMotion})}>Reduced motion: {settings.reducedMotion?<T text="On"/>:<T text="Off"/>}</Control></div><p>Friend activity previews show current playing presence only. Shared achievements, acquisitions and wishlist events remain in Steam’s privacy-controlled Activity view.</p></div><Control onClick={closeEditor}><T text="Done"/></Control></Focusable>}

 </div>;

}

function Widget({cell:c,entry,children,onFocus,activate,selected}:{cell:Cell;entry:boolean;children:ReactNode;onFocus:(el:HTMLElement)=>void;activate:()=>void;selected:boolean}){

 const select=()=>{playSelectionSound();activate();};
 const ref=useFocusHook(onFocus);return <Focusable ref={ref} role="button" tabIndex={0} data-gh-control data-widget={c.id} aria-current={selected?true:undefined} data-welcome-entry={entry?true:undefined} preferredFocus={entry} aria-label={TITLES[c.id]} className={`ghw-widget ghw-${c.id}`} data-size={c.h} focusClassName="ghd-focused" noFocusRing style={{gridColumn:`${c.x+1} / span ${c.w}`,gridRow:`${c.y+1} / span ${c.h}`}} onActivate={select} onClick={select} onFocus={e=>onFocus(e.currentTarget)}><div className="ghw-title">{icons[c.id]}<span><T text={TITLES[c.id]}/></span></div>{children}</Focusable>;

}

