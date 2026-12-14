import {StoreTile,Poster} from './StoreTile';
import {StoreEvent} from './StoreEvent';
import {destination} from '../store-destination';
import type {SteamPromotion} from '../store-content';
import {StoreHero} from './StoreHero';
import {productStyle} from './product-style';
import {ProductHero} from './ProductHero';
import {isInstalled} from '../library-data';
import {launch} from './upstream/steam';
import {InstallDialog} from './InstallDialog';
import {storeText} from './store-text';
import {openGameDownloads} from '../game-action';
import {useDownloadsSnapshot} from '../downloads-live';
import {GiftMenu} from './GiftMenu';
import {StoreDiscovery} from './StoreDiscovery';
import {openProductLibrary} from './native-library';
import {ownedProduct,giftable,type GiftOffer} from './store-account';
import {canResumeGame,resumeRunningGame} from '../resume-running-game';
import {useDownloadTick} from '../downloads-live';
import {BrowseCatalog,type BrowseFrame} from './BrowseCatalog';
import {browseLabels} from './browse-data';
import {LoadingSurface} from '../LoadingSurface';
import {salePage as fetchSalePage} from './store-search';
import {PointsShop} from './PointsShop';
import {SaleCatalog} from './SaleCatalog';
import {StoreAction} from './StoreAction';
import {playSound} from '../native-navigation-audio';
import {consoleMotion} from './console-motion';
import {recentApps} from './upstream/steam';
import {FreeCatalog} from './FreeCatalog';
import {defaults,type Preferences} from './store-playback';
import {StoreMedia,Thumbnail,mediaItems} from './StoreMedia';
import {AccountPage,WishAction} from './AccountPage';
import {StoreCover,warmStoreCover} from './StoreCover';
import {CatalogSearch} from './CatalogSearch';
import {ProductCommunity} from './ProductCommunity';
import {region,addBundle,addPackage,catalogItems,publicDetailsURL,discoveryItems,catalogCapsule,similarGames,wishlistIds} from './store-account';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {Focusable,GamepadButton,Navigation,Router,useParams} from '@decky/ui';
import {MdBarChart,MdEvent,MdLocalOffer,MdExplore,MdDateRange,MdCategory,MdBusiness,MdBuild,MdExtension,MdApps,MdMusicNote,MdCheckCircle,MdDevices,MdVisibility,MdPeople,MdGroups,MdAccessibility,MdStar,MdArticle,MdCardGiftcard,MdTune,MdAutorenew,MdAccountCircle,MdWallpaper,MdGames,MdVideogameAsset,MdSportsEsports,MdPlayCircleOutline,MdShoppingBag,MdSearch,MdFavoriteBorder,MdShoppingCart,MdMoreHoriz} from 'react-icons/md';
import {boundedJSON,cachedStoreItems,steamPromotions,featuredCategories,loadStore,storeArtwork,type StoreItem} from '../store-content';
import {openGameHubWeb} from '../fullscreen-web';
import {Art} from './upstream/components';
import {bindStoreDirections} from './store-directions';
import {focusNavigation} from '../navigation';
import {focusControl} from '../navigation';
import {motionAllowed} from '../focus-motion';
import {storeStyle} from './console-store-style';

const tabs=['Latest','Collections','Deals','Free to Play','Browse'];
const steamWeb=(path:string)=>openGameHubWeb(path==='checkout'?'https://checkout.steampowered.com/checkout/':'https://store.steampowered.com/'+path,url=>Navigation.NavigateToSteamWeb(url));
function control(label:string,action:()=>void,content:React.ReactNode=label,cls='',key=label){
 return <StoreAction noFocusRing key={key} aria-label={label} className={'cs-control '+cls} focusClassName="cs-focus" onActivate={action}>{content}</StoreAction>;
}
function ProductPrimaryAction({id,purchase}:{id:number;purchase:React.ReactNode}){
 const [running,setRunning]=useState(()=>canResumeGame(id));
 const [failed,setFailed]=useState(false);
 useDownloadTick(()=>setRunning(canResumeGame(id)),[id]);
 if(!running)return <>{purchase}</>;
 return <>{control('Resume',()=>{
   try{setFailed(!resumeRunningGame(document,id));}catch{setFailed(true);}
 })}{failed&&<small role="alert">Steam could not resume this game.</small>}</>;
}
function section(title:string,children:React.ReactNode,layout:string){
 return <section key={title}><h2>{title}</h2><div className={'cs-layout '+layout}>{children}</div></section>;
}
const browseIcons=[MdGames,MdBarChart,MdEvent,MdLocalOffer,MdExplore,MdDateRange,MdCategory,MdBusiness,MdBuild,MdPlayCircleOutline,MdExtension,MdApps,MdMusicNote,MdVideogameAsset,MdCheckCircle,MdSportsEsports,MdDevices,MdVisibility,MdPeople,MdGroups,MdAccessibility,MdStar,MdArticle,MdCardGiftcard,MdTune,MdAutorenew];
const pointsDestinations=[
 {label:'Avatars',Icon:MdAccountCircle},
 {label:'Profile backgrounds',Icon:MdWallpaper},
 {label:'All Points Shop items',Icon:MdShoppingBag},
];
const collections=[
 {name:'Featured games',feed:'top_sellers'},{name:'Special offers',feed:'specials'},{name:'New releases',feed:'new_releases'}
];
type SalePreview=Awaited<ReturnType<typeof fetchSalePage>>['games'];
let preview:SalePreview=[],previewUntil=0,previewRegion='',previewRequest:Promise<SalePreview>|undefined;
function saleRegionKey(){
 try{const {COUNTRY,LANGUAGE}=region();return COUNTRY+'|'+LANGUAGE;}catch{return '';}
}
function landingDeals(){
 const key=saleRegionKey();
 if(key!==previewRegion){previewRegion=key;preview=[];previewRequest=undefined;previewUntil=0;}
 if(Date.now()<previewUntil)return Promise.resolve(preview);
 if(previewRequest)return previewRequest;
 const request=fetchSalePage(0).then(result=>{
  const list=result.games.slice(0,8);
  if(key===previewRegion){preview=list;previewUntil=Date.now()+5*60000;}
  return list;
 }).finally(()=>{if(previewRequest===request)previewRequest=undefined;});
 previewRequest=request;
 return request;
}
export function warmStoreLanding(){
 const warm=(items:{id:number;name:string;image?:string}[])=>{
  for(const item of items)warmStoreCover(item.id,item.name,item.image);
 };
 void landingDeals().then(warm).catch(()=>{});
 void loadStore().then(warm).catch(()=>{});
 void featuredCategories().then(feeds=>{
  for(const key of ['top_sellers','new_releases']){
   for(const item of (feeds?.[key]?.items??[]).filter((x:any)=>x.type===0).slice(0,4)){
    warmStoreCover(item.id,item.name,item.large_capsule_image||item.header_image);
   }
  }
 }).catch(()=>{});
}

