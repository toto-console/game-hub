import {useRevealHidden,setRevealHidden,visibleAchievement} from './achievement-visibility';
import {accountOf,pins,setPin,gameRecord} from './trophy-ledger';
import {openRetroSetup} from './RetroSetup';
import {StoreCover} from './home/StoreCover';
import {LoadingSurface} from './LoadingSurface';
import {readFriendAchievements} from './achievement-comparison';
import {readSteamFriends,type Friend} from './model';
import {Focusable,Navigation,useParams,classMap} from '@decky/ui';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {MdEmojiEvents,MdLockOutline,MdSort} from 'react-icons/md';
import {gameById,type Game,type Achievement} from './game-adapter';
import {readGameAchievements,type AchievementResult} from './achievements';
import {achievementSorts,sortAchievements,rarityLabel,achievementDate,type AchievementSort} from './achievement-page-data';
import {focusControl,focusNavigation,playSelectionSound} from './navigation';
import {portraitUrls} from './library-art';
import {SwitcherArtwork} from './SwitcherArtwork';
import {homeHeaderCSS} from './fullscreen';
import {footerSelector} from './center-footer';
import {achievementCSS} from './achievement-page-style';
export const ACHIEVEMENTS_ROUTE='/game-hub/achievements/:appid';
export function AchievementsRoute(){
 const {appid}=useParams<{appid:string}>();const id=Number(appid),game=gameById(id),account=accountOf(window);
 const [saved,setSaved]=useState<Game>();
 useEffect(()=>{let active=true;setSaved(undefined);if(!game&&account)void gameRecord(account,id).then(g=>{
  if(active&&g)setSaved({id,name:g.name,last:0,minutes:0,installed:false,shortcut:!!g.result.retro,gameid:String(id)});
 }).catch(()=>{});return()=>{active=false;};},[id,account,!!game]);
 return <AchievementsPage game={game??(saved?.id===id?saved:undefined)} back={()=>Navigation.NavigateBack()}/>;
}
function Icon({achievement:a}:{achievement:Achievement}){
 const [failed,setFailed]=useState(false);
 const rare=a.done===true&&a.rarity!==undefined&&Number.isFinite(a.rarity)&&a.rarity>=0&&a.rarity<10;
 return <span className={`gha-gem${rare?' gha-gem-rare':''}`} data-earned={a.done}>
  {rare&&<><span className="gha-gem-stars" aria-hidden="true"/><span className="gha-gem-sparkles" aria-hidden="true">{Array.from({length:8},(_,i)=><i key={i}/>)}</span></>}
  {a.image&&!failed?<img src={a.image} alt="" decoding="async" onError={()=>setFailed(true)}/>:a.done?<MdEmojiEvents aria-label="Achievement artwork unavailable"/>:<MdLockOutline aria-label="Achievement artwork unavailable"/>}
 </span>;
}
export function AchievementsPage({game,back}:{game?:Game;back:()=>void}){
 const account=accountOf(window),[pinRevision,updatePins]=useState(0),[pinError,setPinError]=useState('');
 const pinned=game?pins(account,game.id):[];
 const root=useRef<HTMLDivElement>(null),list=useRef<HTMLDivElement>(null),origin=useRef<HTMLElement|null>(null),scroll=useRef(0);
 const [data,setData]=useState<AchievementResult>(),[reload,setReload]=useState(0),[sort,setSort]=useState<AchievementSort>('Game Default'),[options,setOptions]=useState(false),[detail,setDetail]=useState<Achievement>();
 useEffect(()=>{let live=true;setData(undefined);if(!game){setData({achievements:[],achievementState:'unavailable'});return;}void readGameAchievements(window,game.id,game.shortcut,reload>0).then(d=>{if(live)setData(d);});return()=>{live=false;};},[game?.id,reload,account]);
 const [view,setView]=useState<'mine'|'friends'|'global'>('mine'),[picker,setPicker]=useState(false),[friends,setFriends]=useState<Friend[]>([]),[friend,setFriend]=useState<Friend>(),[comparison,setComparison]=useState<AchievementResult>();
 useEffect(()=>{let live=true;setComparison(undefined);if(view==='friends'&&friend&&game&&!game.shortcut)void readFriendAchievements(window,game.id,friend.id).then(result=>{if(live)setComparison(result);});return()=>{live=false;};},[game?.id,friend?.id,view]);
 const close=()=>{if(picker)setPicker(false);else if(detail)setDetail(undefined);else if(options)setOptions(false);else back();};const action=useRef(close);action.current=close;
 const lastTab=useRef(0);
 const openFriends=()=>{origin.current=root.current?.ownerDocument.activeElement as HTMLElement;scroll.current=list.current?.scrollTop??0;setFriends(readSteamFriends(window).friends);setPicker(true);};
 const openOptions=()=>{origin.current=root.current?.ownerDocument.activeElement as HTMLElement;scroll.current=list.current?.scrollTop??0;setOptions(true);};
 useLayoutEffect(()=>{const el=root.current;if(!el)return;const scope=el.querySelector<HTMLElement>('.gha-dialog')??el;focusControl(!detail&&!options&&!picker&&origin.current?.isConnected?origin.current:scope.querySelector<HTMLElement>('.gha-control'));if(!detail&&!options&&!picker&&list.current)list.current.scrollTop=scroll.current;},[!!detail,options,picker]);
 useEffect(()=>{const el=root.current;if(!el)return;const handle=(e:Event)=>{const k=e as KeyboardEvent,d=(e as CustomEvent).detail;const cancel=e.type==='vgp_oncancel'||k.key==='Escape',menu=e.type==='vgp_onmenu'||k.key==='ContextMenu';const direction=e.type==='vgp_ondirection'?d?.button:({ArrowUp:9,ArrowDown:10,ArrowLeft:11,ArrowRight:12} as any)[k.key];if(!cancel&&!menu&&!direction)return;e.preventDefault();e.stopImmediatePropagation();if(cancel){if(!k.repeat&&!d?.is_repeat)action.current();return;}if(menu){if(!detail&&!options&&!picker)openOptions();return;}const dialog=el.querySelector('.gha-dialog');
 const current=(e.target as HTMLElement).closest<HTMLElement>('.gha-control');
 const items=(selector:string)=>Array.from(el.querySelectorAll<HTMLElement>(selector)).filter(n=>!n.hasAttribute('disabled'));
 const vertical=direction===9||direction===10, step=direction===9||direction===11?-1:1;
 const adjacent=(group:HTMLElement[])=>group[Math.max(0,Math.min(group.length-1,group.indexOf(current!)+step))];
 let next:HTMLElement|undefined;
 if(dialog){if(vertical)next=adjacent(items('.gha-dialog .gha-control'));}
 else {
  const tabs=items('.gha-tabs .gha-control'),rows=items('.gha-list .gha-control'),tab=tabs.indexOf(current!);
  if(tab>=0){lastTab.current=tab;next=vertical?(direction===10?rows[0]:undefined):adjacent(tabs);}
  else if(vertical){next=current===rows[0]&&direction===9?tabs[lastTab.current]:adjacent(rows);}
 }
 if(next){focusNavigation(next);next.scrollIntoView({block:'nearest',inline:'nearest'});};};for(const event of ['keydown','vgp_oncancel','vgp_ondirection','vgp_onmenu'])el.addEventListener(event,handle,true);return()=>{for(const event of ['keydown','vgp_oncancel','vgp_ondirection','vgp_onmenu'])el.removeEventListener(event,handle,true);};},[detail,options,picker]);
 // Animate visible decorations only; one observer owns the whole page.
 useEffect(()=>{const el=root.current;if(!el||typeof IntersectionObserver==='undefined')return;const observer=new IntersectionObserver(entries=>{for(const entry of entries)(entry.target as HTMLElement).dataset.visible=String(entry.isIntersecting);},{threshold:0.01});el.querySelectorAll('.gha-gem-rare').forEach(n=>observer.observe(n));return()=>observer.disconnect();},[data,sort,detail,view]);
 const button=(label:string,fn:()=>void)=><Focusable role="button" tabIndex={0} className="gha-control gha-button" focusClassName="gha-focus" onActivate={()=>{playSelectionSound();fn();}} onClick={fn}>{label}</Focusable>;
 const overview=game?(window as any).appStore?.GetAppOverviewByAppID?.(game.id):undefined;
 const cover=game?{...game,artwork:[...(overview?portraitUrls(overview):[]),...(game.artwork??[])]}:undefined;
 const reveal=useRevealHidden();
 const rows=sortAchievements((data?.achievements??[]).map(a=>visibleAchievement(a,reveal)),sort).sort((a,b)=>Number(pinned.includes(b.id))-Number(pinned.includes(a.id))),earned=data?.achievements.filter(a=>a.done).length??0,total=data?.achievements.length??0,percent=total?Math.round(earned/total*100):0;
 const stats=(a:Achievement)=><><span>{pinned.includes(a.id)?'Pinned · ':''}{a.done?'Unlocked':'Locked'} · {a.grade??'Grade unavailable'}</span>{a.rarity!==undefined&&<span>{rarityLabel(a.rarity)} | {a.rarity.toFixed(1)}% of players earned</span>}</>;
 return <Focusable ref={root} className="gha-root" onCancelButton={e=>{e.preventDefault();e.stopPropagation();action.current();}}><style>{achievementCSS}{homeHeaderCSS(classMap)}{footerSelector(classMap).split(',').filter(Boolean).map(s=>`body:has(.gha-root) ${s}{display:none!important}`).join('')}</style><div className="gha-main" inert={!!detail||options||picker}><header className="gha-header"><div className="gha-game">{cover&&(cover.shortcut?<SwitcherArtwork game={cover}/>:<StoreCover id={cover.id} name={cover.name} capsule={cover.artwork[0]}/>)}<h1>{game?.name??'Achievements'}</h1></div><div className="gha-summary"><MdEmojiEvents/><div><span>Your progress</span><strong>{data?.achievementState==='ready'?`${percent}%`:'—'}</strong><progress value={earned} max={total||1}/></div><div><span>Earned</span><strong>{data?.achievementState==='ready'?`${earned}/${total}`:'—'}</strong></div></div></header><div className="gha-toolbar"><span>All achievements: {data?total:'…'}{data?.offline?' · Saved offline':''}{data?.platinum?' · Platinum earned':''}<small style={{display:'block'}}>GameHub awards Platinum at 85% completion.</small></span><div className="gha-tabs">{game?.shortcut&&button('RetroAchievements',()=>openRetroSetup(game.id,()=>setReload(v=>v+1)))}{button(view==='mine'?'Your achievements ✓':'Your achievements',()=>setView('mine'))}{button(view==='friends'?`Friends · ${friend?.name??'Choose'}`:'Compare with friends',openFriends)}{button(view==='global'?'Global ✓':'Global',()=>setView('global'))}{data?.achievements.some(a=>a.hidden)&&button(reveal?'Hide hidden details':'Reveal hidden details',()=>setRevealHidden(!reveal))}{button(`Sort by: ${sort}`,openOptions)}</div></div>{view==='friends'&&<div className="gha-comparison-summary">{game?.shortcut?'Friend comparison is unavailable for non-Steam games.':!comparison?<LoadingSurface label="Loading friend achievements"/>:comparison.achievementState!=='ready'?"This friend's achievements are private or unavailable for this game.":`${friend?.name}: ${comparison.done}/${comparison.total} unlocked (${Math.round((comparison.done??0)/(comparison.total||1)*100)}%) · You: ${earned}/${total} (${percent}%)`}</div>}<div className="gha-list" ref={list}><MdSort className="gha-sort-icon"/>{rows.map(a=><Focusable key={a.id} role="button" tabIndex={0} className="gha-control gha-row" focusClassName="gha-focus" onActivate={()=>{playSelectionSound();origin.current=root.current?.ownerDocument.activeElement as HTMLElement;scroll.current=list.current?.scrollTop??0;setDetail(a);}} onClick={e=>{origin.current=e.currentTarget;scroll.current=list.current?.scrollTop??0;setDetail(a);}}><div className="gha-icon"><Icon key={a.image??a.id} achievement={a}/></div><div className="gha-info"><strong>{a.name}</strong>{stats(a)}</div><div className="gha-compare-cell">{view==='global'?<><strong>{a.rarity!==undefined?`${a.rarity.toFixed(1)}%`:'Unavailable'}</strong><span>of players earned</span>{a.rarity!==undefined&&<progress max={100} value={a.rarity}/>}</>:view==='friends'?<><span>You: {pinned.includes(a.id)?'Pinned · ':''}{a.done?'Unlocked':'Locked'} · {a.grade??'Grade unavailable'}</span><span>{friend?.name}: {comparison?.achievementState==='ready'?(comparison.achievements.find(f=>f.id===a.id)?.done===true?'Unlocked':comparison.achievements.some(f=>f.id===a.id)?'Locked':'Unavailable'):'Unavailable'}</span></>:<time>{achievementDate(a)}</time>}</div><div className="gha-description">{a.description}</div></Focusable>)}{!rows.length&&<div className="gha-empty">{!data?<LoadingSurface label={game?.shortcut?'Loading RetroAchievements':'Loading Steam achievements'}/>:data.achievementState==='unsupported'?'Open RetroAchievements to connect your account or link this shortcut to a game ID.':data.achievementState==='unavailable'?'Achievement data is unavailable. Check your connection and try again.':total?'No achievements match this filter.':'This game has no achievements.'}{data?.achievementState==='unavailable'&&button('Retry',()=>setReload(n=>n+1))}</div>}</div></div>{(options||detail||picker)&&<div className="gha-shade"><section className="gha-dialog" role="dialog" aria-modal="true" aria-label={picker?'Compare with friends':detail?.name??'Sort achievements'}>{picker?<><h2>Compare with friends</h2>{game?.shortcut?<p>Steam friend achievements are unavailable for non-Steam games.</p>:friends.length?friends.map(f=><div key={f.id} className="gha-friend">{f.avatar&&<img src={f.avatar} alt=""/>}{button(f.name,()=>{setComparison(undefined);setFriend(f);setView('friends');setPicker(false);})}</div>):<p>Steam has not loaded your friends. Check your Steam connection and reopen this picker.</p>}</>:detail?<><div className="gha-detail-icon"><Icon achievement={detail}/></div><h2>{detail.name}</h2>{!reveal&&detail.hidden&&detail.secret&&button('Reveal hidden trophy',()=>setDetail({...detail,...detail.secret,hidden:false}))}<p>{detail.description}</p><div className="gha-info">{stats(detail)}</div><p>{achievementDate(detail)}</p>{account&&game&&button(pinned.includes(detail.id)?'Unpin trophy':'Pin trophy',()=>{if(setPin(account,game.id,detail.id,!pinned.includes(detail.id))){updatePins(pinRevision+1);setPinError('');}else setPinError('Could not pin trophy. Up to five can be pinned per game.');})}<p role="status">{pinError}</p>{detail.current!==undefined&&detail.max!==undefined&&detail.max>0&&<p>{detail.current} / {detail.max}</p>}</>:<><h2>Sort achievements</h2>{button(game?.shortcut?'Refresh RetroAchievements':'Refresh from Steam',()=>{setReload(n=>n+1);setOptions(false);})}{achievementSorts.filter(s=>!s.includes('Unlocked')||['Locked','Unlocked'].includes(s)||data?.achievements.some(a=>a.done&&a.unlocked>0)).filter(s=>!['Rarest First','Most Common'].includes(s)||data?.achievements.some(a=>a.rarity!==undefined)).map(s=><div key={s}>{button(s,()=>{setSort(s);setOptions(false);})}</div>)}</>}{button('Back',close)}</section></div>}</Focusable>;
}
