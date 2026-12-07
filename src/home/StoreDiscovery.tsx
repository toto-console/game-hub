import {useEffect,useLayoutEffect,useRef,useState,type MutableRefObject} from 'react';
import {Navigation} from '@decky/ui';
import {openGameHubWeb} from '../fullscreen-web';
import {StoreAction} from './StoreAction';
import {StoreCover} from './StoreCover';
import {browseSearch,pageSize} from './store-search';
import {catalogItems,catalogCapsule,region,friendsGameplay} from './store-account';
import {readSteamFriends} from '../model';
import {focusControl} from '../navigation';

type Query=Record<string,string>;
export const categories:Record<string,Query>={
 'All Games':{},'Recommended for You':{},'Popular with Friends':{},'Anime / Japanese Games':{tags:'4085'},
 Multiplayer:{category2:'1'},'Single-player':{category2:'2'},'Co-op':{category2:'9'},'Local Multiplayer':{tags:'7368'},
 Action:{tags:'19'},Adventure:{tags:'21'},Shooters:{tags:'1774'},RPG:{tags:'122'},JRPG:{tags:'4434'},Fighting:{tags:'1743'},
 'Rhythm & Music':{tags:'1752'},'Visual Novels':{tags:'3799'},Strategy:{tags:'9'},Simulation:{tags:'599'},Sports:{tags:'701'},
 Racing:{tags:'699'},Horror:{tags:'1667'},'Open World':{tags:'1695'},Survival:{tags:'1662'},Platformers:{tags:'1625'},
 Puzzle:{tags:'1664'},Indie:{tags:'492'},Casual:{tags:'597'},'Free to Play':{tags:'113'},'Early Access':{tags:'493'},
 'New Releases':{sort_by:'Released_DESC',filter:'newreleases'},'Upcoming Games':{filter:'comingsoon'},'Special Offers':{specials:'1'},'Steam Deck Verified':{deck_compatibility:'3'}
};
type Shelf={label:string;q?:Query;items?:Item[]};
type Item={id:number;name:string;price?:string;image?:string;avatars?:string[];owned?:boolean;wishlisted?:boolean;tags?:number[]};
const intersect=(a:Query,b:Query)=>({...a,...b,...(a.tags&&b.tags?{tags:a.tags+','+b.tags}:{})});
export function categoryShelves(category:string):Shelf[]{
 const base=categories[category]??{};
 const facets:Record<string,Record<string,string>>={RPG:{'Turn-based RPGs':'10695','Action RPGs':'4231','Open-world RPGs':'1695','Story-rich RPGs':'1742'},Fighting:{'Anime fighters':'4085','2D fighters':'4736','3D fighters':'6506','Local multiplayer fighters':'7368'},Horror:{'Survival horror':'3978','Psychological horror':'1721','Multiplayer horror':'3859'},Multiplayer:{'Competitive multiplayer':'3878','Online co-op':'3843','Free multiplayer games':'113'},'Rhythm & Music':{'Rhythm action':'19','Anime rhythm games':'4085','Music games':'1621'}};
 const shelves:([string,Query])[]=category==='All Games'?
 [['Top sellers',{filter:'topsellers'}],['New releases',categories['New Releases']],['Upcoming games',categories['Upcoming Games']],['Special offers',{specials:'1'}],['Top rated',{sort_by:'Reviews_DESC'}],...['Free to Play','Multiplayer','Single-player','Co-op','Anime / Japanese Games','Indie','Steam Deck Verified'].map((s):[string,Query]=>[s,categories[s]])]:
 category==='Anime / Japanese Games'?[['Popular anime games',{tags:'4085'}],['Japanese RPGs',{tags:'4434'}],...Object.entries({'Anime fighting games':'1743','Visual novels':'3799','Anime action':'19','Anime rhythm games':'1752','Anime adventures':'21','Anime indie games':'492','Free anime games':'113'}).map(([name,tag]):[string,Query]=>[name,{tags:'4085,'+tag}]),['New anime releases',{tags:'4085',filter:'newreleases'}],['Upcoming anime games',{tags:'4085',filter:'comingsoon'}],['Anime games on sale',{tags:'4085',specials:'1'}]]:
 [['Popular '+category,base],['Top rated '+category,{...base,sort_by:'Reviews_DESC'}],...[['Co-op',{category2:'9'}],['Indie',{tags:'492'}],['Special offers',{specials:'1'}]].map(([name,q]):[string,Query]=>[category+' · '+name,intersect(base,q as Query)])];
 for(const [label,tag] of Object.entries(facets[category]??{}))shelves.push([label,intersect(base,{tags:tag})]);
 return shelves.map(([label,q])=>({label,q:{category1:'998',...q}}));
}
const cached=new Map<string,{time:number;value:ReturnType<typeof browseSearch>}>();
async function page(q:Query,index:number){
 const loc=region(),key=JSON.stringify([(window as any).App?.m_CurrentUser?.strSteamID,loc.COUNTRY,loc.LANGUAGE,q,index]);
 const old=cached.get(key);if(old&&Date.now()-old.time<120000)return old.value;
 const query=q.supportedlang==='current'?{...q,supportedlang:loc.LANGUAGE}:q;
 const value=browseSearch(query,index*pageSize).then(async result=>{
  const ids=result.entries.flatMap(e=>e.appid?[{appid:e.appid}]:[]);
  const rows=await catalogItems(ids,false,false,true);
  const byId=new Map(rows.map(p=>[p.id,p]));
  return {...result,entries:result.entries.flatMap(e=>{
   const p=byId.get(e.appid),f=p?.user_filter_failure;
   if(!p?.visible||f?.ignored||f?.ignored_creator||f?.excluded_content_descriptorids?.length||f?.excluded_tagids?.length||f?.filter_failure&&!f?.already_owned&&!f?.on_wishlist)return [];
   const price=p.best_purchase_option;
   const detail=[f?.already_owned?'In Library':undefined,f?.on_wishlist?'Wishlisted':undefined,
    price?.discount_pct&&!price.hide_discount_pct_for_compliance&&!price.should_suppress_discount_pct?'−'+price.discount_pct+'% '+(price.formatted_original_price??''):undefined,
    price?.formatted_final_price||(p.is_free?'Free to play':e.detail)].filter(Boolean).join(' · ');
   return [{...e,owned:!!f?.already_owned,wishlisted:!!f?.on_wishlist,detail,image:catalogCapsule(p)||e.image}];
  })};
 }).catch(e=>{cached.delete(key);throw e});
 if(cached.size>=96)cached.delete(cached.keys().next().value!);
 cached.set(key,{time:Date.now(),value});return value;
}
function ShelfView({s,expanded,show,open}:{s:Shelf;expanded:boolean;show:()=>void;open:(id:number)=>void}){
 const el=useRef<HTMLElement>(null),[visible,see]=useState(expanded),[index,next]=useState(0),[sort,order]=useState(''),[discount,filter]=useState(false),[attempt,retry]=useState(0);
 const [features,setFeatures]=useState(0),[language,setLanguage]=useState(false),[free,onlyFree]=useState(false);
 const featureFilters:[string,Query][]=[['All features',{}],['Steam Deck Verified',{deck_compatibility:'3'}],['Multiplayer',{category2:'1'}],['Single-player',{category2:'2'}],['Co-op',{category2:'9'}]];
 const [data,set]=useState<{items:Item[];more?:boolean;error?:boolean}>();
 useEffect(()=>{const node=el.current;if(!node||visible)return;if(typeof IntersectionObserver==='undefined'){see(true);return}const o=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){see(true);o.disconnect()}},{root:node.closest('.cs-scroll'),rootMargin:'240px'});o.observe(node);return()=>o.disconnect()},[visible]);
 useEffect(()=>{if(!visible||!s.q)return;let active=true;set(undefined);
 page({...s.q,...featureFilters[features][1],...(s.q.category2&&featureFilters[features][1].category2?{category2:[...new Set([s.q.category2,featureFilters[features][1].category2])].join(',')}:{}),...(language?{supportedlang:'current'}:{}),...(free?{maxprice:'free'}:{}),...(sort?{sort_by:sort}:{}),...(discount?{specials:'1'}:{})},index).then(r=>{if(active)set({more:r.more,items:r.entries.flatMap(e=>e.appid?[{id:e.appid,name:e.label,image:e.image,price:e.detail,owned:'owned' in e&&!!e.owned,wishlisted:'wishlisted' in e&&!!e.wishlisted}]:[])})}).catch(()=>{if(active)set({items:[],error:true})});return()=>{active=false}},[visible,s.label,sort,index,attempt,discount,features,language,free]);
 const [libraryFilter,library]=useState(0);
 const items=(s.items??data?.items)?.filter(p=>!expanded||libraryFilter===0||(libraryFilter===1?!p.owned:p.wishlisted)),button=(name:string,fn:()=>void,label=name)=><StoreAction className="cs-control cs-chip" aria-label={name} focusClassName="cs-focus" onActivate={fn}>{label}</StoreAction>;
 const sorts=[['','Popular'],['Released_DESC','Release date'],['Reviews_DESC','User reviews'],['Price_ASC','Lowest price'],['Price_DESC','Highest price'],['Name_ASC','Name']];
 return <section ref={el} className="cs-discovery-shelf"><header><h2>{s.label}</h2>{!expanded&&!!items?.length&&button('See all '+s.label,show,'See all')}</header>
 {expanded&&s.q&&<div className="cs-actions">{button('Sort by '+sorts.find(o=>o[0]===sort)?.[1],()=>{order(sorts[(sorts.findIndex(o=>o[0]===sort)+1)%sorts.length][0]);next(0)})}{button(discount?'Discounts only':'All prices',()=>{filter(!discount);next(0)})}{button(featureFilters[features][0],()=>{setFeatures(i=>(i+1)%featureFilters.length);next(0)})}{button(language?'My Steam language':'All languages',()=>{setLanguage(v=>!v);next(0)})}{button(free?'Free games':'Any price range',()=>{onlyFree(v=>!v);next(0)})}{button(['This page · All games','This page · Hide owned','This page · Wishlist'][libraryFilter],()=>library((libraryFilter+1)%3))}</div>}
 {data?.error?<>{button('Retry '+s.label,()=>retry(i=>i+1))}{button('Browse on Steam',()=>openGameHubWeb('https://store.steampowered.com/search/?'+new URLSearchParams(s.q),u=>Navigation.NavigateToSteamWeb(u)))}</>:!items?<div className="cs-shelf-loading" aria-label="Loading games"/>:items.length===0?<p>No matching games available.</p>:<div className={'cs-layout '+(expanded?'five':'strip')}>{(expanded?items:items.slice(0,10)).map(p=><StoreAction key={p.id} className="cs-control cs-game" aria-label={p.name} focusClassName="cs-focus" onActivate={()=>open(p.id)}><StoreCover id={p.id} name={p.name} capsule={p.image}/><span>{p.name}<small>{p.price}</small>{p.avatars?.map((a,i)=><img className="cs-friend-avatar" key={i} src={a} alt=""/>)}</span></StoreAction>)}</div>}
 {expanded&&<div className="cs-actions">{index>0&&button('Previous page',()=>next(i=>i-1))}{data?.more&&button('Next page',()=>next(i=>i+1))}</div>}</section>;
}
export function StoreDiscovery({open,recommended,played,active,backHandler}:{open:(id:number)=>void;recommended:any[];played?:{name:string;items:any[]};active:boolean;backHandler:MutableRefObject<(()=>boolean)|null>}){
 const [category,select]=useState('All Games'),[full,expand]=useState<Shelf>(),[friends,setFriends]=useState<Item[]>([]);
 const tagIds=(p:any):number[]=>[...(p.tagids??[]),...(p.tags??[]).map((t:any)=>t.tagid)].filter(Number.isInteger);
 const [social,setSocial]=useState<Shelf[]>([]);
 useEffect(()=>{if(category!=='Popular with Friends')return;let live=true;
  const people=new Map(readSteamFriends(window).friends.map(f=>[f.id,f]));
  const seeds=[...new Map([...recommended,...(played?.items??[])].map(p=>[p.id,p])).values()].filter(p=>p.visible).slice(0,12);
  const run=async()=>{const shelves:Record<string,Item[]>={'Popular with friends':[],'Recently played by friends':[],'Multiplayer games your friends own':[],'Co-op games your friends own':[]};
   for(let i=0;i<seeds.length&&live;i+=3){await Promise.all(seeds.slice(i,i+3).map(async p=>{
    try{const g=await friendsGameplay(p.id);
     for(const [label,entries] of Object.entries({'Popular with friends':g.owns,'Recently played by friends':g.played_recently,'Multiplayer games your friends own':tagIds(p).includes(3859)?g.owns:[],'Co-op games your friends own':tagIds(p).includes(1685)?g.owns:[]})){
      const ids=[...new Set<string>((entries??[]).map((e:any)=>e.steamid))].filter(id=>people.has(id));
      if(ids.length>=(label==='Popular with friends'?2:1))shelves[label].push({id:p.id,name:p.name,image:catalogCapsule(p),price:ids.length+' '+(ids.length===1?'friend':'friends'),avatars:ids.flatMap(id=>people.get(id)?.avatar??[]).slice(0,4)});
     }
    }catch{/* Steam may withhold friend gameplay. */}
   }));}
   if(live)setSocial(Object.entries(shelves).filter(([,items])=>items.length).map(([label,items])=>({label,items})));
  };void run();return()=>{live=false};
 },[category,recommended,played]);
 const root=useRef<HTMLDivElement>(null),origin=useRef<HTMLElement|null>(null),top=useRef(0);
 useEffect(()=>{let live=true;const snapshot=readSteamFriends(window),groups=new Map<number,string[]>();
 for(const f of snapshot.friends){if(f.state==='playing'&&f.gameAppId){const avatars=groups.get(f.gameAppId)??[];if(f.avatar)avatars.push(f.avatar);groups.set(f.gameAppId,avatars)}}
 if(groups.size)catalogItems([...groups.keys()].slice(0,40).map(appid=>({appid})),false,false,true,30).then(rows=>{if(live)setFriends(rows.filter(r=>r.visible&&!r.user_filter_failure?.ignored).map(r=>({id:r.id,name:r.name,image:catalogCapsule(r),tags:tagIds(r),avatars:groups.get(r.id)?.slice(0,4)})))}).catch(()=>{});return()=>{live=false}},[]);
 useLayoutEffect(()=>{if(!active)return;const back=()=>{if(!full)return false;expand(undefined);return true};backHandler.current=back;return()=>{if(backHandler.current===back)backHandler.current=null}},[active,full]);
 useLayoutEffect(()=>{if(!active)return;if(full)focusControl(root.current?.querySelector<HTMLElement>('.cs-expanded .cs-control'));else if(origin.current){focusControl(origin.current);const pane=root.current?.closest('.cs-scroll');if(pane)pane.scrollTop=top.current;origin.current=null}},[full]);
 const shelf=(s:Shelf)=><ShelfView key={s.label} s={s} expanded={false} open={open} show={()=>{origin.current=root.current?.ownerDocument.activeElement as HTMLElement;top.current=root.current?.closest('.cs-scroll')?.scrollTop??0;expand(s)}}/>;
 const accountShelf=(label:string,rows:any[])=>rows.length?shelf({label,items:rows.filter(r=>!(window as any).appStore?.GetAppOverviewByAppID?.(r.id)?.subscribed_to).map(r=>({id:r.id,name:r.name,image:catalogCapsule(r),price:r.best_purchase_option?.formatted_final_price}))}):null;
 return <div ref={root} className="cs-discovery"><div hidden={!!full} inert={!!full}><div className="strip cs-chips">{Object.keys(categories).map(name=><StoreAction key={name} className={'cs-control cs-chip '+(category===name?'active':'')} aria-pressed={category===name} aria-label={name} focusClassName="cs-focus" onActivate={()=>select(name)}>{name}</StoreAction>)}</div>
 {['All Games','Recommended for You'].includes(category)&&<>{accountShelf('Recommended by Steam',recommended)}{played&&accountShelf('Because you played '+played.name,played.items)}{category==='Recommended for You'&&!recommended.length&&!played&&<p>Steam recommendations are unavailable for this account.</p>}</>}
 {['All Games','Popular with Friends'].includes(category)&&(friends.length?shelf({label:'Friends are playing',items:friends}):category==='Popular with Friends'&&<p>No friends are sharing a current game.</p>)}
 {category==='Popular with Friends'&&social.map(shelf)}
 {category==='Anime / Japanese Games'&&<>
 {recommended.some(r=>tagIds(r).includes(4085))&&accountShelf('Anime recommended by Steam',recommended.filter(r=>tagIds(r).includes(4085)))}
 {friends.some(r=>r.tags?.includes(4085))&&shelf({label:'Anime your friends are playing',items:friends.filter(r=>r.tags?.includes(4085))})}</>}
 {!['Recommended for You','Popular with Friends'].includes(category)&&categoryShelves(category).map(shelf)}</div>
 {full&&<div className="cs-expanded"><StoreAction className="cs-control cs-chip" focusClassName="cs-focus" onActivate={()=>expand(undefined)}>Back</StoreAction><ShelfView key={full.label} s={full} expanded open={open} show={()=>{}}/></div>}</div>;
}