type StorePosition={label:string;top:number;left:number;tile?:boolean};
type BrowseReturn={owner:string;key?:string;collection:string;product:number;cart:boolean;origin:StorePosition|null;frames?:BrowseFrame[];position:StorePosition};
let browseReturn:BrowseReturn|undefined;
function storeOwner(){return String((window as any).App?.m_CurrentUser?.strSteamID??'')}
function storeHistoryKey(){return (Router?.WindowStore?.GamepadUIMainWindowInstance as any)?.m_history?.location?.key;}
type StoreProps={motion?:boolean;cosmeticBadges?:boolean;trailers?:Preferences;saveTrailers?:(p:Preferences)=>void;performanceMode?:boolean};
export function ConsoleStore(props:StoreProps){
 const id=storeOwner;
 const [owner,setOwner]=useState(id);
 useEffect(()=>{const update=()=>setOwner(id());const user=window.SteamClient?.User;
  const sub=user?.RegisterForLoginStateChange?.(update);window.addEventListener('focus',update);
  return()=>{sub?.unregister?.();window.removeEventListener('focus',update)}},[]);
 return <StoreSession key={owner} {...props}/>;
}
function StoreSession({motion=true,cosmeticBadges=true,trailers=defaults,saveTrailers=()=>{},performanceMode=false}:StoreProps){
 const segment=useParams<{product?:string}>().product;
 const fromHome=segment?.startsWith('event-')?destination(segment.slice(6).replace(/~2F/g,'/').replace(/~25/g,'%')):undefined;
 const route=fromHome?undefined:segment,search=route==='search',account=route==='wishlist'||route==='cart';
 const [resume]=useState(()=>!route&&browseReturn?.owner===storeOwner()&&browseReturn.key===storeHistoryKey()?browseReturn:undefined);
 useEffect(()=>{if(!route)browseReturn=undefined;},[route]);
 const frames=useRef<BrowseFrame[]|undefined>(resume?.frames);
 const resumedPosition=useRef(resume?.position);
 const [browseProduct,selectBrowseProduct]=useState(resume?.product??0);
 const [browseCart,setBrowseCart]=useState(resume?.cart??false);
 const cartOrigin=useRef<{label:string;top:number}|null>(null);
 const product=Number(route)||(!route?browseProduct:0);
 const browseBack=useRef<(()=>boolean)|null>(null);
 const origin=useRef<StorePosition|null>(resume?.origin??null);
 const [tab,setTab]=useState(resume?4:0),[collection,setCollection]=useState(resume?.collection??''),[sorted,setSorted]=useState(false);
 const [stack,push]=useState<{promo:SteamPromotion;origin:(StorePosition & {section:string;path?:string;rails?:number[]})|null}[]>([]);
 const [initial,setInitial]=useState<SteamPromotion|undefined>(()=>fromHome?{id:0,path:fromHome.path,name:'Steam event'}:undefined);
 const eventPage=stack[stack.length-1]?.promo??initial;
 const [salePreview,setSalePreview]=useState<SalePreview>(()=>previewRegion===saleRegionKey()?preview:[]);
 useEffect(()=>{let active=true;landingDeals().then(list=>{if(active)setSalePreview(list)}).catch(()=>{});return()=>{active=false}},[]);
 const [salePage,setSalePage]=useState(0);
 const [loadingFeatured,setLoadingFeatured]=useState(()=>!cachedStoreItems().length);
 const [items,setItems]=useState<StoreItem[]>(cachedStoreItems),[feeds,setFeeds]=useState<Record<string,{items:any[]}>>({});
 const [details,setDetails]=useState<any>(),[loadedArt,setArt]=useState<{id?:number;logo?:string}>({}),[media,setMedia]=useState(''),[error,setError]=useState('');
 const [wishes,setWishes]=useState<any[]>([]),[viewed,setViewed]=useState<any[]>([]);
 useEffect(()=>{let live=true;wishlistIds().then(ids=>catalogItems(ids.map(appid=>({appid})))).then(rows=>{if(live)setWishes(rows)}).catch(()=>{});return()=>{live=false}},[route]);
 useEffect(()=>{let live=true;try{
   const key='gh-viewed-'+(window as any).App.m_CurrentUser.strSteamID;
   const old=JSON.parse(sessionStorage.getItem(key)||'[]');
   const ids:number[]=(product?[product,...old.filter((n:number)=>n!==product)]:old).slice(0,20);
   if(product)sessionStorage.setItem(key,JSON.stringify(ids));
   catalogItems(ids.map(appid=>({appid}))).then(rows=>{if(live)setViewed(rows.filter(p=>p.visible))}).catch(()=>{});
  }catch{}return()=>{live=false}},[product]);
 const [played,setPlayed]=useState<{name:string;items:any[]}>();
 useEffect(()=>{let live=true;const game=recentApps(50).find(p=>p.app_type===1);if(game)similarGames(game.appid).then(items=>{if(live&&items.length)setPlayed({name:game.display_name,items})}).catch(()=>{});return()=>{live=false}},[]);
 const [detailAttempt,retryDetails]=useState(0);
 const [offer,setOffer]=useState<any>(),[recommended,setRecommended]=useState<any[]>([]);
 useEffect(()=>{let live=true;discoveryItems().then(rows=>{if(live)setRecommended(rows.filter(p=>p.visible&&p.item_type===0))}).catch(()=>{});return()=>{live=false}},[]);
 const [installId,setInstallId]=useState(0);
 const primaryOrigin=useRef<HTMLElement|null>(null);
 const transfer=useDownloadsSnapshot(!!product).rows.find(r=>r.appid===product&&r.section!=='completed'&&r.section!=='uploads');
 const presentation=useRef(0);
 useLayoutEffect(()=>{presentation.current++;return()=>{presentation.current++}},[eventPage,product,route,browseCart]);
 const restoreFocus=(target:HTMLElement|null|undefined)=>{const owner=presentation.current;requestAnimationFrame(()=>{if(owner===presentation.current&&target?.isConnected&&root.current?.contains(target))focusControl(target)})};
 const closeInstall=()=>{setInstallId(0);restoreFocus(primaryOrigin.current)};
 const showDownloads=()=>{try{openGameDownloads(product,primaryOrigin.current??root.current?.querySelector('article .cs-actions .cs-control'));setInstallId(0)}catch(e){setError(String(e));closeInstall()}};
 const [gift,setGift]=useState(false);
 const [ownership,setOwnership]=useState<{id:number;owned:boolean}>();
 const giftOrigin=useRef<HTMLElement|null>(null),discoveryBack=useRef<(()=>boolean)|null>(null),discoveryOrigin=useRef<HTMLElement|null>(null);
 const closeGift=()=>{setGift(false);restoreFocus(giftOrigin.current)};
 useEffect(()=>{setGift(false);setOwnership(undefined);if(!product)return;
  let seq=0,live=true;const refresh=()=>{const n=++seq;ownedProduct(product).then(owned=>{if(live&&seq===n)setOwnership({id:product,owned})}).catch(()=>{if(live&&seq===n)setOwnership(undefined)})};
  refresh();window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',refresh);
  return()=>{live=false;window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh)};
 },[product,detailAttempt]);
 // The offer and app details arrive independently. Focus once when the
 // product actions first mount, regardless of which response arrived first.
 const productReady=!!product&&(Number(details?.steam_appid)===product||!!(offer?.id===product&&offer.name));
 const root=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(root.current)return bindStoreDirections(root.current)},[]);
 useEffect(()=>{
  const frame=requestAnimationFrame(()=>{
   const el=root.current;if(!el||media||el.querySelector('.cs-install'))return;
   if(mediaAnchor.current){
    const {index,top,left}=mediaAnchor.current;
    mediaAnchor.current=null;
    const target=el.querySelector<HTMLElement>('[data-media="'+index+'"]');
    if(target){
     focusControl(target);
     if(scroller.current)scroller.current.scrollTop=top;
     const rail=target.closest('.strip');if(rail)rail.scrollLeft=left;
     return;
    }
   }
   if(resumedPosition.current){
    const pos=resumedPosition.current;
    const n=Array.from(el.querySelectorAll<HTMLElement>('.cs-control')).find(n=>n.offsetWidth&&n.getAttribute('aria-label')===pos.label);
    if(n){focusControl(n);if(scroller.current)scroller.current.scrollTop=pos.top;resumedPosition.current=undefined;return;}
   }
   if(!product&&!route&&!collection&&origin.current){
    const saved=origin.current;
    const target=discoveryOrigin.current?.offsetWidth?discoveryOrigin.current:Array.from(el.querySelectorAll<HTMLElement>(saved.tile?'.cs-browse-tile':'.cs-scroll .cs-control')).find(n=>n.getAttribute('aria-label')===saved.label);
    if(target){focusControl(target);const pane=target.closest('.cs-scroll');if(pane)pane.scrollTop=saved.top;const rail=target.closest('.strip');if(rail)rail.scrollLeft=saved.left;origin.current=null;return;}
   }
   if(browseCart){focusControl(el.querySelector<HTMLElement>('.cs-cart-back'));return;}
   if(product&&cartOrigin.current){
    const saved=cartOrigin.current;
    const target=Array.from(el.querySelectorAll<HTMLElement>('.cs-scroll .cs-control')).find(n=>n.offsetWidth&&n.getAttribute('aria-label')===saved.label);
    if(target){focusControl(target);if(scroller.current)scroller.current.scrollTop=saved.top;cartOrigin.current=null;return;}
   }
   if(!product&&browseLabels.includes(collection))return;
   if(!product&&!route&&(scrollMemory.current||scroller.current?.contains(el.ownerDocument.activeElement)))return;
   const next=el.querySelector<HTMLElement>(product?'article .cs-actions .cs-control':eventPage||collection?'.cs-scroll .cs-control':search||route==='wishlist'?'.cs-scroll input':route==='cart'?'.cs-scroll .cs-control':'nav .active');
   if(next)focusControl(next);
  });
  return()=>cancelAnimationFrame(frame);
 },[eventPage,route,product,collection,media,tab,browseCart,productReady]);
 const scroller=useRef<HTMLDivElement>(null);
 useEffect(()=>{let live=true;void loadStore().then(list=>{if(live)setItems(list)}).catch(()=>{}).finally(()=>{if(live)setLoadingFeatured(false)});void featuredCategories().then(x=>{if(live)setFeeds(x)}).catch(()=>{});return()=>{live=false}},[]);
 useLayoutEffect(()=>{let live=true;setDetails(undefined);setArt({});setError('');setMedia('');mediaAnchor.current=null;
 setOffer(undefined);if(product){void catalogItems([{appid:product}],true,true).then(([p])=>{if(live)setOffer(p)}).catch(()=>{});void storeArtwork(product).then(x=>{if(live)setArt({...x,id:product})});void boundedJSON(publicDetailsURL(product)).then(x=>{if(live){const d=x?.[product]?.data;if(d)setDetails(d);else setError('Game details unavailable')}}).catch(()=>{if(live)setError('Steam could not load this game')});}
 return()=>{live=false}},[product,detailAttempt]);
 const mediaAnchor=useRef<{index:number;top:number;left:number}|null>(null);
 const closeMedia=()=>{playSound('HideModal');setMedia('')};
 const pointsBack=useRef<(()=>boolean)|null>(null);
 const back=()=>{
  if(installId===product&&installId){closeInstall();return;}
  if(gift){(root.current?.querySelector('.cs-gift') as any)?.onGiftBack?.();return;}
   if(media){closeMedia();return;}
  if(!route&&browseCart){setBrowseCart(false);return;}
  if(!route&&browseProduct){playSound('OutOfGameDetail');selectBrowseProduct(0);return;}
  if(!route&&eventPage){
   playSound('CloseSideMenu');
   if(!stack.length){Navigation.NavigateBack();return;}
   scrollMemory.current=stack[stack.length-1].origin;
   push(stack.slice(0,-1));setError('');return;
  }
  if(!route&&(pointsBack.current?.()||browseBack.current?.()||discoveryBack.current?.()))return;
  playSound(product?'OutOfGameDetail':'CloseSideMenu');
  if(!route&&collection){setCollection('');return;}
  Navigation.NavigateBack();
 };
 // The Steam router briefly leaves focus on the document during product entry.
 useLayoutEffect(()=>{
  const el=root.current,doc=el?.ownerDocument;
  if(!el||!doc||!product||browseCart)return;
  const escape=(event:KeyboardEvent)=>{
   if(event.key!=='Escape'||event.defaultPrevented||event.target!==doc.body||!el.getClientRects().length)return;
   event.preventDefault();event.stopImmediatePropagation();back();
  };
  doc.addEventListener('keydown',escape,true);
  return()=>doc.removeEventListener('keydown',escape,true);
 },[product,route,browseCart,installId,gift,media]);
 const previousTab=useRef(tab);
 useLayoutEffect(()=>{
  const pane=scroller.current;
  root.current?.dispatchEvent(new Event("gh-store-view-change"));
  const direction=Math.sign(tab-previousTab.current);
  previousTab.current=tab;
  if(!pane||!motionAllowed(pane)||(!product&&scrollMemory.current))return;
  const offset=direction?`translateX(${direction*22}px)`:'translateY(14px)';
  const entry=pane.animate([{opacity:.6,transform:offset},{opacity:1,transform:'none'}],
    {duration:consoleMotion.pageMs,easing:consoleMotion.easeOut});
  return ()=>entry.cancel();
 },[eventPage,tab,route,product,browseCart,collection,motion]);
 const change=(i:number)=>{if(i!==tab)playSound('ChangeTabs');setInitial(undefined);push([]);scrollMemory.current=null;setTab(i);setCollection('');scroller.current?.scrollTo(0,0)};
 const scrollMemory=useRef<(StorePosition & {section:string;path?:string;rails?:number[]})|null>(null);
 const rememberTile=()=>{const pane=scroller.current,target=pane?.ownerDocument.activeElement;if(pane&&target&&pane.contains(target))scrollMemory.current={rails:Array.from(pane.querySelectorAll('.strip'),rail=>rail.scrollLeft),path:target.getAttribute('data-destination')??undefined,top:pane.scrollTop,left:target.closest('.strip')?.scrollLeft??0,label:target.getAttribute('aria-label')??'',section:target.closest('section')?.querySelector('h2')?.textContent??''}};
 useLayoutEffect(()=>{
  const saved=scrollMemory.current;if(product||browseCart||!saved||!scroller.current)return;
  const pane=scroller.current;
  const restore=()=>{
   const target=Array.from(pane.querySelectorAll<HTMLElement>('.cs-control')).find(n=>n.offsetWidth&&(!saved.path||n.getAttribute('data-destination')===saved.path)&&n.getAttribute('aria-label')===saved.label&&(n.closest('section')?.querySelector('h2')?.textContent??'')===saved.section);
   if(!target)return false;
   focusControl(target);pane.scrollTop=saved.top;pane.querySelectorAll('.strip').forEach((row,i)=>{if(saved.rails?.[i]!=null)row.scrollLeft=saved.rails[i]});const rail=target.closest('.strip');if(rail)rail.scrollLeft=saved.left;
   scrollMemory.current=null;return true;
  };
  const observer=new MutationObserver(()=>{if(restore())observer.disconnect()});
  if(!restore())observer.observe(pane,{childList:true,subtree:true});
  return()=>observer.disconnect();
 },[eventPage,product,route,collection,tab]);
 const open=(id:number)=>{playSound('IntoGameDetail');if(product){Navigation.Navigate('/game-hub/store/'+id);return;}if(!route&&eventPage){rememberTile();selectBrowseProduct(id);return;}if(!route&&tab===4){if(!collection){discoveryOrigin.current=scroller.current?.ownerDocument.activeElement as HTMLElement;saveOrigin();}else if(!browseLabels.includes(collection))rememberTile();selectBrowseProduct(id);scroller.current?.scrollTo(0,0);return;}rememberTile();if(!route&&!product){selectBrowseProduct(id);return;}Navigation.Navigate('/game-hub/store/'+id);};
 const visit=(promo:SteamPromotion)=>{
  const target=destination(promo.path);
  if(target?.kind==='app'){open(target.id);return;}
  rememberTile();
  push([...stack,{promo,origin:scrollMemory.current}]);scrollMemory.current=null;setError('');
 };
 const grid=(list:any[],_discounts=false,eager=false)=>list.filter((p,i)=>list.findIndex(row=>row.id===p.id&&(row.item_type??row.type??0)===(p.item_type??p.type??0))===i).map((item,index)=>{
  const type=item.item_type??item.type??0;
  if(!item.name||!item.id||![0,1,2].includes(type))return null;
  const path=['app','sub','bundle'][type]+'/'+item.id+'/';
  return <StoreAction key={path} noFocusRing aria-label={item.name} className="cs-game cs-control" focusClassName="cs-focus" onActivate={()=>visit({path,id:item.id,name:item.name,image:catalogCapsule(item)})}><StoreTile item={item} eager={eager&&index<5}/></StoreAction>;
 });
 const promotions=steamPromotions(feeds);
 const posters=(rows:SteamPromotion[])=>rows.map(p=><StoreAction key={p.path} data-destination={p.path} aria-label={p.name} className="cs-control cs-promotion" focusClassName="cs-focus" onActivate={()=>visit(p)}><Poster src={p.image}/><strong>{p.name}</strong></StoreAction>);
 const events=promotions.length?section('Steam events & specials',posters(promotions),'strip cs-promotions'):null;
 const releases=feeds.new_releases?.items?.filter(p=>p.type===0)??[];
 const [week,setWeek]=useState<any[]>([]);
 useEffect(()=>{
  let live=true;
  if(!releases.length)return;
  void catalogItems(releases.slice(12).map(p=>({appid:p.id})),false,false,true).then(rows=>{
   const now=Date.now()/1000;
   if(live)setWeek(rows.filter(p=>p.visible&&p.release?.steam_release_date>=now-604800&&p.release.steam_release_date<=now&&!p.user_filter_failure?.filter_failure));
  }).catch(()=>{});
  return()=>{live=false};
 },[feeds]);
 const rememberBrowse=()=>{
  if(tab!==4||route)return;
  const el=root.current?.ownerDocument.activeElement;
  browseReturn={owner:storeOwner(),key:storeHistoryKey(),collection,product:browseProduct,cart:browseCart,origin:origin.current,frames:frames.current,position:{label:el?.getAttribute('aria-label')??'',top:scroller.current?.scrollTop??0,left:el?.closest('.strip')?.scrollLeft??0}};
 };
 const web=(path:string)=>{rememberBrowse();steamWeb(path);};
 const saveOrigin=(label?:string)=>{
  const target=scroller.current?.ownerDocument.activeElement;
  origin.current={tile:!!target?.closest('.cs-browse-tile'),label:label||target?.getAttribute('aria-label')||'',top:scroller.current?.scrollTop??0,left:target?.closest('.strip')?.scrollLeft??0};
 };
 const pick=(name:string)=>{setInitial(undefined);push([]);frames.current=undefined;saveOrigin(name);setSalePage(0);setCollection(name);setSorted(false);scroller.current?.scrollTo(0,0)};
 const groups=collections.map(c=>control(c.name,()=>pick(c.name),<><Art sources={[feeds[c.feed]?.items?.[0]?.large_capsule_image].filter(Boolean)}/><strong>{c.name}</strong></>,'cs-editorial'));
 const feed=feeds[collections.find(c=>c.name===collection)?.feed||'top_sellers']?.items||[];
 const [dlc,setDlc]=useState<any[]>([]);
 useEffect(()=>{let live=true;setDlc([]);if(details?.dlc?.length)void catalogItems(details.dlc.slice(0,50).map((appid:number)=>({appid}))).then(rows=>{if(live)setDlc(rows.filter(x=>x.visible&&x.success===1).map(x=>({id:x.id,name:x.name}))) }).catch(()=>{});return()=>{live=false}},[details]);
 const art=loadedArt.id===product?loadedArt:{};
 const fallback=offer?.id===product&&offer.name?{name:offer.name,short_description:offer.basic_info?.short_description,header_image:catalogCapsule(offer)}:undefined;
 const d=Number(details?.steam_appid)===product?details:fallback,gallery=mediaItems(d);
 const price=offer?.id===product?offer.best_purchase_option:undefined,owned=ownership?.id===product&&ownership.owned;
 const free=offer?.is_free||d?.is_free,upcoming=d?.release_date?.coming_soon||offer?.release?.is_coming_soon;
 const discount=price?.discount_pct>0&&!price?.should_suppress_discount_pct&&!price?.hide_discount_pct_for_compliance;
 const paid=!!price?.formatted_final_price&&Number(price.final_price_in_cents)>0;
 const eligibleFree=(!d?.type||['game','demo','beta'].includes(d.type))&&!upcoming&&offer?.visible!==false&&!paid&&(free||price?.is_free_license||price?.is_free_to_keep);
 const app=(window as any).appStore?.GetAppOverviewByAppID?.(product);
 const installed=app&&isInstalled(app);
 const primary=transfer?(transfer.status==='Queued'||transfer.status==='Scheduled'?'In Download Queue':transfer.status)+(transfer.percent!==undefined?' · '+Math.floor(transfer.percent)+'%':''):owned&&!upcoming?(installed?'Play':'Install'):owned?'In Library':paid?(upcoming?'Preorder · ':'')+price.formatted_final_price:upcoming?(d?.release_date?.date||'Coming soon'):offer?.visible===false?'Unavailable':eligibleFree?(price?.is_free_to_keep&&!free?'Add to Library':'Play for Free'):d?.price_overview?.final_formatted||'View availability';
 const giftOffers:GiftOffer[]=[...(offer?.id===product?offer.purchase_options??[]:[]),price].filter((p,i,all)=>p&&giftable(p)&&all.findIndex(o=>o&&o.packageid===p.packageid&&o.bundleid===p.bundleid)===i);
 const primaryAction=()=>{primaryOrigin.current=root.current?.querySelector('article .cs-actions .cs-control')??null;if(transfer){showDownloads();return}if(owned&&!upcoming){if(installed)void launch(app).catch(()=>setError('Steam could not start this game.'));else setInstallId(product);}else if(owned)openProductLibrary(product);else if(ownership?.id===product&&paid&&(price.packageid||price.bundleid))void buy(price.packageid||price.bundleid,!price.packageid);else if(eligibleFree)setInstallId(product);else if(upcoming&&!paid)setError('This game is not available to install yet.');else if(offer?.visible===false)setError('This product is unavailable for this account.');else web('app/'+product+'/')};
 const cartLock=useRef(false);
 const buy=async(pkg:number,bundle=false)=>{if(cartLock.current)return;cartLock.current=true;const owner=presentation.current;const saved={label:document.activeElement?.getAttribute('aria-label')||'',top:scroller.current?.scrollTop??0};try{await (bundle?addBundle(pkg):addPackage(pkg));if(owner!==presentation.current)return;if(!route&&(browseProduct||eventPage)){cartOrigin.current=saved;setBrowseCart(true);scroller.current?.scrollTo(0,0);}else Navigation.Navigate('/game-hub/store/cart')}catch(e){if(owner===presentation.current)setError(String(e))}finally{cartLock.current=false}};
 return <Focusable noFocusRing ref={root} data-motion={motion} className="cs-store" data-product={product&&!browseCart?true:undefined} onKeyDown={e=>{if(product&&e.key==='Escape'&&!e.defaultPrevented){e.preventDefault();e.stopPropagation();back()}}} onCancel={back} onButtonDown={e=>{if(!gift&&!media&&!product&&!route&&!collection&&e.detail.button===GamepadButton.SECONDARY){e.preventDefault();e.stopPropagation();focusNavigation(root.current?.querySelector('[aria-label="Search"]'));return;}if(!search&&!account&&!product&&!collection&&(e.detail.button===GamepadButton.BUMPER_LEFT||e.detail.button===GamepadButton.BUMPER_RIGHT)){e.preventDefault();e.stopPropagation();change((tab+(e.detail.button===GamepadButton.BUMPER_LEFT?4:1))%5)}}}>
 <style>{storeStyle}{productStyle}</style>{!!product&&!browseCart&&<div className="cs-product-backdrop" aria-hidden="true"><StoreHero id={product} assets={offer?.id===product?offer.assets:undefined} raw={d?.background_raw} motion={motion}/></div>}
 <header>{product&&d?.name?<span className="cs-product-square"><StoreCover key={product} id={product} name={storeText(d.name)} capsule={d.header_image} eager/></span>:d?.header_image?<img src={d.header_image}/>:<MdShoppingBag/>}{product?storeText(d?.name||'Steam Store'):'Steam Store'}</header>
 {!search&&!account&&!product&&!collection&&<nav>{tabs.map((t,i)=>control(t,()=>change(i),t,i===tab?'active':''))}<aside/>{[MdSearch,MdFavoriteBorder,MdShoppingCart,MdMoreHoriz].map((Icon,i)=>control(['Search','Wishlist','Shopping cart','More options'][i],()=>{if(i<3){rememberBrowse();Navigation.Navigate('/game-hub/store/'+['search','wishlist','cart'][i]);}else pick('Store options')},<Icon/>))}</nav>}
 {(route||product||browseCart)&&<div key={'pane-'+(route||product||'cart')} className="cs-scroll" ref={scroller}>
  {browseCart&&control('Back',back,'Back','cs-cart-back')}

  {account||browseCart?<AccountPage key={route} cart={browseCart||route==='cart'} checkout={()=>web('checkout')}/>:search?<CatalogSearch open={open} discovery={recommended} viewed={viewed}/>:product?<div key={product} data-product-id={product}>{d?<><ProductHero key={product} id={product} data={d} logo={art.logo} offer={offer?.id===product?offer:undefined} cosmetic={cosmeticBadges}><ProductPrimaryAction key={product} id={product} purchase={control(primary,primaryAction,<>{!owned&&discount&&<><del>{price.formatted_original_price}</del> −{price.discount_pct}%　</>}{primary}</>,'','product-primary')}/><WishAction key={product} id={product} name={storeText(d.name??'')}/>{control('More options',()=>{giftOrigin.current=root.current?.querySelector<HTMLElement>('article [aria-label="More options"]')??null;setGift(true)},'•••')}</ProductHero>
 {error&&!details?control('Retry game details',()=>retryDetails(n=>n+1)):error&&<p role="alert">{error}</p>}{gallery.length>0&&section('Media',gallery.map((m,i)=><Thumbnail key={i+'-'+m.url} item={m} index={i} fallback={d.header_image} open={()=>{
   mediaAnchor.current={index:i,top:scroller.current?.scrollTop??0,left:root.current?.querySelector('.cs-product-gallery')?.scrollLeft??0};
   playSound('ShowModal');setMedia(String(i+1));
  }}/>),'strip cs-product-gallery')}
 {offer?.purchase_options?.some((s:any)=>s.packageid||s.bundleid)&&section('Choose edition',offer.purchase_options.filter((s:any)=>s.packageid||s.bundleid).map((s:any)=>control([s.purchase_option_name,s.formatted_final_price].filter(Boolean).join(' · '),()=>Number(s.final_price_in_cents)>0?(s.packageid?void buy(s.packageid):void buy(s.bundleid,true)):eligibleFree?primaryAction():setError('This edition is unavailable for installation.'))),'cs-editions')}
 {d.short_description&&section('About',<p>{storeText(d.short_description)}</p>,'legal')}{dlc.length>0&&section('Add-ons',grid(dlc),'strip')}<ProductCommunity key={product} id={product} rating={offer?.id===product?offer.reviews?.summary_filtered:undefined}/>{section('Product information',<>
 {d.publishers?.length>0&&<p>Publisher · {d.publishers.map(storeText).join(', ')}</p>}
 {d.supported_languages&&<p>Languages · {new DOMParser().parseFromString(d.supported_languages,'text/html').body.textContent}</p>}
 {d.pc_requirements?.minimum&&<p>{new DOMParser().parseFromString(d.pc_requirements.minimum,'text/html').body.textContent}</p>}
 {control('Full Steam product details',()=>web('app/'+product+'/'))}</>,'legal')}{section('Game and legal information',<p>{new DOMParser().parseFromString(d.about_the_game||'','text/html').body.textContent}</p>,'legal')}</>:error?<><p>{error}</p>{control('Retry game details',()=>retryDetails(n=>n+1))}</>:<LoadingSurface size="screen" label="Loading game"/>}</div>:null}
 </div>}
 {!route&&<div key={eventPage?.path||collection||'catalogue'} hidden={!!product||browseCart} inert={!!product||browseCart} className="cs-scroll" ref={product||browseCart?undefined:scroller}>
  {!route&&tab===4&&!collection&&!eventPage&&<div hidden={!!product||browseCart} inert={!!product||browseCart}><StoreDiscovery active={!product&&!browseCart} backHandler={discoveryBack} open={open} recommended={recommended} played={played}/></div>}
  {!route&&browseLabels.includes(collection)&&<div hidden={!!product||browseCart} inert={!!product||browseCart}><BrowseCatalog key={collection} name={collection} active={!product&&!browseCart} backHandler={browseBack} leave={()=>setCollection('')} open={open} web={web} buy={buy} frames={frames}/></div>}
 {error&&(collection||eventPage)&&!product&&<p role="alert">{error}</p>}
 { eventPage?<StoreEvent promo={eventPage} grid={grid} back={back} web={web} buy={buy}/>:
 collection==='Store options'?section('Store options',[['Steam preferences','account/preferences/'],['Purchase history','account/history/'],['Account details','account/'],['Open Steam Store in browser','']].map(([name,path])=>control(name,()=>web(path))).concat(control('Back',back)),'cs-options'):
 browseLabels.includes(collection)?null:pointsDestinations.some(p=>p.label===collection)?<PointsShop key={collection} category={collection} backHandler={pointsBack} leave={back}/>:collection==='Sale Event'?<SaleCatalog page={salePage} changePage={setSalePage} grid={rows=>grid(rows,true)} back={back}/>:collection?<><h1>{collection}</h1>{control('Sort by: '+(sorted?'Name':'Default'),()=>setSorted(!sorted))}{section(collection,grid(sorted?[...feed].sort((a,b)=>a.name.localeCompare(b.name)):feed),'five')}</>:
 tab===0&&loadingFeatured?<LoadingSurface label="Loading store"/>:tab===0?<>{releases.length>0&&section('New games',grid(releases.slice(0,12),false,true),'strip')}{week.length>0&&section('New this week',grid(week),'strip')}{section("What's hot" ,grid(items.filter(i=>i.category==='Featured'),false,true),'strip')}{events}{section('Sale Event',<>{control('Browse all deals',()=>pick('Sale Event'),'Browse all deals','cs-category')}{grid(salePreview,true,true)}</>,'strip')}{section('Coming soon',grid(items.filter(i=>i.category==='Coming soon')),'strip')}{recommended.length>0&&section('Recommended for you',grid(recommended),'strip')}{played&&section('Because you played '+played.name,grid(played.items),'strip')}{collections.filter(c=>c.feed==='top_sellers').map(c=>feeds[c.feed]?.items?.length?section(c.feed==='top_sellers'?'Top sellers':c.name,grid(feeds[c.feed].items.filter(p=>p.type===0)),'strip'):null)}{wishes.some(p=>p.best_purchase_option?.discount_pct>0)&&section('On sale on your wishlist',grid(wishes.filter(p=>p.best_purchase_option?.discount_pct>0)),'strip')}{viewed.length>0&&section('Recently viewed',grid(viewed),'strip')}{section('See more',['Games','Steam Deck','Free to Play','Demos'].map((n,i)=>{const Icon=[MdGames,MdVideogameAsset,MdSportsEsports,MdPlayCircleOutline][i];return control(n,()=>i===2?change(3):i===0?change(4):web(['','steamdeck/','','demos/'][i]),<><Icon/>{n}</>,'cs-category')}),'four')}</>:
 tab===1?<>{section('Featured collections',groups,'three')}{events}{section('Upcoming releases',grid(items.filter(i=>i.category==='Coming soon')),'strip')}</>:
 tab===2?<>{promotions.length>=2&&section('Top deals',posters(promotions.slice(0,2)),'two cs-deals')}{events}{section('Special offers',grid(salePreview,true),'strip')}{control('Browse all deals',()=>pick('Sale Event'),'Browse all deals','cs-chip')}</>:
 tab===3?<FreeCatalog open={open} recommended={recommended}/>:
 <>{section('Steam Points',pointsDestinations.map(({label,Icon})=>control(label,()=>pick(label),<><Icon aria-hidden="true"/>{label}</>,'cs-category')),'three')}{section('Upcoming releases',grid(items.filter(x=>x.category==='Coming soon')),'strip')}{section('Top sellers',grid((feeds.top_sellers?.items||[]).filter(p=>p.type===0)),'five')}{section('Explore Steam',browseLabels.map((label,i)=>{const Icon=browseIcons[i];return control(label,()=>pick(label),<><Icon/>{label}</>,'cs-category cs-browse-tile')}),'four')}</>}
 </div>}{!!installId&&installId===product&&<InstallDialog key={product} id={product} title={storeText(d?.name??'this game')} art={d?.header_image} requirements={d?.pc_requirements?.minimum?new DOMParser().parseFromString(d.pc_requirements.minimum,'text/html').body.textContent??undefined:undefined} close={closeInstall} downloads={showDownloads} acquired={()=>{void ownedProduct(product).then(owned=>setOwnership({id:product,owned})).catch(()=>{})}}/>}{!!product&&!browseCart&&gift&&<GiftMenu id={product} title={d?.name} art={d?.header_image} offers={giftOffers} anchor={giftOrigin.current} info={()=>{closeGift();web('app/'+product+'/')}} close={closeGift} checkout={()=>web('checkout')}/>} {!!product&&!browseCart&&gallery.length>0&&<StoreMedia key={'film-'+product} prefs={trailers} save={saveTrailers} performance={performanceMode} items={gallery} index={Number(media)-1} select={n=>setMedia(String(n+1))} close={closeMedia}/>}</Focusable>;
}




