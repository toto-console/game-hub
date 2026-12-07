import {Focusable,Navigation} from '@decky/ui';
import {useEffect,useLayoutEffect,useState,useRef,type HTMLAttributes} from 'react';
import {MdEmojiEvents} from 'react-icons/md';
import {persona} from './home/upstream/steam';
import {accountOf,gameRecord,savedGames,totals,levelFor,type TrophyGame} from './trophy-ledger';
import {refreshTrophies} from './trophy-sync';
import {landscapeUrls,portraitUrls} from './library-art';
import {GameAsset} from './GameActivity';
import {focusControl} from './navigation';
import {TrophyArt} from './home/HomeSummary';
import {trophyStyle} from './trophy-profile-style';
import {MdMoreHoriz,MdTune,MdChevronRight} from 'react-icons/md';
import {noticePreferences,setNoticePreferences} from './trophy-preferences';
export const trophyProfile='/game-hub/trophies';
const grades=['Platinum','Gold','Silver','Bronze'] as const;
type Section='Games'|'Recently earned';
let origin:{account:string;key:string;section:Section;filter:number}|undefined;
type NavigationNode={TakeFocus:()=>boolean};
const nodes=new WeakMap<HTMLElement,{current:NavigationNode|null}>();
function takeFocus(target?:HTMLElement|null){
 if(target&&!nodes.get(target)?.current?.TakeFocus())focusControl(target);
}
function TrophyButton({onClick,preferredFocus,...props}:Omit<HTMLAttributes<HTMLDivElement>,'onClick'>&{onClick:()=>void;preferredFocus?:boolean}){
 const el=useRef<HTMLDivElement>(null),nav=useRef<NavigationNode|null>(null);
 useLayoutEffect(()=>{const target=el.current;if(target){nodes.set(target,nav);return()=>{nodes.delete(target);};}},[]);
 return <Focusable {...props} ref={el} {...{navRef:nav,preferredFocus}} role="button" data-tp-control="" tabIndex={0} noFocusRing focusClassName="tp-focused" onActivate={onClick} onClick={onClick}>{props.children}</Focusable>;
}
function Medals({stats,labels=false}:{stats:ReturnType<typeof totals>;labels?:boolean}){
 return <div className={'tp-medals'+(labels?' large':'')}>{grades.map((grade,i)=><div key={grade} aria-label={stats[grade]+' '+grade} title={grade}>
 <TrophyArt tier={i}/><span><b>{stats[grade].toLocaleString()}</b>{labels&&<small>{grade}</small>}</span></div>)}</div>;
}
function Cover({game}:{game:TrophyGame}){
 const overview=(window as any).appStore?.GetAppOverviewByAppID?.(game.id);
 const sources=overview?[...landscapeUrls(overview),...portraitUrls(overview)]:['https://shared.steamstatic.com/store_item_assets/steam/apps/'+game.id+'/header.jpg'];
 return <span className="tp-cover"><span aria-hidden="true">{game.name.slice(0,1)}</span><GameAsset sources={sources} lazy/></span>;
}
function Meter({value,label}:{value:number;label:string}){
 return <div className="tp-meter" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}><i style={{width:value+'%'}}/></div>;
}
export function TrophyProfile(){
 const account=accountOf(window),savedOrigin=useRef(origin?.account===account?origin:undefined).current;
 const [section,setSection]=useState<Section>(savedOrigin?.section??'Games'),[options,setOptions]=useState(false);
 const trigger=useRef<HTMLElement|null>(null),menu=useRef(false);
 const showOptions=()=>{trigger.current=root.current?.ownerDocument.activeElement as HTMLElement;menu.current=true;setOptions(true);};
 const closeOptions=()=>{menu.current=false;setOptions(false);};
 useLayoutEffect(()=>{if(options)takeFocus(root.current?.querySelector('.tp-dialog [data-tp-control]'));else if(trigger.current?.isConnected){takeFocus(trigger.current);trigger.current=null;}},[options]);
 const [games,setGames]=useState<TrophyGame[]>([]),[filter,setFilter]=useState(savedOrigin?.filter??0),[status,setStatus]=useState(''),[prefs,setPrefs]=useState(noticePreferences);
 const root=useRef<HTMLDivElement>(null);
 useEffect(()=>{let live=true;async function load(){try{const list=await savedGames(account);if(live){setGames(list.filter(g=>g.verifiedRarity));if(!account)setStatus('Waiting for your Steam account.');}}catch{if(live)setStatus('Trophy storage is unavailable.');}}
 void load();const changed=async(e:Event)=>{const id=(e as CustomEvent).detail;if(!account||!Number.isSafeInteger(id))return;
 try{const record=await gameRecord(account,id);if(live&&record?.verifiedRarity)setGames(old=>[...old.filter(g=>g.id!==id),record]);}catch{/* Keep the last readable snapshot. */}};window.addEventListener('gh-trophy-saved',changed);
 return()=>{live=false;window.removeEventListener('gh-trophy-saved',changed);};},[account]);
 useEffect(()=>{
  const el=root.current;if(!el)return;
  function navigate(event:Event){
   const key=(event as KeyboardEvent).key,button=(event as CustomEvent).detail?.button;
   const dir=event.type==='vgp_ondirection'?button:({ArrowUp:9,ArrowDown:10,ArrowLeft:11,ArrowRight:12} as Record<string,number>)[key];
   const active=el!.ownerDocument.activeElement?.closest<HTMLElement>('[data-tp-control]');
   if(event.type==='vgp_onmenu'||key==='ContextMenu'){event.preventDefault();event.stopImmediatePropagation();if(!menu.current)showOptions();return;}
   if(event.type==='vgp_oncancel'||key==='Escape'){event.preventDefault();event.stopImmediatePropagation();if(!(event as CustomEvent).detail?.is_repeat&&!(event as KeyboardEvent).repeat){if(menu.current)closeOptions();else Navigation.NavigateBack();}return;}
   if(!active||!el!.contains(active)){
    if([9,10,11,12].includes(dir)){const first=el!.querySelector<HTMLElement>(menu.current?'.tp-dialog [data-tp-control]':'nav [aria-pressed=true]');takeFocus(first);}
    return;
   }
   if(event.type==='keydown'&&(key==='Enter'||key===' ')){event.preventDefault();event.stopImmediatePropagation();if(!(event as CustomEvent).detail?.is_repeat)active.click();return;}
   if(![9,10,11,12].includes(dir))return;
   event.preventDefault();event.stopImmediatePropagation();
   const list=el!.querySelector('.tp-scroll');
   const first=list?.querySelector<HTMLElement>('[data-tp-control]');
   const tab=el!.querySelector<HTMLElement>('.tp-toolbar [aria-pressed=true]');
   if(!menu.current&&first&&tab){
    const topRow=list!.contains(active)&&Math.abs(active.offsetTop-first.offsetTop)<2;
    if(dir===9&&topRow){takeFocus(tab);return;}
    if(dir===10&&active.closest('.tp-toolbar')){takeFocus(first);first.scrollIntoView({block:'nearest'});return;}
   }
   const vertical=dir<=10,sign=dir===9||dir===11?-1:1,from=active.getBoundingClientRect();
   let best:HTMLElement|undefined,min=Infinity;
   for(const target of Array.from(el!.querySelectorAll<HTMLElement>(menu.current?'.tp-dialog [data-tp-control]':'.tp-main [data-tp-control]'))){
    const rect=target.getBoundingClientRect(),dy=(rect.top+rect.bottom-from.top-from.bottom)/2,dx=(rect.left+rect.right-from.left-from.right)/2;
    const along=(vertical?dy:dx)*sign,cross=Math.abs(vertical?dx:dy);
    if(along<=1||(!vertical&&cross>from.height/2))continue;
    const score=along+cross*.45;if(score<min){min=score;best=target;}
   }
   if(best){takeFocus(best);best.scrollIntoView({block:'nearest',inline:'nearest',behavior:best.ownerDocument.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});}
  }
  const events=['keydown','vgp_ondirection','vgp_oncancel','vgp_onmenu'];events.forEach(e=>el.addEventListener(e,navigate,true));return()=>events.forEach(e=>el.removeEventListener(e,navigate,true));
 },[]);
 const restored=useRef(false);useEffect(()=>{
  if(restored.current||options)return;
  const buttons=Array.from(root.current?.querySelectorAll<HTMLElement>('[data-key]')??[]);
  const target=buttons.find(b=>b.dataset.key===savedOrigin?.key)??(!savedOrigin||games.length?buttons.find(b=>b.dataset.key===section):undefined);
  if(target){takeFocus(target);target.scrollIntoView({block:'nearest'});restored.current=true;origin=undefined;}
 },[games,options,section,savedOrigin]);
 const all=games.filter(g=>g.result.total||g.platinum),stats=totals(games),level=levelFor(stats.xp),person=persona();
 const recent=all.flatMap(g=>g.result.achievements.filter(a=>a.done&&a.unlocked>0).map(a=>({a,g}))).sort((x,y)=>y.a.unlocked-x.a.unlocked).slice(0,12);
 const complete=(g:TrophyGame)=>!!g.result.total&&g.result.done===g.result.total;
 const list=all.filter(g=>!filter||(filter===1)===complete(g)).sort((a,b)=>a.name.localeCompare(b.name));
 const tier=grades.findIndex(g=>level.rank.startsWith(g)),percent=level.next?Math.floor(100*level.progress/level.next):100;
 function open(g:TrophyGame,key:string){origin={account,key,section,filter};Navigation.Navigate('/game-hub/achievements/'+g.id);}
 const change=(patch:Partial<typeof prefs>)=>{const next={...prefs,...patch};if(setNoticePreferences(next))setPrefs(next);else setStatus('Could not save notification settings.');};
 return <Focusable ref={root} className="gh-trophy-profile"><style>{trophyStyle}</style>
 <main className="tp-main" inert={options}><header className="tp-top"><h1>Trophies</h1><div className="tp-person">{person.avatar&&<img src={person.avatar} alt=""/>}{person.name}</div><TrophyButton className="tp-options" aria-label="Options" title="Options" onClick={showOptions}><MdMoreHoriz/></TrophyButton></header>
 <section className="tp-summary" aria-label="Trophy level and collection totals">
 <div className={'tp-emblem metal-'+tier}><div><TrophyArt tier={tier}/></div></div>
 <div className="tp-level"><small>Trophy level</small><div><strong>{level.level}</strong><span>{level.rank}</span></div><Meter value={percent} label="Level progress"/><small>{level.next?level.progress+' / '+level.next+' XP':'Maximum level'}<span>{percent}%</span></small></div>
 <Medals stats={stats} labels/><div className="tp-total"><small>Total trophies</small><strong>{stats.total.toLocaleString()}</strong>{!!stats.ungraded&&<small>{stats.ungraded} awaiting rarity</small>}</div></section>
 <div className="tp-toolbar"><nav>{(['Games','Recently earned'] as const).map(tab=><TrophyButton key={tab} preferredFocus={section===tab} data-key={tab} aria-pressed={section===tab} onClick={()=>setSection(tab)}>{tab}</TrophyButton>)}</nav>{section==='Games'&&<TrophyButton className="tp-filter" onClick={()=>setFilter((filter+1)%3)}><MdTune/>{['All games','Completed','Incomplete'][filter]}</TrophyButton>}</div>
 <section className="tp-scroll" key={section} aria-label={section}>{section==='Games'?list.map(g=>{const pct=g.result.total?Math.floor(100*(g.result.done??0)/g.result.total):0;return <TrophyButton className="tp-game" key={g.id} data-key={'game'+g.id} data-game={g.id} onClick={()=>open(g,'game'+g.id)}>
 <Cover game={g}/>
 <div className="tp-game-info"><b>{g.name}</b><small>{g.result.done} / {g.result.total} earned{g.platinum&&<span className="tp-platinum">Platinum earned</span>}</small></div><div className="tp-percent"><b>{pct}%</b><Meter value={pct} label={g.name+' completion'}/></div><Medals stats={totals([g])}/><MdChevronRight/></TrophyButton>;}):
 <div className="tp-recent">{recent.map(({a,g})=>{const key='recent'+g.id+':'+a.id;return <TrophyButton key={key} data-key={key} onClick={()=>open(g,key)}><div className="tp-recent-art">{a.image?<img src={a.image} alt=""/>:<MdEmojiEvents/>}{a.grade&&<span><TrophyArt tier={grades.indexOf(a.grade)}/></span>}</div><small>{g.name}</small><b>{a.name}</b><time>{new Date(a.unlocked*1000).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})}</time></TrophyButton>;})}</div>}
 {!(section==='Games'?list.length:recent.length)&&<p>{status||(!games.length?'Waiting for synchronized trophies.':section==='Games'?'No games match this filter.':'No dated trophy unlocks yet.')}</p>}</section></main>
 <footer><span>{stats.xp.toLocaleString()} XP</span><span>{all.filter(complete).length} completed</span><div/><span><kbd>×</kbd> {options?'Select option':'Select'}</span><span><kbd>○</kbd> {options?'Close':'Back'}</span></footer>
 {options&&<div className="tp-shade"><section className="tp-dialog" role="dialog" aria-modal="true" aria-label="Trophy options"><h2>Trophy options</h2><TrophyButton preferredFocus onClick={()=>change({enabled:!prefs.enabled})}>Notifications<b>{prefs.enabled?'On':'Off'}</b></TrophyButton><TrophyButton onClick={()=>change({sound:!prefs.sound})}>Trophy sound<b>{prefs.sound?'On':'Off'}</b></TrophyButton><TrophyButton onClick={()=>change({duration:prefs.duration===8?4:prefs.duration+2})}>Duration<b>{prefs.duration}s</b></TrophyButton><TrophyButton onClick={()=>{window.dispatchEvent(new Event(refreshTrophies));setStatus('Collection refresh requested.');}}>Refresh collection</TrophyButton><TrophyButton onClick={closeOptions}>Close</TrophyButton><small role="status">{status||games.length+' games synchronized'}</small></section></div>}
 </Focusable>;
}
